const { Pool, types } = require("pg");
require("dotenv").config();

// PostgreSQL DATE (oid 1082) -> keep as plain "YYYY-MM-DD" string.
// By default node-pg turns it into a JS Date at local midnight, which becomes
// the PREVIOUS day once serialized to JSON in timezones ahead of UTC (e.g. India).
types.setTypeParser(1082, (value) => value);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
});

module.exports = pool;
