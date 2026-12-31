import * as userRepo from "../repositories/user.repo.js";
import { verifyAccess } from "../utils/tokens.js";
import AppError from "../utils/AppError.js";

export default async function auth(req, _res, next) {
  try {
    const token = req.cookies?.access_token;
    if (!token) throw new AppError("Not authenticated", 401);

    let payload;
    try {
      payload = verifyAccess(token);
    } catch {
      throw new AppError("Token expired or invalid", 401); // client interceptor reacts by calling /auth/refresh
    }

    const user = await userRepo.findById(payload.sub);
    if (!user) throw new AppError("Not authenticated", 401);

    req.user = user;
    req.family = payload.fam ?? null;
    next();
  } catch (err) {
    next(err);
  }
}
