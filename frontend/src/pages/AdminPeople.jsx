import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DashboardLayout } from "../components/Layout";
import { Badge, Empty, Loading, Notice } from "../components/Common";
import API, { useApi, errorMessage } from "../api";
import { NAV, downloadCsv, formatDate } from "../utils";

const EMPTY_STAFF = { name: "", email: "", password: "", department: "" };
const ROLE_TONE = { student: "blue", staff: "orange", admin: "gray" };

/* ---------------- users ---------------- */
function UserDetails({ id }) {
  const { data, error } = useApi(`/users/${id}`);
  if (error) return <Notice type="error">{errorMessage(error)}</Notice>;
  if (!data) return <Loading text="Loading details..." />;

  return (
    <div className="mt-4 bg-bg border border-line p-4 grid md:grid-cols-2 gap-6 text-sm">
      <div>
        <p className="eyebrow mb-2">Account</p>
        <p><b>Email:</b> {data.email}</p>
        <p><b>Department:</b> {data.department || "–"}</p>
        <p><b>Joined:</b> {data.created_at ? new Date(data.created_at).toLocaleDateString() : "–"}</p>
        <p><b>Status:</b> {data.is_active ? "Active" : "Disabled"}</p>
      </div>
      <div>
        <p className="eyebrow mb-2">{data.role === "staff" ? "Events created" : "Recent registrations"}</p>
        {data.role === "staff" ? (
          data.events.length === 0 ? <p className="text-muted">None</p> : data.events.map((e) => (
            <p key={e.id}><Link to={`/event/${e.id}`} className="hover:text-accent">{e.title}</Link> <span className="text-muted">· {e.approval_status}/{e.status}</span></p>
          ))
        ) : data.registrations.length === 0 ? <p className="text-muted">None</p> : data.registrations.map((r, i) => (
          <p key={i}><Link to={`/event/${r.event_id}`} className="hover:text-accent">{r.title}</Link> <span className="text-muted">· {formatDate(r.date, false)} · {r.status}</span></p>
        ))}
      </div>
    </div>
  );
}

