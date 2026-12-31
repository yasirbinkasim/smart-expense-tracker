import fs from "node:fs/promises";
import path from "node:path";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import * as userRepo from "../repositories/user.repo.js";
import * as sessionRepo from "../repositories/session.repo.js";
import AppError from "../utils/AppError.js";
import { detectImageMime as detectMime } from "../utils/imageType.js";

export const AVATAR_DIR = path.resolve(process.cwd(), "uploads", "avatars");
const AVATAR_URL_PREFIX = "/uploads/avatars/";
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

async function removeOldAvatar(avatarUrl) {
  if (!avatarUrl || !avatarUrl.startsWith(AVATAR_URL_PREFIX)) return;
  const file = path.basename(avatarUrl); // basename blocks path traversal
  await fs.unlink(path.join(AVATAR_DIR, file)).catch(() => {});
}

export async function updateDetails(userId, { name, email, monthlyBudget, preferredCurrency }) {
  const patch = {};
  if (name !== undefined) patch.name = name;
  if (monthlyBudget !== undefined) patch.monthlyBudget = monthlyBudget;
  if (preferredCurrency !== undefined) patch.preferredCurrency = preferredCurrency;

  if (email !== undefined) {
    const normalized = email.toLowerCase().trim();
    const existing = await userRepo.findByEmail(normalized);
    if (existing && String(existing.id) !== String(userId))
      throw new AppError("That email is already registered", 409);
    patch.email = normalized;
  }

  if (Object.keys(patch).length === 0) throw new AppError("No changes provided", 400);

  try {
    const user = await userRepo.updateById(userId, patch);
    if (!user) throw new AppError("User not found", 404);
    return user;
  } catch (err) {
    if (err.code === 11000) throw new AppError("That email is already registered", 409);
    throw err;
  }
}

export async function changePassword(userId, { currentPassword, newPassword }, currentFamily) {
  const user = await userRepo.findByIdWithPassword(userId);
  if (!user) throw new AppError("User not found", 404);

  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw new AppError("Current password is incorrect", 400);

  if (await bcrypt.compare(newPassword, user.passwordHash))
    throw new AppError("New password must be different from the current one", 400);

  await userRepo.updatePassword(userId, await bcrypt.hash(newPassword, 12));

  // Sign out every other device; keep the caller's own session family alive
  await sessionRepo.revokeAllForUser(userId, currentFamily);

  return userRepo.findById(userId); // fresh, sanitized by toJSON
}

export async function uploadAvatar(userId, file) {
  if (!file?.buffer) throw new AppError("No image uploaded", 400);

  const realMime = detectMime(file.buffer);
  if (!realMime) throw new AppError("File content is not a valid JPEG, PNG or WebP image", 415);

  const filename = `${userId}-${crypto.randomUUID()}.${EXT[realMime]}`; // extension from verified type only
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  await fs.writeFile(path.join(AVATAR_DIR, filename), file.buffer, { flag: "wx" });

  const previous = await userRepo.findById(userId);
  if (!previous) {
    await fs.unlink(path.join(AVATAR_DIR, filename)).catch(() => {});
    throw new AppError("User not found", 404);
  }

  const user = await userRepo.setAvatar(userId, `${AVATAR_URL_PREFIX}${filename}`);
  await removeOldAvatar(previous.avatarUrl);
  return user;
}
