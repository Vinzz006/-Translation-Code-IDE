/**
 * Resolves backend API URLs.
 * When VITE_API_URL is set (e.g. direct Render backend URL in production),
 * requests go directly to the backend, bypassing Vercel's rewrite proxy timeout.
 * Otherwise, relative /api/* paths are used (local dev or proxy fallback).
 */
export function apiUrl(path: string): string {
  const base = ((import.meta as any).env?.VITE_API_URL || "").trim().replace(/\/+$/, "");
  if (!base) return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalizedPath}`;
}
