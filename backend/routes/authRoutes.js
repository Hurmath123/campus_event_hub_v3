const express = require("express");
const router = express.Router();

const { register, login, me, updateProfile, changePassword } = require("../controllers/authController");
const { verifyToken } = require("../middleware/auth");

router.post("/register", register);
router.post("/login", login);
router.get("/me", verifyToken, me);
router.patch("/profile", verifyToken, updateProfile);
router.patch("/password", verifyToken, changePassword);

module.exports = router;
