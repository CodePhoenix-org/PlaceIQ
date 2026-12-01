import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Badge, Button } from "./ui";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:8000";

function getRouteMeta(pathname) {
  if (pathname.startsWith("/student/dashboard")) return { section: "Student", title: "Placement Readiness" };
  if (pathname.startsWith("/student/eligibility")) return { section: "Student", title: "Companies You Can Apply To" };
  if (pathname.startsWith("/student/companies")) return { section: "Student", title: "Campus Drives" };
  if (pathname.startsWith("/student/profile")) return { section: "Student", title: "Coding Profiles & Projects" };
  if (pathname.startsWith("/student/actions")) return { section: "Student", title: "Your Action Plan" };
  if (pathname.startsWith("/student/copilot")) return { section: "Helper", title: "Buddy" };
  if (pathname.startsWith("/copilot")) return { section: "Analytics", title: "Campus Guide" };
  if (pathname.startsWith("/students/")) return { section: "TPC Workspace", title: "Student Readiness Review" };
  if (pathname.startsWith("/companies")) return { section: "TPC Workspace", title: "Company Opportunities" };
  if (pathname.startsWith("/upload")) return { section: "TPC Workspace", title: "Placement Data Imports" };
  if (pathname.startsWith("/interventions")) return { section: "TPC Workspace", title: "Action Plans" };
  if (pathname.startsWith("/admin")) return { section: "System", title: "Administration" };
  return { section: "TPC Workspace", title: "Cohort Overview" };
}

function NotificationBell() {
  const [smtpEnabled, setSmtpEnabled] = useState(null);

  useEffect(() => {
    fetch(`${API}/api/health/notifications`)
      .then((r) => r.json())
      .then((d) => setSmtpEnabled(d.smtp_enabled ?? false))
      .catch(() => setSmtpEnabled(false));
  }, []);

  if (smtpEnabled === null) return null;

  return (
    <div className="relative group">
      <button
        type="button"
        className={`w-9 h-9 rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
          smtpEnabled
            ? "border-[#BBD4C3] bg-[#E7F0EA] text-[#1B4332] hover:bg-[#D7E8DD]"
            : "border-[#DDD3C4] bg-[#FFFDF9] text-stone-500 hover:bg-[#F3ECE1] hover:text-stone-800"
        }`}
        title={
          smtpEnabled
            ? "Email notifications active (SMTP enabled)"
            : "Email notifications in simulation mode"
        }
        aria-label="Email notification status"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.85}
            d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
          />
        </svg>
        {smtpEnabled && (
          <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full border border-[#FAF6F0]" />
        )}
      </button>
      <div className="absolute right-0 top-11 w-52 bg-stone-900 text-[#FAF6F0] text-[11px] rounded-xl px-3 py-2 shadow-lg opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 leading-snug">
        {smtpEnabled
          ? "SMTP active — scheduled & intervention emails will send."
          : "Simulation mode — notifications are logged locally."}
      </div>
    </div>
  );
}

export default function Navbar({ onToggleSidebar, isSidebarOpen }) {
  const { user, role, signOut } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);

  const meta = getRouteMeta(pathname);
  const isStaff = role && role !== "STUDENT";

  useEffect(() => {
    const onOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  return (
    <header className="h-16 bg-[#FAF6F0]/90 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sticky top-0 z-20">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggleSidebar}
          className={`w-9 h-9 rounded-full border border-stone-300 bg-white text-stone-700 hover:bg-stone-100 hover:text-stone-900 transition-all items-center justify-center shrink-0 active:scale-95 ${
            isSidebarOpen ? "flex md:hidden" : "flex"
          }`}
          title={isSidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-label="Toggle navigation"
          aria-expanded={isSidebarOpen}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>

        <div className="min-w-0">
          <p className="text-sm sm:text-base font-extrabold tracking-tight text-stone-900 truncate leading-tight">
            {meta.title}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {isStaff && !pathname.startsWith("/upload") && (
          <Link to="/upload" className="hidden md:block">
            <Button variant="secondary" size="sm">
              Import CSV
            </Button>
          </Link>
        )}

        {role === "STUDENT" && !pathname.startsWith("/student/profile") && (
          <Link to="/student/profile" className="hidden md:block">
            <Button variant="secondary" size="sm">
              Sync Handles
            </Button>
          </Link>
        )}

        <NotificationBell />

        <div className="relative" ref={menuRef}>
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            className="flex items-center gap-2.5 bg-white hover:bg-stone-100/70 px-2.5 sm:px-3.5 py-1.5 rounded-full border border-stone-200 shadow-2xs transition-colors cursor-pointer"
            aria-expanded={menuOpen}
            aria-label="Profile menu"
          >
            <div className="w-7 h-7 bg-stone-900 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">
              {user?.email?.[0]?.toUpperCase() || "P"}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-bold text-stone-900 leading-none max-w-[160px] truncate">
                {user?.email}
              </p>
              <p className="text-[10px] text-stone-400 font-bold uppercase tracking-wider mt-0.5">
                {role}
              </p>
            </div>
            <svg
              className={`w-3.5 h-3.5 text-stone-400 transition-transform ${menuOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white border border-stone-200 shadow-lg p-2 z-50 space-y-1">
              <div className="px-3 py-2 border-b border-[#EFE7DA]">
                <p className="text-xs font-semibold text-stone-900 truncate">{user?.email}</p>
                <div className="mt-1.5">
                  <Badge variant="verified" dot size="sm">
                    {role}
                  </Badge>
                </div>
              </div>
              <Link
                to="/"
                onClick={() => setMenuOpen(false)}
                className="flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-stone-700 hover:bg-[#F3ECE1] hover:text-stone-900 transition-colors"
              >
                <span>Landing Page</span>
                <span className="text-stone-400">↗</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  signOut();
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 transition-colors text-left"
              >
                <span>Sign Out</span>
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
