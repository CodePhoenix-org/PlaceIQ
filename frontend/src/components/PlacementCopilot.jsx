import { useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../context/AuthContext";

export default function PlacementCopilot() {
  const { user, profile } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();

  if (!user || pathname.endsWith("/copilot")) return null;

  const isStudent = (profile?.role || "STUDENT") === "STUDENT";
  const target = isStudent ? "/student/copilot" : "/copilot";
  const botName = isStudent ? "Buddy" : "Campus Guide";

  return (
    <div className="fixed bottom-5 right-5 z-40">
      <motion.button
        whileHover={prefersReducedMotion ? undefined : { scale: 1.03, y: -2 }}
        whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
        onClick={() => navigate(target)}
        className="flex items-center gap-2.5 pl-2.5 pr-4 py-2 bg-stone-900 text-white rounded-full shadow-2xl border border-stone-800 hover:bg-[#1B4332] transition-colors group cursor-pointer"
        title={`Open ${botName}`}
      >
        <img
          src="/placeiq-logo.jpg"
          alt={botName}
          className="w-6 h-6 rounded-full object-cover border border-white/20 shrink-0"
        />
        <span className="text-xs font-semibold tracking-tight">{botName}</span>
        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
      </motion.button>
    </div>
  );
}
