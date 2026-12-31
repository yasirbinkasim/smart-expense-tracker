import User from "../models/user.model.js";

export const create = (data) => User.create(data);

export const findById = (id) => User.findById(id);

export const findByIdWithPassword = (id) => User.findById(id).select("+passwordHash");

export const findByEmail = (email, withPassword = false) => {
  const q = User.findOne({ email: String(email).toLowerCase().trim() });
  return withPassword ? q.select("+passwordHash") : q;
};

export const findManyByIds = (ids) => User.find({ _id: { $in: ids } });

export const updateById = (id, patch) =>
  User.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true });

export const updatePassword = (id, passwordHash) =>
  User.findByIdAndUpdate(
    id,
    { $set: { passwordHash, passwordChangedAt: new Date() } },
    { new: true }
  );

export const setAvatar = (id, avatarUrl) =>
  User.findByIdAndUpdate(id, { $set: { avatarUrl } }, { new: true });
