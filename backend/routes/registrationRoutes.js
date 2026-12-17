const express = require("express");
const router = express.Router();

const {
  getMyRegistrations,
  getAllRegistrations,
} = require("../controllers/registrationController");
const { verifyToken, requireRole, requireAdmin } = require("../middleware/auth");

router.get("/mine", verifyToken, requireRole("student"), getMyRegistrations);
router.get("/", verifyToken, requireAdmin, getAllRegistrations);

module.exports = router;
