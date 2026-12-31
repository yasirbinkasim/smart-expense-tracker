import * as ocrService from "../services/ocr.service.js";
import asyncHandler from "../utils/asyncHandler.js";

// Returns suggested fields only. The client shows them in the form, the user confirms,
// then the client calls POST /api/transactions. Nothing is saved here.
export const scan = asyncHandler(async (req, res) => {
  res.json(await ocrService.scanReceipt(req.file));
});
