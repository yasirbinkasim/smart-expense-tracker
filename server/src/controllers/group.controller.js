import { z } from "zod";
import * as groupService from "../services/group.service.js";
import { SUPPORTED } from "../services/fx.service.js";
import asyncHandler from "../utils/asyncHandler.js";
import { parse } from "../utils/validate.js";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");
const GROUP_TYPES = ["roommates", "trip", "couple", "other"];

const idParam = z.object({ id: objectId });
const memberParam = z.object({ id: objectId, userId: objectId });
const expenseParam = z.object({ id: objectId, expenseId: objectId });
const currencyQuery = z.object({ currency: z.enum(SUPPORTED).default("USD") });

const groupName = z.string().trim().min(2, "Group name must be at least 2 characters").max(80, "Group name is too long");
const createSchema = z.object({ name: groupName, type: z.enum(GROUP_TYPES).optional() });
const updateSchema = z
  .object({ name: groupName.optional(), type: z.enum(GROUP_TYPES).optional() })
  .refine((o) => Object.keys(o).length > 0, "No changes provided");

const memberSchema = z.object({ email: z.string().trim().email("Invalid email address").max(254) });

const dateField = z
  .string()
  .trim()
  .refine((s) => !Number.isNaN(Date.parse(s)), "Invalid date")
  .transform((s) => new Date(s))
  .refine((d) => d.getTime() <= Date.now() + 24 * 3600 * 1000, "Date cannot be in the future");

const expenseSchema = z
  .object({
    description: z.string().trim().min(1, "Description is required").max(200),
    amount: z.number({ invalid_type_error: "Amount must be a number" }).positive("Amount must be positive").max(1_000_000_000),
    currency: z.enum(SUPPORTED).optional(),
    splitType: z.enum(["equal", "percentage"]),
    paidBy: objectId.optional(),
    participants: z.array(objectId).min(1, "Pick at least one participant").max(30).optional(),
    percentages: z.record(objectId, z.number().min(0).max(100)).optional(),
    date: dateField.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.splitType === "percentage" && !v.percentages) {
      ctx.addIssue({ code: "custom", path: ["percentages"], message: "Percentages are required for a percentage split" });
    }
  });

const settlementSchema = z.object({
  from: objectId,
  to: objectId,
  amount: z.number({ invalid_type_error: "Amount must be a number" }).positive("Amount must be positive").max(1_000_000_000),
  currency: z.enum(SUPPORTED).optional(),
});

export const create = asyncHandler(async (req, res) => {
  const group = await groupService.create(req.user.id, parse(createSchema, req.body));
  res.status(201).json({ group });
});

export const list = asyncHandler(async (req, res) => {
  const { currency } = parse(currencyQuery, req.query);
  res.json({ groups: await groupService.list(req.user.id, currency) });
});

export const detail = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  const { currency } = parse(currencyQuery, req.query);
  res.json(await groupService.getDetail(req.user.id, id, currency));
});

export const update = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  res.json({ group: await groupService.update(req.user.id, id, parse(updateSchema, req.body)) });
});

export const remove = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  await groupService.remove(req.user.id, id);
  res.json({ deleted: true, id });
});

export const balances = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  const { currency } = parse(currencyQuery, req.query);
  res.json(await groupService.balances(req.user.id, id, currency));
});

export const addMember = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  const member = await groupService.addMember(req.user.id, id, parse(memberSchema, req.body).email);
  res.status(201).json({ member });
});

export const removeMember = asyncHandler(async (req, res) => {
  const { id, userId } = parse(memberParam, req.params);
  await groupService.removeMember(req.user.id, id, userId);
  res.json({ removed: true, userId });
});

export const addExpense = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  const expense = await groupService.addExpense(req.user.id, id, parse(expenseSchema, req.body));
  res.status(201).json({ expense });
});

export const settle = asyncHandler(async (req, res) => {
  const { id } = parse(idParam, req.params);
  const expense = await groupService.recordSettlement(req.user.id, id, parse(settlementSchema, req.body));
  res.status(201).json({ expense });
});

export const removeExpense = asyncHandler(async (req, res) => {
  const { id, expenseId } = parse(expenseParam, req.params);
  await groupService.removeExpense(req.user.id, id, expenseId);
  res.json({ deleted: true, id: expenseId });
});
