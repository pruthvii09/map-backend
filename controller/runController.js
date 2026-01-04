import runService from "../services/runService.js";

/**
 * Create a new run
 * POST /api/runs
 */
export const createRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.createRun(userId, req.body);

    res.status(201).json({
      success: true,
      message: "Run created successfully",
      data: run,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get all runs for the authenticated user
 * GET /api/runs
 */
export const getUserRuns = async (req, res) => {
  try {
    const userId = req.user.id;
    const { page, limit, status, sortBy, sortOrder, startDate, endDate } = req.query;

    const result = await runService.getUserRuns(userId, {
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 10,
      status,
      sortBy,
      sortOrder,
      startDate,
      endDate,
    });

    res.json({
      success: true,
      data: result.runs,
      pagination: result.pagination,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get a single run by ID
 * GET /api/runs/:id
 */
export const getRunById = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.getRunById(req.params.id, userId);

    if (!run) {
      return res.status(404).json({
        success: false,
        message: "Run not found",
      });
    }

    res.json({
      success: true,
      data: run,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Add track points to an active run
 * POST /api/runs/:id/points
 */
export const addTrackPoints = async (req, res) => {
  try {
    const userId = req.user.id;
    const { points } = req.body;

    if (!points || !Array.isArray(points)) {
      return res.status(400).json({
        success: false,
        message: "Points array is required",
      });
    }

    const run = await runService.addTrackPoints(req.params.id, userId, points);

    res.json({
      success: true,
      message: "Track points added successfully",
      data: {
        id: run._id,
        pointsCount: run.trackPoints.length,
        stats: run.stats,
      },
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Complete a run
 * POST /api/runs/:id/complete
 */
export const completeRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.completeRun(req.params.id, userId, req.body);

    res.json({
      success: true,
      message: "Run completed successfully",
      data: run,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Pause a run
 * POST /api/runs/:id/pause
 */
export const pauseRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.pauseRun(req.params.id, userId);

    res.json({
      success: true,
      message: "Run paused",
      data: run,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Resume a paused run
 * POST /api/runs/:id/resume
 */
export const resumeRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.resumeRun(req.params.id, userId);

    res.json({
      success: true,
      message: "Run resumed",
      data: run,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Discard a run
 * POST /api/runs/:id/discard
 */
export const discardRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.discardRun(req.params.id, userId);

    res.json({
      success: true,
      message: "Run discarded",
      data: run,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Update run details
 * PATCH /api/runs/:id
 */
export const updateRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.updateRun(req.params.id, userId, req.body);

    res.json({
      success: true,
      message: "Run updated successfully",
      data: run,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Delete a run
 * DELETE /api/runs/:id
 */
export const deleteRun = async (req, res) => {
  try {
    const userId = req.user.id;
    await runService.deleteRun(req.params.id, userId);

    res.json({
      success: true,
      message: "Run deleted successfully",
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get user's running statistics
 * GET /api/runs/stats
 */
export const getUserStats = async (req, res) => {
  try {
    const userId = req.user.id;
    const { period } = req.query; // all, week, month, year

    const stats = await runService.getUserStats(userId, period);

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get public runs feed
 * GET /api/runs/feed
 */
export const getPublicRuns = async (req, res) => {
  try {
    const { page, limit } = req.query;

    const result = await runService.getPublicRuns({
      page: parseInt(page) || 1,
      limit: parseInt(limit) || 20,
    });

    res.json({
      success: true,
      data: result.runs,
      pagination: result.pagination,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get user's currently active run (if any)
 * GET /api/runs/active
 */
export const getUserActiveRun = async (req, res) => {
  try {
    const userId = req.user.id;
    const run = await runService.getActiveRunForUser(userId);

    res.json({
      success: true,
      data: run, // Will be null if no active run
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

/**
 * Get all currently active runners
 * GET /api/runs/live
 */
export const getLiveRunners = async (req, res) => {
  try {
    const currentUserId = req.user.id;
    const runners = await runService.getAllActiveRunners();

    // Optionally filter out current user from the list
    const otherRunners = runners.filter(
      (runner) => runner.user.id.toString() !== currentUserId
    );

    res.json({
      success: true,
      data: otherRunners,
      total: otherRunners.length,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

