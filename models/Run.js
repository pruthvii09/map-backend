import mongoose from "mongoose";

// Schema for individual track points
const trackPointSchema = new mongoose.Schema(
  {
    latitude: {
      type: Number,
      required: true,
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: true,
      min: -180,
      max: 180,
    },
    altitude: {
      type: Number,
      default: null,
    },
    accuracy: {
      type: Number,
      default: null,
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

// Main Run schema
const runSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      default: function () {
        return `Run on ${new Date().toLocaleDateString()}`;
      },
    },
    // Track points array - embedded for fast reads
    trackPoints: {
      type: [trackPointSchema],
      default: [],
    },
    // Summary statistics (calculated on save for fast queries)
    stats: {
      distance: {
        type: Number, // in meters
        default: 0,
      },
      duration: {
        type: Number, // in seconds
        default: 0,
      },
      avgPace: {
        type: Number, // min/km
        default: 0,
      },
      avgSpeed: {
        type: Number, // km/h
        default: 0,
      },
      elevationGain: {
        type: Number, // in meters
        default: 0,
      },
      calories: {
        type: Number,
        default: 0,
      },
    },
    // Start and end locations for quick access
    startLocation: {
      latitude: Number,
      longitude: Number,
      address: String, // Optional reverse geocoded address
    },
    endLocation: {
      latitude: Number,
      longitude: Number,
      address: String,
    },
    // Timestamps for the actual run (not document creation)
    startedAt: {
      type: Date,
      required: true,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    // Run status
    status: {
      type: String,
      enum: ["active", "paused", "completed", "discarded"],
      default: "active",
    },
    // Weather conditions (optional, can be fetched from weather API)
    weather: {
      temperature: Number, // celsius
      humidity: Number, // percentage
      condition: String, // sunny, cloudy, rainy, etc.
    },
    // Tags for organization
    tags: {
      type: [String],
      default: [],
    },
    // Notes from user
    notes: {
      type: String,
      default: "",
    },
    // Privacy setting
    isPublic: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Indexes for common queries
runSchema.index({ user: 1, createdAt: -1 }); // User's runs sorted by date
runSchema.index({ user: 1, status: 1 }); // User's runs by status
runSchema.index({ startedAt: -1 }); // Global runs sorted by date
runSchema.index({ "stats.distance": -1 }); // Leaderboard by distance
runSchema.index({ isPublic: 1, createdAt: -1 }); // Public runs feed

// Virtual for formatted duration
runSchema.virtual("formattedDuration").get(function () {
  const seconds = this.stats.duration;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins}:${secs.toString().padStart(2, "0")}`;
});

// Virtual for formatted distance
runSchema.virtual("formattedDistance").get(function () {
  const meters = this.stats.distance;
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)} m`;
});

// Static method: Calculate distance between two points using Haversine formula
runSchema.statics.calculateDistance = function (lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

// Instance method: Calculate and update stats from track points
runSchema.methods.calculateStats = function () {
  const points = this.trackPoints;

  if (points.length < 2) {
    return this.stats;
  }

  // Calculate total distance
  let totalDistance = 0;
  let elevationGain = 0;

  for (let i = 1; i < points.length; i++) {
    totalDistance += this.constructor.calculateDistance(
      points[i - 1].latitude,
      points[i - 1].longitude,
      points[i].latitude,
      points[i].longitude
    );

    // Calculate elevation gain if altitude data available
    if (points[i].altitude && points[i - 1].altitude) {
      const altDiff = points[i].altitude - points[i - 1].altitude;
      if (altDiff > 0) {
        elevationGain += altDiff;
      }
    }
  }

  // Calculate duration
  const startTime = new Date(points[0].timestamp).getTime();
  const endTime = new Date(points[points.length - 1].timestamp).getTime();
  const duration = Math.floor((endTime - startTime) / 1000);

  // Calculate pace and speed
  const distanceKm = totalDistance / 1000;
  const durationMin = duration / 60;
  const durationHr = duration / 3600;

  const avgPace = distanceKm > 0 ? durationMin / distanceKm : 0; // min/km
  const avgSpeed = durationHr > 0 ? distanceKm / durationHr : 0; // km/h

  // Estimate calories (rough approximation: ~60 cal/km for running)
  const calories = Math.round(distanceKm * 60);

  this.stats = {
    distance: Math.round(totalDistance),
    duration,
    avgPace: Math.round(avgPace * 100) / 100,
    avgSpeed: Math.round(avgSpeed * 100) / 100,
    elevationGain: Math.round(elevationGain),
    calories,
  };

  return this.stats;
};

// Pre-save middleware to update stats and locations
runSchema.pre("save", function () {
  const points = this.trackPoints;

  if (points.length > 0) {
    // Set start location
    this.startLocation = {
      latitude: points[0].latitude,
      longitude: points[0].longitude,
    };

    // Set end location
    this.endLocation = {
      latitude: points[points.length - 1].latitude,
      longitude: points[points.length - 1].longitude,
    };

    // Calculate stats
    this.calculateStats();
  }
});

const Run = mongoose.model("Run", runSchema);

export default Run;

