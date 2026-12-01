import { useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import api from "../api/axios";
import InterviewReadinessModal from "../components/InterviewReadinessModal";
import OAModelExplanation from "../components/OAModelExplanation";
import {
  Card,
  PageTitle,
  Metric,
  EligibilityTable,
  State,
  useResource,
  inputClass,
} from "../components/Placement";
import { Badge, Button, EmptyState, useToast } from "../components/ui";
import { TabSelector } from "../components/motion";

const TABS = [
  { id: "readiness", label: "Overview & Path" },
  { id: "evidence", label: "Projects & Verification" },
  { id: "ml", label: "Test Score & Insights" },
  { id: "actions", label: "Action Plan" },
];

export default function StudentDetail() {
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState("readiness");
  const [evidenceRev, setEvidenceRev] = useState(0);

  const { data, loading, error } = useResource(
    `/api/students/${id}/diagnosis`,
    evidenceRev,
  );
  const {
    data: evidence,
    loading: evLoading,
    error: evError,
  } = useResource(`/api/tpc/students/${id}/evidence`, evidenceRev);
  const { data: interviewReadiness } = useResource(
    `/api/tpc/students/${id}/interview-readiness`,
    evidenceRev,
  );

  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [verifyingId, setVerifyingId] = useState(null);
  const [reviewNote, setReviewNote] = useState("");
  const [complexityInput, setComplexityInput] = useState("");
  const [autoCheckingId, setAutoCheckingId] = useState(null);
  const [inspectionReports, setInspectionReports] = useState({});
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [actionErr, setActionErr] = useState(null);

  const handleDownloadDossier = async () => {
    setDownloadingPdf(true);
    setActionErr(null);
    try {
      const res = await api.get(`/api/tpc/students/${id}/export-pdf`, {
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const sName = data?.student?.name
        ? data.student.name.replace(/\s+/g, "_")
        : id;
      link.setAttribute("download", `PlaceIQ_Candidate_Dossier_${sName}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      let errMsg = "Failed to export student dossier PDF.";
      if (err.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const parsed = JSON.parse(text);
          if (parsed.detail) errMsg = `Failed to export PDF: ${parsed.detail}`;
        } catch {
          // keep fallback
        }
      }
      setActionErr(errMsg);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleAutoCheck = async (projectId, apply = false) => {
    setAutoCheckingId(projectId);
    setActionErr(null);
    try {
      const res = await api.post(
        `/api/tpc/students/${id}/projects/${projectId}/auto-check?apply=${apply}`,
      );
      setInspectionReports((prev) => ({
        ...prev,
        [projectId]: res.data.report,
      }));
      if (apply) {
        setEvidenceRev((r) => r + 1);
      }
    } catch (e) {
      setActionErr(e.response?.data?.detail || "Automated inspection failed");
    } finally {
      setAutoCheckingId(null);
    }
  };

  const handleVerifyProject = async (projectId, status) => {
    setActionErr(null);
    try {
      const payload = {
        status,
        note: reviewNote.trim() || undefined,
        complexity_score: complexityInput
          ? parseFloat(complexityInput)
          : undefined,
      };
      await api.put(
        `/api/tpc/students/${id}/projects/${projectId}/verification`,
        payload,
      );
      setVerifyingId(null);
      setReviewNote("");
      setComplexityInput("");
      setEvidenceRev((r) => r + 1);
    } catch (e) {
      setActionErr(
        e.response?.data?.detail || "Failed to update project verification",
      );
    }
  };

  const handleVerifyInternship = async (internshipId, status) => {
    setActionErr(null);
    try {
      const payload = {
        status,
        note: reviewNote.trim() || undefined,
      };
      await api.put(
        `/api/tpc/students/${id}/internships/${internshipId}/verification`,
        payload,
      );
      setVerifyingId(null);
      setReviewNote("");
      setEvidenceRev((r) => r + 1);
    } catch (e) {
      setActionErr(
        e.response?.data?.detail || "Failed to update internship verification",
      );
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <State loading={loading} error={error} />

      {data && (
        <>
          <PageTitle
            title={data.student.name}
            eyebrow="Candidate Diagnostic"
            subtitle={`${data.student.branch || "Branch unavailable"} · Batch ${data.student.batch || "unavailable"}`}
            action={
              <div className="flex flex-wrap items-center gap-2.5">
                {interviewReadiness && (
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={() => setShowInterviewModal(true)}
                  >
                    Interview Readiness ({Math.round(interviewReadiness.score)})
                  </Button>
                )}
                <Button
                  variant="primary"
                  size="md"
                  loading={downloadingPdf}
                  onClick={handleDownloadDossier}
                  leftIcon={
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
                    </svg>
                  }
                >
                  {downloadingPdf
                    ? "Generating PDF..."
                    : "Export Candidate Dossier (PDF)"}
                </Button>
              </div>
            }
          />

          {actionErr && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800"
            >
              {actionErr}
            </div>
          )}

          {/* Academic Snapshot */}
          <Card title="Student Profile">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
              {[
                ["CGPA", data.student.cgpa],
                ["10th %", data.student.marks_10 != null ? `${data.student.marks_10}%` : null],
                ["12th %", data.student.marks_12 != null ? `${data.student.marks_12}%` : null],
                ["Active backlogs", data.student.active_backlogs],
              ].map(([k, v]) => (
                <div key={k} className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3]">
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-stone-500">
                    {k}
                  </p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-[#1B4332] mt-1.5">
                    {v ?? "Unknown"}
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <TabSelector
            tabs={TABS}
            activeTab={activeTab}
            onChange={setActiveTab}
            layoutId="studentDetailTab"
            activeColor="bg-[#1B4332] text-[#FAF6F0]"
          />

          {/* TAB 1: READINESS & FUNNEL */}
          {activeTab === "readiness" && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                <Metric
                  label="Opportunity lockout"
                  value={
                    data.eligibility.lockout_index == null
                      ? "Unavailable"
                      : `${data.eligibility.lockout_index}%`
                  }
                  detail={
                    data.eligibility.is_complete
                      ? "Based on configured company-role opportunities"
                      : "Partial result: some criteria need verification"
                  }
                />
                <Metric
                  label="Eligible opportunities"
                  value={`${data.eligibility.eligible_companies} / ${data.eligibility.total_companies}`}
                />
                <Metric
                  label="Blocked opportunities"
                  value={data.eligibility.blocked_companies}
                  detail={`${data.eligibility.unknown_companies} unknown`}
                />
              </div>

              <div className="rounded-2xl bg-amber-50/85 border border-amber-200/90 p-4 text-xs sm:text-sm text-amber-900 leading-relaxed">
                {data.message}
              </div>

              <Card title="Company eligibility">
                <EligibilityTable companies={data.companies} />
              </Card>

              <Card title="Recruitment history">
                {data.funnel.history.length ? (
                  <div className="divide-y divide-[#EFE7DA]">
                    {data.funnel.history.map((r) => (
                      <div
                        key={r.id}
                        className="flex flex-wrap gap-3 items-center justify-between py-3.5 first:pt-0 last:pb-0"
                      >
                        <div>
                          <strong className="text-sm font-semibold text-stone-900">
                            {r.company_name} / {r.role_name}
                          </strong>
                          <p className="text-xs font-mono tabular-nums text-stone-500 mt-0.5">
                            {r.visit_date} · Round {r.round_order}: {r.round_name}
                          </p>
                        </div>
                        <Badge
                          variant={
                            r.status === "CLEARED"
                              ? "eligible"
                              : r.status === "ABSENT"
                                ? "neutral"
                                : "blocked"
                          }
                          size="sm"
                        >
                          {r.status.replaceAll("_", " ")}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    title="No recruitment round history"
                    description="Historical OA and interview rounds will appear here after importing round results."
                  />
                )}
              </Card>
            </div>
          )}

          {/* TAB 2: PROJECTS & VERIFICATION */}
          {activeTab === "evidence" && (
            <Card
              title="Evidence Verification (Projects & Internships)"
              subtitle="Verified evidence receives 1.0x weighting, unverified submissions carry 0.4x partial weighting, and rejected items are zeroed."
            >
              {evLoading && (
                <p className="text-xs text-stone-500">Loading student evidence...</p>
              )}
              {evError && (
                <p className="text-xs font-semibold text-rose-700">
                  Failed to load evidence: {evError}
                </p>
              )}

              {evidence && (
                <div className="space-y-6">
                  <div>
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-600 mb-3 flex items-center gap-2">
                      <span>Submitted Projects</span>
                      <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
                        {evidence.projects?.length || 0}
                      </Badge>
                    </h4>

                    {evidence.projects?.length ? (
                      <div className="space-y-4">
                        {evidence.projects.map((p) => {
                          const isSelected = verifyingId === p.id;
                          const vStatus =
                            p.verification_status ||
                            (p.verified ? "TPC_VERIFIED" : "UNVERIFIED");
                          const badgeVariant =
                            vStatus === "TPC_VERIFIED" || vStatus === "AUTO_VERIFIED"
                              ? "verified"
                              : vStatus === "REJECTED"
                                ? "rejected"
                                : "unverified";

                          return (
                            <div
                              key={p.id}
                              className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3] space-y-3"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-stone-900">
                                      {p.title}
                                    </p>
                                    <Badge variant="neutral" size="sm">
                                      {p.project_type?.replaceAll("_", " ")}
                                    </Badge>
                                    <Badge variant={badgeVariant} dot size="sm">
                                      {vStatus.replaceAll("_", " ")}
                                    </Badge>
                                  </div>
                                  {p.description && (
                                    <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                                      {p.description}
                                    </p>
                                  )}
                                </div>
                                {p.complexity_score != null && (
                                  <Badge
                                    variant="verified"
                                    size="md"
                                    className="font-mono tabular-nums"
                                  >
                                    Complexity: {Math.round(p.complexity_score)}/100
                                  </Badge>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-3 text-xs">
                                {p.github_url && (
                                  <a
                                    href={p.github_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#1B4332] hover:underline font-semibold"
                                  >
                                    Repository ↗
                                  </a>
                                )}
                                {p.live_url && (
                                  <a
                                    href={p.live_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-[#1B4332] hover:underline font-semibold"
                                  >
                                    Live Deployment ↗
                                  </a>
                                )}
                                <div className="flex flex-wrap gap-1">
                                  {(p.tech_stack || []).map((t) => (
                                    <Badge key={t} variant="neutral" size="sm">
                                      {t}
                                    </Badge>
                                  ))}
                                </div>
                              </div>

                              {(p.verified_by || p.verification_note) && (
                                <div className="pt-2 border-t border-[#E3D8C8] text-[11px] text-stone-500">
                                  {p.verified_by && (
                                    <span>
                                      Reviewed by:{" "}
                                      <strong className="text-stone-700">{p.verified_by}</strong>
                                    </span>
                                  )}
                                  {p.verification_note && (
                                    <span className="ml-2 italic">
                                      — &ldquo;{p.verification_note}&rdquo;
                                    </span>
                                  )}
                                </div>
                              )}

                              {inspectionReports[p.id] && (
                                <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#E7DFD3] text-xs space-y-2">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-stone-800">
                                      Automated Evidence Audit
                                    </span>
                                    <Badge
                                      variant={
                                        inspectionReports[p.id].verdict.startsWith("PASSED")
                                          ? "verified"
                                          : "rejected"
                                      }
                                      size="sm"
                                      className="font-mono"
                                    >
                                      {inspectionReports[p.id].verdict}
                                    </Badge>
                                  </div>
                                  <div className="grid sm:grid-cols-2 gap-2 text-[11px] font-mono tabular-nums">
                                    <div className="p-2.5 rounded-lg bg-[#FAF6F0] border border-[#EFE7DA]">
                                      <p className="font-sans font-semibold text-stone-700">
                                        Deployment Health
                                      </p>
                                      <p className="text-stone-600 mt-0.5">
                                        {inspectionReports[p.id].live_url_check?.is_live
                                          ? `HTTP ${inspectionReports[p.id].live_url_check.status_code} (${inspectionReports[p.id].live_url_check.response_time_ms}ms)`
                                          : inspectionReports[p.id].live_url_check?.reason}
                                      </p>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-[#FAF6F0] border border-[#EFE7DA]">
                                      <p className="font-sans font-semibold text-stone-700">
                                        GitHub Repository
                                      </p>
                                      <p className="text-stone-600 mt-0.5">
                                        {inspectionReports[p.id].github_check?.exists
                                          ? `${inspectionReports[p.id].github_check.primary_language || "Code"} (${inspectionReports[p.id].github_check.stars} stars)`
                                          : inspectionReports[p.id].github_check?.reason}
                                      </p>
                                    </div>
                                  </div>
                                  <p className="text-[11px] text-stone-600 italic">
                                    {inspectionReports[p.id].summary}
                                  </p>
                                </div>
                              )}

                              <div className="pt-2 flex flex-wrap items-center gap-2">
                                {isSelected ? (
                                  <div className="w-full space-y-2.5 pt-2 border-t border-[#E3D8C8]">
                                    <div className="grid sm:grid-cols-2 gap-2">
                                      <input
                                        type="text"
                                        placeholder="Verification note..."
                                        className={`${inputClass} py-2 text-xs`}
                                        value={reviewNote}
                                        onChange={(e) => setReviewNote(e.target.value)}
                                      />
                                      <input
                                        type="number"
                                        placeholder="Complexity score override (0-100)"
                                        className={`${inputClass} py-2 text-xs font-mono tabular-nums`}
                                        value={complexityInput}
                                        onChange={(e) =>
                                          setComplexityInput(e.target.value)
                                        }
                                      />
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyProject(p.id, "TPC_VERIFIED")
                                        }
                                      >
                                        Confirm TnP Verified (1.0x)
                                      </Button>
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyProject(p.id, "REJECTED")
                                        }
                                      >
                                        Reject (0.0x)
                                      </Button>
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyProject(p.id, "UNVERIFIED")
                                        }
                                      >
                                        Reset Unverified
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setVerifyingId(null);
                                          setReviewNote("");
                                          setComplexityInput("");
                                        }}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => {
                                        setVerifyingId(p.id);
                                        setReviewNote(p.verification_note || "");
                                        setComplexityInput(
                                          p.complexity_score != null
                                            ? String(p.complexity_score)
                                            : "",
                                        );
                                      }}
                                    >
                                      Review Status
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      loading={autoCheckingId === p.id}
                                      onClick={() => handleAutoCheck(p.id, false)}
                                    >
                                      {autoCheckingId === p.id
                                        ? "Auditing..."
                                        : "Auto-Inspect"}
                                    </Button>
                                    {vStatus !== "AUTO_VERIFIED" &&
                                      vStatus !== "TPC_VERIFIED" && (
                                        <Button
                                          variant="primary"
                                          size="sm"
                                          loading={autoCheckingId === p.id}
                                          onClick={() => handleAutoCheck(p.id, true)}
                                        >
                                          Auto-Verify
                                        </Button>
                                      )}
                                    {vStatus !== "TPC_VERIFIED" && (
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyProject(p.id, "TPC_VERIFIED")
                                        }
                                      >
                                        Quick Verify
                                      </Button>
                                    )}
                                    {vStatus !== "REJECTED" && (
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyProject(p.id, "REJECTED")
                                        }
                                      >
                                        Reject
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState
                        title="No projects submitted yet"
                        description="This candidate has not logged any portfolio projects."
                      />
                    )}
                  </div>

                  {/* Internships Review */}
                  <div className="pt-5 border-t border-[#EFE7DA]">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-600 mb-3 flex items-center gap-2">
                      <span>Submitted Internships</span>
                      <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
                        {evidence.internships?.length || 0}
                      </Badge>
                    </h4>

                    {evidence.internships?.length ? (
                      <div className="space-y-4">
                        {evidence.internships.map((i) => {
                          const isSelected = verifyingId === i.id;
                          const vStatus = i.verification_status || "UNVERIFIED";
                          return (
                            <div
                              key={i.id}
                              className="p-4 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3] space-y-3"
                            >
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    <p className="text-sm font-semibold text-stone-900">
                                      {i.company_name}
                                    </p>
                                    <span className="text-xs text-stone-600 font-medium">
                                      · {i.role}
                                    </span>
                                    <Badge
                                      variant={
                                        vStatus === "VERIFIED"
                                          ? "verified"
                                          : vStatus === "REJECTED"
                                            ? "rejected"
                                            : "unverified"
                                      }
                                      dot
                                      size="sm"
                                    >
                                      {vStatus}
                                    </Badge>
                                  </div>
                                  <p className="text-xs font-mono tabular-nums text-stone-500 mt-1">
                                    Duration:{" "}
                                    {i.duration_months
                                      ? `${i.duration_months} months`
                                      : "Not specified"}
                                    {i.start_date &&
                                      ` (${i.start_date} to ${i.end_date || "Present"})`}
                                  </p>
                                  {i.description && (
                                    <p className="text-xs text-stone-600 mt-1.5 leading-relaxed">
                                      {i.description}
                                    </p>
                                  )}
                                </div>
                              </div>

                              <div className="flex flex-wrap gap-1">
                                {(i.tech_stack || []).map((t) => (
                                  <Badge key={t} variant="neutral" size="sm">
                                    {t}
                                  </Badge>
                                ))}
                              </div>

                              {(i.verified_by || i.verification_note) && (
                                <div className="pt-2 border-t border-[#E3D8C8] text-[11px] text-stone-500">
                                  {i.verified_by && (
                                    <span>
                                      Reviewed by:{" "}
                                      <strong className="text-stone-700">{i.verified_by}</strong>
                                    </span>
                                  )}
                                  {i.verification_note && (
                                    <span className="ml-2 italic">
                                      — &ldquo;{i.verification_note}&rdquo;
                                    </span>
                                  )}
                                </div>
                              )}

                              <div className="pt-2 flex flex-wrap items-center gap-2">
                                {isSelected ? (
                                  <div className="w-full space-y-2.5 pt-2 border-t border-[#E3D8C8]">
                                    <input
                                      type="text"
                                      placeholder="Verification note (offer letter / certificate verified)"
                                      className={`${inputClass} py-2 text-xs`}
                                      value={reviewNote}
                                      onChange={(e) => setReviewNote(e.target.value)}
                                    />
                                    <div className="flex flex-wrap items-center gap-2">
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyInternship(i.id, "VERIFIED")
                                        }
                                      >
                                        Confirm Verified (1.0x)
                                      </Button>
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyInternship(i.id, "REJECTED")
                                        }
                                      >
                                        Reject (0.0x)
                                      </Button>
                                      <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyInternship(i.id, "UNVERIFIED")
                                        }
                                      >
                                        Reset Unverified
                                      </Button>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => {
                                          setVerifyingId(null);
                                          setReviewNote("");
                                        }}
                                      >
                                        Cancel
                                      </Button>
                                    </div>
                                  </div>
                                ) : (
                                  <>
                                    <Button
                                      variant="secondary"
                                      size="sm"
                                      onClick={() => {
                                        setVerifyingId(i.id);
                                        setReviewNote(i.verification_note || "");
                                      }}
                                    >
                                      Review Status
                                    </Button>
                                    {vStatus !== "VERIFIED" && (
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyInternship(i.id, "VERIFIED")
                                        }
                                      >
                                        Quick Verify
                                      </Button>
                                    )}
                                    {vStatus !== "REJECTED" && (
                                      <Button
                                        variant="destructive"
                                        size="sm"
                                        onClick={() =>
                                          handleVerifyInternship(i.id, "REJECTED")
                                        }
                                      >
                                        Reject
                                      </Button>
                                    )}
                                  </>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <EmptyState
                        title="No internships logged yet"
                        description="Student-submitted internships will appear here for coordinator review."
                      />
                    )}
                  </div>
                </div>
              )}
            </Card>
          )}

          {/* TAB 3: ML & SHAP */}
          {activeTab === "ml" && (
            <div className="space-y-6">
              <div className="grid md:grid-cols-3 gap-4">
                <Card title="Gate 2 · OA Clearance">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    {data.funnel.oa_readiness.status && (
                      <Badge
                        variant={
                          data.funnel.oa_readiness.status === "DEMO_MODEL"
                            ? "demo"
                            : data.funnel.oa_readiness.status === "MODEL"
                              ? "verified"
                              : "neutral"
                        }
                        dot
                        size="sm"
                      >
                        {data.funnel.oa_readiness.status}
                      </Badge>
                    )}
                    {data.funnel.oa_readiness.model_name && (
                      <span className="text-[11px] font-mono text-stone-500">
                        {data.funnel.oa_readiness.model_name}
                      </span>
                    )}
                  </div>
                  {data.funnel.oa_readiness.score != null && (
                    <p className="text-3xl font-bold font-mono tabular-nums text-[#1B4332] mb-1.5">
                      {data.funnel.oa_readiness.score}%
                    </p>
                  )}
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {data.funnel.oa_readiness.message}
                  </p>
                </Card>

                <Card title="Technical Readiness">
                  <p className="text-3xl font-bold font-mono tabular-nums text-[#1B4332]">
                    {data.technical_readiness.score != null
                      ? `${data.technical_readiness.score}/100`
                      : "Unavailable"}
                  </p>
                  <p className="text-xs text-stone-600 mt-2 font-mono tabular-nums">
                    {data.technical_readiness.status} · coverage{" "}
                    {data.technical_readiness.evidence_coverage}%
                  </p>
                </Card>

                <Card title="Service / Product Tracks">
                  <div className="space-y-2 text-xs font-mono tabular-nums">
                    <div className="flex justify-between">
                      <span className="font-sans text-stone-600">Service Track</span>
                      <span className="font-bold text-stone-900">
                        {data.tracks.service.score ?? "N/A"} / 100
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="font-sans text-stone-600">Product Track</span>
                      <span className="font-bold text-stone-900">
                        {data.tracks.product.score ?? "N/A"} / 100
                      </span>
                    </div>
                  </div>
                  <p className="text-[11px] text-stone-500 mt-3 pt-2.5 border-t border-[#EFE7DA]">
                    Heuristic track readiness; Gate 1 eligibility remains deterministic policy.
                  </p>
                </Card>
              </div>

              {["MODEL", "DEMO_MODEL"].includes(data.oa_readiness.status) && (
                <OAModelExplanation oaReadiness={data.oa_readiness} />
              )}

              {interviewReadiness && (
                <Card
                  title="Gate 3 · Interview Readiness Heuristic"
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowInterviewModal(true)}
                    >
                      Expand Rubric Modal
                    </Button>
                  }
                >
                  <p className="text-xs sm:text-sm text-stone-600">
                    Band:{" "}
                    <strong className="text-stone-900">{interviewReadiness.band}</strong>{" "}
                    · Score:{" "}
                    <span className="font-mono tabular-nums font-bold text-[#1B4332]">
                      {Math.round(interviewReadiness.score)}/100
                    </span>{" "}
                    (Coverage: {interviewReadiness.coverage_pct}%)
                  </p>
                </Card>
              )}
            </div>
          )}

          {/* TAB 4: ACTION PLANS */}
          {activeTab === "actions" && (
            <Card
              title="Recommended Policy Actions"
              action={
                <Link to="/interventions">
                  <Button variant="primary" size="sm">
                    Schedule Action Plan →
                  </Button>
                </Link>
              }
            >
              {data.recommendations.length ? (
                <div className="divide-y divide-[#EFE7DA]">
                  {data.recommendations.map((a) => (
                    <div
                      key={a.factor}
                      className="py-4 first:pt-0 last:pb-0 space-y-1.5"
                    >
                      <Badge
                        variant={
                          String(a.priority).toUpperCase() === "HIGH"
                            ? "blocked"
                            : "warning"
                        }
                        dot
                        size="sm"
                      >
                        {a.priority} priority
                      </Badge>
                      <p className="text-sm text-stone-700 leading-relaxed">
                        {a.message}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No policy-specific blockers identified"
                  description="All academic eligibility rules are clear. Assign interview or coding action plans in Interventions if needed."
                />
              )}
            </Card>
          )}

          {showInterviewModal &&
            interviewReadiness &&
            createPortal(
              <div
                data-lenis-prevent
                onClick={() => setShowInterviewModal(false)}
                className="fixed inset-0 z-[100] bg-stone-950/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="max-w-4xl w-full my-auto"
                >
                  <InterviewReadinessModal
                    readiness={interviewReadiness}
                    onClose={() => setShowInterviewModal(false)}
                  />
                </div>
              </div>,
              document.body,
            )}
        </>
      )}
    </div>
  );
}
