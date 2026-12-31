import { z } from "zod";
import * as advisor from "../services/aiAdvisor.service.js";
import { SUPPORTED } from "../services/fx.service.js";
import { parse } from "../utils/validate.js";

const querySchema = z.object({
  currency: z.enum(SUPPORTED).default("USD"),
  q: z.string().trim().max(500).optional(),
});

export async function stream(req, res, next) {
  let query;
  try {
    query = parse(querySchema, req.query); // validate before switching to SSE so errors return normal JSON
  } catch (err) {
    return next(err);
  }

  res.set({
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no", // stop nginx from buffering the stream
  });
  res.flushHeaders();

  let closed = false;
  res.on("close", () => (closed = true)); // res (not req) fires reliably when the client disconnects

  try {
    for await (const piece of advisor.stream({
      userId: req.user.id,
      budgetUsd: req.user.monthlyBudget,
      currency: query.currency,
      question: query.q,
    })) {
      if (closed) return;
      res.write(`data: ${JSON.stringify(piece)}\n\n`);
    }
    if (!closed) res.write("event: done\ndata: {}\n\n");
  } catch (err) {
    console.error("Advisor error:", err.message);
    if (!closed) res.write(`event: error\ndata: ${JSON.stringify("Advisor is unavailable right now.")}\n\n`);
  } finally {
    res.end();
  }
}
