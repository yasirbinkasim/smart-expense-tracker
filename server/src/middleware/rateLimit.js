import rateLimit from "express-rate-limit";

const make = (windowMs, limit, message) =>
  rateLimit({ windowMs, limit, standardHeaders: true, legacyHeaders: false, message: { message } });

// login / signup / forgot / reset
export const authLimiter = make(15 * 60 * 1000, 20, "Too many attempts. Try again in a few minutes.");
// token refresh is called automatically by the client, so it gets a looser limit
export const refreshLimiter = make(15 * 60 * 1000, 120, "Too many refresh attempts.");
// each advisor call costs an LLM request
export const advisorLimiter = make(60 * 1000, 6, "Advisor is rate limited. Wait a minute and try again.");
// each scan costs a vision-model call
export const ocrLimiter = make(60 * 1000, 10, "Too many scans. Wait a minute and try again.");
// invites reveal whether an email is registered
export const inviteLimiter = make(15 * 60 * 1000, 30, "Too many invitations. Try again later.");
