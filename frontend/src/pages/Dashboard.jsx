import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Card,
  PageTitle,
  Metric,
  State,
  useResource,
  inputClass,
} from "../components/Placement";
import { Badge, Button, EmptyState, Pagination } from "../components/ui";
import { TabSelector } from "../components/motion";

export default function Dashboard() {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data, loading, error } = useResource("/api/tpc/dashboard");

  const students = useMemo(
    () =>
      (
        (data?.students || []).filter(
          (s) =>
            `${s.name} ${s.branch} ${s.batch}`
              .toLowerCase()
              .includes(search.toLowerCase()) &&
            (filter === "all" ||
              (filter === "eligible"
                ? s.eligible_companies > 0
                : s.blocked_companies > 0)),
        ) || []
      ).sort(
        (a, b) =>
          b.eligible_companies - a.eligible_companies ||
          (b.batch || 0) - (a.batch || 0) ||
          (a.lockout_index ?? 100) - (b.lockout_index ?? 100) ||
          (a.name || "").localeCompare(b.name || ""),
      ),
    [data?.students, search, filter],
  );

  useEffect(() => {
    setPage(1);
  }, [search, filter, pageSize]);

  const totalPages = Math.max(1, Math.ceil(students.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedStudents = useMemo(
    () => students.slice((safePage - 1) * pageSize, safePage * pageSize),
    [students, safePage, pageSize],
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageTitle
        title="Placement Command Center"
        eyebrow="Training & Placement"
        subtitle="Track eligibility cutoffs, recruitment stages, and student readiness across the cohort."
      />

      <State loading={loading} error={error} />

      {data && (
        <>
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Metric
              label="Total students"
              value={data.total_students}
              detail="Active student records in cohort"
              progress={100}
              icon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
                </svg>
              }
            />
            <Metric
              label="Eligible (≥1 drive)"
              value={data.eligible_students}
              detail="Qualifies for at least one company role"
              progress={data.total_students ? Math.round((100 * data.eligible_students) / data.total_students) : 0}
              badge={<Badge variant="eligible" size="sm">Eligible</Badge>}
              icon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
            <Metric
              label="Blocked from ≥1 drive"
              value={data.eligibility_locked}
              detail="Blocked by a cutoff on at least one drive"
              progress={data.total_students ? Math.round((100 * data.eligibility_locked) / data.total_students) : 0}
              badge={<Badge variant="warning" size="sm">Restricted</Badge>}
              icon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                </svg>
              }
            />
            <Metric
              label="Needs verification"
              value={data.unknown_students}
              detail="Missing academic fields or manual check"
              progress={data.total_students ? Math.round((100 * data.unknown_students) / data.total_students) : 0}
              badge={<Badge variant="neutral" size="sm">Pending</Badge>}
              icon={
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              }
            />
          </div>

          <div className="grid lg:grid-cols-2 gap-6">
            <Card title="Where Students Are Getting Stuck" subtitle={data.funnel_note}>
              {!data.funnel?.length ? (
                <EmptyState
                  title="No historical rounds imported yet"
                  description="Upload OA and recruitment-round CSV sheets to populate cohort conversion rates."
                />
              ) : (
                <div className="divide-y divide-[#EFE7DA]">
                  {(data.funnel || []).map((stage) => {
                    const pct = stage.appeared
                      ? Math.round((stage.cleared / stage.appeared) * 100)
                      : 0;
                    return (
                      <div
                        key={`${stage.round_order}-${stage.round_name}`}
                        className="py-3.5 first:pt-0 last:pb-0"
                      >
                        <div className="flex items-center justify-between gap-3 text-sm">
                          <span className="font-semibold text-stone-900">
                            {stage.round_name}
                          </span>
                          <span className="font-mono tabular-nums text-xs font-semibold text-[#1B4332]">
                            {stage.cleared} cleared / {stage.appeared} appeared ({pct}%)
                          </span>
                        </div>
                        <div className="h-2 bg-[#EFE7DA] rounded-full mt-2 overflow-hidden">
                          <div
                            className="h-full bg-[#1B4332] rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="text-[11px] font-mono tabular-nums text-stone-500 mt-1.5">
                          {stage.not_cleared} not cleared · {stage.absent} absent
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            <Card
              title="Batch eligibility bottlenecks"
              subtitle="Student-opportunity lockouts grouped by restricting policy rule."
            >
              {Object.entries(data.bottlenecks || {}).length ? (
                <div className="divide-y divide-[#EFE7DA]">
                  {Object.entries(data.bottlenecks || {})
                    .sort((a, b) => b[1] - a[1])
                    .map(([factor, count]) => (
                      <div
                        key={factor}
                        className="flex items-center justify-between py-3.5 first:pt-0 last:pb-0 text-sm"
                      >
                        <span className="capitalize font-medium text-stone-800">
                          {factor.replaceAll("_", " ")}
                        </span>
                        <Badge
                          variant="warning"
                          size="md"
                          className="font-mono tabular-nums"
                        >
                          {count} locks
                        </Badge>
                      </div>
                    ))}
                </div>
              ) : (
                <EmptyState
                  title="No recorded policy blocks"
                  description="All evaluated students currently clear active company cutoffs."
                />
              )}
            </Card>
          </div>

          <Card variant="tinted" title="OA, technical and track readiness">
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              {data.readiness?.message} Service/product track scores and stage bottleneck diagnostics
              are visible on individual candidate profiles when supported by verified evidence.
            </p>
          </Card>

          <Card
            title="Student placement directory"
            action={
              <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
                {students.length} students
              </Badge>
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
              <input
                aria-label="Search students"
                className={`${inputClass} sm:max-w-xs`}
                placeholder="Search name, branch or batch..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <TabSelector
                tabs={[
                  { id: "all", label: "All" },
                  { id: "eligible", label: "Eligible" },
                  { id: "blocked", label: "Restricted" },
                ]}
                activeTab={filter}
                onChange={setFilter}
                layoutId="placementFilter"
                activeColor="bg-[#1B4332] text-[#FAF6F0]"
              />
            </div>

            {students.length ? (
              <>
              <div className="overflow-x-auto max-h-[540px] rounded-xl border border-[#E7DFD3]">
                <table className="w-full text-sm text-left border-collapse">
                  <thead className="sticky top-0 z-10 bg-[#F3ECE1] border-b border-[#E3D8C8]">
                    <tr className="text-[11px] uppercase tracking-wider font-semibold text-stone-600">
                      <th className="py-3 px-4">Student</th>
                      <th className="py-3 px-4">Branch / Batch</th>
                      <th className="py-3 px-4">Eligible</th>
                      <th className="py-3 px-4">Blocked</th>
                      <th className="py-3 px-4">Lockout</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFE7DA] bg-[#FFFDF9]">
                    {pagedStudents.map((s) => (
                      <tr
                        key={s.id}
                        className="hover:bg-[#FAF6F0]/85 transition-colors"
                      >
                        <td className="py-3.5 px-4 font-semibold text-stone-900">
                          {s.name}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-stone-600 font-mono tabular-nums">
                          {s.branch || "Unknown"} · {s.batch || "—"}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-[#1B4332]">
                          {s.eligible_companies}
                        </td>
                        <td className="py-3.5 px-4 font-mono tabular-nums font-semibold text-rose-700">
                          {s.blocked_companies}
                        </td>
                        <td className="py-3.5 px-4">
                          {s.lockout_index == null ? (
                            <Badge variant="neutral" size="sm">
                              No criteria
                            </Badge>
                          ) : (
                            <Badge
                              variant={
                                s.lockout_index <= 25
                                  ? "eligible"
                                  : s.lockout_index <= 60
                                    ? "warning"
                                    : "blocked"
                              }
                              size="sm"
                              className="font-mono tabular-nums"
                            >
                              {s.lockout_index}%{s.is_complete ? "" : " partial"}
                            </Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Link to={`/students/${s.id}`}>
                            <Button variant="ghost" size="sm" className="text-[#1B4332]">
                              Diagnosis →
                            </Button>
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={safePage}
                totalPages={totalPages}
                totalItems={students.length}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </>
            ) : (
              <EmptyState
                title="No students match."
                description="Import student master data or clear your search/status filter."
              />
            )}
          </Card>
        </>
      )}
    </div>
  );
}
