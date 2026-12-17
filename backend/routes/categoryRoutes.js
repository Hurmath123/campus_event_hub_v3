const express = require("express");
const router = express.Router();

const {
  listCategories,
  createCategory,
  renameCategory,
  deleteCategory,
} = require("../controllers/categoryController");
const { verifyToken, requireAdmin } = require("../middleware/auth");

router.get("/", listCategories);
router.post("/", verifyToken, requireAdmin, createCategory);
router.patch("/:id", verifyToken, requireAdmin, renameCategory);
router.delete("/:id", verifyToken, requireAdmin, deleteCategory);

module.exports = router;
