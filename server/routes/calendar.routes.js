const express = require("express");
const router = express.Router();

/* MIDDLEWARE */
const auth = require("../middleware/auth");

/* MODEL */
const CalendarEvent = require("../models/CalendarEvent");

/* =====================================================
   PUBLIC GET EVENTS (READ-ONLY, optional term filter)
   ===================================================== */
router.get("/public/events", async (req, res) => {
  try {
    const { term } = req.query;
    const query = {};
    if (term) query.term = term;

    const events = await CalendarEvent.find(query).sort({ date: 1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ msg: "Error fetching public events", error: error.message });
  }
});

/* =====================================================
   GET ALL EVENTS (with optional term filter)
   ===================================================== */
router.get("/events", auth, async (req, res) => {
  try {
    const { term } = req.query;
    let query = {};
    if (term) query.term = term;

    const events = await CalendarEvent.find(query).sort({ date: 1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ msg: "Error fetching events", error: error.message });
  }
});

/* =====================================================
   GET EVENTS FOR SPECIFIC TERM
   ===================================================== */
router.get("/events/:term", auth, async (req, res) => {
  try {
    const { term } = req.params;
    const events = await CalendarEvent.find({ term }).sort({ date: 1 });
    res.json(events);
  } catch (error) {
    res.status(500).json({ msg: "Error fetching events", error: error.message });
  }
});

/* =====================================================
   CREATE EVENT
   ===================================================== */
router.post("/events", auth, async (req, res) => {
  try {
    const { term, date, eventName, description } = req.body;

    /* -------- VALIDATION -------- */
    if (!term || !date || !eventName) {
      return res.status(400).json({
        msg: "term, date, and eventName are required",
      });
    }

    const newEvent = new CalendarEvent({
      term,
      date,
      eventName,
      description,
      createdBy: req.user.id,
    });

    await newEvent.save();
    res.status(201).json({
      msg: "Event created successfully",
      event: newEvent,
    });
  } catch (error) {
    res.status(500).json({ msg: "Error creating event", error: error.message });
  }
});

/* =====================================================
   UPDATE EVENT
   ===================================================== */
router.put("/events/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { term, date, eventName, description } = req.body;

    const updatedEvent = await CalendarEvent.findByIdAndUpdate(
      id,
      { term, date, eventName, description },
      { new: true }
    );

    if (!updatedEvent) {
      return res.status(404).json({ msg: "Event not found" });
    }

    res.json({
      msg: "Event updated successfully",
      event: updatedEvent,
    });
  } catch (error) {
    res.status(500).json({ msg: "Error updating event", error: error.message });
  }
});

/* =====================================================
   DELETE EVENT
   ===================================================== */
router.delete("/events/:id", auth, async (req, res) => {
  try {
    const { id } = req.params;

    const deletedEvent = await CalendarEvent.findByIdAndDelete(id);

    if (!deletedEvent) {
      return res.status(404).json({ msg: "Event not found" });
    }

    res.json({
      msg: "Event deleted successfully",
      event: deletedEvent,
    });
  } catch (error) {
    res.status(500).json({ msg: "Error deleting event", error: error.message });
  }
});

/* =====================================================
   DELETE ALL EVENTS FOR A TERM
   ===================================================== */
router.delete("/events/term/:term", auth, async (req, res) => {
  try {
    const { term } = req.params;

    const result = await CalendarEvent.deleteMany({ term });

    res.json({
      msg: `Deleted ${result.deletedCount} events for term ${term}`,
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    res.status(500).json({
      msg: "Error deleting events",
      error: error.message,
    });
  }
});

/* =====================================================
   BULK IMPORT EVENTS FROM CSV
   ===================================================== */
router.post("/events/import", auth, async (req, res) => {
  try {
    const { term, events } = req.body;

    if (!term || !Array.isArray(events) || events.length === 0) {
      return res.status(400).json({
        msg: "term and events array are required",
      });
    }

    // Add createdBy to all events
    const eventsWithUser = events.map((event) => ({
      ...event,
      term,
      createdBy: req.user.id,
    }));

    // Insert all events
    const insertedEvents = await CalendarEvent.insertMany(eventsWithUser);

    res.status(201).json({
      msg: `Imported ${insertedEvents.length} events`,
      count: insertedEvents.length,
      events: insertedEvents,
    });
  } catch (error) {
    res.status(500).json({
      msg: "Error importing events",
      error: error.message,
    });
  }
});

/* =====================================================
   EXPORT EVENTS AS CSV
   ===================================================== */
router.post("/events/export", auth, async (req, res) => {
  try {
    const { term } = req.body;

    let query = {};
    if (term) query.term = term;

    const events = await CalendarEvent.find(query).sort({ date: 1 });

    // Convert to CSV format
    let csv = "Date,Event Name,Description,Term\n";

    events.forEach((event) => {
      const escapedEvent = (event.eventName || "").replace(/"/g, '""');
      const escapedDesc = (event.description || "").replace(/"/g, '""');
      csv += `${event.date},"${escapedEvent}","${escapedDesc}",${event.term}\n`;
    });

    res.setHeader("Content-Type", "text/csv");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="calendar-events-${term || "all"}-${new Date().getTime()}.csv"`
    );
    res.send(csv);
  } catch (error) {
    res.status(500).json({
      msg: "Error exporting events",
      error: error.message,
    });
  }
});

module.exports = router;
