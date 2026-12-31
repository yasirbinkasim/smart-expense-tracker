import mongoose from "mongoose";
import Transaction from "../models/transaction.model.js";

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const SORTABLE = new Set(["date", "amount", "category"]);

// filters: { type, category: string[], group, from: Date, to: Date, q }
function buildFilter(userId, f = {}) {
  const filter = { user: userId };
  if (f.type) filter.type = f.type;
  if (f.category?.length) filter.category = { $in: f.category };
  if (f.group) filter.group = f.group;
  if (f.from || f.to) {
    filter.date = {};
    if (f.from) filter.date.$gte = f.from;
    if (f.to) filter.date.$lte = f.to;
  }
  if (f.q) {
    const rx = new RegExp(escapeRegex(f.q), "i"); // escaped: user input never becomes a regex pattern
    filter.$or = [{ merchant: rx }, { description: rx }, { category: rx }];
  }
  return filter;
}

export const create = (data) => Transaction.create(data);

export const findByIdForUser = (userId, id) => Transaction.findOne({ _id: id, user: userId });

export const updateForUser = (userId, id, patch) =>
  Transaction.findOneAndUpdate({ _id: id, user: userId }, { $set: patch }, { new: true, runValidators: true });

export const deleteForUser = (userId, id) => Transaction.findOneAndDelete({ _id: id, user: userId });

// Paginated, filtered, sorted listing. _id is the tiebreaker so pages never repeat or skip rows.
export async function list(userId, filters, { page = 1, limit = 20, sortBy = "date", order = "desc" } = {}) {
  const filter = buildFilter(userId, filters);
  const dir = order === "asc" ? 1 : -1;
  const field = SORTABLE.has(sortBy) ? sortBy : "date";

  const [items, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ [field]: dir, _id: dir })
      .skip((page - 1) * limit)
      .limit(limit),
    Transaction.countDocuments(filter),
  ]);
  return { items, total };
}

// Oldest first, for statements. Callers pass limit + 1 to detect "too many rows".
export const findForExport = (userId, filters, limit) =>
  Transaction.find(buildFilter(userId, filters)).sort({ date: 1, _id: 1 }).limit(limit);

// Aggregation pipelines do NOT auto-cast ids, so convert explicitly
export async function sumExpensesByCurrency(userId, from, to) {
  return Transaction.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(String(userId)),
        type: "expense",
        date: { $gte: from, $lt: to },
      },
    },
    { $group: { _id: "$currency", total: { $sum: "$amount" } } },
  ]);
}

export const distinctCategories = (userId) => Transaction.distinct("category", { user: userId });

// Used by the AI advisor
export const findSince = (userId, since) =>
  Transaction.find({ user: userId, date: { $gte: since } }).sort({ date: -1 });

/* ----------------------------- Analytics ----------------------------- */

const oid = (id) => new mongoose.Types.ObjectId(String(id));

function rangeMatch(from, to) {
  if (!from && !to) return {};
  const date = {};
  if (from) date.$gte = from;
  if (to) date.$lt = to;
  return { date };
}

// Income/expense totals per currency, optionally limited to a date range
export const totalsByTypeCurrency = (userId, from, to) =>
  Transaction.aggregate([
    { $match: { user: oid(userId), ...rangeMatch(from, to) } },
    { $group: { _id: { type: "$type", currency: "$currency" }, total: { $sum: "$amount" } } },
  ]);

export const expenseByCategory = (userId, from, to) =>
  Transaction.aggregate([
    { $match: { user: oid(userId), type: "expense", ...rangeMatch(from, to) } },
    { $group: { _id: { category: "$category", currency: "$currency" }, total: { $sum: "$amount" } } },
  ]);

// format "%Y-%m" for monthly buckets, "%Y-%m-%d" for daily (UTC)
export const totalsByPeriod = (userId, from, format) =>
  Transaction.aggregate([
    { $match: { user: oid(userId), date: { $gte: from } } },
    {
      $group: {
        _id: { period: { $dateToString: { format, date: "$date" } }, type: "$type", currency: "$currency" },
        total: { $sum: "$amount" },
      },
    },
  ]);
