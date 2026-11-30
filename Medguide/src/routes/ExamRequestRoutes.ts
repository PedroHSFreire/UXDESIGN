import { Router } from "express";
import { ExamRequestController } from "../controllers/ExamRequestController.js";
import { authenticate } from "../middleware/auth.js";

const router = Router();
router.use(authenticate);
router.get("/mine", ExamRequestController.listMine);
router.post("/", ExamRequestController.create);
router.put("/:id/status", ExamRequestController.updateStatus);

export default router;
