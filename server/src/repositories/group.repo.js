import Group from "../models/group.model.js";

export const create = (data) => Group.create(data);
export const findById = (id) => Group.findById(id);
export const findByMember = (userId) => Group.find({ members: userId }).sort({ updatedAt: -1 });
export const countByMember = (userId) => Group.countDocuments({ members: userId });

export const updateById = (id, patch) =>
  Group.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true });

// $addToSet / $pull keep these safe under concurrent requests
export const addMember = (id, userId) => Group.findByIdAndUpdate(id, { $addToSet: { members: userId } }, { new: true });
export const removeMember = (id, userId) => Group.findByIdAndUpdate(id, { $pull: { members: userId } }, { new: true });

export const deleteById = (id) => Group.findByIdAndDelete(id);
