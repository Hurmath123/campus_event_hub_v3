const pool = require("../db/database");
const bcrypt = require("bcrypt");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USER_COLUMNS = "id, name, email, role, department, is_active, created_at";

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// GET /users   (admin)  optional ?role=student|staff|admin
exports.listUsers = async (req, res) => {
  const params = [];
  let where = "";
  if (["student", "staff", "admin"].includes(req.query.role)) {
    params.push(req.query.role);
    where = `WHERE u.role = $1`;
  }

  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.role, u.department, u.is_active, u.created_at,
            (SELECT COUNT(*)::int FROM registrations r
             WHERE r.user_id = u.id AND r.status = 'registered') AS registrations,
            (SELECT COUNT(*)::int FROM events e WHERE e.created_by = u.id) AS events_created
     FROM users u ${where}
     ORDER BY u.role, u.name`,
    params
  );
  res.json(result.rows);
};

// GET /users/:id   (admin) - one user with their registrations and created events
exports.getUser = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "User not found" });

  const user = await pool.query(`SELECT ${USER_COLUMNS} FROM users WHERE id = $1`, [id]);
  if (user.rows.length === 0) return res.status(404).json({ message: "User not found" });

  const registrations = await pool.query(
    `SELECT r.status, r.registered_at, e.id AS event_id, e.title, e.date
     FROM registrations r JOIN events e ON e.id = r.event_id
     WHERE r.user_id = $1 ORDER BY r.registered_at DESC LIMIT 20`,
    [id]
  );
  const events = await pool.query(
    "SELECT id, title, date, status, approval_status FROM events WHERE created_by = $1 ORDER BY date DESC LIMIT 20",
    [id]
  );
  res.json({ ...user.rows[0], registrations: registrations.rows, events: events.rows });
};

// POST /users/staff   (admin) - the ONLY way a staff account is created
exports.createStaff = async (req, res) => {
  const name = (req.body.name || "").trim();
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";
  const department = (req.body.department || "").trim();

  if (!name) return res.status(400).json({ message: "Name is required" });
  if (!EMAIL_RE.test(email))
    return res.status(400).json({ message: "Enter a valid email" });
  if (password.length < 6)
    return res.status(400).json({ message: "Password must be at least 6 characters" });
  if (!department) return res.status(400).json({ message: "Department is required" });

  const exists = await pool.query("SELECT 1 FROM users WHERE email = $1", [email]);
  if (exists.rows.length > 0)
    return res.status(409).json({ message: "Email already registered" });

  const hashed = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (name, email, password, role, department)
     VALUES ($1, $2, $3, 'staff', $4)
     RETURNING ${USER_COLUMNS}`,
    [name, email, hashed, department]
  );
  res.status(201).json(result.rows[0]);
};

// PATCH /users/:id   (admin) any of: name, department, is_active, role (student|staff), password
// Admin accounts and your own account cannot be changed here (enforced in the SQL).
exports.updateUser = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "User not found" });
  if (id === req.user.id)
    return res.status(400).json({ message: "You cannot modify your own account here" });

  const sets = [];
  const params = [];
  const add = (column, value) => {
    params.push(value);
    sets.push(`${column} = $${params.length}`);
  };

  if (req.body.name !== undefined) {
    const name = String(req.body.name).trim();
    if (!name) return res.status(400).json({ message: "Name cannot be empty" });
    add("name", name);
  }
  if (req.body.department !== undefined)
    add("department", String(req.body.department).trim() || null);
  if (req.body.is_active !== undefined)
    add("is_active", req.body.is_active === true || req.body.is_active === "true");
  if (req.body.role !== undefined) {
    if (!["student", "staff"].includes(req.body.role))
      return res.status(400).json({ message: "Role must be student or staff" });
    add("role", req.body.role);
  }
  if (req.body.password !== undefined) {
    if (String(req.body.password).length < 6)
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    add("password", await bcrypt.hash(String(req.body.password), 10));
  }
  if (sets.length === 0) return res.status(400).json({ message: "Nothing to update" });

  params.push(id);
  const result = await pool.query(
    `UPDATE users SET ${sets.join(", ")}
     WHERE id = $${params.length} AND role <> 'admin'
     RETURNING ${USER_COLUMNS}`,
    params
  );

  if (result.rows.length === 0)
    return res.status(404).json({ message: "User not found (admin accounts cannot be changed here)" });
  res.json(result.rows[0]);
};

// DELETE /users/:id   (admin) - their registrations are removed; events they created stay (owner cleared)
exports.deleteUser = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "User not found" });
  if (id === req.user.id)
    return res.status(400).json({ message: "You cannot delete your own account" });

  const result = await pool.query("DELETE FROM users WHERE id = $1 AND role <> 'admin'", [id]);
  if (result.rowCount === 0)
    return res.status(404).json({ message: "User not found (admin accounts cannot be deleted here)" });
  res.json({ message: "User deleted" });
};
