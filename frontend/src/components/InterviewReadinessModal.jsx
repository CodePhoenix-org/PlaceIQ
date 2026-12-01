import { motion, useReducedMotion } from "framer-motion";
import { Badge, Button, Card } from "./ui";
import { SNAPPY_SPRING, getMotionTransition } from "./motion";

export default function InterviewReadinessModal({ readiness, onClose }) {
  const prefersReducedMotion = useReducedMotion();
  if (!readiness) return null;

  const {
    score = 0,
    band = "MODERATE",
    band_message = "",
    coverage_pct = 0,
    layer_breakdown = {},
    factor_contributions = [],
    gaps = [],
    recommendations = [],
    interpretation = "",
    disclaimer = "",
  } = readiness;

  const bandMeta =
    band === "STRONG" || band === "HIGH"
      ? { badge: "verified", panel: "bg-[#E7F0EA]/70 border-[#BBD4C3]", text: "text-[#143325]" }
      : band === "MODERATE"
        ? { badge: "warning", panel: "bg-amber-50/80 border-amber-200/90", text: "text-amber-900" }
        : { badge: "blocked", panel: "bg-rose-50/80 border-rose-200/90", text: "text-rose-900" };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={getMotionTransition(prefersReducedMotion, SNAPPY_SPRING)}
    >
      <Card
        data-lenis-prevent
        className="max-h-[85vh] overflow-y-auto space-y-6 overscroll-contain"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EFE7DA]">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={bandMeta.badge} dot size="md">
                {band} BAND
              </Badge>
              <Badge variant="neutral" size="sm" className="font-mono tabular-nums">
                Data connected: {coverage_pct}%
              </Badge>
            </div>
            <h3 className="text-xl font-bold tracking-tight text-stone-900">
              3. Interview Readiness Breakdown
            </h3>
            <p className="text-xs text-stone-500">
              How your projects, coding practice, and core CS skills add up for interviews
            </p>
          </div>

          <div className="flex items-center gap-4">
            <div className="text-right">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#1B4332]">
                {Math.round(score)}
              </span>
              <span className="text-xs font-mono text-stone-400"> / 100</span>
            </div>
            {onClose && (
              <Button variant="ghost" size="sm" onClick={onClose}>
                Close ✕
              </Button>
            )}
          </div>
        </div>

        {(interpretation || band_message) && (
          <div className={`p-4 rounded-xl border text-xs sm:text-sm leading-relaxed ${bandMeta.panel} ${bandMeta.text}`}>
            {interpretation || band_message}
          </div>
        )}

        {Object.keys(layer_breakdown).length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Evidence Layer Breakdown
            </h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Object.entries(layer_breakdown).map(([key, layer]) => (
                <div
                  key={key}
                  className="p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#E7DFD3] space-y-1.5 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-stone-800 capitalize">
                      {key.replaceAll("_", " ")}
                    </span>
                    <span className="text-xs font-mono tabular-nums font-extrabold text-[#1B4332]">
                      {layer?.score != null ? `${Math.round(layer.score)}/100` : "—"}
                    </span>
                  </div>
                  {layer?.weight != null && (
                    <p className="text-[11px] font-mono tabular-nums text-stone-500">
                      Weight: {Math.round(layer.weight * 100)}%
                    </p>
                  )}
                  {layer?.note && (
                    <p className="text-[11px] text-stone-600 leading-relaxed">{layer.note}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {factor_contributions.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Factor Contributions
            </h4>
            <div className="grid sm:grid-cols-2 gap-3">
              {factor_contributions.map((fc, idx) => {
                const isPositive = (fc.contribution || 0) >= 0;
                return (
                  <div
                    key={fc.factor || idx}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#E7DFD3] text-xs shadow-2xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-stone-900 block truncate">
                        {fc.label || fc.factor}
                      </span>
                      {fc.detail && (
                        <span className="text-[11px] text-stone-500 block mt-0.5 truncate">
                          {fc.detail}
                        </span>
                      )}
                    </div>
                    <Badge
                      variant={isPositive ? "eligible" : "warning"}
                      size="sm"
                      className="font-mono tabular-nums"
                    >
                      {isPositive ? "+" : ""}
                      {Number(fc.contribution || 0).toFixed(1)} pts
                    </Badge>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {gaps.length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-800">
              Identified Gaps ({gaps.length})
            </h4>
            <div className="space-y-2">
              {gaps.map((gap, idx) => {
                if (typeof gap === "string") {
                  return (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900"
                    >
                      {gap}
                    </div>
                  );
                }
                const label = gap.label || gap.title || gap.message || (gap.factor ? gap.factor.replaceAll("_", " ") : `Gap ${idx + 1}`);
                return (
                  <div
                    key={gap.factor || idx}
                    className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="font-semibold capitalize">{label}</span>
                    {gap.current != null && gap.target != null ? (
                      <span className="font-mono tabular-nums text-[11px] font-semibold text-amber-800 bg-amber-100/80 px-2.5 py-0.5 rounded-lg">
                        Current {Math.round(gap.current)} · Target {Math.round(gap.target)}
                      </span>
                    ) : gap.message ? (
                      <span className="text-[11px] text-amber-800">{gap.message}</span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {recommendations.length > 0 && (
          <div className="space-y-2.5">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Recommended Interview Preparation
            </h4>
            <div className="space-y-2">
              {recommendations.map((rec, idx) => (
                <div
                  key={rec.factor || idx}
                  className="p-3.5 rounded-xl bg-[#FAF6F0] border border-[#E7DFD3] text-xs text-stone-700 leading-relaxed"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-stone-900">
                      {rec.title || rec.action || rec.area || `Step ${idx + 1}`}
                    </strong>
                    {rec.timeline && (
                      <span className="text-[10px] font-mono font-semibold text-stone-500 bg-white px-2 py-0.5 rounded-md border border-[#E7DFD3]">
                        {rec.timeline}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-stone-600">
                    {rec.detail || rec.description || rec.message || rec.action}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {disclaimer && (
          <p className="text-[11px] text-stone-400 italic pt-3 border-t border-[#EFE7DA]">
            {disclaimer}
          </p>
        )}
      </Card>
    </motion.div>
  );
}
