export const SUPPORTED = ["USD", "INR", "EUR"];

// Units of each currency per 1 USD. Used in mock mode and as the fallback if the live API fails.
const FALLBACK = { USD: 1, INR: 83.2, EUR: 0.92 };
const TTL_MS = 60 * 60 * 1000;
const API_URL = "https://open.er-api.com/v6/latest/USD";

let cache = { rates: FALLBACK, fetchedAt: 0, source: "fallback" };
let inflight = null;

async function fetchLive() {
  const res = await fetch(API_URL, { signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`FX API responded ${res.status}`);
  const json = await res.json();
  if (json.result !== "success" || !json.rates) throw new Error("FX API returned an unexpected payload");

  const rates = {};
  for (const c of SUPPORTED) {
    if (typeof json.rates[c] !== "number") throw new Error(`Missing rate for ${c}`);
    rates[c] = json.rates[c];
  }
  cache = { rates, fetchedAt: Date.now(), source: "live" };
}

async function ensureFresh() {
  if (process.env.FX_MODE === "mock") {
    if (!cache.fetchedAt) cache = { rates: FALLBACK, fetchedAt: Date.now(), source: "mock" };
    return;
  }
  if (Date.now() - cache.fetchedAt < TTL_MS) return;

  inflight ||= fetchLive()
    .catch((err) => {
      console.warn("FX refresh failed, using last known rates:", err.message);
      // Back off for 5 minutes instead of retrying on every request
      cache = { ...cache, fetchedAt: Date.now() - TTL_MS + 5 * 60 * 1000 };
    })
    .finally(() => (inflight = null));
  await inflight;
}

export async function getRates() {
  await ensureFresh();
  return { ...cache.rates };
}

export async function getRatesInfo() {
  await ensureFresh();
  return { base: "USD", rates: { ...cache.rates }, source: cache.source, fetchedAt: new Date(cache.fetchedAt).toISOString() };
}

// Pure conversion with a rates table you already fetched (use inside loops)
export function convertWith(rates, amount, from, to) {
  if (!rates[from] || !rates[to]) throw new Error(`Unsupported currency: ${from} -> ${to}`);
  return (amount / rates[from]) * rates[to];
}

export async function convert(amount, from, to) {
  return convertWith(await getRates(), amount, from, to);
}
