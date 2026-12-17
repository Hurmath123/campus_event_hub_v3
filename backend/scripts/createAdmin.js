// Create (or promote) an admin account.
// Usage:  node scripts/createAdmin.js "Admin Name" admin@college.edu StrongPassword123
require("dotenv").config();
const bcrypt = require("bcrypt");
const pool = require("../db/database");

(async () => {
  const [name, emailRaw, password] = process.argv.slice(2);
  if (!name || !emailRaw || !password) {
    console.log('Usage: node scripts/createAdmin.js "Name" email password');
    process.exit(1);
  }
  if (password.length < 6) {
    console.log("Password must be at least 6 characters");
    process.exit(1);
  }

  const email = emailRaw.trim().toLowerCase();
  const hashed = await bcrypt.hash(password, 10);

  const result = await pool.query(
    `INSERT INTO users (name,email,password,role)
     VALUES ($1,$2,$3,'admin')
     ON CONFLICT (email)
     DO UPDATE SET name=EXCLUDED.name, password=EXCLUDED.password, role='admin'
     RETURNING id,name,email,role`,
    [name, email, hashed]
  );

  console.log("Admin ready:", result.rows[0]);
  await pool.end();
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
