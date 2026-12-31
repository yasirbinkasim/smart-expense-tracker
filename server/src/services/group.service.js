import * as groupRepo from "../repositories/group.repo.js";
import * as expenseRepo from "../repositories/groupExpense.repo.js";
import * as userRepo from "../repositories/user.repo.js";
import * as fx from "./fx.service.js";
import * as bal from "./balance.service.js";
import AppError from "../utils/AppError.js";

const r2 = (n) => Math.round(n * 100) / 100;
const MAX_GROUPS_PER_USER = 50;
const MAX_MEMBERS = 30;
const DUST_CENTS = 5; // mixed-currency rounding can leave a few cents; don't block leaving over it

const sameId = (a, b) => String(a) === String(b);
const isMember = (group, userId) => group.members.some((m) => sameId(m, userId));
const isOwner = (group, userId) => sameId(group.owner, userId);

async function assertMember(groupId, userId) {
  const group = await groupRepo.findById(groupId);
  if (!group) throw new AppError("Group not found", 404);
  if (!isMember(group, userId)) throw new AppError("You are not a member of this group", 403);
  return group;
}

function assertOwner(group, userId, message) {
  if (!isOwner(group, userId)) throw new AppError(message, 403);
}

async function loadNames(ids) {
  const users = await userRepo.findManyByIds([...ids]);
  return new Map(users.map((u) => [String(u.id), { name: u.name, avatarUrl: u.avatarUrl, email: u.email }]));
}

function idsFor(group, expenses) {
  const ids = new Set(group.members.map(String));
  for (const e of expenses) {
    ids.add(String(e.paidBy));
    e.splits.forEach((s) => ids.add(String(s.user)));
  }
  return ids;
}

function buildBalances({ memberIds, expenses, rates, currency, names }) {
  const convert = (amount, from) => fx.convertWith(rates, amount, from, currency);
  const { net, paid, share } = bal.computeLedger(expenses, convert);

  for (const id of memberIds) net[id] ??= 0; // members with no activity still appear

  const people = new Set([...memberIds, ...Object.keys(net).filter((id) => net[id] !== 0)]);
  const rows = [...people]
    .map((id) => {
      const n = net[id] || 0;
      const p = paid[id] || 0;
      const s = share[id] || 0;
      return {
        userId: id,
        name: names.get(id)?.name ?? "Former member",
        avatarUrl: names.get(id)?.avatarUrl ?? null,
        isMember: memberIds.includes(id),
        paid: r2(p / 100),
        share: r2(s / 100),
        settled: r2((n - p + s) / 100), // net effect of recorded repayments
        net: r2(n / 100),
      };
    })
    .sort((a, b) => b.net - a.net || a.name.localeCompare(b.name));

  const transfers = bal.settle(net).map((t) => ({
    from: t.from,
    to: t.to,
    amount: r2(t.amount),
    fromName: names.get(t.from)?.name ?? "Former member",
    toName: names.get(t.to)?.name ?? "Former member",
  }));

  const spendCents = Object.values(paid).reduce((a, b) => a + b, 0);
  return { currency, net: rows, transfers, total: r2(spendCents / 100), rawNet: net };
}

async function loadContext(group, currency) {
  const [expenses, rates] = await Promise.all([expenseRepo.findByGroup(group.id), fx.getRates()]);
  const names = await loadNames(idsFor(group, expenses));
  const memberIds = group.members.map(String);
  const balances = buildBalances({ memberIds, expenses, rates, currency, names });
  return { expenses, rates, names, memberIds, balances };
}

function serializeExpense(e, { rates, currency, userId, group }) {
  return {
    id: e.id,
    kind: e.kind || "expense",
    description: e.description,
    amount: e.amount,
    currency: e.currency,
    converted: r2(fx.convertWith(rates, e.amount, e.currency, currency)),
    splitType: e.splitType,
    paidBy: String(e.paidBy),
    date: e.date,
    splits: e.splits.map((s) => ({ user: String(s.user), amount: s.amount, percent: s.percent ?? null })),
    canDelete: sameId(e.createdBy || e.paidBy, userId) || isOwner(group, userId),
  };
}

/* ------------------------------ Groups ------------------------------ */

export async function create(userId, { name, type }) {
  if ((await groupRepo.countByMember(userId)) >= MAX_GROUPS_PER_USER)
    throw new AppError(`You can belong to at most ${MAX_GROUPS_PER_USER} groups`, 400);
  return groupRepo.create({ name, type, owner: userId, members: [userId] });
}

export async function update(userId, groupId, patch) {
  const group = await assertMember(groupId, userId);
  assertOwner(group, userId, "Only the group owner can edit the group");
  return groupRepo.updateById(groupId, patch);
}

export async function remove(userId, groupId) {
  const group = await assertMember(groupId, userId);
  assertOwner(group, userId, "Only the group owner can delete the group");
  await expenseRepo.deleteByGroup(groupId);
  await groupRepo.deleteById(groupId);
}

export async function list(userId, currency = "USD") {
  const groups = await groupRepo.findByMember(userId);
  if (!groups.length) return [];

  const [expenses, rates] = await Promise.all([
    expenseRepo.findByGroups(groups.map((g) => g.id)),
    fx.getRates(),
  ]);
  const names = await loadNames(new Set(groups.flatMap((g) => g.members.map(String))));

  const byGroup = new Map();
  for (const e of expenses) {
    const key = String(e.group);
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(e);
  }
  const convert = (amount, from) => fx.convertWith(rates, amount, from, currency);

  return groups.map((g) => {
    const records = byGroup.get(g.id) || [];
    const { net, paid } = bal.computeLedger(records, convert);
    const spend = Object.values(paid).reduce((a, b) => a + b, 0);
    return {
      id: g.id,
      name: g.name,
      type: g.type,
      isOwner: isOwner(g, userId),
      memberCount: g.members.length,
      members: g.members.map(String).map((id) => ({
        id,
        name: names.get(id)?.name ?? "Member",
        avatarUrl: names.get(id)?.avatarUrl ?? null,
      })),
      expenseCount: records.filter((e) => e.kind !== "settlement").length,
      total: r2(spend / 100),
      yourNet: r2((net[String(userId)] || 0) / 100),
      currency,
      updatedAt: g.updatedAt,
    };
  });
}

