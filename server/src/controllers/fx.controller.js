import * as fx from "../services/fx.service.js";
import asyncHandler from "../utils/asyncHandler.js";

export const rates = asyncHandler(async (_req, res) => res.json(await fx.getRatesInfo()));
