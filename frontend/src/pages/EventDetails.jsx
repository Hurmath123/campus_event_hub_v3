import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { CalendarPlus, Clock, ExternalLink, MapPin, Users } from "lucide-react";
import { PublicLayout } from "../components/Layout";
import { Poster, StatusBadge, Stars, Notice, Loading, Empty } from "../components/Common";
import API, { useApi, errorMessage } from "../api";
import { formatDate, getRole, isUpcoming, seatsLeft, timeRange, todayKey } from "../utils";

// Pre-filled Google Calendar entry (with the time when the event has one).
function googleCalendarUrl(event) {
  const day = String(event.date).slice(0, 10).replaceAll("-", "");
  let dates;
  if (event.start_time) {
    const start = event.start_time.slice(0, 5);
    const [h, m] = start.split(":").map(Number);
    const end = event.end_time ? event.end_time.slice(0, 5) : h >= 23 ? "23:59" : `${String(h + 1).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
    const stamp = (t) => `${day}T${t.replace(":", "")}00`;
    dates = `${stamp(start)}/${stamp(end)}`;
  } else {
    const next = new Date(Number(day.slice(0, 4)), Number(day.slice(4, 6)) - 1, Number(day.slice(6, 8)) + 1);
    const pad = (n) => String(n).padStart(2, "0");
    dates = `${day}/${next.getFullYear()}${pad(next.getMonth() + 1)}${pad(next.getDate())}`;
  }
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: event.title,
    dates,
    details: event.description || "",
    location: event.venue || "",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

function Row({ icon: Icon, children }) {
  return (
    <li className="flex gap-3 items-start">
      <Icon size={18} className="mt-0.5 shrink-0 text-accent" />
      <span>{children}</span>
    </li>
  );
}

// Registration box: the rules shown here are enforced again by the server.
function RegistrationBox({ event, id, role, reload }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(null);

  const live = event.status === "published" && event.approval_status === "approved";
  const upcoming = isUpcoming(event.date);
  const left = seatsLeft(event);
  const deadlinePassed = event.registration_deadline && String(event.registration_deadline).slice(0, 10) < todayKey();
  const closedReason = !live
    ? "This event is not open to the public yet."
    : !upcoming
    ? "This event has already taken place."
    : !event.registration_open
    ? "Registration is closed for this event."
    : deadlinePassed
    ? "The registration deadline has passed."
    : left === 0
    ? "This event is full."
    : null;

  const act = async (request, success) => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await request();
      setNotice({ type: "success", text: res.data?.message || success });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  const register = () => act(() => API.post(`/events/${id}/register`), "Registered!");
  const cancel = () => {
    if (window.confirm("Cancel your registration for this event?"))
      act(() => API.delete(`/events/${id}/register`), "Your registration has been cancelled.");
  };

  let action;
  if (role === "student" && event.my_registration === "registered") {
    action = (
      <>
        <p className="font-bold text-green-600 dark:text-green-400">✓ You are registered</p>
        {upcoming && <button onClick={cancel} disabled={busy} className="btn btn-danger w-full mt-3">Cancel registration</button>}
      </>
    );
  } else if (closedReason) {
    action = <p className="text-muted">{closedReason}</p>;
  } else if (role === "student") {
    action = (
      <button onClick={register} disabled={busy} className="btn btn-primary w-full">
        {event.my_registration === "cancelled" ? "Register again" : "Register now"}
      </button>
    );
  } else if (role) {
    action = <p className="text-muted">Only student accounts can register for events.</p>;
  } else {
    action = (
      <Link to="/login" state={{ from: `/event/${id}` }} className="btn btn-primary w-full">
        Log in to register
      </Link>
    );
  }

  return (
    <div className="space-y-4">
      {left !== null && (
        <div>
          <div className="flex justify-between text-sm mb-1">
            <span className="font-bold">{left === 0 ? "Full" : `${left} seats left`}</span>
            <span className="text-muted">{event.registration_count} / {event.capacity}</span>
          </div>
          <div className="h-2 bg-surface-2">
            <div className="h-2 bg-chart" style={{ width: `${Math.min(100, (event.registration_count / event.capacity) * 100)}%` }} />
          </div>
        </div>
      )}
      {event.registration_deadline && !deadlinePassed && upcoming && (
        <p className="text-sm text-muted">Register by {formatDate(event.registration_deadline, false)}</p>
      )}
      {action}
      {role !== "student" && !role && (
        <p className="text-sm text-muted">
          New here? <Link to="/register" className="underline hover:text-accent">Create a student account</Link>
        </p>
      )}
      {notice && <Notice type={notice.type}>{notice.text}</Notice>}
    </div>
  );
}

// Ratings: everyone can read; a student who was registered can rate once the event has happened.
function Feedback({ event, id, role }) {
  const { data, reload } = useApi(`/events/${id}/feedback`);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [notice, setNotice] = useState(null);

  const canRate = role === "student" && event.my_registration === "registered" && String(event.date).slice(0, 10) <= todayKey();

  const submit = async (e) => {
    e.preventDefault();
    setNotice(null);
    try {
      await API.post(`/events/${id}/feedback`, { rating, comment });
      setNotice({ type: "success", text: "Thanks for your feedback!" });
      setComment("");
      reload();
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    }
  };

  return (
    <section className="mt-14">
      <div className="flex items-end justify-between border-b border-line pb-3 mb-6">
        <h2 className="display text-4xl">Feedback</h2>
        {data?.count > 0 && (
          <span className="flex items-center gap-2 font-bold">
            <Stars value={data.average} size={18} /> {data.average} <span className="text-muted font-normal">({data.count})</span>
          </span>
        )}
      </div>

      {canRate && (
        <form onSubmit={submit} className="panel p-5 mb-6 space-y-3">
          <p className="font-bold">Rate this event</p>
          <div className="flex gap-1" role="radiogroup" aria-label="Rating">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} onClick={() => setRating(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`} className="p-1">
                <Stars value={rating >= n ? n : 0} size={26} />
              </button>
            ))}
          </div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Share what you thought (optional)" className="input h-24" />
          <button disabled={!rating} className="btn btn-primary">Submit feedback</button>
          {notice && <Notice type={notice.type}>{notice.text}</Notice>}
        </form>
      )}

      {!data || data.count === 0 ? (
        <p className="text-muted">No feedback yet.</p>
      ) : (
        <ul className="space-y-4">
          {data.items.map((f, i) => (
            <li key={i} className="border-t border-line pt-4">
              <div className="flex items-center gap-3">
                <Stars value={f.rating} />
                <span className="font-bold">{f.name}</span>
              </div>
              {f.comment && <p className="mt-1 text-muted">{f.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EventDetails() {
  const { id } = useParams();
  const { data: event, loading, error, reload } = useApi(`/events/${id}`);
  const role = getRole();

  if (!event && loading) return <PublicLayout><Loading /></PublicLayout>;
  if (error || !event) {
    return (
      <PublicLayout>
        <div className="max-w-3xl mx-auto px-4 py-20">
          <Empty
            title={error?.response?.status === 404 ? "Event not found" : "Could not load event"}
            text={error?.response?.status === 404 ? "It may have been removed or is not published yet." : errorMessage(error)}
          >
            <Link to="/events" className="btn btn-primary">Browse events</Link>
          </Empty>
        </div>
      </PublicLayout>
    );
  }

  const live = event.status === "published" && event.approval_status === "approved";

  return (
    <PublicLayout>
      {/* Banner */}
      <section className="relative bg-[#111111] text-white">
        <Poster url={event.poster_url} title={event.title} className="absolute inset-0 w-full h-full opacity-60" />
        <div className="absolute inset-0 bg-black/50" />
        <div className="relative max-w-7xl mx-auto px-4 md:px-8 pt-24 pb-10 md:pt-40 md:pb-14">
          <Link to="/events" className="text-sm font-bold uppercase tracking-wider text-white/80 hover:text-[#f5e600]">← All events</Link>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {event.category && <span className="bg-[#f5e600] text-[#111] text-xs font-bold uppercase tracking-wider px-2.5 py-1">{event.category}</span>}
            {event.featured && <span className="bg-white text-[#111] text-xs font-bold uppercase tracking-wider px-2.5 py-1">Featured</span>}
            {!live && <StatusBadge event={event} />}
          </div>
          <h1 className="display text-5xl md:text-8xl mt-4 max-w-5xl">{event.title}</h1>
        </div>
      </section>

      <section className="bg-bg py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 md:px-8 grid lg:grid-cols-3 gap-12">
          <div className="lg:col-span-2">
            <h2 className="display text-4xl mb-4">About this event</h2>
            <p className="text-lg leading-relaxed whitespace-pre-line text-muted">{event.description || "More details coming soon."}</p>

            {event.approval_status === "rejected" && event.rejection_reason && (
              <div className="mt-8"><Notice type="error">Rejected: {event.rejection_reason}</Notice></div>
            )}

            <ul className="mt-10 grid sm:grid-cols-2 gap-5 border-t border-line pt-8">
              <Row icon={Clock}>
                <b>{formatDate(event.date)}</b>
                {timeRange(event) && <span className="block text-muted">{timeRange(event)}</span>}
              </Row>
              {event.venue && <Row icon={MapPin}><b>{event.venue}</b><span className="block text-muted">Venue</span></Row>}
              <Row icon={Users}>
                <b>{event.organizer || event.created_by_name || "Campus Event Hub"}</b>
                <span className="block text-muted">{event.created_by_department ? `Organiser · ${event.created_by_department}` : "Organiser"}</span>
              </Row>
            </ul>

            {live && <Feedback event={event} id={id} role={role} />}
          </div>

          <aside className="lg:sticky lg:top-24 self-start">
            <div className="panel p-6 space-y-6">
              <h2 className="display text-3xl">Registration</h2>
              <RegistrationBox event={event} id={id} role={role} reload={reload} />

              <div className="border-t border-line pt-5 space-y-3">
                {event.registration_link && (
                  <a href={event.registration_link} target="_blank" rel="noreferrer" className="btn btn-outline w-full">
                    <ExternalLink size={16} /> Official registration form
                  </a>
                )}
                <a href={googleCalendarUrl(event)} target="_blank" rel="noreferrer" className="btn btn-outline w-full">
                  <CalendarPlus size={16} /> Add to Google Calendar
                </a>
              </div>
              <p className="text-sm text-muted flex items-center gap-2"><Users size={14} /> {event.registration_count} registered</p>
            </div>
          </aside>
        </div>
      </section>
    </PublicLayout>
  );
}

export default EventDetails;
