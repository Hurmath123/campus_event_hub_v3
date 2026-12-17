import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { DashboardLayout } from "../components/Layout";
import { Empty, Loading, Notice, Poster, StatusBadge } from "../components/Common";
import API, { useApi, errorMessage } from "../api";
import { NAV, formatDate, lifecycle, timeRange } from "../utils";

const FILTERS = ["All", "Draft", "Pending Approval", "Approved", "Published", "Rejected", "Archived"];
const TITLES = { events: "Manage events", approvals: "Event approvals", categories: "Categories" };

/* ---------------- all events ---------------- */
function EventsTab({ events, run }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [category, setCategory] = useState("");

  const categories = [...new Set(events.map((e) => e.category).filter(Boolean))].sort();
  const q = search.trim().toLowerCase();
  const shown = events.filter(
    (e) =>
      (filter === "All" || lifecycle(e).label === filter) &&
      (!category || e.category === category) &&
      (!q || [e.title, e.venue, e.category, e.organizer, e.created_by_name].some((f) => f?.toLowerCase().includes(q)))
  );

  const remove = (e) => {
    if (window.confirm(`Delete "${e.title}" permanently? Its registrations will be removed too.`))
      run(() => API.delete(`/events/${e.id}`), "Event deleted.");
  };

  return (
    <>
      <div className="flex flex-wrap gap-3 mb-6">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search events..." aria-label="Search events" className="input !w-64" />
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by status" className="input !w-48">
          {FILTERS.map((f) => <option key={f}>{f}</option>)}
        </select>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className="input !w-48">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
        <span className="text-sm text-muted self-center">{shown.length} of {events.length}</span>
      </div>

      {shown.length === 0 ? (
        <Empty title="No events match" />
      ) : (
        <div className="border-b border-line">
          {shown.map((event) => (
            <div key={event.id} className="border-t border-line py-4 flex flex-wrap gap-4 justify-between items-center">
              <div className="min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <Link to={`/event/${event.id}`} className="display text-2xl hover:text-accent">{event.title}</Link>
                  <StatusBadge event={event} />
                </div>
                <p className="text-sm text-muted mt-1">
                  {[
                    event.category, formatDate(event.date), timeRange(event), event.venue,
                    event.created_by_name && `by ${event.created_by_name}`,
                    `${event.registration_count}${event.capacity ? `/${event.capacity}` : ""} registered`,
                  ].filter(Boolean).join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => run(() => API.patch(`/events/${event.id}`, { featured: !event.featured }))}
                  title={event.featured ? "Remove from featured" : "Mark as featured"}
                  className={`btn btn-sm ${event.featured ? "btn-primary" : "btn-outline"}`}
                >
                  {event.featured ? "★ Featured" : "☆ Feature"}
                </button>
                <select
                  aria-label="Publication status"
                  value={event.status}
                  onChange={(e) => run(() => API.patch(`/events/${event.id}`, { status: e.target.value }))}
                  className="input !w-auto !py-1.5 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                  <option value="archived">Archived</option>
                </select>
                <button onClick={() => navigate(`/edit-event/${event.id}`)} className="btn btn-outline btn-sm">Edit</button>
                <button onClick={() => remove(event)} className="btn btn-danger btn-sm">Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- approvals ---------------- */
function ApprovalsTab({ events, run }) {
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");

  const pending = events.filter((e) => e.approval_status === "pending");
  const reviewed = events
    .filter((e) => e.reviewed_at && ["approved", "rejected"].includes(e.approval_status))
    .sort((a, b) => String(b.reviewed_at).localeCompare(String(a.reviewed_at)))
    .slice(0, 8);

  const review = (id, body, text) => run(() => API.patch(`/events/${id}/approval`, body), text).then(() => setRejecting(null));

  return (
    <>
      {pending.length === 0 ? (
        <Empty title="Nothing to review" text="Events submitted by staff will appear here." />
      ) : (
        <div className="space-y-6">
          {pending.map((e) => (
            <div key={e.id} className="panel grid md:grid-cols-[220px_1fr]">
              <Poster url={e.poster_url} title={e.title} className="w-full h-full min-h-48" />
              <div className="p-6">
                <p className="eyebrow">{e.category || "No category"} · submitted by {e.created_by_name || "unknown"}{e.created_by_department ? ` (${e.created_by_department})` : ""}</p>
                <Link to={`/event/${e.id}`} className="display text-4xl mt-2 block hover:text-accent">{e.title}</Link>
                {e.description && <p className="text-muted mt-3 whitespace-pre-line line-clamp-4">{e.description}</p>}
                <ul className="mt-4 text-sm grid sm:grid-cols-2 gap-1">
                  <li><b>Date:</b> {formatDate(e.date)} {timeRange(e)}</li>
                  <li><b>Venue:</b> {e.venue || "–"}</li>
                  <li><b>Organizer:</b> {e.organizer || "–"}</li>
                  <li><b>Capacity:</b> {e.capacity || "Unlimited"}</li>
                  <li><b>Registration deadline:</b> {e.registration_deadline ? formatDate(e.registration_deadline, false) : "–"}</li>
                  <li><b>External link:</b> {e.registration_link ? "Yes" : "No"}</li>
                </ul>

                {rejecting === e.id ? (
                  <div className="mt-5 space-y-3">
                    <label className="label">Reason for rejection (shown to the staff member)</label>
                    <textarea value={reason} onChange={(ev) => setReason(ev.target.value)} className="input h-24" autoFocus />
                    <div className="flex gap-2">
                      <button onClick={() => review(e.id, { action: "reject", reason }, "Event rejected.")} className="btn btn-danger btn-sm">Confirm rejection</button>
                      <button onClick={() => setRejecting(null)} className="btn btn-outline btn-sm">Cancel</button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 flex flex-wrap gap-2">
                    <button onClick={() => review(e.id, { action: "approve", publish: true }, "Approved and published.")} className="btn btn-primary btn-sm">Approve &amp; publish</button>
                    <button onClick={() => review(e.id, { action: "approve", publish: false }, "Approved (not published yet).")} className="btn btn-outline btn-sm">Approve only</button>
                    <button onClick={() => { setRejecting(e.id); setReason(""); }} className="btn btn-danger btn-sm">Reject</button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 className="display text-3xl mt-14 mb-4">Recently reviewed</h2>
      {reviewed.length === 0 ? (
        <p className="text-muted">No reviews yet.</p>
      ) : (
        <div className="border-b border-line">
          {reviewed.map((e) => (
            <div key={e.id} className="border-t border-line py-3 flex flex-wrap justify-between gap-2 items-center">
              <span><b>{e.title}</b> <span className="text-muted text-sm">· {e.created_by_name || "unknown"}</span></span>
              <span className="flex items-center gap-3">
                <StatusBadge event={e} />
                <span className="text-xs text-muted">{new Date(e.reviewed_at).toLocaleDateString()}</span>
              </span>
              {e.approval_status === "rejected" && e.rejection_reason && <span className="basis-full text-sm text-muted">Reason: {e.rejection_reason}</span>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- categories ---------------- */
function CategoriesTab({ setNotice }) {
  const { data: categories, error, reload } = useApi("/categories");
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null); // { id, name }

  const call = async (request, success) => {
    try {
      await request();
      setNotice({ type: "success", text: success });
      reload();
      return true;
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
      return false;
    }
  };

  const add = async (e) => {
    e.preventDefault();
    if (await call(() => API.post("/categories", { name }), "Category added.")) setName("");
  };

  return (
    <>
      <form onSubmit={add} className="flex gap-3 max-w-lg mb-8">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New category name" required maxLength={100} className="input" aria-label="New category" />
        <button className="btn btn-primary shrink-0">Add</button>
      </form>

      {error ? <Empty title="Could not load categories" text={errorMessage(error)} /> : !categories ? <Loading /> : (
        <div className="border-b border-line max-w-3xl">
          {categories.map((c) => (
            <div key={c.id} className="border-t border-line py-3 flex flex-wrap gap-3 items-center justify-between">
              {editing?.id === c.id ? (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (await call(() => API.patch(`/categories/${c.id}`, { name: editing.name }), "Category renamed.")) setEditing(null);
                  }}
                  className="flex gap-2 flex-1"
                >
                  <input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="input" autoFocus />
                  <button className="btn btn-primary btn-sm">Save</button>
                  <button type="button" onClick={() => setEditing(null)} className="btn btn-outline btn-sm">Cancel</button>
                </form>
              ) : (
                <>
                  <span><b className="text-lg">{c.name}</b> <span className="text-muted text-sm">· {c.total_count} events ({c.published_count} live)</span></span>
                  <span className="flex gap-2">
                    <button onClick={() => setEditing({ id: c.id, name: c.name })} className="btn btn-outline btn-sm">Rename</button>
                    <button
                      onClick={() => window.confirm(`Delete "${c.name}"? Its ${c.total_count} events will become uncategorised.`) && call(() => API.delete(`/categories/${c.id}`), "Category deleted.")}
                      className="btn btn-danger btn-sm"
                    >Delete</button>
                  </span>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function AdminEvents() {
  const [params] = useSearchParams();
  const tab = TITLES[params.get("tab")] ? params.get("tab") : "events";
  const [notice, setNotice] = useState(null);

  const { data: events, error, reload } = useApi("/events", { scope: "all" });

  // runs an API call, shows the result, refreshes the list
  const run = async (request, success) => {
    setNotice(null);
    try {
      await request();
      if (success) setNotice({ type: "success", text: success });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    }
  };

  let body;
  if (tab === "categories") body = <CategoriesTab setNotice={setNotice} />;
  else if (error) body = <Empty title="Could not load events" text={errorMessage(error)} />;
  else if (!events) body = <Loading />;
  else body = tab === "approvals" ? <ApprovalsTab events={events} run={run} /> : <EventsTab events={events} run={run} />;

  return (
    <DashboardLayout
      title={TITLES[tab]}
      nav={NAV.admin}
      actions={tab === "events" && <Link to="/create-event" className="btn btn-primary">+ New event</Link>}
    >
      {notice && <div className="mb-6"><Notice type={notice.type}>{notice.text}</Notice></div>}
      {body}
    </DashboardLayout>
  );
}

export default AdminEvents;
