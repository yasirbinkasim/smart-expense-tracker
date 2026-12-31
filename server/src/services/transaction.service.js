import PDFDocument from "pdfkit";
import * as txRepo from "../repositories/transaction.repo.js";
import * as groupRepo from "../repositories/group.repo.js";
import * as fx from "./fx.service.js";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from "../constants/categories.js";
import AppError from "../utils/AppError.js";

const r2 = (n) => Math.round(n * 100) / 100;
const blank = (v) => (v == null || String(v).trim() === "" ? null : v);
const EXPORT_LIMIT = 5000;
const LEVEL_RANK = { none: 0, ok: 0, warning: 1, exceeded: 2 };

const toRepoFilters = (q) => ({
  type: q.type,
  category: q.category,
  group: q.group,
  from: q.from,
  to: q.to,
  q: q.q,
});

async function assertGroupMember(groupId, userId) {
  const group = await groupRepo.findById(groupId);
  if (!group) throw new AppError("Group not found", 404);
  if (!group.members.some((m) => String(m) === String(userId)))
    throw new AppError("You are not a member of that group", 403);
}

/* ------------------------------ Budget ------------------------------ */

export async function getBudgetStatus(user, currency = "USD") {
  const now = new Date();
  // Calendar month in UTC. Per-user time zones would need a tz field on the user.
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const periodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
  const budgetUsd = user.monthlyBudget;

  if (!budgetUsd || budgetUsd <= 0) {
    return { enabled: false, level: "none", currency, periodStart, periodEnd };
  }

  const [totals, rates] = await Promise.all([
    txRepo.sumExpensesByCurrency(user.id, periodStart, periodEnd),
    fx.getRates(),
  ]);
  const spentUsd = totals.reduce((sum, t) => sum + fx.convertWith(rates, t.total, t._id, "USD"), 0);
  const ratio = spentUsd / budgetUsd;
  const level = ratio >= 1 ? "exceeded" : ratio >= 0.8 ? "warning" : "ok";
  const show = (usd) => r2(fx.convertWith(rates, usd, "USD", currency));
  const percent = Math.round(ratio * 1000) / 10;

  const message =
    level === "exceeded"
      ? `You have exceeded your monthly budget by ${currency} ${show(spentUsd - budgetUsd)}.`
      : `You have used ${percent}% of your monthly budget.`;

  return {
    enabled: true,
    level, // "ok" | "warning" (>= 80%) | "exceeded" (>= 100%)
    percent,
    currency,
    budget: show(budgetUsd),
    spent: show(spentUsd),
    remaining: show(Math.max(0, budgetUsd - spentUsd)),
    periodStart,
    periodEnd,
    message,
  };
}

// Runs a mutation and reports whether it pushed the user into a worse budget level
async function withBudgetCheck(user, mutate) {
  const currency = user.preferredCurrency || "USD";
  const before = await getBudgetStatus(user, currency);
  const result = await mutate();
  const budget = await getBudgetStatus(user, currency);
  const crossed = LEVEL_RANK[budget.level] > LEVEL_RANK[before.level];
  return { result, budget, alert: crossed ? { level: budget.level, message: budget.message } : null };
}

/* ------------------------------- CRUD ------------------------------- */

export async function list(user, query) {
  const { page, limit, sortBy, order } = query;
  const { items, total } = await txRepo.list(user.id, toRepoFilters(query), { page, limit, sortBy, order });
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
  };
}

export async function get(user, id) {
  const tx = await txRepo.findByIdForUser(user.id, id);
  if (!tx) throw new AppError("Transaction not found", 404);
  return tx;
}

export async function create(user, body) {
  if (body.group) await assertGroupMember(body.group, user.id);

  const { result, budget, alert } = await withBudgetCheck(user, () =>
    txRepo.create({
      user: user.id,
      type: body.type,
      amount: body.amount,
      category: body.category ?? "Other",
      merchant: blank(body.merchant),
      description: blank(body.description),
      currency: body.currency ?? user.preferredCurrency ?? "USD",
      date: body.date ?? new Date(),
      group: body.group ?? null,
    })
  );
  return { transaction: result, budget, alert };
}

