/** Only app destinations can be resumed after signing in. Auth routes resolve home. */
export function authDestination(value: unknown): string {
  const candidate = typeof value === "string"
    ? value
    : value && typeof value === "object" && "pathname" in value
      ? `${String(value.pathname)}${"search" in value ? String(value.search || "") : ""}${"hash" in value ? String(value.hash || "") : ""}`
      : "/";
  if (!candidate.startsWith("/") || candidate.startsWith("//") || /[\\\u0000-\u001f]/.test(candidate)) return "/";
  const pathname = candidate.split(/[?#]/)[0].replace(/\/+$/, "").toLowerCase();
  return ["/login", "/signup", "/complete-profile"].includes(pathname) ? "/" : candidate;
}
