import Run from "../models/Run.js";

/**
 * Run Service - Business logic for run operations
 */
class RunService {
  /**
   * Create a new run
   */
  async createRun(userId, runData) {
    const run = new Run({
      user: userId,
      name: runData.name,
      trackPoints: runData.trackPoints || [],
      startedAt: runData.startedAt || new Date(),
      status: "active",
      tags: runData.tags || [],
      notes: runData.notes || "",
      isPublic: runData.isPublic || false,
    });

    await run.save();
    return run;
  }

  /**
   * Get run by ID
   */
  async getRunById(runId, userId = null) {
    const query = { _id: runId };

    // If userId provided, ensure user owns the run or it's public
    if (userId) {
      query.$or = [{ user: userId }, { isPublic: true }];
    }

    const run = await Run.findOne(query).populate("user", "name email");
    return run;
  }

  /**
   * Get all runs for a user with pagination
   */
  async getUserRuns(userId, options = {}) {
    const {
      page = 1,
      limit = 10,
      status,
      sortBy = "createdAt",
      sortOrder = "desc",
      startDate,
      endDate,
    } = options;

    const query = { user: userId };

    // Filter by status
    if (status) {
      query.status = status;
    }

    // Filter by date range
    if (startDate || endDate) {
      query.startedAt = {};
      if (startDate) query.startedAt.$gte = new Date(startDate);
      if (endDate) query.startedAt.$lte = new Date(endDate);
    }

    const skip = (page - 1) * limit;
    const sort = { [sortBy]: sortOrder === "desc" ? -1 : 1 };

    const [runs, total] = await Promise.all([
      Run.find(query)
        .select("-trackPoints") // Exclude track points for list view
        .sort(sort)
        .skip(skip)
        .limit(limit),
      Run.countDocuments(query),
    ]);

    return {
      runs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Add track points to an active run (for live tracking)
   */
  async addTrackPoints(runId, userId, points) {
    const run = await Run.findOne({
      _id: runId,
      user: userId,
      status: { $in: ["active", "paused"] },
    });

    if (!run) {
      throw new Error("Run not found or not active");
    }

    // Add new points
    run.trackPoints.push(...points);
    await run.save();

    return run;
  }

  /**
   * Complete a run
   */
  async completeRun(runId, userId, finalData = {}) {
    const run = await Run.findOne({
      _id: runId,
      user: userId,
    });

    if (!run) {
      throw new Error("Run not found");
    }

    // Add any final track points
    if (finalData.trackPoints && finalData.trackPoints.length > 0) {
      run.trackPoints.push(...finalData.trackPoints);
    }

    // Update run data
    run.status = "completed";
    run.endedAt = new Date();

    if (finalData.name) run.name = finalData.name;
    if (finalData.notes) run.notes = finalData.notes;
    if (finalData.tags) run.tags = finalData.tags;
    if (typeof finalData.isPublic === "boolean")
      run.isPublic = finalData.isPublic;

    await run.save();
    return run;
  }

  /**
   * Pause a run
   */
  async pauseRun(runId, userId) {
    const run = await Run.findOneAndUpdate(
      { _id: runId, user: userId, status: "active" },
      { status: "paused" },
      { new: true }
    );

    if (!run) {
      throw new Error("Run not found or not active");
    }

    return run;
  }

  /**
   * Resume a paused run
   */
  async resumeRun(runId, userId) {
    const run = await Run.findOneAndUpdate(
      { _id: runId, user: userId, status: "paused" },
      { status: "active" },
      { new: true }
    );

    if (!run) {
      throw new Error("Run not found or not paused");
    }

    return run;
  }

  /**
   * Discard a run
   */
  async discardRun(runId, userId) {
    const run = await Run.findOneAndUpdate(
      { _id: runId, user: userId, status: { $in: ["active", "paused"] } },
      { status: "discarded" },
      { new: true }
    );

    if (!run) {
      throw new Error("Run not found or already completed");
    }

    return run;
  }

  /**
   * Delete a run permanently
   */
  async deleteRun(runId, userId) {
    const result = await Run.findOneAndDelete({
      _id: runId,
      user: userId,
    });

    if (!result) {
      throw new Error("Run not found");
    }

    return { success: true, message: "Run deleted successfully" };
  }

  /**
   * Update run details (name, notes, tags, etc.)
   */
  async updateRun(runId, userId, updates) {
    const allowedUpdates = ["name", "notes", "tags", "isPublic"];
    const filteredUpdates = {};

    for (const key of allowedUpdates) {
      if (updates[key] !== undefined) {
        filteredUpdates[key] = updates[key];
      }
    }

    const run = await Run.findOneAndUpdate(
      { _id: runId, user: userId },
      filteredUpdates,
      { new: true }
    );

    if (!run) {
      throw new Error("Run not found");
    }

    return run;
  }

  /**
   * Get user's running statistics summary
   */
  async getUserStats(userId, period = "all") {
    const matchStage = {
      user: userId,
      status: "completed",
    };

    // Add date filter based on period
    const now = new Date();
    if (period === "week") {
      matchStage.startedAt = {
        $gte: new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      };
    } else if (period === "month") {
      matchStage.startedAt = {
        $gte: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000),
      };
    } else if (period === "year") {
      matchStage.startedAt = {
        $gte: new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000),
      };
    }

    const stats = await Run.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: null,
          totalRuns: { $sum: 1 },
          totalDistance: { $sum: "$stats.distance" },
          totalDuration: { $sum: "$stats.duration" },
          totalCalories: { $sum: "$stats.calories" },
          totalElevationGain: { $sum: "$stats.elevationGain" },
          avgDistance: { $avg: "$stats.distance" },
          avgDuration: { $avg: "$stats.duration" },
          avgPace: { $avg: "$stats.avgPace" },
          avgSpeed: { $avg: "$stats.avgSpeed" },
          longestRun: { $max: "$stats.distance" },
          fastestPace: { $min: "$stats.avgPace" },
        },
      },
    ]);

    return (
      stats[0] || {
        totalRuns: 0,
        totalDistance: 0,
        totalDuration: 0,
        totalCalories: 0,
        totalElevationGain: 0,
        avgDistance: 0,
        avgDuration: 0,
        avgPace: 0,
        avgSpeed: 0,
        longestRun: 0,
        fastestPace: 0,
      }
    );
  }

  /**
   * Get public runs feed (for social features)
   */
  async getPublicRuns(options = {}) {
    const { page = 1, limit = 20 } = options;
    const skip = (page - 1) * limit;

    const [runs, total] = await Promise.all([
      Run.find({ isPublic: true, status: "completed" })
        .select("-trackPoints")
        .populate("user", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Run.countDocuments({ isPublic: true, status: "completed" }),
    ]);

    return {
      runs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Get user's currently active run (if any)
   */
  async getActiveRunForUser(userId) {
    const run = await Run.findOne({
      user: userId,
      status: "active",
    }).populate("user", "name email");

    return run;
  }

  /**
   * Get all currently active runners with their latest location and stats
   */
  async getAllActiveRunners() {
    const activeRuns = await Run.find({ status: "active" })
      .populate("user", "name email")
      .select("user trackPoints stats startedAt");

    // Transform to include only relevant data for live display
    return activeRuns.map((run) => {
      const lastPoint =
        run.trackPoints.length > 0
          ? run.trackPoints[run.trackPoints.length - 1]
          : null;

      // Calculate current duration
      const duration = Math.floor((Date.now() - new Date(run.startedAt).getTime()) / 1000);

      return {
        runId: run._id,
        user: {
          id: run.user._id,
          name: run.user.name,
          email: run.user.email,
        },
        currentLocation: lastPoint
          ? {
              latitude: lastPoint.latitude,
              longitude: lastPoint.longitude,
            }
          : null,
        stats: {
          distance: run.stats?.distance || 0,
          duration: duration,
          pointCount: run.trackPoints.length,
        },
        startedAt: run.startedAt,
      };
    });
  }
}

export default new RunService();