export async function update(user, id, body) {
  if (body.group) await assertGroupMember(body.group, user.id);

  const patch = {};
  for (const key of ["type", "amount", "category", "currency", "date", "group"]) {
    if (body[key] !== undefined) patch[key] = body[key];
  }
  if (body.merchant !== undefined) patch.merchant = blank(body.merchant);
  if (body.description !== undefined) patch.description = blank(body.description);

  const { result, budget, alert } = await withBudgetCheck(user, () => txRepo.updateForUser(user.id, id, patch));
  if (!result) throw new AppError("Transaction not found", 404);
  return { transaction: result, budget, alert };
}

export async function remove(user, id) {
  const { result, budget } = await withBudgetCheck(user, () => txRepo.deleteForUser(user.id, id));
  if (!result) throw new AppError("Transaction not found", 404);
  return { deleted: true, id, budget };
}

export async function listCategories(user) {
  const used = await txRepo.distinctCategories(user.id);
  const merge = (defaults) => [...new Set([...defaults, ...used])].sort((a, b) => a.localeCompare(b));
  return { expense: merge(EXPENSE_CATEGORIES), income: merge(INCOME_CATEGORIES), used: used.sort() };
}

/* ------------------------------ Exports ------------------------------ */

async function loadExport(user, query) {
  const currency = query.currency || user.preferredCurrency || "USD";
  const [rows, rates] = await Promise.all([
    txRepo.findForExport(user.id, toRepoFilters(query), EXPORT_LIMIT + 1),
    fx.getRates(),
  ]);
  if (rows.length > EXPORT_LIMIT)
    throw new AppError(`Too many transactions to export (over ${EXPORT_LIMIT}). Narrow the date range.`, 413);

  const lines = rows.map((t) => ({
    date: t.date,
    type: t.type,
    category: t.category,
    merchant: t.merchant || "",
    description: t.description || "",
    amount: t.amount,
    currency: t.currency,
    converted: r2(fx.convertWith(rates, t.amount, t.currency, currency)),
  }));

  let income = 0;
  let expense = 0;
  for (const l of lines) (l.type === "income" ? (income += l.converted) : (expense += l.converted));
  const totals = { income: r2(income), expense: r2(expense), net: r2(income - expense) };

  const day = (d) => (d ? d.toISOString().slice(0, 10) : null);
  const range = { from: day(query.from), to: day(query.to) };
  const stem = `statement_${range.from || "start"}_${range.to || "latest"}`;

  return { lines, totals, currency, range, stem };
}

