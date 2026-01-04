import { Router } from "express";
import { verifyToken } from "../middleware/auth.js";
import {
  createRun,
  getUserRuns,
  getRunById,
  addTrackPoints,
  completeRun,
  pauseRun,
  resumeRun,
  discardRun,
  updateRun,
  deleteRun,
  getUserStats,
  getPublicRuns,
  getUserActiveRun,
  getLiveRunners,
} from "../controller/runController.js";

const router = Router();

// All routes require authentication except public feed
router.use(verifyToken);

// ============================================
// Stats & Feed (must be before /:id routes)
// ============================================

/**
 * GET /api/runs/stats
 * Get user's running statistics
 * Query params: period (all|week|month|year)
 */
router.get("/stats", getUserStats);

/**
 * GET /api/runs/feed
 * Get public runs feed
 * Query params: page, limit
 */
router.get("/feed", getPublicRuns);

/**
 * GET /api/runs/active
 * Get user's currently active run (if any)
 * Returns null if no active run
 */
router.get("/active", getUserActiveRun);

/**
 * GET /api/runs/live
 * Get all currently active runners (excluding current user)
 * Returns array of runners with their latest location and stats
 */
router.get("/live", getLiveRunners);

// ============================================
// CRUD Operations
// ============================================

/**
 * POST /api/runs
 * Create a new run
 * Body: { name?, trackPoints?, tags?, notes?, isPublic? }
 */
router.post("/", createRun);

/**
 * GET /api/runs
 * Get all runs for authenticated user
 * Query params: page, limit, status, sortBy, sortOrder, startDate, endDate
 */
router.get("/", getUserRuns);

/**
 * GET /api/runs/:id
 * Get a single run by ID
 */
router.get("/:id", getRunById);

/**
 * PATCH /api/runs/:id
 * Update run details (name, notes, tags, isPublic)
 */
router.patch("/:id", updateRun);

/**
 * DELETE /api/runs/:id
 * Delete a run permanently
 */
router.delete("/:id", deleteRun);

// ============================================
// Run Lifecycle Actions
// ============================================

/**
 * POST /api/runs/:id/points
 * Add track points to an active run (for live tracking)
 * Body: { points: [{ latitude, longitude, timestamp?, accuracy?, altitude? }] }
 */
router.post("/:id/points", addTrackPoints);

/**
 * POST /api/runs/:id/complete
 * Complete/finish a run
 * Body: { trackPoints?, name?, notes?, tags?, isPublic? }
 */
router.post("/:id/complete", completeRun);

/**
 * POST /api/runs/:id/pause
 * Pause an active run
 */
router.post("/:id/pause", pauseRun);

/**
 * POST /api/runs/:id/resume
 * Resume a paused run
 */
router.post("/:id/resume", resumeRun);

/**
 * POST /api/runs/:id/discard
 * Discard a run (mark as discarded, not deleted)
 */
router.post("/:id/discard", discardRun);

export default router;

