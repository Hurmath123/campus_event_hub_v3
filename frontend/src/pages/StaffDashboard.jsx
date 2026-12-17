import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { DashboardLayout } from "../components/Layout";
import { Empty, Loading, Notice, Stat, StatusBadge } from "../components/Common";
import API, { useApi, errorMessage } from "../api";
import { NAV, downloadCsv, formatDate, getUser, lifecycle, timeRange } from "../utils";

const FILTERS = ["All", "Draft", "Pending Approval", "Approved", "Published", "Rejected", "Archived"];

// Participants of ONE event (the server only allows the event's owner or an admin).
export function Participants({ event }) {
  const { data, error } = useApi(`/events/${event.id}/registrations`);
  if (error) return <Notice type="error">{errorMessage(error)}</Notice>;
  if (!data) return <Loading text="Loading participants..." />;

  const active = data.filter((r) => r.status === "registered");
  const exportCsv = () =>
    downloadCsv(`participants-${event.id}.csv`, data, [
      ["Name", (r) => r.name],
      ["Email", (r) => r.email],
      ["Department", (r) => r.department],
      ["Status", (r) => r.status],
      ["Registered on", (r) => new Date(r.registered_at).toLocaleString()],
    ]);

  return (
    <div className="mt-4 bg-bg border border-line p-4">
      <div className="flex flex-wrap justify-between items-center gap-3 mb-3">
        <p className="font-bold">
          {active.length} registered{data.length > active.length && ` · ${data.length - active.length} cancelled`}
          {event.capacity ? ` · capacity ${event.capacity}` : ""}
        </p>
        {data.length > 0 && <button onClick={exportCsv} className="btn btn-outline btn-sm">Export CSV</button>}
      </div>
      {data.length === 0 ? (
        <p className="text-muted text-sm">No one has registered yet.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Email</th><th>Department</th><th>Registered</th><th>Status</th></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td>{r.name}</td><td>{r.email}</td><td>{r.department || "–"}</td>
                  <td>{new Date(r.registered_at).toLocaleDateString()}</td>
                  <td className={r.status === "cancelled" ? "text-muted" : "text-green-600 dark:text-green-400"}>{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function StaffDashboard() {
  const navigate = useNavigate();
  const user = getUser();
  const [filter, setFilter] = useState("All");
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState(null);

  const { data: events, error, reload } = useApi("/events/mine");

  // Every button below calls the API; the server checks that the event belongs to this staff member.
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

  const remove = (event) => {
    if (!window.confirm(`Delete "${event.title}" permanently? Its registrations will be removed too.`)) return;
    run(() => API.delete(`/events/${event.id}`), "Event deleted.");
  };

  const list = events || [];
  const count = (label) => list.filter((e) => lifecycle(e).label === label).length;
  const shown = filter === "All" ? list : list.filter((e) => lifecycle(e).label === filter);

  return (
    <DashboardLayout
      title="Staff dashboard"
      nav={NAV.staff}
      actions={<button onClick={() => navigate("/create-event")} className="btn btn-primary">+ New event</button>}
    >
      <p className="text-muted -mt-4 mb-8">{[user?.name, user?.department].filter(Boolean).join(" · ")}</p>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-10">
        <Stat label="My events" value={events ? list.length : null} highlight />
        <Stat label="Pending" value={events ? count("Pending Approval") : null} />
        <Stat label="Approved / Live" value={events ? count("Approved") + count("Published") : null} />
        <Stat label="Rejected" value={events ? count("Rejected") : null} />
        <Stat label="Registrations" value={events ? list.reduce((n, e) => n + (e.registration_count || 0), 0) : null} />
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {FILTERS.map((f) => (
          <button key={f} onClick={() => setFilter(f)} className={`chip ${filter === f ? "chip-active" : ""}`}>
            {f}{f !== "All" && events ? ` (${count(f)})` : ""}
          </button>
        ))}
      </div>

      {notice && <div className="mb-6"><Notice type={notice.type}>{notice.text}</Notice></div>}
      <p className="text-sm text-muted mb-4">
        Events go live for students once an admin has <b className="text-fg">approved</b> them and they are <b className="text-fg">published</b>.
      </p>

      {error ? (
        <Empty title="Could not load your events" text={errorMessage(error)} />
      ) : !events ? (
        <Loading />
      ) : shown.length === 0 ? (
        <Empty title={filter === "All" ? "No events yet" : `No ${filter.toLowerCase()} events`} text="Create an event and submit it for approval.">
          <Link to="/create-event" className="btn btn-primary">Create event</Link>
        </Empty>
      ) : (
        <div className="border-b border-line">
          {shown.map((event) => {
            const canSubmit = ["draft", "rejected"].includes(event.approval_status);
            return (
              <div key={event.id} className="border-t border-line py-5">
                <div className="flex flex-wrap gap-4 justify-between items-start">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Link to={`/event/${event.id}`} className="display text-2xl hover:text-accent">{event.title}</Link>
                      <StatusBadge event={event} />
                    </div>
                    <p className="text-sm text-muted mt-1">
                      {[event.category, formatDate(event.date), timeRange(event), event.venue].filter(Boolean).join(" · ")}
                      {" · "}{event.registration_count}{event.capacity ? ` / ${event.capacity}` : ""} registered
                    </p>
                    {event.approval_status === "rejected" && (
                      <p className="text-sm mt-2 text-red-600 dark:text-red-400">
                        Rejected{event.rejection_reason ? `: ${event.rejection_reason}` : "."} Edit the event and submit it again.
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canSubmit && (
                      <button onClick={() => run(() => API.patch(`/events/${event.id}`, { submit: true }), "Submitted for approval.")} className="btn btn-primary btn-sm">
                        Submit for approval
                      </button>
                    )}
                    <button onClick={() => setOpenId(openId === event.id ? null : event.id)} className="btn btn-outline btn-sm">
                      {openId === event.id ? "Hide participants" : "Participants"}
                    </button>
                    <button onClick={() => navigate(`/edit-event/${event.id}`)} className="btn btn-outline btn-sm">Edit</button>
                    <select
                      aria-label="Publication status"
                      value={event.status}
                      onChange={(e) => run(() => API.patch(`/events/${event.id}`, { status: e.target.value }))}
                      className="input !w-auto !py-1.5 text-sm"
                    >
                      <option value="draft">Unpublished</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                    <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                      <input
                        type="checkbox"
                        checked={event.registration_open}
                        onChange={(e) => run(() => API.patch(`/events/${event.id}`, { registration_open: e.target.checked }))}
                      />
                      Registration open
                    </label>
                    <button onClick={() => remove(event)} className="btn btn-danger btn-sm">Delete</button>
                  </div>
                </div>
                {openId === event.id && <Participants event={event} />}
              </div>
            );
          })}
        </div>
      )}
    </DashboardLayout>
  );
}

export default StaffDashboard;
