const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const pool = require("../db/database");

// Two separate fields describe an event's life (see README):
//   status          = publication: draft | published | archived
//   approval_status = review:      draft | pending | approved | rejected
// Students/public only ever see events that are published AND approved.
const STATUSES = ["draft", "published", "archived"];
const APPROVALS = ["draft", "pending", "approved", "rejected"];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;
const LINK_RE = /^https?:\/\/\S+$/i;
const POSTER_RE = /^(https?:\/\/\S+|\/uploads\/[\w.-]+)$/i; // external link OR uploaded file

const UPLOAD_DIR = path.join(__dirname, "..", "uploads");

const PUBLIC_VISIBLE = "e.status = 'published' AND e.approval_status = 'approved'";

const REG_COUNT = `(SELECT COUNT(*)::int FROM registrations rg
                    WHERE rg.event_id = e.id AND rg.status = 'registered') AS registration_count`;
const RATING = `(SELECT ROUND(AVG(f.rating)::numeric, 1)::float FROM feedback f WHERE f.event_id = e.id) AS avg_rating,
                (SELECT COUNT(*)::int FROM feedback f WHERE f.event_id = e.id) AS rating_count`;

const BASE_SELECT = `SELECT e.*, cu.name AS created_by_name, cu.department AS created_by_department,
                            ${REG_COUNT}, ${RATING}
                     FROM events e
                     LEFT JOIN users cu ON cu.id = e.created_by`;

const isAdmin = (req) => req.user?.role === "admin";
const isAdminScope = (req) => isAdmin(req) && req.query.scope === "all";

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// After an UPDATE/DELETE that matched 0 rows: tell "not yours" (403) from "not found" (404).
// The ownership rule itself lives inside the SQL statement, not here.
async function denyOrNotFound(res, id) {
  const exists = await pool.query("SELECT 1 FROM events WHERE id = $1", [id]);
  if (exists.rows.length > 0)
    return res.status(403).json({ message: "You can only modify your own events" });
  return res.status(404).json({ message: "Event not found" });
}

// Validates and cleans the form data. Empty optional fields become null.
function validateEvent(body) {
  const clean = (v) => (v === undefined || v === null ? "" : String(v).trim());

  const title = clean(body.title);
  const date = clean(body.date).slice(0, 10);
  const start_time = clean(body.start_time);
  const end_time = clean(body.end_time);
  const deadline = clean(body.registration_deadline).slice(0, 10);
  const capacityRaw = clean(body.capacity);
  const status = body.status || "published";
  const registration_link = clean(body.registration_link);
  const poster_url = clean(body.poster_url);

  if (!title) return { error: "Title is required" };
  if (title.length > 255) return { error: "Title is too long (max 255 characters)" };
  if (!DATE_RE.test(date) || Number.isNaN(Date.parse(date)))
    return { error: "A valid date (YYYY-MM-DD) is required" };
  if (start_time && !TIME_RE.test(start_time)) return { error: "Start time is not valid" };
  if (end_time && !TIME_RE.test(end_time)) return { error: "End time is not valid" };
  if (start_time && end_time && end_time.slice(0, 5) <= start_time.slice(0, 5))
    return { error: "End time must be after the start time" };
  if (deadline) {
    if (!DATE_RE.test(deadline) || Number.isNaN(Date.parse(deadline)))
      return { error: "Registration deadline is not a valid date" };
    if (deadline > date) return { error: "Registration deadline cannot be after the event date" };
  }
  let capacity = null;
  if (capacityRaw) {
    capacity = Number(capacityRaw);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 100000)
      return { error: "Capacity must be a whole number of at least 1" };
  }
  if (!STATUSES.includes(status))
    return { error: `Status must be one of: ${STATUSES.join(", ")}` };
  if (registration_link && !LINK_RE.test(registration_link))
    return { error: "Registration link must start with http:// or https://" };
  if (poster_url && !POSTER_RE.test(poster_url))
    return { error: "Poster must be an http(s) image link or an uploaded image" };

  return {
    data: {
      title,
      description: clean(body.description) || null,
      category: clean(body.category) || null,
      organizer: clean(body.organizer).slice(0, 150) || null,
      date,
      start_time: start_time || null,
      end_time: end_time || null,
      registration_deadline: deadline || null,
      capacity,
      venue: clean(body.venue) || null,
      registration_link: registration_link || null,
      poster_url: poster_url || null,
      registration_open: !(body.registration_open === false || body.registration_open === "false"),
      status,
      featured: body.featured === true || body.featured === "true",
      submit: body.submit === true || body.submit === "true",
    },
  };
}

