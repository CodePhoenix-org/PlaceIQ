import { useState } from "react";
import api from "../api/axios";
import {
  Card,
  Metric,
  PageTitle,
  State,
  useResource,
  inputClass,
} from "../components/Placement";
import { Badge, Button, EmptyState } from "../components/ui";

const empty = {
  company_name: "",
  role_name: "",
  company_track: "SERVICE",
  min_cgpa: 0,
  min_10th: 0,
  min_12th: 0,
  max_active_backlogs: 0,
  branches: [],
  batches: [],
  additional_criteria: {},
};

export default function AdminPanel() {
  const [form, setForm] = useState(empty);
  const [id, setId] = useState(null);
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [busy, setBusy] = useState(false);

  // Inline student UUID link state (replaces window.prompt)
  const [linkingProfile, setLinkingProfile] = useState(null);
  const [studentUuidInput, setStudentUuidInput] = useState("");

  const companies = useResource("/api/companies", revision);
  const profiles = useResource("/api/admin/profiles", revision);
  const visits = useResource("/api/company-visits", revision);
  const audit = useResource("/api/admin/audit", revision);
  const modelInfo = useResource("/api/model-info", revision);

  async function applyRoleUpdate(profile, role, studentId) {
    setErrorMsg("");
    setMessage("");
    try {
      await api.put(`/api/admin/profiles/${profile.id}`, {
        role,
        student_id: studentId,
      });
      setRevision((v) => v + 1);
      setMessage(`Account role updated to ${role} for ${profile.email}.`);
      setLinkingProfile(null);
      setStudentUuidInput("");
    } catch (e) {
      setErrorMsg(
        e.response?.data?.detail || "Could not update account role.",
      );
    }
  }

  function handleRoleChange(profile, role) {
    if (role === "STUDENT") {
      setLinkingProfile(profile);
      setStudentUuidInput(profile.student_id || "");
      return;
    }
    applyRoleUpdate(profile, role, null);
  }

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    setErrorMsg("");
    try {
      await api[id ? "put" : "post"](
        id ? `/api/companies/${id}` : "/api/companies",
        form,
      );
      setRevision((v) => v + 1);
      setId(null);
      setForm(empty);
      setMessage(
        "Company criteria saved. Historical visit snapshots are preserved.",
      );
    } catch (e) {
      setErrorMsg(
        e.response?.data?.detail || "Could not save company criteria.",
      );
    } finally {
      setBusy(false);
    }
  }

  const profileList = profiles.data || [];
  const studentAccounts = profileList.filter((p) => p.role === "STUDENT").length;
  const staffAccounts = profileList.length - studentAccounts;

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageTitle
        title="Admin Control Center"
        eyebrow="System Governance"
        subtitle="Manage user roles and student account links, official company eligibility cutoffs, campus visits, and audit history."
      />

      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <Metric
          label="Registered Accounts"
          value={profileList.length}
          detail={`${studentAccounts} student · ${staffAccounts} staff/admin`}
          badge={<Badge variant="verified" size="sm">Active</Badge>}
        />
        <Metric
          label="Company Policies"
          value={companies.data?.length ?? 0}
          detail="Configured eligibility rule sets"
        />
        <Metric
          label="Campus Visits"
          value={visits.data?.length ?? 0}
          detail="Recorded drive visit snapshots"
        />
        <Metric
          label="Audit Events"
          value={audit.data?.length ?? 0}
          detail="Logged role & policy changes"
        />
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      {/* Company Criteria CRUD */}
      <Card title={id ? "Edit Company Criteria" : "Add Company Criteria"}>
        <form className="space-y-5" onSubmit={save}>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
            {["company_name", "role_name"].map((k) => (
              <label
                key={k}
                className="block text-xs font-semibold uppercase tracking-wider text-stone-600"
              >
                {k.replaceAll("_", " ")}
                <input
                  required
                  className={`${inputClass} mt-1.5 font-normal`}
                  value={form[k]}
                  onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                />
              </label>
            ))}
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Track
              <select
                className={`${inputClass} mt-1.5 font-normal`}
                value={form.company_track}
                onChange={(e) =>
                  setForm({ ...form, company_track: e.target.value })
                }
              >
                <option value="SERVICE">SERVICE</option>
                <option value="PRODUCT">PRODUCT</option>
              </select>
            </label>
            {["min_cgpa", "min_10th", "min_12th", "max_active_backlogs"].map(
              (k) => (
                <label
                  key={k}
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600"
                >
                  {k.replaceAll("_", " ")}
                  <input
                    required
                    className={`${inputClass} mt-1.5 font-mono tabular-nums font-normal`}
                    type="number"
                    min="0"
                    max={k === "min_cgpa" ? 10 : 100}
                    step={k === "max_active_backlogs" ? 1 : 0.01}
                    value={form[k]}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        [k]:
                          e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                  />
                </label>
              ),
            )}
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Branches (comma separated, blank = all)
              <input
                className={`${inputClass} mt-1.5 font-normal`}
                placeholder="CSE, IT, ECE"
                value={form.branches.join(",")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    branches: e.target.value ? e.target.value.split(",") : [],
                  })
                }
              />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-stone-600">
              Batches (comma separated, blank = all)
              <input
                className={`${inputClass} mt-1.5 font-mono tabular-nums font-normal`}
                placeholder="2026"
                value={form.batches.join(",")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    batches: e.target.value ? e.target.value.split(",") : [],
                  })
                }
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" size="md" loading={busy}>
              {busy ? "Saving..." : id ? "Update criteria" : "Save criteria"}
            </Button>
            {id && (
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={() => {
                  setId(null);
                  setForm(empty);
                }}
              >
                Cancel edit
              </Button>
            )}
            {message && (
              <Badge variant="verified" size="md" role="status">
                {typeof message === "string" ? message : JSON.stringify(message)}
              </Badge>
            )}
          </div>
        </form>
      </Card>

      <State loading={companies.loading} error={companies.error} />

      {companies.data && (
        <Card
          title="Configured Companies"
          action={
            <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
              {companies.data.length} roles
            </Badge>
          }
        >
          {companies.data.length ? (
            <div className="divide-y divide-[#EFE7DA]">
              {companies.data.map((c) => (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-sm font-semibold text-stone-900">
                        {c.company_name}
                      </strong>
                      <Badge variant="neutral" size="sm">
                        {c.company_track}
                      </Badge>
                    </div>
                    <p className="text-xs text-stone-500 mt-0.5 font-mono tabular-nums">
                      {c.role_name} · CGPA &ge; {c.criteria?.min_cgpa ?? "—"} · Backlogs &le;{" "}
                      {c.criteria?.max_active_backlogs ?? "—"}
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setId(c.id);
                      setForm({
                        company_name: c.company_name,
                        role_name: c.role_name,
                        company_track: c.company_track,
                        ...c.criteria,
                      });
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    Edit criteria
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No companies configured yet"
              description="Add a recruiter policy above or import company-criteria CSV data."
            />
          )}
        </Card>
      )}

      {/* Account Access RBAC */}
      <Card title="Account Access & RBAC">
        <State loading={profiles.loading} error={profiles.error} />
        {linkingProfile && (
          <div className="mb-4 p-4 rounded-xl bg-[#FAF6F0] border border-[#BBD4C3] space-y-3">
            <p className="text-xs font-semibold text-stone-900">
              Link <span className="font-mono">{linkingProfile.email}</span> to Student UUID
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                placeholder="Paste Student UUID..."
                value={studentUuidInput}
                onChange={(e) => setStudentUuidInput(e.target.value)}
                className={`${inputClass} sm:max-w-sm font-mono text-xs py-2`}
              />
              <Button
                variant="primary"
                size="sm"
                disabled={!studentUuidInput.trim()}
                onClick={() =>
                  applyRoleUpdate(linkingProfile, "STUDENT", studentUuidInput.trim())
                }
              >
                Confirm Student Role
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setLinkingProfile(null);
                  setStudentUuidInput("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}

        {profiles.data?.length > 0 && (
          <div className="overflow-x-auto max-h-96 rounded-xl border border-[#E7DFD3]">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="sticky top-0 bg-[#F3ECE1] border-b border-[#E3D8C8]">
                <tr className="text-[11px] uppercase tracking-wider font-semibold text-stone-600">
                  <th className="py-2.5 px-4">Email</th>
                  <th className="py-2.5 px-4">Current Role</th>
                  <th className="py-2.5 px-4 text-right">Update Role</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE7DA] bg-[#FFFDF9]">
                {profiles.data.map((p) => (
                  <tr key={p.id} className="hover:bg-[#FAF6F0]">
                    <td className="py-3 px-4 font-medium text-stone-900">{p.email}</td>
                    <td className="py-3 px-4">
                      <Badge
                        variant={p.role === "ADMIN" ? "verified" : "neutral"}
                        size="sm"
                      >
                        {p.role}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <select
                        aria-label={`Role for ${p.email}`}
                        className="rounded-xl border border-[#DDD3C4] bg-[#FAF6F0] px-2.5 py-1.5 text-xs font-medium text-stone-800 focus:outline-none focus:border-emerald-600"
                        value={p.role}
                        onChange={(e) => handleRoleChange(p, e.target.value)}
                      >
                        {["STUDENT", "TPC_COORDINATOR", "MENTOR", "ADMIN"].map(
                          (role) => (
                            <option key={role}>{role}</option>
                          ),
                        )}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-xs text-stone-500 mt-3">
          New accounts are provisioned by an authorized operator. Student accounts must link to a valid student UUID.
        </p>
      </Card>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card title="Company Visits">
          <State loading={visits.loading} error={visits.error} />
          {visits.data?.length ? (
            <div className="divide-y divide-[#EFE7DA] max-h-80 overflow-y-auto">
              {visits.data.map((v) => (
                <div
                  key={v.id}
                  className="py-3 first:pt-0 last:pb-0 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-stone-900">
                    {companies.data?.find((c) => c.id === v.company_id)
                      ?.company_name || "Company"}
                  </span>
                  <span className="font-mono tabular-nums text-stone-500">
                    {v.visit_date} · AY {v.academic_year}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No visits imported yet"
              description="Historical visit snapshots will appear here after importing company-visits."
            />
          )}
        </Card>

        <Card title="Audit History">
          <State loading={audit.loading} error={audit.error} />
          {audit.data?.length ? (
            <div className="divide-y divide-[#EFE7DA] max-h-80 overflow-y-auto">
              {audit.data.map((a) => (
                <div
                  key={a.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <span className="font-medium text-stone-800">
                    <Badge variant="neutral" size="sm" className="mr-2">
                      {a.action}
                    </Badge>
                    {a.entity}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-stone-400">
                    {new Date(a.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState title="No audit events yet" description="Criteria changes and admin actions log here." />
          )}
        </Card>
      </div>

      {/* Gate 2 OA Model Provenance Card */}
      <Card
        title="Gate 2 OA Model Provenance & Metrics"
        action={
          modelInfo.data?.model_name && (
            <Badge
              variant={modelInfo.data.is_synthetic ? "demo" : "verified"}
              dot
              size="md"
            >
              {modelInfo.data.is_synthetic
                ? "DEMO / SYNTHETIC DATA"
                : "VALIDATED INSTITUTIONAL MODEL"}
            </Badge>
          )
        }
      >
        <State loading={modelInfo.loading} error={modelInfo.error} />
        {modelInfo.data?.status === "UNAVAILABLE" ||
        !modelInfo.data?.model_name ? (
          <EmptyState
            title="No trained OA model artifacts found"
            description="Run python -m app.ml.train_oa to train and calibrate the Gate 2 classifier."
          />
        ) : (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-[#EFE7DA]">
              <span className="text-sm font-bold text-stone-900">
                {modelInfo.data.model_name}
              </span>
              <Badge variant="neutral" size="sm" className="font-mono">
                {modelInfo.data.model_version}
              </Badge>
            </div>

            <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3]">
                <p className="text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
                  Dataset Type
                </p>
                <p className="text-stone-900 font-mono font-semibold mt-1">
                  {modelInfo.data.dataset_type}
                </p>
                <p className="text-stone-400 text-[10px] truncate mt-0.5">
                  {modelInfo.data.dataset_source}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3]">
                <p className="text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
                  Training Population
                </p>
                <p className="text-stone-900 font-mono tabular-nums font-semibold mt-1">
                  {modelInfo.data.training_rows} rows ({modelInfo.data.unique_students} students)
                </p>
                <p className="text-stone-400 font-mono tabular-nums text-[10px] mt-0.5">
                  Pos: {modelInfo.data.positive_count} · Neg: {modelInfo.data.negative_count}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3]">
                <p className="text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
                  Validation Scheme
                </p>
                <p className="text-stone-900 font-semibold mt-1">
                  GroupKFold CV
                </p>
                <p className="text-stone-400 font-mono tabular-nums text-[10px] mt-0.5">
                  Holdout test: {modelInfo.data.test_set_size} rows
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3]">
                <p className="text-stone-400 font-semibold uppercase tracking-wider text-[10px]">
                  Training Date
                </p>
                <p className="text-stone-900 font-mono tabular-nums font-semibold mt-1">
                  {modelInfo.data.training_date
                    ? new Date(modelInfo.data.training_date).toLocaleDateString()
                    : "Recent"}
                </p>
                <p className="text-stone-400 text-[10px] mt-0.5 truncate">
                  {modelInfo.data.training_environment}
                </p>
              </div>
            </div>

            {modelInfo.data.metrics?.selected_model && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-2.5">
                  Untouched Test Cohort Metrics
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2.5 text-center">
                  {[
                    ["Macro F1", modelInfo.data.metrics.selected_model.macro_f1],
                    ["PR-AUC", modelInfo.data.metrics.selected_model.pr_auc],
                    ["ROC-AUC", modelInfo.data.metrics.selected_model.roc_auc],
                    ["Accuracy", modelInfo.data.metrics.selected_model.accuracy],
                    ["Precision", modelInfo.data.metrics.selected_model.precision],
                    ["Recall", modelInfo.data.metrics.selected_model.recall],
                    ["Brier Score", modelInfo.data.metrics.selected_model.brier_score],
                  ].map(([label, val]) => (
                    <div
                      key={label}
                      className="p-3 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3]"
                    >
                      <p className="text-[10px] text-stone-500 font-semibold uppercase">
                        {label}
                      </p>
                      <p className="text-base font-bold font-mono tabular-nums text-[#1B4332] mt-1">
                        {val != null ? val : "N/A"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {modelInfo.data.selection_rationale && (
              <p className="text-xs text-stone-600 bg-[#F3ECE1]/80 p-3.5 rounded-xl border border-[#E3D8C8] leading-relaxed">
                <strong className="text-stone-800">Selection Rationale: </strong>
                {modelInfo.data.selection_rationale}
              </p>
            )}
          </div>
        )}
      </Card>
    </div>
  );
}
