const isProd = process.env.NODE_ENV === "production";

const base = { httpOnly: true, secure: isProd, sameSite: "strict" };

const ACCESS_MS = 15 * 60 * 1000;
const REFRESH_MS = 7 * 24 * 60 * 60 * 1000;

export function setAuthCookies(res, { access, refresh }) {
  res.cookie("access_token", access, { ...base, path: "/", maxAge: ACCESS_MS });
  // Refresh cookie is only ever sent to the auth endpoints
  res.cookie("refresh_token", refresh, { ...base, path: "/api/auth", maxAge: REFRESH_MS });
}

export function clearAuthCookies(res) {
  res.clearCookie("access_token", { ...base, path: "/" });
  res.clearCookie("refresh_token", { ...base, path: "/api/auth" });
}
