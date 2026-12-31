import { Router } from "express";
import upload from "../middleware/upload.js";
import * as P from "../controllers/profile.controller.js";

const router = Router();

router.patch("/", P.updateDetails);
router.post("/avatar", upload.single("avatar"), P.uploadAvatar);
router.post("/password", P.changePassword);

export default router;
