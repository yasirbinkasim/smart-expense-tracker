import GroupExpense from "../models/groupExpense.model.js";

export const create = (data) => GroupExpense.create(data);

export const findByGroup = (groupId) => GroupExpense.find({ group: groupId }).sort({ date: -1, _id: -1 });
export const findByGroups = (groupIds) => GroupExpense.find({ group: { $in: groupIds } });

export const findOneInGroup = (groupId, id) => GroupExpense.findOne({ _id: id, group: groupId });
export const deleteOneInGroup = (groupId, id) => GroupExpense.findOneAndDelete({ _id: id, group: groupId });
export const deleteByGroup = (groupId) => GroupExpense.deleteMany({ group: groupId });
