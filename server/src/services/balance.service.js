import AppError from "../utils/AppError.js";

const toCents = (n) => Math.round(n * 100);

// Largest-remainder allocation: splits `totalCents` proportionally to `weights`
// into integers that always add up to exactly `totalCents`.
export function allocate(totalCents, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!(sum > 0)) throw new AppError("There is nothing to split", 400);

  const exact = weights.map((w) => (totalCents * w) / sum);
  const parts = exact.map(Math.floor);
  const remainder = totalCents - parts.reduce((a, b) => a + b, 0);

  const order = exact
    .map((x, i) => ({ i, frac: x - Math.floor(x) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; k < remainder; k++) parts[order[k].i] += 1;
  return parts;
}

export function buildSplits({ amount, splitType, members, percentages = {} }) {
  if (!members.length) throw new AppError("Pick at least one participant", 400);
  const cents = toCents(amount);

  if (splitType === "equal") {
    const parts = allocate(cents, members.map(() => 1));
    return members.map((user, i) => ({ user, amount: parts[i] / 100 }));
  }

  if (splitType === "percentage") {
    const weights = members.map((u) => Number(percentages[u] ?? 0));
    if (weights.some((w) => !Number.isFinite(w) || w < 0 || w > 100))
      throw new AppError("Each percentage must be between 0 and 100", 400);
    if (Math.abs(weights.reduce((a, b) => a + b, 0) - 100) > 0.001)
      throw new AppError("Percentages must total 100", 400);

    const parts = allocate(cents, weights);
    return members.map((user, i) => ({ user, percent: weights[i], amount: parts[i] / 100 }));
  }

  throw new AppError("Unsupported split type", 400);
}

/**
 * Aggregates every expense and settlement into per-person integer cents:
 *   net   > 0  is owed money, < 0 owes money (settlements included, so repayments reduce debts)
 *   paid  = what each person fronted for group spending
 *   share = each person's portion of group spending
 * Every record is converted to cents once and split with allocate(), so the nets sum to exactly 0.
 */
export function computeLedger(expenses, convert) {
  const net = {};
  const paid = {};
  const share = {};
  const add = (map, key, value) => {
    map[key] = (map[key] || 0) + value;
  };

  for (const e of expenses) {
    if (!e.splits?.length) continue;
    const weights = e.splits.map((s) => s.amount);
    if (!(weights.reduce((a, b) => a + b, 0) > 0)) continue;

    const total = toCents(convert(e.amount, e.currency));
    const parts = allocate(total, weights);
    const payer = String(e.paidBy);

    add(net, payer, total);
    e.splits.forEach((s, i) => add(net, String(s.user), -parts[i]));

    if (e.kind !== "settlement") {
      add(paid, payer, total);
      e.splits.forEach((s, i) => add(share, String(s.user), parts[i]));
    }
  }
  return { net, paid, share };
}

/**
 * Debt minimisation. Input: net cents per user. Output: transfers (amount in currency units).
 * Pass 1 settles any debtor/creditor pair with identical amounts in one transfer.
 * Pass 2 matches the largest remaining debtor with the largest remaining creditor.
 * Result: at most (people with a balance - 1) transfers. The true minimum is NP-hard.
 */
export function settle(netCents) {
  const creditors = [];
  const debtors = [];
  for (const [user, v] of Object.entries(netCents)) {
    if (v > 0) creditors.push({ user, amt: v });
    else if (v < 0) debtors.push({ user, amt: -v });
  }

  const transfers = [];
  const push = (from, to, cents) => transfers.push({ from, to, amount: cents / 100 });

  for (const d of debtors) {
    const match = creditors.find((c) => c.amt > 0 && c.amt === d.amt);
    if (d.amt > 0 && match) {
      push(d.user, match.user, d.amt);
      d.amt = 0;
      match.amt = 0;
    }
  }

  const byAmount = (a, b) => b.amt - a.amt || a.user.localeCompare(b.user);
  const cs = creditors.filter((c) => c.amt > 0).sort(byAmount);
  const ds = debtors.filter((d) => d.amt > 0).sort(byAmount);

  let i = 0;
  let j = 0;
  while (i < ds.length && j < cs.length) {
    const pay = Math.min(ds[i].amt, cs[j].amt);
    push(ds[i].user, cs[j].user, pay);
    ds[i].amt -= pay;
    cs[j].amt -= pay;
    if (ds[i].amt === 0) i++;
    if (cs[j].amt === 0) j++;
  }
  return transfers;
}
