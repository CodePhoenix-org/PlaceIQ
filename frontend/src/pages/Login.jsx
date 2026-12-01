import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { useAuth } from "../context/AuthContext";
import { Button, BrandLogo } from "../components/ui";
import { SMOOTH_SPRING, getMotionTransition } from "../components/motion";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const { error: err } = await signIn(email.trim().toLowerCase(), password);
    if (err) {
      setError(err.message);
      setLoading(false);
    } else {
      navigate("/dashboard", { replace: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF6F0] text-stone-900 flex flex-col justify-between p-4 sm:p-6 md:p-12">
      {/* Top Bar */}
      <div className="max-w-7xl w-full mx-auto flex items-center justify-between gap-3">
        <Link to="/" className="shrink-0">
          <BrandLogo size="sm" />
        </Link>
        <Link
          to="/dashboard"
          className="px-4 sm:px-5 py-2 sm:py-2.5 rounded-full border border-stone-300 bg-white/60 hover:bg-white hover:border-stone-900 text-stone-800 text-[11px] sm:text-xs font-bold uppercase tracking-widest flex items-center gap-2 active:scale-[0.98] transition-all"
        >
          <span className="hidden xs:inline sm:inline">Placement Dashboard</span>
          <span className="sm:hidden">Dashboard</span>
          <div className="w-5 h-5 rounded-full border border-stone-400 flex items-center justify-center text-[10px]">
            ↗
          </div>
        </Link>
      </div>

      {/* Main Login Card */}
      <motion.div
        className="max-w-md w-full mx-auto bg-[#FFFDF9] rounded-[28px] sm:rounded-[32px] p-6 sm:p-8 md:p-11 border border-[#E7DFD3]/90 shadow-[0_14px_34px_-12px_rgba(28,25,23,0.10),0_4px_12px_rgba(28,25,23,0.04)] my-8 sm:my-12"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={getMotionTransition(useReducedMotion(), SMOOTH_SPRING)}
      >
        <div className="text-center mb-8">
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Sign In to BPIT PlaceIQ
          </h1>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-2">
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="Enter your email"
              className="w-full px-5 py-3.5 rounded-2xl bg-[#FAF6F0] border border-stone-200 text-stone-900 text-xs font-bold outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-stone-700 mb-2">
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
              className="w-full px-5 py-3.5 rounded-2xl bg-[#FAF6F0] border border-stone-200 text-stone-900 text-xs font-bold outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/15 transition-all"
            />
          </div>

          <Button
            type="submit"
            loading={loading}
            size="lg"
            className="w-full py-4 bg-emerald-600 hover:bg-emerald-700 border-emerald-600 hover:border-emerald-700 shadow-lg shadow-emerald-600/20"
          >
            {loading ? "Signing you in..." : "Enter Portal →"}
          </Button>
        </form>
      </motion.div>

      {/* Footer */}
      <div className="max-w-7xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-stone-500">
        <span>BPIT PlaceIQ · Training &amp; Placement Cell</span>
        <span className="text-stone-400">Contact your TnP Cell for account help</span>
      </div>
    </div>
  );
}
