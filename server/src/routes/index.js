import { Router } from "express";
import auth from "../middleware/auth.js";
import receiptUpload from "../middleware/receiptUpload.js";
import { authLimiter, refreshLimiter, advisorLimiter, ocrLimiter } from "../middleware/rateLimit.js";
import * as A from "../controllers/auth.controller.js";
import * as AI from "../controllers/advisor.controller.js";
import * as FX from "../controllers/fx.controller.js";
import * as OCR from "../controllers/ocr.controller.js";
import profileRoutes from "./profile.routes.js";
import transactionRoutes from "./transaction.routes.js";
import groupRoutes from "./group.routes.js";

const router = Router();

router.get("/health", (_req, res) => res.json({ ok: true, uptime: process.uptime() }));

// Public
router.post("/auth/signup", authLimiter, A.signup);
router.post("/auth/login", authLimiter, A.login);
router.post("/auth/refresh", refreshLimiter, A.refresh);
router.post("/auth/logout", A.logout);
router.post("/auth/forgot-password", authLimiter, A.forgot);
router.post("/auth/reset-password", authLimiter, A.reset);

// Everything below requires a valid access cookie
router.use(auth);

router.get("/auth/me", A.me);
router.get("/auth/sessions", A.listSessions);
router.delete("/auth/sessions/:id", A.revokeSession);

router.use("/profile", profileRoutes);
router.use("/transactions", transactionRoutes);
router.use("/groups", groupRoutes);

router.post("/ocr/scan", ocrLimiter, receiptUpload.single("receipt"), OCR.scan);

router.get("/fx/rates", FX.rates);

router.get("/advisor/stream", advisorLimiter, AI.stream);

export default router;
