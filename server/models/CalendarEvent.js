const mongoose = require("mongoose");

const calendarEventSchema = new mongoose.Schema(
  {
    term: {
      type: String,
      required: true,
      // format: "2025-2026" or "2025-26"
    },
    date: {
      type: String,
      required: true,
      // format: "YYYY-MM-DD"
    },
    eventName: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
  },
  { timestamps: true }
);

// Index for faster queries
calendarEventSchema.index({ term: 1, date: 1 });

module.exports = mongoose.model("CalendarEvent", calendarEventSchema);
