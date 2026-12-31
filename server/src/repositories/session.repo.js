import Session from "../models/session.model.js";

export const create = (data) => Session.create(data);

export const findByHash = (tokenHash) => Session.findOne({ tokenHash });

// Atomic one-time consume: returns the session only for the first caller,
// so two concurrent refreshes with the same token cannot both succeed.
export const consumeByHash = (tokenHash) =>
  Session.findOneAndUpdate(
    { tokenHash, revoked: false },
    { $set: { revoked: true, lastUsedAt: new Date() } },
    { new: false }
  );

export const revokeByHash = (tokenHash) =>
  Session.updateOne({ tokenHash }, { $set: { revoked: true } });

export const revokeFamily = (family) =>
  Session.updateMany({ family }, { $set: { revoked: true } });

// exceptFamily keeps the caller's own device signed in
export const revokeAllForUser = (userId, exceptFamily = null) => {
  const filter = { user: userId, revoked: false };
  if (exceptFamily) filter.family = { $ne: exceptFamily };
  return Session.updateMany(filter, { $set: { revoked: true } });
};

export const listActive = (userId) =>
  Session.find({ user: userId, revoked: false, expiresAt: { $gt: new Date() } })
    .sort({ lastUsedAt: -1 });

export const revokeOne = (userId, sessionId) =>
  Session.updateOne({ _id: sessionId, user: userId }, { $set: { revoked: true } });
