import jwt from "jsonwebtoken";
import crypto from "node:crypto";

export const signAccess = (userId, family) =>
  jwt.sign({ sub: String(userId), fam: family }, process.env.JWT_ACCESS_SECRET, { expiresIn: "15m" });

export const signRefresh = (userId, family) =>
  jwt.sign(
    { sub: String(userId), fam: family, jti: crypto.randomUUID() },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: "7d" }
  );

export const verifyRefresh = (token) => jwt.verify(token, process.env.JWT_REFRESH_SECRET);
export const verifyAccess = (token) => jwt.verify(token, process.env.JWT_ACCESS_SECRET);

export const hash = (value) => crypto.createHash("sha256").update(value).digest("hex");
export const randomToken = () => crypto.randomBytes(32).toString("hex");
