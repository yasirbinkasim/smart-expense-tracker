import { z } from "zod";
import * as authService from "../services/auth.service.js";
import * as sessionRepo from "../repositories/session.repo.js";
import { setAuthCookies, clearAuthCookies } from "../config/cookies.js";
import asyncHandler from "../utils/asyncHandler.js";
import { parse } from "../utils/validate.js";

const email = z.string().trim().email("Invalid email address").max(254);
// bcrypt only reads the first 72 bytes, so cap there
const password = z.string().min(8, "Use at least 8 characters").max(72, "Password is too long");

const signupSchema = z.object({ name: z.string().trim().min(2, "Name must be at least 2 characters").max(80), email, password });
const loginSchema = z.object({ email, password: z.string().min(1, "Password is required").max(72) });
const forgotSchema = z.object({ email });
const resetSchema = z.object({
  uid: z.string().regex(/^[a-f\d]{24}$/i, "Invalid reset link"),
  token: z.string().regex(/^[a-f\d]{64}$/i, "Invalid reset link"),
  password,
});

const meta = (req) => ({ ua: req.headers["user-agent"], ip: req.ip });

export const signup = asyncHandler(async (req, res) => {
  const { user, tokens } = await authService.signup(parse(signupSchema, req.body), meta(req));
  setAuthCookies(res, tokens);
  res.status(201).json({ user });
});

export const login = asyncHandler(async (req, res) => {
  const { user, tokens } = await authService.login(parse(loginSchema, req.body), meta(req));
  setAuthCookies(res, tokens);
  res.json({ user });
});

export const refresh = asyncHandler(async (req, res) => {
  try {
    const { user, tokens } = await authService.refresh(req.cookies?.refresh_token, meta(req));
    setAuthCookies(res, tokens);
    res.json({ user });
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies?.refresh_token);
  clearAuthCookies(res);
  res.json({ ok: true });
});

export const forgot = asyncHandler(async (req, res) => {
  await authService.forgotPassword(parse(forgotSchema, req.body).email);
  res.json({ message: "If that email exists, a reset link has been sent." });
});

export const reset = asyncHandler(async (req, res) => {
  await authService.resetPassword(parse(resetSchema, req.body));
  res.json({ message: "Password updated. Please sign in." });
});

export const me = (req, res) => res.json({ user: req.user });

export const listSessions = asyncHandler(async (req, res) => {
  const sessions = await sessionRepo.listActive(req.user.id);
  res.json(
    sessions.map((s) => ({
      id: s.id,
      userAgent: s.userAgent,
      ip: s.ip,
      lastUsedAt: s.lastUsedAt,
      createdAt: s.createdAt,
      current: s.family === req.family,
    }))
  );
});

export const revokeSession = asyncHandler(async (req, res) => {
  const id = parse(z.object({ id: z.string().regex(/^[a-f\d]{24}$/i, "Invalid session id") }), req.params).id;
  await sessionRepo.revokeOne(req.user.id, id);
  res.json({ ok: true });
});