function UsersTab() {
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [form, setForm] = useState(EMPTY_STAFF);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [openId, setOpenId] = useState(null);
  const { data: users, error, reload } = useApi("/users");

  const call = async (request, success) => {
    setNotice(null);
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

  const createStaff = async (e) => {
    e.preventDefault();
    setSaving(true);
    if (await call(() => API.post("/users/staff", form), `Staff account created for ${form.name}.`)) setForm(EMPTY_STAFF);
    setSaving(false);
  };

  const update = (u, changes, text) => call(() => API.patch(`/users/${u.id}`, changes), text);

  const resetPassword = (u) => {
    const password = window.prompt(`New password for ${u.name} (min 6 characters):`);
    if (password) update(u, { password }, `Password reset for ${u.name}.`);
  };

  const remove = (u) => {
    const extra = u.role === "staff" ? "Events they created will stay but have no owner." : "Their registrations will be removed.";
    if (window.confirm(`Delete ${u.name}'s account permanently? ${extra}`)) call(() => API.delete(`/users/${u.id}`), "User deleted.");
  };

  const q = search.trim().toLowerCase();
  const visible = (users || []).filter(
    (u) => (roleFilter === "all" || u.role === roleFilter) && (!q || [u.name, u.email, u.department].some((f) => f?.toLowerCase().includes(q)))
  );

  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  return (
    <>
      {notice && <div className="mb-6"><Notice type={notice.type}>{notice.text}</Notice></div>}

      <form onSubmit={createStaff} className="panel p-6 grid md:grid-cols-2 gap-4 mb-10">
        <h2 className="display text-3xl md:col-span-2">Create staff account</h2>
        <div><label className="label">Name *</label><input name="name" value={form.name} onChange={change} required className="input" /></div>
        <div><label className="label">Department *</label><input name="department" value={form.department} onChange={change} required className="input" /></div>
        <div><label className="label">Email *</label><input type="email" name="email" value={form.email} onChange={change} required className="input" /></div>
        <div><label className="label">Temporary password *</label><input type="password" name="password" minLength={6} value={form.password} onChange={change} required className="input" /></div>
        <div className="md:col-span-2"><button disabled={saving} className="btn btn-primary">{saving ? "Creating..." : "Create staff account"}</button></div>
      </form>

      <div className="flex flex-wrap gap-3 mb-6">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search users..." aria-label="Search users" className="input !w-64" />
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="Filter by role" className="input !w-44">
          <option value="all">All roles</option>
          <option value="student">Students</option>
          <option value="staff">Staff</option>
          <option value="admin">Admins</option>
        </select>
        <span className="text-sm text-muted self-center">{visible.length} users</span>
      </div>

      {error ? <Empty title="Could not load users" text={errorMessage(error)} /> : !users ? <Loading /> : visible.length === 0 ? <Empty title="No users match" /> : (
        <div className="border-b border-line">
          {visible.map((u) => (
            <div key={u.id} className="border-t border-line py-4">
              <div className="flex flex-wrap gap-4 justify-between items-center">
                <div className="min-w-0">
                  <div className="flex items-center gap-3 flex-wrap">
                    <button onClick={() => setOpenId(openId === u.id ? null : u.id)} className="display text-2xl hover:text-accent text-left">{u.name}</button>
                    <Badge tone={ROLE_TONE[u.role]}>{u.role}</Badge>
                    {!u.is_active && <Badge tone="red">Disabled</Badge>}
                  </div>
                  <p className="text-sm text-muted mt-1">
                    {[u.email, u.department, u.role === "student" && `${u.registrations} registrations`, u.role === "staff" && `${u.events_created} events`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                {u.role !== "admin" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <select aria-label="Role" value={u.role} onChange={(e) => update(u, { role: e.target.value }, `${u.name} is now ${e.target.value}.`)} className="input !w-auto !py-1.5 text-sm">
                      <option value="student">Student</option>
                      <option value="staff">Staff</option>
                    </select>
                    <button onClick={() => update(u, { is_active: !u.is_active }, u.is_active ? "Account disabled." : "Account enabled.")} className="btn btn-outline btn-sm">{u.is_active ? "Disable" : "Enable"}</button>
                    <button onClick={() => resetPassword(u)} className="btn btn-outline btn-sm">Reset password</button>
                    <button onClick={() => remove(u)} className="btn btn-danger btn-sm">Delete</button>
                  </div>
                )}
              </div>
              {openId === u.id && <UserDetails id={u.id} />}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

/* ---------------- registrations ---------------- */
function RegistrationsTab() {
  const [eventId, setEventId] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  const { data: events } = useApi("/events", { scope: "all" });
  const { data: rows, error } = useApi("/registrations", { event_id: eventId || undefined, status: status || undefined });

  const q = search.trim().toLowerCase();
  const visible = (rows || []).filter((r) => !q || [r.name, r.email, r.event_title, r.department].some((f) => f?.toLowerCase().includes(q)));
  const active = visible.filter((r) => r.status === "registered").length;

  const exportCsv = () =>
    downloadCsv("registrations.csv", visible, [
      ["Name", (r) => r.name],
      ["Email", (r) => r.email],
      ["Department", (r) => r.department],
      ["Event", (r) => r.event_title],
      ["Event date", (r) => String(r.event_date).slice(0, 10)],
      ["Status", (r) => r.status],
      ["Registered on", (r) => new Date(r.registered_at).toLocaleString()],
    ]);

  return (
    <>
      <div className="flex flex-wrap gap-3 mb-6">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, email, event..." aria-label="Search registrations" className="input !w-64" />
        <select value={eventId} onChange={(e) => setEventId(e.target.value)} aria-label="Filter by event" className="input !w-64">
          <option value="">All events</option>
          {(events || []).map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status" className="input !w-44">
          <option value="">All statuses</option>
          <option value="registered">Registered</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <button onClick={exportCsv} disabled={visible.length === 0} className="btn btn-outline btn-sm self-center">Export CSV</button>
      </div>

      {error ? <Empty title="Could not load registrations" text={errorMessage(error)} /> : !rows ? <Loading /> : visible.length === 0 ? <Empty title="No registrations found" /> : (
        <>
          <p className="text-sm text-muted mb-3">{visible.length} shown · {active} active</p>
          <div className="table-wrap panel p-4">
            <table>
              <thead><tr><th>Student</th><th>Email</th><th>Event</th><th>Event date</th><th>Registered</th><th>Status</th></tr></thead>
              <tbody>
                {visible.map((r) => (
                  <tr key={r.id}>
                    <td className="font-bold">{r.name}</td>
                    <td>{r.email}</td>
                    <td><Link to={`/event/${r.event_id}`} className="hover:text-accent">{r.event_title}</Link></td>
                    <td>{formatDate(r.event_date, false)}</td>
                    <td>{new Date(r.registered_at).toLocaleDateString()}</td>
                    <td className={r.status === "cancelled" ? "text-muted" : "text-green-600 dark:text-green-400"}>{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}

function AdminPeople() {
  const [params] = useSearchParams();
  const tab = params.get("tab") === "registrations" ? "registrations" : "users";

  return (
    <DashboardLayout title={tab === "users" ? "Users" : "Registrations"} nav={NAV.admin}>
      {tab === "users" ? <UsersTab /> : <RegistrationsTab />}
    </DashboardLayout>
  );
}

export default AdminPeople;
