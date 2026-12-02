/**
 * axios.js — Pre-configured Axios instance for API calls
 *
 * WHY a custom instance?
 * Instead of setting baseURL and auth headers on every single fetch call,
 * we create ONE Axios instance with:
 *   1. baseURL pointing to our FastAPI backend
 *   2. A request interceptor that automatically attaches the Supabase JWT
 *
 * HOW the auth interceptor works:
 *   - Before every request, the interceptor reads the current Supabase session
 *   - If a session exists, it adds: Authorization: Bearer <access_token>
 *   - The backend's auth.py then validates this token via supabase.auth.get_user()
 *   - If there's no session (user logged out), the header isn't set,
 *     and the backend returns 401
 *
 * SCAFFOLD MODE:
 *   If VITE_SUPABASE_URL is not set (no .env file yet), the Supabase client
 *   is set to null and the auth interceptor is skipped. This lets you run
 *   the frontend without a real Supabase project during development.
 */

import axios from "axios";
import { createClient } from "@supabase/supabase-js";

// ── Supabase client ──────────────────────────────────────
// We guard against missing env vars so the app doesn't crash
// before you've set up your .env file.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase =
  supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

if (!supabase) {
  console.warn(
    "⚠️ Supabase client not initialized — VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY is missing.\n" +
    "   Copy .env.example → .env and fill in your Supabase credentials.\n" +
    "   Sign-in is unavailable until Supabase is configured."
  );
}

// ── Axios instance ───────────────────────────────────────
const envApiUrl = import.meta.env.VITE_API_URL?.replace(/\/+$/, "");
const isSameOriginMistake =
  typeof window !== "undefined" &&
  envApiUrl &&
  envApiUrl === window.location.origin &&
  window.location.hostname.endsWith(".onrender.com");

export const API_BASE_URL =
  (!isSameOriginMistake && envApiUrl) ||
  (typeof window !== "undefined" && window.location.hostname.endsWith(".onrender.com")
    ? "https://placeiqback.onrender.com"
    : "http://localhost:8000");

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// ── Request interceptor: attach JWT ──────────────────────
api.interceptors.request.use(
  async (config) => {
    // Skip auth header if Supabase isn't configured (scaffold mode)
    if (!supabase) return config;

    // getSession() returns the current session if the user is logged in.
    // The session contains the access_token (JWT) we need.
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (session?.access_token) {
      config.headers.Authorization = `Bearer ${session.access_token}`;
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// ── Response interceptor: handle 401 ─────────────────────
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid — redirect to login.
      console.warn("401 Unauthorized — redirecting to login");
      window.location.href = "/login";
    }
    return Promise.reject(error);
  }
);

export default api;