async function categoryMissing(name) {
  if (!name) return false;
  const r = await pool.query("SELECT 1 FROM categories WHERE name = $1", [name]);
  return r.rows.length === 0;
}

// GET /events
// Public: published AND approved events only.
// Query: search, category, featured=true, time=upcoming|past|all
// Admin (scope=all): every event; optional status=... and approval=...
exports.getEvents = async (req, res) => {
  const { search, category, featured, time, status, approval } = req.query;
  const where = [];
  const params = [];

  if (!isAdminScope(req)) {
    where.push(PUBLIC_VISIBLE);
  } else {
    if (STATUSES.includes(status)) {
      params.push(status);
      where.push(`e.status = $${params.length}`);
    }
    if (APPROVALS.includes(approval)) {
      params.push(approval);
      where.push(`e.approval_status = $${params.length}`);
    }
  }

  if (search && search.trim()) {
    const escaped = search.trim().replace(/[\\%_]/g, "\\$&");
    params.push(`%${escaped}%`);
    const n = params.length;
    where.push(
      `(e.title ILIKE $${n} OR e.description ILIKE $${n} OR e.venue ILIKE $${n}
        OR e.category ILIKE $${n} OR e.organizer ILIKE $${n})`
    );
  }

  if (category && category.trim() && category !== "All") {
    params.push(category.trim());
    where.push(`LOWER(e.category) = LOWER($${params.length})`);
  }

  if (featured === "true") where.push("e.featured = TRUE");
  if (time === "upcoming") where.push("e.date >= CURRENT_DATE");
  if (time === "past") where.push("e.date < CURRENT_DATE");

  const order = time === "past" ? "e.date DESC, e.start_time DESC NULLS LAST" : "e.date ASC, e.start_time ASC NULLS LAST";
  const sql = `${BASE_SELECT}
               ${where.length ? "WHERE " + where.join(" AND ") : ""}
               ORDER BY ${order}, e.id ASC`;

  const result = await pool.query(sql, params);
  res.json(result.rows);
};

// GET /events/mine   (staff/admin) - events created by the logged-in user
exports.getMyEvents = async (req, res) => {
  const result = await pool.query(
    `${BASE_SELECT} WHERE e.created_by = $1 ORDER BY e.date DESC, e.id DESC`,
    [req.user.id]
  );
  res.json(result.rows);
};

// GET /events/stats   (admin)
exports.getStats = async (req, res) => {
  const totals = await pool.query(`
    SELECT
      COUNT(*)::int AS total,
      COUNT(*) FILTER (WHERE status = 'published')::int AS published,
      COUNT(*) FILTER (WHERE status = 'draft')::int AS draft,
      COUNT(*) FILTER (WHERE status = 'archived')::int AS archived,
      COUNT(*) FILTER (WHERE status = 'published' AND approval_status = 'approved' AND date >= CURRENT_DATE)::int AS upcoming,
      COUNT(*) FILTER (WHERE status = 'published' AND approval_status = 'approved' AND featured)::int AS featured,
      COUNT(*) FILTER (WHERE approval_status = 'pending')::int AS pending,
      COUNT(*) FILTER (WHERE approval_status = 'rejected')::int AS rejected
    FROM events`);

  const byCategory = await pool.query(`
    SELECT COALESCE(NULLIF(category, ''), 'Uncategorized') AS category,
           COUNT(*)::int AS count
    FROM events GROUP BY 1 ORDER BY count DESC, category ASC`);

  const byMonth = await pool.query(`
    SELECT to_char(date, 'YYYY-MM') AS month, COUNT(*)::int AS count
    FROM events WHERE date IS NOT NULL
    GROUP BY 1 ORDER BY 1`);

  const userRows = await pool.query("SELECT role, COUNT(*)::int AS count FROM users GROUP BY role");
  const users = { student: 0, staff: 0, admin: 0 };
  userRows.rows.forEach((r) => (users[r.role] = r.count));

  const regs = await pool.query(`
    SELECT COUNT(*) FILTER (WHERE status = 'registered')::int AS active,
           COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled
    FROM registrations`);

  const topEvents = await pool.query(`
    SELECT e.id, e.title, COUNT(*)::int AS count,
           (SELECT ROUND(AVG(f.rating)::numeric, 1)::float FROM feedback f WHERE f.event_id = e.id) AS avg_rating
    FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.status = 'registered'
    GROUP BY e.id, e.title
    ORDER BY count DESC, e.title ASC
    LIMIT 5`);

  res.json({
    ...totals.rows[0],
    users,
    registrations: regs.rows[0],
    topEvents: topEvents.rows,
    byCategory: byCategory.rows,
    byMonth: byMonth.rows,
  });
};

