import { Router } from "express";
import authRoutes from "./authRoutes.js";
import runRoutes from "./runRoutes.js";

const router = Router();

router.use("/auth", authRoutes);
router.use("/runs", runRoutes);

// Add more route modules here as app scales
// router.use("/users", userRoutes);

export default router;