// Spreadsheet apps execute cells starting with = + - @ as formulas. Neutralise user text.
function csvCell(v) {
  if (typeof v === "number") return v.toFixed(2);
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function buildCsv(user, query) {
  const { lines, currency, stem } = await loadExport(user, query);
  const header = ["Date", "Type", "Category", "Merchant", "Description", "Amount", "Currency", `Amount (${currency})`];
  const body = lines.map((l) =>
    [l.date.toISOString().slice(0, 10), l.type, l.category, l.merchant, l.description, l.amount, l.currency, l.converted]
      .map(csvCell)
      .join(",")
  );
  // BOM so Excel opens UTF-8 correctly
  return { filename: `${stem}.csv`, csv: "\uFEFF" + [header.map(csvCell).join(","), ...body].join("\r\n") };
}

// Built-in PDF fonts only cover Latin-1. Replace anything else so text never renders as garbage.
const latin = (s) => String(s ?? "").replace(/[^\x20-\x7E\u00A0-\u00FF]/g, "?");
const money = (n, code) =>
  `${code} ${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// Returns an un-ended PDFKit document; the controller pipes it to the response and calls end()
export async function buildPdf(user, query) {
  const { lines, totals, currency, range, stem } = await loadExport(user, query);

  const doc = new PDFDocument({
    size: "A4",
    margin: 40,
    bufferPages: true,
    info: { Title: "Financial Statement", Author: "Expense Hub" },
  });

  const L = doc.page.margins.left;
  const W = doc.page.width - L - doc.page.margins.right;
  const INK = "#1a102f";
  const TEAL = "#008c95";
  const CORAL = "#e0445c";

  // Header band
  doc.rect(0, 0, doc.page.width, 92).fill(INK);
  doc.fillColor("#00f2fe").font("Helvetica-Bold").fontSize(20).text("Financial Statement", L, 26, { lineBreak: false });
  doc.fillColor("#ffffff").font("Helvetica").fontSize(10)
    .text(`${latin(user.name)} - ${latin(user.email)}`, L, 54, { lineBreak: false });
  const period = range.from || range.to ? `${range.from || "start"} to ${range.to || "latest"}` : "All time";
  doc.fillColor("#c9bfe8").fontSize(9)
    .text(`Period: ${period}   |   Currency: ${currency}   |   Generated: ${new Date().toISOString().slice(0, 10)}`, L, 70, { lineBreak: false });

  // Summary cards
  const gap = 12;
  const cardW = (W - gap * 2) / 3;
  [
    ["Income", totals.income, TEAL],
    ["Expenses", totals.expense, CORAL],
    ["Net", totals.net, totals.net >= 0 ? TEAL : CORAL],
  ].forEach(([label, value, color], i) => {
    const x = L + i * (cardW + gap);
    doc.roundedRect(x, 108, cardW, 52, 8).fill("#f3f0fa");
    doc.fillColor("#6b6485").font("Helvetica").fontSize(9).text(label, x + 12, 118, { lineBreak: false });
    doc.fillColor(color).font("Helvetica-Bold").fontSize(13).text(money(value, currency), x + 12, 135, { lineBreak: false });
  });

  // Table
  const cols = [
    { key: "date", label: "Date", w: 70 },
    { key: "what", label: "Merchant / Description", w: 185 },
    { key: "category", label: "Category", w: 105 },
    { key: "type", label: "Type", w: 55 },
    { key: "amount", label: `Amount (${currency})`, w: W - 70 - 185 - 105 - 55, right: true },
  ];
  const ROW_H = 20;

  const drawHeader = (y) => {
    doc.rect(L, y, W, ROW_H).fill(INK);
    let x = L;
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(9);
    for (const c of cols) {
      doc.text(c.label, x + 6, y + 6, { width: c.w - 12, align: c.right ? "right" : "left", lineBreak: false });
      x += c.w;
    }
    return y + ROW_H;
  };

  let y = drawHeader(180);

  if (!lines.length) {
    doc.fillColor("#6b6485").font("Helvetica").fontSize(11)
      .text("No transactions match the selected filters.", L, y + 20, { lineBreak: false });
  }

  lines.forEach((l, idx) => {
    if (y > doc.page.height - 70) {
      doc.addPage();
      y = drawHeader(40);
    }
    if (idx % 2 === 0) doc.rect(L, y, W, ROW_H).fill("#faf8ff");

    const cells = {
      date: l.date.toISOString().slice(0, 10),
      what: latin(l.merchant || l.description || "-"),
      category: latin(l.category),
      type: l.type === "income" ? "Income" : "Expense",
      amount: `${l.type === "income" ? "+" : "-"}${money(l.converted, currency)}`,
    };

    let x = L;
    for (const c of cols) {
      const color = c.key === "amount" || c.key === "type" ? (l.type === "income" ? TEAL : CORAL) : "#2b2540";
      doc.fillColor(color).font("Helvetica").fontSize(9)
        .text(cells[c.key], x + 6, y + 6, {
          width: c.w - 12,
          height: 12,
          ellipsis: true,
          align: c.right ? "right" : "left",
        });
      x += c.w;
    }
    y += ROW_H;
  });

  // Footer on every page (margin zeroed temporarily to avoid auto page breaks)
  const pages = doc.bufferedPageRange();
  for (let i = 0; i < pages.count; i++) {
    doc.switchToPage(pages.start + i);
    const saved = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.fillColor("#8a83a3").font("Helvetica").fontSize(8)
      .text(`Page ${i + 1} of ${pages.count}   |   Amounts converted at current exchange rates`, L, doc.page.height - 28, {
        width: W,
        align: "center",
        lineBreak: false,
      });
    doc.page.margins.bottom = saved;
  }

  return { filename: `${stem}.pdf`, doc };
}

/* ----------------------------- Analytics ----------------------------- */

const DAY = 86_400_000;
const utcDay = (d) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

export async function getAnalytics(user, currency = "USD") {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth();
  const monthStart = new Date(Date.UTC(y, m, 1));
  const nextMonth = new Date(Date.UTC(y, m + 1, 1));
  const sixMonthsAgo = new Date(Date.UTC(y, m - 5, 1));
  const today = utcDay(now);
  const historyStart = new Date(today - 29 * DAY);

  const [rates, monthRows, categoryRows, monthlyRows, dailyRows, allRows] = await Promise.all([
    fx.getRates(),
    txRepo.totalsByTypeCurrency(user.id, monthStart, nextMonth),
    txRepo.expenseByCategory(user.id, monthStart, nextMonth),
    txRepo.totalsByPeriod(user.id, sixMonthsAgo, "%Y-%m"),
    txRepo.totalsByPeriod(user.id, historyStart, "%Y-%m-%d"),
    txRepo.totalsByTypeCurrency(user.id),
  ]);

  const conv = (amount, cur) => fx.convertWith(rates, amount, cur, currency);
  const sumType = (rows, type) =>
    rows.filter((r) => r._id.type === type).reduce((s, r) => s + conv(r.total, r._id.currency), 0);

  // Category breakdown for the current month (top 7, remainder grouped)
  const byCategory = new Map();
  for (const r of categoryRows) {
    byCategory.set(r._id.category, (byCategory.get(r._id.category) || 0) + conv(r.total, r._id.currency));
  }
  const sorted = [...byCategory]
    .map(([name, value]) => ({ name, value: r2(value) }))
    .sort((a, b) => b.value - a.value);
  const TOP = 7;
  const categories =
    sorted.length > TOP
      ? [...sorted.slice(0, TOP), { name: "Everything else", value: r2(sorted.slice(TOP).reduce((s, c) => s + c.value, 0)) }]
      : sorted;

  // Six calendar months, oldest first, zero-filled
  const monthly = [];
  for (let i = 5; i >= 0; i--) {
    monthly.push({ month: new Date(Date.UTC(y, m - i, 1)).toISOString().slice(0, 7), income: 0, expense: 0 });
  }
  for (const r of monthlyRows) {
    const bucket = monthly.find((b) => b.month === r._id.period);
    if (bucket) bucket[r._id.type] += conv(r.total, r._id.currency);
  }
  monthly.forEach((b) => {
    b.income = r2(b.income);
    b.expense = r2(b.expense);
  });

  // Last 30 days, day by day
  const dayMap = new Map();
  for (const r of dailyRows) {
    const e = dayMap.get(r._id.period) || { income: 0, expense: 0 };
    e[r._id.type] += conv(r.total, r._id.currency);
    dayMap.set(r._id.period, e);
  }
  let income30 = 0;
  let expense30 = 0;
  const days = [];
  for (let i = 0; i < 30; i++) {
    const key = isoDay(historyStart.getTime() + i * DAY);
    const e = dayMap.get(key) || { income: 0, expense: 0 };
    income30 += e.income;
    expense30 += e.expense;
    days.push({ key, ...e });
  }

  // "Balance" = all recorded income minus all recorded expenses
  const balance = sumType(allRows, "income") - sumType(allRows, "expense");
  let running = balance - (income30 - expense30);
  const points = days.map((d) => {
    running += d.income - d.expense;
    return { date: d.key, actual: r2(running), projected: null, noIncome: null };
  });
  points[points.length - 1].actual = r2(balance);

  // Burn-rate forecast: extend the 30-day average for 90 days
  const dailyNet = (income30 - expense30) / 30;
  const dailyExpense = expense30 / 30;
  const last = points[points.length - 1];
  last.projected = last.actual;
  last.noIncome = last.actual;
  for (let d = 3; d <= 90; d += 3) {
    points.push({
      date: isoDay(today + d * DAY),
      actual: null,
      projected: r2(balance + dailyNet * d),
      noIncome: r2(balance - dailyExpense * d),
    });
  }

  const runwayDays = balance <= 0 ? 0 : dailyNet < 0 ? Math.floor(balance / -dailyNet) : null; // null = sustainable
  const noIncomeRunwayDays = balance <= 0 ? 0 : dailyExpense > 0 ? Math.floor(balance / dailyExpense) : null;

  const monthIncome = sumType(monthRows, "income");
  const monthExpense = sumType(monthRows, "expense");

  return {
    currency,
    hasData: allRows.length > 0,
    summary: {
      monthIncome: r2(monthIncome),
      monthExpense: r2(monthExpense),
      monthNet: r2(monthIncome - monthExpense),
      balance: r2(balance),
    },
    categories,
    monthly,
    forecast: {
      today: isoDay(today),
      points,
      balance: r2(balance),
      dailyExpense: r2(dailyExpense),
      dailyNet: r2(dailyNet),
      runwayDays,
      noIncomeRunwayDays,
    },
  };
}
