import { Router } from "express";
import { signUp, signIn, getMe } from "../controller/authController.js";
import { verifyToken } from "../middleware/auth.js";

const router = Router();

router.post("/signup", signUp);
router.post("/signin", signIn);
router.get("/me", verifyToken, getMe);

export default router;

