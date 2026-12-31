import { z } from "zod";
import * as profileService from "../services/profile.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import { parse } from "../utils/validate.js";

const detailsSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80).optional(),
  email: z.string().trim().email("Invalid email address").max(254).optional(),
  monthlyBudget: z.number({ invalid_type_error: "Budget must be a number" }).min(0).nullable().optional(),
  preferredCurrency: z.enum(["USD", "INR", "EUR"]).optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  // bcrypt only uses the first 72 bytes, so cap there
  newPassword: z.string().min(8, "Use at least 8 characters").max(72, "Password is too long"),
});

export const updateDetails = asyncHandler(async (req, res) => {
  const data = parse(detailsSchema, req.body);
  const user = await profileService.updateDetails(req.user.id, data);
  res.json({ user });
});

export const uploadAvatar = asyncHandler(async (req, res) => {
  const user = await profileService.uploadAvatar(req.user.id, req.file);
  res.json({ user });
});

// req.family comes from the signed access token, so it can't be forged
export const changePassword = asyncHandler(async (req, res) => {
  const data = parse(passwordSchema, req.body);
  const user = await profileService.changePassword(req.user.id, data, req.family);
  res.json({ user, message: "Password changed. Other devices were signed out." });
});
