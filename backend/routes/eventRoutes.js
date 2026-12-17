const express = require("express");
const router = express.Router();

const {
  getEvents,
  getMyEvents,
  getStats,
  getEventById,
  createEvent,
  updateEvent,
  patchEvent,
  reviewEvent,
  deleteEvent,
  uploadPoster,
} = require("../controllers/eventController");

const {
  register,
  cancelRegistration,
  getEventParticipants,
  getFeedback,
  submitFeedback,
} = require("../controllers/registrationController");

const {
  verifyToken,
  optionalAuth,
  requireRole,
  requireAdmin,
  requireStaffOrAdmin,
} = require("../middleware/auth");

// ---- Reading --------------------------------------------------------------
// NOTE: fixed paths (/mine, /stats) must be declared before /:id
router.get("/", optionalAuth, getEvents);
router.get("/mine", verifyToken, requireStaffOrAdmin, getMyEvents);
router.get("/stats", verifyToken, requireAdmin, getStats);
router.get("/:id", optionalAuth, getEventById);

// ---- Writing (staff + admin; staff ownership is enforced in the SQL) ------
router.post("/upload-poster", verifyToken, requireStaffOrAdmin, uploadPoster);
router.post("/", verifyToken, requireStaffOrAdmin, createEvent);
router.put("/:id", verifyToken, requireStaffOrAdmin, updateEvent);
router.patch("/:id", verifyToken, requireStaffOrAdmin, patchEvent);
router.delete("/:id", verifyToken, requireStaffOrAdmin, deleteEvent);

// ---- Approval (admin) -----------------------------------------------------
router.patch("/:id/approval", verifyToken, requireAdmin, reviewEvent);

// ---- Feedback & ratings ---------------------------------------------------
router.get("/:id/feedback", optionalAuth, getFeedback);
router.post("/:id/feedback", verifyToken, requireRole("student"), submitFeedback);

// ---- Registrations --------------------------------------------------------
router.post("/:id/register", verifyToken, requireRole("student"), register);
router.delete("/:id/register", verifyToken, requireRole("student"), cancelRegistration);
router.get("/:id/registrations", verifyToken, requireStaffOrAdmin, getEventParticipants);

module.exports = router;
