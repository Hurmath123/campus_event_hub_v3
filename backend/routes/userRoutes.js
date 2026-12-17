const express = require("express");
const router = express.Router();

const {
  listUsers,
  getUser,
  createStaff,
  updateUser,
  deleteUser,
} = require("../controllers/userController");
const { verifyToken, requireAdmin } = require("../middleware/auth");

// Everything under /users is admin-only.
router.use(verifyToken, requireAdmin);

router.get("/", listUsers);
router.get("/:id", getUser);
router.post("/staff", createStaff);
router.patch("/:id", updateUser);
router.delete("/:id", deleteUser);

module.exports = router;
