const jwt = require("jsonwebtoken");
const pool = require("../db/database");

function readToken(req) {
  const header = req.headers.authorization || "";
  const [scheme, token] = header.split(" ");
  return scheme === "Bearer" && token ? token : null;
}

// Verifies the JWT, then loads the user from the database so that the role and
// the active flag are always CURRENT (a disabled account or a changed role takes
// effect immediately, not when the token expires). Returns null if invalid.
async function loadUser(token) {
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return null;
  }
  const result = await pool.query(
    "SELECT id, name, email, role, department, is_active FROM users WHERE id = $1",
    [payload.id]
  );
  const user = result.rows[0];
  return user && user.is_active ? user : null;
}

// Requires a valid session. Sets req.user = { id, name, email, role, department }.
exports.verifyToken = async (req, res, next) => {
  const token = readToken(req);
  if (!token) return res.status(401).json({ message: "Authentication required" });

  const user = await loadUser(token);
  if (!user) return res.status(401).json({ message: "Invalid or expired session" });

  req.user = user;
  next();
};

// Token optional. If valid, sets req.user; otherwise continues as a public visitor.
exports.optionalAuth = async (req, res, next) => {
  const token = readToken(req);
  if (token) {
    const user = await loadUser(token);
    if (user) req.user = user;
  }
  next();
};

// Use after verifyToken.  requireRole("staff", "admin") etc.
exports.requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: "You do not have permission to do this" });
    }
    next();
  };

exports.requireAdmin = exports.requireRole("admin");
exports.requireStaffOrAdmin = exports.requireRole("staff", "admin");
