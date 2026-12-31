import { z } from "zod";
import * as txService from "../services/transaction.service.js";
import { SUPPORTED } from "../services/fx.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import { parse } from "../utils/validate.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const idParam = z.object({ id: objectId });
const currency = z.enum(SUPPORTED);

const round2 = (n) => Math.round(n * 100) / 100;
const money = z
  .number({ invalid_type_error: "Amount must be a number" })
  .min(0.01, "Amount must be at least 0.01")
  .max(1_000_000_000, "Amount is too large")
  .transform(round2);

const isoString = z
  .string()
  .trim()
  .refine((s) => !Number.isNaN(Date.parse(s)), "Invalid date");
const txDate = isoString
  .transform((s) => new Date(s))
  .refine((d) => d.getTime() <= Date.now() + 24 * 3600 * 1000, "Date cannot be in the future");

// Query dates: "2026-11-30" as `to` means the whole day
const dayStart = isoString.transform((s) => new Date(s));
const dayEnd = isoString.transform((s) => {
  const d = new Date(s);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) d.setUTCHours(23, 59, 59, 999);
  return d;
});

const type = z.enum(["income", "expense"]);
const category = z.string().trim().min(1, "Category is required").max(40);
const merchant = z.string().trim().max(120);
const description = z.string().trim().max(500);

const createSchema = z.object({
  type,
  amount: money,
  category: category.optional(),
  merchant: merchant.optional(),
  description: description.optional(),
  currency: currency.optional(),
  date: txDate.optional(),
  group: objectId.nullish(),
});

const updateSchema = z
  .object({
    type: type.optional(),
    amount: money.optional(),
    category: category.optional(),
    merchant: merchant.nullable().optional(),
    description: description.nullable().optional(),
    currency: currency.optional(),
    date: txDate.optional(),
    group: objectId.nullable().optional(),
  })
  .refine((o) => Object.keys(o).length > 0, "No changes provided");

const filterShape = {
  type: type.optional(),
  category: z
    .string()
    .trim()
    .max(200)
    .transform((s) => s.split(",").map((c) => c.trim()).filter(Boolean))
    .optional(),
  q: z.string().trim().max(100).optional(),
  group: objectId.optional(),
  from: dayStart.optional(),
  to: dayEnd.optional(),
};
const rangeOk = (o) => !o.from || !o.to || o.from <= o.to;
const rangeMsg = { message: "'from' must be on or before 'to'" };

const listQuery = z
  .object({
    ...filterShape,
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(["date", "amount", "category"]).default("date"),
    order: z.enum(["asc", "desc"]).default("desc"),
  })
  .refine(rangeOk, rangeMsg);

const exportQuery = z.object({ ...filterShape, currency: currency.optional() }).refine(rangeOk, rangeMsg);
const budgetQuery = z.object({ currency: currency.optional() });

export const list = asyncHandler(async (req, res) =>
  res.json(await txService.list(req.user, parse(listQuery, req.query)))
);

export const create = asyncHandler(async (req, res) =>
  res.status(201).json(await txService.create(req.user, parse(createSchema, req.body)))
);

export const getOne = asyncHandler(async (req, res) =>
  res.json({ transaction: await txService.get(req.user, parse(idParam, req.params).id) })
);

export const update = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json(await txService.update(req.user, id, parse(updateSchema, req.body)));
});

export const remove = asyncHandler(async (req, res) =>
  res.json(await txService.remove(req.user, parse(idParam, req.params).id))
);

export const budgetStatus = asyncHandler(async (req, res) => {
  const { currency: cur } = parse(budgetQuery, req.query);
  res.json(await txService.getBudgetStatus(req.user, cur || req.user.preferredCurrency || "USD"));
});

export const analytics = asyncHandler(async (req, res) => {
  const { currency: cur } = parse(budgetQuery, req.query);
  res.json(await txService.getAnalytics(req.user, cur || req.user.preferredCurrency || "USD"));
});

export const categories = asyncHandler(async (req, res) => res.json(await txService.listCategories(req.user)));

export const exportCsv = asyncHandler(async (req, res) => {
  const { filename, csv } = await txService.buildCsv(req.user, parse(exportQuery, req.query));
  res.set({
    "Content-Type": "text/csv; charset=utf-8",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  });
  res.send(csv);
});

export const exportPdf = asyncHandler(async (req, res) => {
  // All data is loaded inside buildPdf before any bytes are sent, so failures still return clean JSON errors
  const { filename, doc } = await txService.buildPdf(req.user, parse(exportQuery, req.query));
  res.set({
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${filename}"`,
    "Cache-Control": "no-store",
  });
  doc.on("error", (err) => {
    console.error("PDF stream error:", err.message);
    res.destroy(err);
  });
  doc.pipe(res);
  doc.end();
});
