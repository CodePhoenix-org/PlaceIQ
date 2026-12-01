/**
 * App.jsx — React Router v6 route definitions & Lenis smooth scrolling
 */
import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Lenis from "lenis";
import ProtectedRoute from "./routes/ProtectedRoute";
import Layout from "./components/Layout";
import { AppShellSkeleton, ToastProvider } from "./components/ui";
import Home from "./pages/Home";
import Login from "./pages/Login";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const StudentDetail = lazy(() => import("./pages/StudentDetail"));
const UploadData = lazy(() => import("./pages/UploadData"));
const Interventions = lazy(() => import("./pages/Interventions"));
const AdminPanel = lazy(() => import("./pages/AdminPanel"));
const Companies = lazy(() => import("./pages/Companies"));
const StudentDashboard = lazy(() => import("./pages/StudentDashboard"));
const StudentEligibility = lazy(() => import("./pages/StudentEligibility"));
const StudentCompanies = lazy(() => import("./pages/StudentCompanies"));
const StudentProfile = lazy(() => import("./pages/StudentProfile"));
const StudentActions = lazy(() => import("./pages/StudentActions"));
const CopilotPage = lazy(() => import("./pages/CopilotPage"));

export default function App() {
  // Initialize Lenis smooth momentum scrolling
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      smoothTouch: false,
    });

    let frame;
    function raf(time) {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    }
    frame = requestAnimationFrame(raf);

    return () => { cancelAnimationFrame(frame); lenis.destroy(); };
  }, []);

  return (
    <ToastProvider>
      <Suspense fallback={<AppShellSkeleton />}>
        <Routes>
      {/* Public routes */}
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />

      {/* Authenticated routes with role checks */}
      <Route element={<ProtectedRoute />}>
        <Route element={<Layout />}>
          {/* Student routes */}
          <Route path="/student" element={<Navigate to="/student/dashboard" replace />} />
          <Route path="/student/dashboard" element={<StudentDashboard />} />
          <Route path="/student/eligibility" element={<StudentEligibility />} />
          <Route path="/student/companies" element={<StudentCompanies />} />
          <Route path="/student/profile" element={<StudentProfile />} />
          <Route path="/student/actions" element={<StudentActions />} />
          <Route path="/student/copilot" element={<CopilotPage />} />

          {/* Staff / Coordinator routes */}
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/students/:id" element={<StudentDetail />} />
          <Route path="/upload" element={<UploadData />} />
          <Route path="/interventions" element={<Interventions />} />
          <Route path="/companies" element={<Companies />} />
          <Route path="/copilot" element={<CopilotPage />} />
          <Route path="/admin" element={<AdminPanel />} />
        </Route>
      </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ToastProvider>
  );
}
