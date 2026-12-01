/**
 * RadarSkillChart.jsx — Hope Rise Editorial Radar / Spider Skill Web Chart
 *
 * Visualizes student multidimensional skill readiness across 6 placement axes:
 * 1. Competitive Coding (LeetCode, Codeforces, CodeChef)
 * 2. Core CS (DSA, DBMS, OS, Networks, OOP)
 * 3. Project Depth (Full-stack complexity, deployed live URLs)
 * 4. Git & Repos (Engineering practice, language diversity, stars)
 * 5. OA & Aptitude (Recruitment round history & reasoning)
 * 6. Academics (CGPA & eligibility benchmark)
 */
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function RadarSkillChart({
  skills = [],
  title = "Your Skill Map",
  subtitle = "See how your coding, core CS, projects, tests, and academics balance out.",
}) {
  const [hoveredAxis, setHoveredAxis] = useState(null);

  // Default axes if skills array is empty or lacks items
  const defaultAxes = [
    { axis: "DSA / Competitive Coding", score: null, available: false, label: "Not assessed", fullMark: 100, source: "LeetCode / Codeforces / CodeChef" },
    { axis: "CS Fundamentals", score: null, available: false, label: "Not assessed", fullMark: 100, source: "Institutional skill assessments (DSA, DBMS, OS, Networks, OOP)" },
    { axis: "Project Depth", score: null, available: false, label: "Not assessed", fullMark: 100, source: "Full-stack apps, architecture & deployments" },
    { axis: "Engineering Evidence", score: null, available: false, label: "Not assessed", fullMark: 100, source: "GitHub repositories, languages & verified activity" },
    { axis: "Assessment Performance", score: null, available: false, label: "Not assessed", fullMark: 100, source: "Recruitment OA clearance & mock assessments" },
    { axis: "Academic Foundation", score: null, available: false, label: "Not assessed", fullMark: 100, source: "CGPA & institutional academic benchmarks" },
  ];

  const axes = skills.length >= 3 ? skills : defaultAxes;
  const numAxes = axes.length;

  // Geometry configuration
  const size = 420;
  const cx = size / 2;
  const cy = size / 2;
  const maxR = 122;
  const gridLevels = [0.2, 0.4, 0.6, 0.8, 1.0];

  // Helper to compute (x, y) for a given axis index and normalized value (0.0 to 1.0)
  const getPoint = (index, value = 1.0) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / numAxes;
    const r = maxR * Math.max(0.05, Math.min(1.0, value));
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  // Label coordinates (positioned slightly beyond 100% radius)
  const getLabelPoint = (index) => {
    const angle = -Math.PI / 2 + (index * 2 * Math.PI) / numAxes;
    const r = maxR + 24;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      angle,
    };
  };

  // Generate SVG polygon points string for a given concentric level
  const getGridPolygonPoints = (level) => {
    return Array.from({ length: numAxes })
      .map((_, i) => {
        const { x, y } = getPoint(i, level);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  };

  // Available axes strictly filtering out unassessed / missing data (score != null & available !== false)
  const availableAxes = axes.filter((a) => a.available !== false && a.score != null);

  // Student skill data polygon points:
  // Missing data is NOT plotted as 0. If at least 3 axes are assessed, connect only assessed points.
  const dataPolygonPoints =
    availableAxes.length >= 3
      ? availableAxes
          .map((axis) => {
            const i = axes.findIndex((a) => a.axis === axis.axis);
            const normalized = (axis.score || 0) / (axis.fullMark || 100);
            const { x, y } = getPoint(i, normalized);
            return `${x.toFixed(1)},${y.toFixed(1)}`;
          })
          .join(" ")
      : null;

  // Summary computations only from verified/assessed dimensions
  const availableScores = availableAxes.map((a) => a.score);
  const avgScore =
    availableScores.length > 0
      ? Math.round(availableScores.reduce((a, b) => a + b, 0) / availableScores.length)
      : null;
  const topSkill =
    availableAxes.length > 0
      ? [...availableAxes].sort((a, b) => (b.score || 0) - (a.score || 0))[0]
      : null;
  const growthArea =
    availableAxes.length > 0
      ? [...availableAxes].sort((a, b) => (a.score || 0) - (b.score || 0))[0]
      : null;

  return (
    <div className="rounded-[24px] bg-[#FFFDF9] p-5 sm:p-6 border border-[#E7DFD3]/90 shadow-[0_4px_20px_-4px_rgba(28,25,23,0.07),0_2px_6px_-1px_rgba(28,25,23,0.03)] space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#EFE7DA] pb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="w-2 h-2 rounded-full bg-emerald-600 animate-pulse" />
            <h3 className="font-semibold text-base sm:text-lg text-stone-900 tracking-tight">
              {title}
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[#E7F0EA] text-[#143325] text-[10px] font-semibold uppercase tracking-wider border border-[#BBD4C3]">
              Interactive
            </span>
          </div>
          <p className="text-xs text-stone-500 mt-1 max-w-xl leading-relaxed">{subtitle}</p>
        </div>

        {/* Global Average Pill & Evidence Count */}
        <div className="flex items-center gap-3 bg-[#FAF6F0] px-4 py-2 rounded-2xl border border-[#E7DFD3] self-start sm:self-auto">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              Average Score
            </p>
            <p className="text-lg font-mono tabular-nums font-bold text-[#1B4332] leading-tight">
              {avgScore != null ? (
                <>
                  {avgScore}
                  <span className="text-xs text-stone-400 font-normal"> / 100</span>
                </>
              ) : (
                <span className="text-sm text-stone-400 font-semibold">Needs Data</span>
              )}
            </p>
            <p className="text-[10px] font-mono tabular-nums text-stone-500 font-medium">
              {availableAxes.length} of {numAxes} areas connected
            </p>
          </div>
        </div>
      </div>

      {/* Main Radar SVG + Interactive Details */}
      <div className="flex flex-col gap-6">
        {/* SVG Spider Chart */}
        <div className="flex justify-center relative select-none px-1">
          <svg
            viewBox="-95 -10 610 440"
            className="w-full max-w-[520px] h-auto"
          >
            <defs>
              {/* Radial gradient fill for the polygon */}
              <radialGradient id="spiderWebGradient" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#10B981" stopOpacity="0.45" />
                <stop offset="70%" stopColor="#10B981" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#059669" stopOpacity="0.10" />
              </radialGradient>
              {/* Subtle drop shadow for vertices */}
              <filter id="nodeGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feDropShadow dx="0" dy="1" stdDeviation="2" floodColor="#059669" floodOpacity="0.3" />
              </filter>
            </defs>

            {/* 1. Concentric Web Polygons */}
            {gridLevels.map((level, idx) => (
              <polygon
                key={level}
                points={getGridPolygonPoints(level)}
                fill="none"
                stroke="#E7E5E4"
                strokeWidth={idx === gridLevels.length - 1 ? "1.5" : "1"}
                strokeDasharray={idx === gridLevels.length - 1 ? undefined : "3 3"}
              />
            ))}

            {/* Level percentage markers along top axis */}
            {gridLevels.map((level) => {
              const pt = getPoint(0, level);
              return (
                <text
                  key={level}
                  x={pt.x + 6}
                  y={pt.y + 3}
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="600"
                  fill="#A8A29E"
                >
                  {Math.round(level * 100)}%
                </text>
              );
            })}

            {/* 2. Radiating Spokes from Center to 100% Perimeter */}
            {axes.map((axis, i) => {
              const outer = getPoint(i, 1.0);
              const isHovered = hoveredAxis === i;
              const isAvailable = axis.available !== false && axis.score != null;
              return (
                <line
                  key={i}
                  x1={cx}
                  y1={cy}
                  x2={outer.x}
                  y2={outer.y}
                  stroke={isHovered ? (isAvailable ? "#1B4332" : "#D97706") : isAvailable ? "#E7DFD3" : "#D6CFC2"}
                  strokeWidth={isHovered ? "2" : "1"}
                  strokeDasharray={isAvailable ? undefined : "3 3"}
                  className="transition-colors duration-200"
                />
              );
            })}

            {/* 3. Student Data Polygon with Smooth Framer Motion (Only if >= 3 assessed) */}
            {dataPolygonPoints ? (
              <motion.polygon
                initial={{ scale: 0, opacity: 0, originX: `${cx}px`, originY: `${cy}px` }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.6, ease: "easeOut" }}
                points={dataPolygonPoints}
                fill="url(#spiderWebGradient)"
                stroke="#059669"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
            ) : (
              /* Awaiting data placeholder in center */
              <g>
                <circle
                  cx={cx}
                  cy={cy}
                  r={36}
                  fill="#FAF6F0"
                  stroke="#E7E5E4"
                  strokeDasharray="4 4"
                />
                <text
                  x={cx}
                  y={cy - 4}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="bold"
                  fill="#A8A29E"
                >
                  Partial Web
                </text>
                <text
                  x={cx}
                  y={cy + 10}
                  textAnchor="middle"
                  fontSize="8"
                  fontFamily="monospace"
                  fill="#78716C"
                >
                  {availableAxes.length}/6 assessed
                </text>
              </g>
            )}

            {/* 4. Interactive Vertex Nodes & Hover Circles */}
            {axes.map((axis, i) => {
              const isAvailable = axis.available !== false && axis.score != null;
              const normalized = isAvailable ? (axis.score || 0) / (axis.fullMark || 100) : 0.45;
              const pt = getPoint(i, normalized);
              const isHovered = hoveredAxis === i;

              if (!isAvailable) {
                // Distinguishable ghost node for unassessed/missing dimension — NOT 0
                return (
                  <g
                    key={axis.axis}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredAxis(i)}
                    onMouseLeave={() => setHoveredAxis(null)}
                  >
                    {isHovered && (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r="10"
                        fill="#F59E0B"
                        fillOpacity="0.2"
                        className="animate-ping"
                      />
                    )}
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="4.5"
                      fill="#FAF6F0"
                      stroke={isHovered ? "#D97706" : "#C7BEB0"}
                      strokeWidth="1.5"
                      strokeDasharray="2 2"
                      className="transition-all duration-150"
                    />
                    <text
                      x={pt.x}
                      y={pt.y + 2.5}
                      textAnchor="middle"
                      fontSize="6.5"
                      fontFamily="monospace"
                      fontWeight="bold"
                      fill="#78716C"
                    >
                      —
                    </text>
                  </g>
                );
              }

              // Normal node for assessed dimension
              return (
                <g
                  key={axis.axis}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredAxis(i)}
                  onMouseLeave={() => setHoveredAxis(null)}
                >
                  {isHovered && (
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r="12"
                      fill="#10B981"
                      fillOpacity="0.25"
                      className="animate-ping"
                    />
                  )}
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? "6" : "4.5"}
                    fill="#FFFFFF"
                    stroke={isHovered ? "#047857" : "#10B981"}
                    strokeWidth={isHovered ? "3" : "2"}
                    filter="url(#nodeGlow)"
                    className="transition-all duration-150"
                  />
                </g>
              );
            })}

            {/* 5. Axis Labels around the Perimeter */}
            {axes.map((axis, i) => {
              const pos = getLabelPoint(i);
              const isHovered = hoveredAxis === i;
              const isAvailable = axis.available !== false && axis.score != null;

              // Text anchor calculation based on angle
              let textAnchor = "middle";
              let dy = "0.35em";
              if (Math.abs(pos.x - cx) > 15) {
                textAnchor = pos.x > cx ? "start" : "end";
              } else {
                dy = pos.y > cy ? "1em" : "-0.5em";
              }

              return (
                <g
                  key={axis.axis}
                  className="cursor-pointer select-none"
                  onMouseEnter={() => setHoveredAxis(i)}
                  onMouseLeave={() => setHoveredAxis(null)}
                >
                  <text
                    x={pos.x}
                    y={pos.y}
                    textAnchor={textAnchor}
                    dy={dy}
                    className={`text-[11px] font-bold tracking-tight transition-colors ${
                      isHovered
                        ? isAvailable
                          ? "fill-emerald-800 font-extrabold"
                          : "fill-amber-800 font-extrabold"
                        : isAvailable
                        ? "fill-stone-700"
                        : "fill-stone-400"
                    }`}
                  >
                    {axis.axis}
                  </text>
                  <text
                    x={pos.x}
                    y={pos.y + 13}
                    textAnchor={textAnchor}
                    dy={dy}
                    className={`text-[10px] font-mono font-bold ${
                      isAvailable ? "fill-emerald-600" : "fill-stone-400 italic text-[9px]"
                    }`}
                  >
                    {isAvailable ? `${Math.round(axis.score)}/100` : (axis.label || "Not assessed")}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Diagnostic Panel & Axis Explorer */}
        <div className="space-y-4">
          {/* Active Highlight or Summary Card */}
          <div className="bg-[#FAF6F0] p-5 rounded-2xl border border-stone-200/90 relative overflow-hidden">
            <AnimatePresence mode="wait">
              {hoveredAxis !== null ? (
                <motion.div
                  key={hoveredAxis}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15 }}
                  className="space-y-2"
                >
                  {axes[hoveredAxis].available !== false && axes[hoveredAxis].score != null ? (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                          Skill Detail
                        </span>
                        <span className="font-mono text-xs font-bold text-stone-500">
                          Area #{hoveredAxis + 1}
                        </span>
                      </div>
                      <h4 className="text-base font-extrabold text-stone-900">
                        {axes[hoveredAxis].axis}
                      </h4>
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black font-mono text-emerald-600">
                          {Math.round(axes[hoveredAxis].score)}
                        </span>
                        <span className="text-xs font-bold text-stone-400 uppercase">
                          / 100 score
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        {axes[hoveredAxis].source || "Based on your synced records."}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-200">
                          Not Connected Yet
                        </span>
                        <span className="font-mono text-xs font-bold text-stone-400">
                          Area #{hoveredAxis + 1}
                        </span>
                      </div>
                      <h4 className="text-base font-extrabold text-stone-900">
                        {axes[hoveredAxis].axis}
                      </h4>
                      <div className="flex items-baseline gap-2">
                        <span className="text-2xl font-black font-mono text-stone-400">
                          —
                        </span>
                        <span className="text-xs font-bold text-amber-700">
                          Not connected yet — add your handle in Profile
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 leading-relaxed">
                        {axes[hoveredAxis].source || "Connect your coding handle or project in Profile to score this area."}
                      </p>
                    </>
                  )}
                </motion.div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-widest text-stone-500 bg-stone-200/60 px-2 py-0.5 rounded-full">
                      Skill Summary
                    </span>
                    <span className="text-[10px] text-stone-400 font-bold uppercase">
                      Hover or tap to inspect
                    </span>
                  </div>
                  <h4 className="text-base font-extrabold text-stone-900">
                    How Your Skills Balance
                  </h4>
                  <p className="text-xs text-stone-600 leading-relaxed">
                    Hover over any point on the chart to see where the score comes from.
                    Unconnected platforms are never counted as zero.
                  </p>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Quick Stat Pill Grid */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#E7DFD3] min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                ★ Top Strength
              </p>
              <p className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 leading-snug">
                {topSkill?.axis || "—"}
              </p>
              <p className="text-xs font-mono tabular-nums font-bold text-[#1B4332] mt-1">
                {topSkill?.score != null ? `${Math.round(topSkill.score)}/100` : "Awaiting data"}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFFDF9] border border-[#E7DFD3] min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700">
                ▲ Room to Grow
              </p>
              <p className="text-xs sm:text-sm font-semibold text-stone-900 mt-1 leading-snug">
                {growthArea?.axis || "—"}
              </p>
              <p className="text-xs font-mono tabular-nums font-bold text-amber-700 mt-1">
                {growthArea?.score != null ? `${Math.round(growthArea.score)}/100` : "Awaiting data"}
              </p>
            </div>
          </div>

          {/* Mini Axis List */}
          <div className="grid sm:grid-cols-2 gap-2 pt-1">
            {axes.map((a, i) => {
              const isAvailable = a.available !== false && a.score != null;
              return (
                <button
                  key={a.axis}
                  onClick={() => setHoveredAxis(hoveredAxis === i ? null : i)}
                  onMouseEnter={() => setHoveredAxis(i)}
                  onMouseLeave={() => setHoveredAxis(null)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-all ${
                    hoveredAxis === i
                      ? isAvailable
                        ? "bg-emerald-50 border border-emerald-200 text-emerald-900"
                        : "bg-amber-50 border border-amber-200 text-amber-900"
                      : "hover:bg-stone-50 border border-transparent text-stone-700"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        !isAvailable
                          ? "bg-stone-300"
                          : (a.score || 0) >= 70
                          ? "bg-emerald-500"
                          : (a.score || 0) >= 40
                          ? "bg-amber-500"
                          : "bg-rose-400"
                      }`}
                    />
                    <span className="text-xs font-bold">{a.axis}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-16 bg-stone-100 rounded-full h-1.5 overflow-hidden">
                      {isAvailable ? (
                        <div
                          className="bg-emerald-500 h-full rounded-full transition-all duration-300"
                          style={{ width: `${Math.min(100, a.score || 0)}%` }}
                        />
                      ) : (
                        <div className="w-full h-full bg-stone-200/50" />
                      )}
                    </div>
                    <span
                      className={`text-xs font-mono font-bold w-12 text-right ${
                        isAvailable ? "text-stone-800" : "text-stone-400 italic text-[10px]"
                      }`}
                    >
                      {isAvailable ? Math.round(a.score) : "—"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
          {/* Legend Note for Missing / Unsynced Axes */}
          <div className="pt-3 mt-2 border-t border-[#EFE7DA] flex flex-wrap items-center gap-4 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
              Connected skill
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-dashed border-stone-400 bg-[#FAF6F0]" />
              Dashed = not connected yet (add handle in Profile; never counted as 0)
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
