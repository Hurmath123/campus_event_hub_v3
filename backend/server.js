require("dotenv").config();

const express = require("express");
const cors = require("cors");

// Fail fast: auth cannot work safely without a secret.
if (!process.env.JWT_SECRET) {
  console.error("Missing JWT_SECRET in backend/.env - see .env.example");
  process.exit(1);
}

const pool = require("./db/database");
const eventRoutes = require("./routes/eventRoutes");
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const registrationRoutes = require("./routes/registrationRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const { UPLOAD_DIR } = require("./controllers/eventController");

const app = express();

app.use(
  cors({
    origin: (process.env.FRONTEND_URL || "http://localhost:5173").split(","),
  })
);
// Poster uploads arrive as base64 JSON, so allow a larger body than the default.
app.use(express.json({ limit: "6mb" }));

// Uploaded event posters are served as plain images.
app.use(
  "/uploads",
  express.static(UPLOAD_DIR, {
    setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff"),
  })
);

app.use("/events", eventRoutes);
app.use("/auth", authRoutes);
app.use("/users", userRoutes);
app.use("/registrations", registrationRoutes);
app.use("/categories", categoryRoutes);

// Health check (also confirms the database connection)
app.get("/", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW()");
    res.json({ status: "ok", time: result.rows[0].now });
  } catch (error) {
    console.error(error);
    res.status(500).json({ status: "error", message: "Database connection failed" });
  }
});

// Unknown route
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Central error handler (Express 5 forwards async errors here automatically)
app.use((err, req, res, next) => {
  console.error(err);
  if (err.code === "23505")
    return res.status(409).json({ message: "Already exists" });
  res.status(500).json({ message: "Something went wrong on the server" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
