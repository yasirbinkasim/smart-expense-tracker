import ResetToken from "../models/resetToken.model.js";

export const replaceForUser = (userId, tokenHash, expiresAt) =>
  ResetToken.findOneAndUpdate(
    { user: userId },
    { $set: { tokenHash, expiresAt } },
    { upsert: true, new: true }
  );

export const findValid = (userId, tokenHash) =>
  ResetToken.findOne({ user: userId, tokenHash, expiresAt: { $gt: new Date() } });

export const deleteForUser = (userId) => ResetToken.deleteMany({ user: userId });