// GET /events/:id
// Visible to everyone when published+approved. Otherwise only to the owner and admins.
exports.getEventById = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "Event not found" });

  const result = await pool.query(
    `SELECT e.*, cu.name AS created_by_name, cu.department AS created_by_department,
            ${REG_COUNT}, ${RATING},
            (SELECT mr.status FROM registrations mr
             WHERE mr.event_id = e.id AND mr.user_id = $2) AS my_registration
     FROM events e
     LEFT JOIN users cu ON cu.id = e.created_by
     WHERE e.id = $1`,
    [id, req.user?.id ?? null]
  );
  const event = result.rows[0];
  if (!event) return res.status(404).json({ message: "Event not found" });

  const publiclyVisible = event.status === "published" && event.approval_status === "approved";
  const isOwner = req.user && event.created_by === req.user.id;
  if (!publiclyVisible && !isAdmin(req) && !isOwner)
    return res.status(404).json({ message: "Event not found" });

  res.json(event);
};

const COLUMNS = [
  "title", "description", "category", "organizer", "date", "start_time", "end_time",
  "registration_deadline", "capacity", "venue", "registration_link", "poster_url",
  "registration_open",
];

// POST /events
//  admin: created as approved (status as chosen)
//  staff: status 'draft'; approval 'draft' (saved) or 'pending' (body.submit = true)
exports.createEvent = async (req, res) => {
  const { error, data } = validateEvent(req.body);
  if (error) return res.status(400).json({ message: error });
  if (await categoryMissing(data.category))
    return res.status(400).json({ message: "Choose a category from the list" });

  const admin = isAdmin(req);
  const values = COLUMNS.map((c) => data[c]);
  values.push(
    admin ? data.status : "draft",
    admin ? data.featured : false, // only admins can feature events
    req.user.id,
    admin ? "approved" : data.submit ? "pending" : "draft"
  );

  const cols = [...COLUMNS, "status", "featured", "created_by", "approval_status"];
  const result = await pool.query(
    `INSERT INTO events (${cols.join(",")})
     VALUES (${cols.map((_, i) => "$" + (i + 1)).join(",")})
     RETURNING *`,
    values
  );
  res.status(201).json(result.rows[0]);
};

// PUT /events/:id   (admin: any event | staff: ONLY events where created_by = their id)
// Staff saving an approved/pending event sends it to 'pending' (re-review).
// Staff saving a draft/rejected event keeps it a draft unless body.submit = true.
exports.updateEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "Event not found" });

  const { error, data } = validateEvent(req.body);
  if (error) return res.status(400).json({ message: error });
  if (await categoryMissing(data.category))
    return res.status(400).json({ message: "Choose a category from the list" });

  const values = COLUMNS.map((c) => data[c]);
  const setCols = COLUMNS.map((c, i) => `${c} = $${i + 1}`).join(", ");
  const n = COLUMNS.length;

  let result;
  if (isAdmin(req)) {
    result = await pool.query(
      `UPDATE events SET ${setCols}, status = $${n + 1}, featured = $${n + 2},
              updated_at = CURRENT_TIMESTAMP
       WHERE id = $${n + 3} RETURNING *`,
      [...values, data.status, data.featured, id]
    );
  } else {
    const resubmit = `($${n + 1}::boolean OR approval_status IN ('pending', 'approved'))`;
    result = await pool.query(
      `UPDATE events SET ${setCols},
              approval_status = CASE WHEN ${resubmit} THEN 'pending' ELSE 'draft' END,
              rejection_reason = CASE WHEN ${resubmit} THEN NULL ELSE rejection_reason END,
              reviewed_by = CASE WHEN ${resubmit} THEN NULL ELSE reviewed_by END,
              reviewed_at = CASE WHEN ${resubmit} THEN NULL ELSE reviewed_at END,
              updated_at = CURRENT_TIMESTAMP
       WHERE id = $${n + 2} AND created_by = $${n + 3}
       RETURNING *`,
      [...values, data.submit, id, req.user.id]
    );
  }

  if (result.rows.length === 0) return denyOrNotFound(res, id);
  res.json(result.rows[0]);
};

