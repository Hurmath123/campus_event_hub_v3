const pool = require("../db/database");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "1d",
  });

// POST /auth/register  (public sign-up always creates a "student")
// Admin accounts are created with:  node scripts/createAdmin.js
exports.register = async (req, res) => {
  const name = (req.body.name || "").trim();
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";
  const department = (req.body.department || "").trim().slice(0, 150) || null;

  if (!name) return res.status(400).json({ message: "Name is required" });
  if (!EMAIL_RE.test(email))
    return res.status(400).json({ message: "Enter a valid email" });
  if (password.length < 6)
    return res
      .status(400)
      .json({ message: "Password must be at least 6 characters" });

  const exists = await pool.query("SELECT 1 FROM users WHERE email=$1", [email]);
  if (exists.rows.length > 0)
    return res.status(409).json({ message: "Email already registered" });

  const hashed = await bcrypt.hash(password, 10);
  const result = await pool.query(
    `INSERT INTO users (name,email,password,role,department)
     VALUES ($1,$2,$3,'student',$4)
     RETURNING id,name,email,role,department`,
    [name, email, hashed, department]
  );

  const user = result.rows[0];
  res.status(201).json({ token: signToken(user), user });
};

// POST /auth/login
exports.login = async (req, res) => {
  const email = (req.body.email || "").trim().toLowerCase();
  const password = req.body.password || "";

  if (!email || !password)
    return res.status(400).json({ message: "Email and password are required" });

  const result = await pool.query("SELECT * FROM users WHERE email=$1", [email]);
  const user = result.rows[0];

  // Same message for both cases so attackers can't discover which emails exist.
  const valid = user && (await bcrypt.compare(password, user.password));
  if (!valid)
    return res.status(401).json({ message: "Invalid email or password" });

  if (user.is_active === false)
    return res
      .status(403)
      .json({ message: "This account has been disabled. Contact an administrator." });

  res.json({
    token: signToken(user),
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department,
    },
  });
};

// GET /auth/me  (lets the frontend verify a stored token is still valid)
exports.me = async (req, res) => {
  // verifyToken already loaded the current user from the database
  const { id, name, email, role, department } = req.user;
  res.json({ id, name, email, role, department });
};

// PATCH /auth/profile   (any logged-in user) - name and department only.
// The role can never be changed here.
exports.updateProfile = async (req, res) => {
  const name = (req.body.name || "").trim();
  const department = (req.body.department || "").trim().slice(0, 150) || null;
  if (!name) return res.status(400).json({ message: "Name is required" });

  const result = await pool.query(
    "UPDATE users SET name = $1, department = $2 WHERE id = $3 RETURNING id,name,email,role,department",
    [name, department, req.user.id]
  );
  res.json(result.rows[0]);
};

// PATCH /auth/password   (any logged-in user) body: { current_password, new_password }
exports.changePassword = async (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password || new_password.length < 6)
    return res.status(400).json({ message: "Enter your current password and a new one (min 6 characters)" });

  const result = await pool.query("SELECT password FROM users WHERE id = $1", [req.user.id]);
  const ok = await bcrypt.compare(current_password, result.rows[0].password);
  if (!ok) return res.status(400).json({ message: "Current password is incorrect" });

  await pool.query("UPDATE users SET password = $1 WHERE id = $2", [
    await bcrypt.hash(new_password, 10),
    req.user.id,
  ]);
  res.json({ message: "Password updated" });
};