export async function getDetail(userId, groupId, currency = "USD") {
  const group = await assertMember(groupId, userId);
  const { expenses, rates, names, memberIds, balances } = await loadContext(group, currency);

  const people = {};
  for (const [id, p] of names) people[id] = { name: p.name, avatarUrl: p.avatarUrl };

  const { rawNet, ...publicBalances } = balances;
  return {
    group: group.toJSON(),
    currency,
    members: memberIds.map((id) => ({
      id,
      name: names.get(id)?.name ?? "Member",
      email: names.get(id)?.email ?? "",
      avatarUrl: names.get(id)?.avatarUrl ?? null,
      isOwner: sameId(group.owner, id),
    })),
    people,
    expenses: expenses.slice(0, 200).map((e) => serializeExpense(e, { rates, currency, userId, group })),
    balances: publicBalances,
  };
}

// The "who owes whom" engine on its own, for lightweight refreshes
export async function balances(userId, groupId, currency = "USD") {
  const group = await assertMember(groupId, userId);
  const { balances: b } = await loadContext(group, currency);
  const { rawNet, ...rest } = b;
  return rest;
}

/* ------------------------------ Members ------------------------------ */

export async function addMember(userId, groupId, email) {
  const group = await assertMember(groupId, userId);
  if (group.members.length >= MAX_MEMBERS) throw new AppError(`Groups are limited to ${MAX_MEMBERS} members`, 400);

  const target = await userRepo.findByEmail(email);
  if (!target) throw new AppError("No registered user with that email", 404);
  if (isMember(group, target.id)) throw new AppError("Already a member of this group", 409);

  await groupRepo.addMember(groupId, target.id);
  return { id: target.id, name: target.name, email: target.email, avatarUrl: target.avatarUrl };
}

export async function removeMember(userId, groupId, targetId) {
  const group = await assertMember(groupId, userId);
  if (isOwner(group, targetId)) throw new AppError("The owner can't leave. Delete the group instead.", 400);
  if (!sameId(targetId, userId) && !isOwner(group, userId)) throw new AppError("Only the owner can remove other members", 403);
  if (!isMember(group, targetId)) throw new AppError("That person is not in this group", 404);

  const { balances: b } = await loadContext(group, "USD");
  if (Math.abs(b.rawNet[String(targetId)] || 0) > DUST_CENTS)
    throw new AppError("Settle up first: this member still has an unsettled balance.", 409);

  await groupRepo.removeMember(groupId, targetId);
}

/* ----------------------- Expenses and settlements ----------------------- */

export async function addExpense(userId, groupId, body) {
  const group = await assertMember(groupId, userId);
  const memberIds = group.members.map(String);

  const participants = [...new Set((body.participants?.length ? body.participants : memberIds).map(String))];
  if (!participants.every((id) => memberIds.includes(id))) throw new AppError("A participant is not in this group", 400);

  const paidBy = String(body.paidBy || userId);
  if (!memberIds.includes(paidBy)) throw new AppError("The payer is not in this group", 400);

  const amount = r2(body.amount);
  if (amount < 0.01) throw new AppError("Amount must be at least 0.01", 400);

  const splits = bal.buildSplits({
    amount,
    splitType: body.splitType,
    members: participants,
    percentages: body.percentages || {},
  });

  const expense = await expenseRepo.create({
    group: groupId,
    kind: "expense",
    paidBy,
    createdBy: userId,
    description: body.description,
    amount,
    currency: body.currency || "USD",
    splitType: body.splitType,
    splits,
    date: body.date ?? new Date(),
  });
  await groupRepo.updateById(groupId, { updatedAt: new Date() }); // float the group to the top of the list
  return expense;
}

export async function recordSettlement(userId, groupId, { from, to, amount, currency }) {
  const group = await assertMember(groupId, userId);
  if (sameId(from, to)) throw new AppError("Payer and receiver must be different people", 400);
  if (!isMember(group, from) || !isMember(group, to)) throw new AppError("Both people must be group members", 400);
  if (!sameId(userId, from) && !sameId(userId, to))
    throw new AppError("You can only record payments you made or received", 403);

  const value = r2(amount);
  if (value < 0.01) throw new AppError("Amount must be at least 0.01", 400);

  const settlement = await expenseRepo.create({
    group: groupId,
    kind: "settlement",
    paidBy: from,
    createdBy: userId,
    description: "Payment",
    amount: value,
    currency: currency || "USD",
    splitType: "settlement",
    splits: [{ user: to, amount: value }],
    date: new Date(),
  });
  await groupRepo.updateById(groupId, { updatedAt: new Date() });
  return settlement;
}

export async function removeExpense(userId, groupId, expenseId) {
  const group = await assertMember(groupId, userId);
  const expense = await expenseRepo.findOneInGroup(groupId, expenseId);
  if (!expense) throw new AppError("Entry not found", 404);

  const allowed = sameId(expense.createdBy || expense.paidBy, userId) || isOwner(group, userId);
  if (!allowed) throw new AppError("Only the person who added this entry or the group owner can delete it", 403);

  await expenseRepo.deleteOneInGroup(groupId, expenseId);
}
