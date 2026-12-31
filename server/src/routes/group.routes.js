import { Router } from "express";
import { inviteLimiter } from "../middleware/rateLimit.js";
import * as G from "../controllers/group.controller.js";

const router = Router();

router.get("/", G.list);
router.post("/", G.create);

router.get("/:id", G.detail);
router.patch("/:id", G.update);
router.delete("/:id", G.remove);

router.get("/:id/balances", G.balances);

router.post("/:id/members", inviteLimiter, G.addMember);
router.delete("/:id/members/:userId", G.removeMember);

router.post("/:id/expenses", G.addExpense);
router.delete("/:id/expenses/:expenseId", G.removeExpense);

router.post("/:id/settlements", G.settle);

export default router;
