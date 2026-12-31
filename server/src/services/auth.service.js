import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import * as userRepo from "../repositories/user.repo.js";
import * as sessionRepo from "../repositories/session.repo.js";
import * as resetRepo from "../repositories/resetToken.repo.js";
import * as mail from "./mail.service.js";
import AppError from "../utils/AppError.js";
import { signAccess, signRefresh, verifyRefresh, hash, randomToken } from "../utils/tokens.js";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
const RESET_TTL_MS = 15 * 60 * 1000;
// Compared against when the email is unknown so response time doesn't reveal which emails exist
const DUMMY_HASH = bcrypt.hashSync("timing-equalizer", 12);

async function issue(user, meta, family = crypto.randomUUID()) {
  const refresh = signRefresh(user.id, family);
  await sessionRepo.create({
    user: user.id,
    tokenHash: hash(refresh),
    family,
    userAgent: meta.ua || "Unknown device",
    ip: meta.ip,
    expiresAt: new Date(Date.now() + WEEK_MS),
  });
  return { access: signAccess(user.id, family), refresh };
}

export async function signup({ name, email, password }, meta) {
  if (await userRepo.findByEmail(email)) throw new AppError("Email already registered", 409);
  const user = await userRepo.create({
    name,
    email,
    passwordHash: await bcrypt.hash(password, 12),
  });
  return { user, tokens: await issue(user, meta) };
}

export async function login({ email, password }, meta) {
  const user = await userRepo.findByEmail(email, true);
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !ok) throw new AppError("Invalid email or password", 401);
  return { user, tokens: await issue(user, meta) };
}

export async function refresh(token, meta) {
  if (!token) throw new AppError("No refresh token", 401);

  let payload;
  try {
    payload = verifyRefresh(token);
  } catch {
    throw new AppError("Invalid refresh token", 401);
  }

  // Atomic: only the first request holding this token can consume it
  const session = await sessionRepo.consumeByHash(hash(token));
  if (!session) {
    // Token was already rotated or revoked: treat as theft and kill the whole chain
    await sessionRepo.revokeFamily(payload.fam);
    throw new AppError("Session expired. Please sign in again.", 401);
  }

  const user = await userRepo.findById(payload.sub);
  if (!user) {
    await sessionRepo.revokeFamily(payload.fam);
    throw new AppError("User not found", 401);
  }
  return { user, tokens: await issue(user, meta, payload.fam) };
}

export async function logout(token) {
  if (token) await sessionRepo.revokeByHash(hash(token));
}

export async function forgotPassword(email) {
  const user = await userRepo.findByEmail(email);
  if (!user) return; // never reveal whether the email exists

  const raw = randomToken();
  await resetRepo.replaceForUser(user.id, hash(raw), new Date(Date.now() + RESET_TTL_MS));

  const url = `${process.env.CLIENT_URL}/reset-password?token=${raw}&uid=${user.id}`;
  try {
    await mail.sendPasswordReset({ to: user.email, name: user.name, url });
  } catch (err) {
    // Swallow so a mail outage can't be used to probe which emails exist
    console.error("Password reset email failed:", err.message);
  }
}

export async function resetPassword({ uid, token, password }) {
  const rec = await resetRepo.findValid(uid, hash(token));
  if (!rec) throw new AppError("Reset link is invalid or has expired", 400);

  await userRepo.updatePassword(uid, await bcrypt.hash(password, 12));
  await resetRepo.deleteForUser(uid); // single use
  await sessionRepo.revokeAllForUser(uid); // sign out everywhere
}