// PATCH /events/:id   quick changes: status, featured (admin), registration_open, submit (staff)
// Admin: any event. Staff: own events only.
exports.patchEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "Event not found" });

  const admin = isAdmin(req);
  const sets = [];
  const params = [];

  if (req.body.status !== undefined) {
    if (!STATUSES.includes(req.body.status))
      return res.status(400).json({ message: `Status must be one of: ${STATUSES.join(", ")}` });
    params.push(req.body.status);
    sets.push(`status = $${params.length}`);
  }
  if (req.body.featured !== undefined) {
    if (!admin) return res.status(403).json({ message: "Only admins can feature events" });
    params.push(req.body.featured === true || req.body.featured === "true");
    sets.push(`featured = $${params.length}`);
  }
  if (req.body.registration_open !== undefined) {
    params.push(!(req.body.registration_open === false || req.body.registration_open === "false"));
    sets.push(`registration_open = $${params.length}`);
  }
  if (req.body.submit === true) {
    // draft or rejected -> pending admin approval
    sets.push(`approval_status = CASE WHEN approval_status IN ('draft', 'rejected')
                                      THEN 'pending' ELSE approval_status END`);
    sets.push(`rejection_reason = CASE WHEN approval_status IN ('draft', 'rejected')
                                       THEN NULL ELSE rejection_reason END`);
  }
  if (sets.length === 0) return res.status(400).json({ message: "Nothing to update" });

  params.push(id);
  let where = `id = $${params.length}`;
  if (!admin) {
    params.push(req.user.id);
    where += ` AND created_by = $${params.length}`;
  }

  const result = await pool.query(
    `UPDATE events SET ${sets.join(", ")}, updated_at = CURRENT_TIMESTAMP
     WHERE ${where} RETURNING *`,
    params
  );

  if (result.rows.length === 0) return denyOrNotFound(res, id);
  res.json(result.rows[0]);
};

// PATCH /events/:id/approval   (admin)
// body: { action: "approve" | "reject", reason?, publish? }   publish defaults to true
exports.reviewEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "Event not found" });

  const { action } = req.body;
  if (action !== "approve" && action !== "reject")
    return res.status(400).json({ message: 'action must be "approve" or "reject"' });

  const approve = action === "approve";
  const publish = approve && req.body.publish !== false;
  const reason = approve ? null : String(req.body.reason || "").trim() || null;

  // Draft events were never submitted, so they cannot be reviewed yet.
  const result = await pool.query(
    `UPDATE events SET approval_status = $1, rejection_reason = $2,
            status = CASE WHEN $3::boolean THEN 'published' ELSE status END,
            reviewed_by = $4, reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
     WHERE id = $5 AND approval_status <> 'draft'
     RETURNING *`,
    [approve ? "approved" : "rejected", reason, publish, req.user.id, id]
  );

  if (result.rows.length === 0) {
    const exists = await pool.query("SELECT 1 FROM events WHERE id = $1", [id]);
    if (exists.rows.length === 0) return res.status(404).json({ message: "Event not found" });
    return res.status(409).json({ message: "This event has not been submitted for approval yet" });
  }
  res.json(result.rows[0]);
};

// DELETE /events/:id   (admin: any event | staff: ONLY events where created_by = their id)
exports.deleteEvent = async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).json({ message: "Event not found" });

  const result = isAdmin(req)
    ? await pool.query("DELETE FROM events WHERE id = $1", [id])
    : await pool.query("DELETE FROM events WHERE id = $1 AND created_by = $2", [id, req.user.id]);

  if (result.rowCount === 0) return denyOrNotFound(res, id);
  res.json({ message: "Event deleted" });
};

// POST /events/upload-poster   (staff/admin) body: { data: "data:image/png;base64,..." }
// Saves the image in backend/uploads and returns { url: "/uploads/<name>" }.
exports.uploadPoster = async (req, res) => {
  const match = String(req.body.data || "").match(/^data:image\/(png|jpe?g|webp|gif);base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return res.status(400).json({ message: "Upload a PNG, JPG, WEBP or GIF image" });

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.length > 4 * 1024 * 1024)
    return res.status(400).json({ message: "Image is too large (max 4 MB)" });

  // check the real file signature, not just what the browser claimed
  const head = buffer.subarray(0, 12);
  const isPng = head.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const isJpg = head.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  const isGif = head.subarray(0, 4).toString("ascii") === "GIF8";
  const isWebp = head.subarray(0, 4).toString("ascii") === "RIFF" && head.subarray(8, 12).toString("ascii") === "WEBP";
  if (!(isPng || isJpg || isGif || isWebp))
    return res.status(400).json({ message: "That file is not a valid image" });

  const ext = isPng ? "png" : isJpg ? "jpg" : isGif ? "gif" : "webp";
  const name = `${crypto.randomBytes(12).toString("hex")}.${ext}`;
  await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.promises.writeFile(path.join(UPLOAD_DIR, name), buffer);

  res.status(201).json({ url: `/uploads/${name}` });
};

exports.UPLOAD_DIR = UPLOAD_DIR;
