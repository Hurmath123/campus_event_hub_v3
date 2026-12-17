const pool = require("../db/database");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const cleanName = (value) => String(value || "").trim();

// GET /categories   (public) with how many events each one has
exports.listCategories = async (req, res) => {
  const result = await pool.query(
    `SELECT c.id, c.name,
            (SELECT COUNT(*)::int FROM events e
             WHERE e.category = c.name AND e.status = 'published' AND e.approval_status = 'approved') AS published_count,
            (SELECT COUNT(*)::int FROM events e WHERE e.category = c.name) AS total_count
     FROM categories c ORDER BY c.name`
  );
  res.json(result.rows);
};

// POST /categories   (admin)
exports.createCategory = async (req, res) => {
  const name = cleanName(req.body.name);
  if (!name || name.length > 100)
    return res.status(400).json({ message: "Category name is required (max 100 characters)" });

  const exists = await pool.query("SELECT 1 FROM categories WHERE LOWER(name) = LOWER($1)", [name]);
  if (exists.rows.length > 0) return res.status(409).json({ message: "That category already exists" });

  const result = await pool.query("INSERT INTO categories (name) VALUES ($1) RETURNING *", [name]);
  res.status(201).json(result.rows[0]);
};

// PATCH /categories/:id   (admin) - renaming also updates the events (foreign key cascade)
exports.renameCategory = async (req, res) => {
  const id = parseId(req.params.id);
  const name = cleanName(req.body.name);
  if (!id) return res.status(404).json({ message: "Category not found" });
  if (!name || name.length > 100)
    return res.status(400).json({ message: "Category name is required (max 100 characters)" });

  const clash = await pool.query(
    "SELECT 1 FROM categories WHERE LOWER(name) = LOWER($1) AND id <> $2",
    [name, id]
  );
  if (clash.rows.length > 0) return res.status(409).json({ message: "That category already exists" });

  const result = await pool.query("UPDATE categories SET name = $1 WHERE id = $2 RETURNING *", [name, id]);
  if (result.rows.length === 0) return res.status(404).json({ message: "Category not found" });
  res.json(result.rows[0]);
};

// DELETE /categories/:id   (admin) - its events stay, but become uncategorised
exports.deleteCategory = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "Category not found" });

  const result = await pool.query("DELETE FROM categories WHERE id = $1", [id]);
  if (result.rowCount === 0) return res.status(404).json({ message: "Category not found" });
  res.json({ message: "Category deleted" });
};
