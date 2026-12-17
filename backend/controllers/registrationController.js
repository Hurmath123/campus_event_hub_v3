const pool = require("../db/database");

const parseId = (value) => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
};

// POST /events/:id/register   (student)
// Rules: event must be published + approved + upcoming, registration switched on,
// deadline not passed, seats left (if a capacity is set), and no duplicate.
// The event row is locked (FOR UPDATE) so two students cannot take the last seat together.
exports.register = async (req, res) => {
  const eventId = parseId(req.params.id);
  if (!eventId) return res.status(404).json({ message: "Event not found" });

  const fail = (status, message) => {
    throw Object.assign(new Error(message), { status });
  };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ev = (
      await client.query(
        `SELECT id, title, status, approval_status, registration_open, capacity,
                (date >= CURRENT_DATE) AS upcoming,
                (registration_deadline IS NOT NULL AND registration_deadline < CURRENT_DATE) AS past_deadline
         FROM events WHERE id = $1 FOR UPDATE`,
        [eventId]
      )
    ).rows[0];

    if (!ev || ev.status !== "published" || ev.approval_status !== "approved")
      fail(404, "Event not found");
    if (!ev.upcoming) fail(400, "Registration is closed: this event has already taken place");
    if (!ev.registration_open) fail(400, "Registration is currently closed for this event");
    if (ev.past_deadline) fail(400, "The registration deadline for this event has passed");

    const existing = (
      await client.query(
        "SELECT status FROM registrations WHERE event_id = $1 AND user_id = $2",
        [eventId, req.user.id]
      )
    ).rows[0];
    if (existing?.status === "registered") fail(409, "You are already registered for this event");

    if (ev.capacity !== null) {
      const taken = (
        await client.query(
          "SELECT COUNT(*)::int AS n FROM registrations WHERE event_id = $1 AND status = 'registered'",
          [eventId]
        )
      ).rows[0].n;
      if (taken >= ev.capacity) fail(409, "Sorry, this event is full");
    }

    const result = await client.query(
      `INSERT INTO registrations (event_id, user_id, status)
       VALUES ($1, $2, 'registered')
       ON CONFLICT (event_id, user_id) DO UPDATE
         SET status = 'registered', registered_at = CURRENT_TIMESTAMP, cancelled_at = NULL
       RETURNING *`,
      [eventId, req.user.id]
    );

    await client.query("COMMIT");
    res.status(201).json({
      message: `You are registered for "${ev.title}". See you there!`,
      registration: result.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    if (err.status) return res.status(err.status).json({ message: err.message });
    throw err;
  } finally {
    client.release();
  }
};

// DELETE /events/:id/register   (student) - cancels the logged-in student's own registration
exports.cancelRegistration = async (req, res) => {
  const eventId = parseId(req.params.id);
  if (!eventId) return res.status(404).json({ message: "Registration not found" });

  const result = await pool.query(
    `UPDATE registrations AS r
     SET status = 'cancelled', cancelled_at = CURRENT_TIMESTAMP
     FROM events e
     WHERE r.event_id = e.id
       AND r.event_id = $1
       AND r.user_id = $2
       AND r.status = 'registered'
       AND e.date >= CURRENT_DATE
     RETURNING r.*`,
    [eventId, req.user.id]
  );

  if (result.rows.length === 0)
    return res.status(404).json({
      message: "No active registration found (registrations for past events cannot be cancelled)",
    });
  res.json(result.rows[0]);
};

// GET /registrations/mine   (student) - active registrations AND history (incl. cancelled)
exports.getMyRegistrations = async (req, res) => {
  const result = await pool.query(
    `SELECT r.id, r.status, r.registered_at, r.cancelled_at,
            e.id AS event_id, e.title, e.date, e.start_time, e.venue, e.category, e.poster_url,
            e.status AS event_status, e.approval_status,
            (e.date >= CURRENT_DATE) AS upcoming,
            (SELECT f.rating FROM feedback f WHERE f.event_id = e.id AND f.user_id = r.user_id) AS my_rating
     FROM registrations r
     JOIN events e ON e.id = r.event_id
     WHERE r.user_id = $1
     ORDER BY e.date DESC, r.id DESC`,
    [req.user.id]
  );
  res.json(result.rows);
};

// GET /events/:id/registrations   (staff: only their own event | admin: any event)
exports.getEventParticipants = async (req, res) => {
  const eventId = parseId(req.params.id);
  if (!eventId) return res.status(404).json({ message: "Event not found" });

  const admin = req.user.role === "admin";

  const ev = await pool.query("SELECT created_by FROM events WHERE id = $1", [eventId]);
  if (ev.rows.length === 0) return res.status(404).json({ message: "Event not found" });
  if (!admin && ev.rows[0].created_by !== req.user.id)
    return res
      .status(403)
      .json({ message: "You can only view participants of your own events" });

  // Ownership is ALSO enforced inside the query (defence in depth).
  const params = [eventId];
  let ownership = "";
  if (!admin) {
    params.push(req.user.id);
    ownership = "AND e.created_by = $2";
  }

  const result = await pool.query(
    `SELECT r.id, r.status, r.registered_at, r.cancelled_at,
            u.id AS user_id, u.name, u.email, u.department
     FROM registrations r
     JOIN users u  ON u.id = r.user_id
     JOIN events e ON e.id = r.event_id
     WHERE r.event_id = $1 ${ownership}
     ORDER BY r.registered_at ASC`,
    params
  );
  res.json(result.rows);
};

// GET /registrations   (admin) - every registration. Optional ?event_id=&status=
exports.getAllRegistrations = async (req, res) => {
  const where = [];
  const params = [];

  const eventId = parseId(req.query.event_id);
  if (eventId) {
    params.push(eventId);
    where.push(`r.event_id = $${params.length}`);
  }
  if (["registered", "cancelled"].includes(req.query.status)) {
    params.push(req.query.status);
    where.push(`r.status = $${params.length}`);
  }

  const result = await pool.query(
    `SELECT r.id, r.status, r.registered_at, r.cancelled_at,
            u.id AS user_id, u.name, u.email, u.department,
            e.id AS event_id, e.title AS event_title, e.date AS event_date
     FROM registrations r
     JOIN users u  ON u.id = r.user_id
     JOIN events e ON e.id = r.event_id
     ${where.length ? "WHERE " + where.join(" AND ") : ""}
     ORDER BY r.registered_at DESC`,
    params
  );
  res.json(result.rows);
};

// GET /events/:id/feedback   (public, for visible events) - ratings + comments
exports.getFeedback = async (req, res) => {
  const eventId = parseId(req.params.id);
  if (!eventId) return res.status(404).json({ message: "Event not found" });

  const ev = await pool.query(
    "SELECT created_by, status, approval_status FROM events WHERE id = $1",
    [eventId]
  );
  const event = ev.rows[0];
  const visible = event && event.status === "published" && event.approval_status === "approved";
  const isOwner = Boolean(req.user) && event && event.created_by === req.user.id;
  const allowed = visible || req.user?.role === "admin" || isOwner;
  if (!event || !allowed) return res.status(404).json({ message: "Event not found" });

  const result = await pool.query(
    `SELECT f.rating, f.comment, f.created_at, split_part(u.name, ' ', 1) AS name
     FROM feedback f JOIN users u ON u.id = f.user_id
     WHERE f.event_id = $1 ORDER BY f.created_at DESC`,
    [eventId]
  );
  const items = result.rows;
  const average = items.length
    ? Math.round((items.reduce((sum, r) => sum + r.rating, 0) / items.length) * 10) / 10
    : null;
  res.json({ average, count: items.length, items });
};

// POST /events/:id/feedback   (student) body: { rating 1-5, comment? }
// Only students who were registered for the event, once the event has started/finished.
exports.submitFeedback = async (req, res) => {
  const eventId = parseId(req.params.id);
  if (!eventId) return res.status(404).json({ message: "Event not found" });

  const rating = Number(req.body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ message: "Rating must be a whole number from 1 to 5" });
  const comment = String(req.body.comment || "").trim().slice(0, 1000) || null;

  // The INSERT only runs if this student is registered AND the event date has arrived.
  const result = await pool.query(
    `INSERT INTO feedback (event_id, user_id, rating, comment)
     SELECT e.id, $2::int, $3::int, $4
     FROM events e
     JOIN registrations r ON r.event_id = e.id AND r.user_id = $2::int AND r.status = 'registered'
     WHERE e.id = $1 AND e.date <= CURRENT_DATE
     ON CONFLICT (event_id, user_id) DO UPDATE
       SET rating = EXCLUDED.rating, comment = EXCLUDED.comment, created_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [eventId, req.user.id, rating, comment]
  );

  if (result.rows.length === 0)
    return res.status(403).json({
      message: "You can rate an event only if you were registered and the event has taken place",
    });
  res.status(201).json(result.rows[0]);
};
