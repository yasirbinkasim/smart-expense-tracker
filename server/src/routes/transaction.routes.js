import { Router } from "express";
import * as T from "../controllers/transaction.controller.js";

const router = Router();

// Static paths must come before "/:id" or they would be captured as ids
router.get("/budget-status", T.budgetStatus);
router.get("/analytics", T.analytics);
router.get("/categories", T.categories);
router.get("/export/csv", T.exportCsv);
router.get("/export/pdf", T.exportPdf);

router.get("/", T.list);
router.post("/", T.create);
router.get("/:id", T.getOne);
router.patch("/:id", T.update);
router.delete("/:id", T.remove);

export default router;
