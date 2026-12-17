import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { DashboardLayout } from "../components/Layout";
import { EventCard, Empty, Loading, Notice, Stat, Stars, Badge } from "../components/Common";
import API, { useApi, errorMessage } from "../api";
import { formatDate, getUser, saveSession, getToken, timeRange } from "../utils";

const NAV = [
  { label: "Overview", to: "/student" },
  { label: "My Events", to: "/student?tab=events" },
  { label: "History", to: "/student?tab=history" },
  { label: "Profile", to: "/student?tab=profile" },
];

function RegistrationRow({ reg, onCancel }) {
  const cancelled = reg.status === "cancelled";
  const tone = cancelled ? "gray" : reg.upcoming ? "green" : "blue";
  const label = cancelled ? "Cancelled" : reg.upcoming ? "Registered" : "Completed";

  return (
    <div className="border-t border-line py-5 flex flex-wrap gap-4 justify-between items-center">
      <div className="min-w-0">
        <div className="flex items-center gap-3 flex-wrap">
          <Link to={`/event/${reg.event_id}`} className="display text-2xl hover:text-accent">{reg.title}</Link>
          <Badge tone={tone}>{label}</Badge>
        </div>
        <p className="text-sm text-muted mt-1">
          {[reg.category, formatDate(reg.date), timeRange(reg), reg.venue].filter(Boolean).join(" · ")}
        </p>
        <p className="text-xs text-muted mt-1">
          Registered {new Date(reg.registered_at).toLocaleDateString()}
          {cancelled && reg.cancelled_at && ` · Cancelled ${new Date(reg.cancelled_at).toLocaleDateString()}`}
        </p>
      </div>
      <div className="flex items-center gap-3">
        {reg.my_rating ? <Stars value={reg.my_rating} /> : !cancelled && !reg.upcoming && (
          <Link to={`/event/${reg.event_id}`} className="btn btn-outline btn-sm">Rate event</Link>
        )}
        {onCancel && <button onClick={() => onCancel(reg.event_id)} className="btn btn-danger btn-sm">Cancel</button>}
      </div>
    </div>
  );
}

function Profile() {
  const user = getUser();
  const [profile, setProfile] = useState({ name: user?.name || "", department: user?.department || "" });
  const [pw, setPw] = useState({ current_password: "", new_password: "" });
  const [profileNotice, setProfileNotice] = useState(null);
  const [pwNotice, setPwNotice] = useState(null);

  const saveProfile = async (e) => {
    e.preventDefault();
    setProfileNotice(null);
    try {
      const res = await API.patch("/auth/profile", profile);
      saveSession(getToken(), { ...user, ...res.data });
      setProfileNotice({ type: "success", text: "Profile updated." });
    } catch (err) {
      setProfileNotice({ type: "error", text: errorMessage(err) });
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setPwNotice(null);
    try {
      await API.patch("/auth/password", pw);
      setPw({ current_password: "", new_password: "" });
      setPwNotice({ type: "success", text: "Password changed." });
    } catch (err) {
      setPwNotice({ type: "error", text: errorMessage(err) });
    }
  };

  return (
    <div className="grid lg:grid-cols-2 gap-8 max-w-4xl">
      <form onSubmit={saveProfile} className="panel p-6 space-y-4">
        <h2 className="display text-3xl">Profile</h2>
        <div><label className="label">Email</label><input value={user?.email || ""} disabled className="input opacity-60" /></div>
        <div><label className="label">Full name</label><input value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required className="input" /></div>
        <div><label className="label">Department</label><input value={profile.department} onChange={(e) => setProfile({ ...profile, department: e.target.value })} className="input" /></div>
        <button className="btn btn-primary">Save profile</button>
        {profileNotice && <Notice type={profileNotice.type}>{profileNotice.text}</Notice>}
      </form>

      <form onSubmit={changePassword} className="panel p-6 space-y-4 self-start">
        <h2 className="display text-3xl">Password</h2>
        <div><label className="label">Current password</label><input type="password" value={pw.current_password} onChange={(e) => setPw({ ...pw, current_password: e.target.value })} required className="input" /></div>
        <div><label className="label">New password</label><input type="password" minLength={6} value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} required className="input" /></div>
        <button className="btn btn-outline">Change password</button>
        {pwNotice && <Notice type={pwNotice.type}>{pwNotice.text}</Notice>}
      </form>
    </div>
  );
}

function StudentDashboard() {
  const [params] = useSearchParams();
  const tab = params.get("tab") || "overview";
  const user = getUser();

  const { data: regs, error, reload } = useApi("/registrations/mine");
  const { data: upcomingEvents } = useApi("/events", { time: "upcoming" });
  const [notice, setNotice] = useState(null);

  const cancel = async (eventId) => {
    if (!window.confirm("Cancel your registration for this event?")) return;
    try {
      await API.delete(`/events/${eventId}/register`);
      setNotice({ type: "success", text: "Registration cancelled." });
      reload();
    } catch (err) {
      setNotice({ type: "error", text: errorMessage(err) });
    }
  };

  const all = regs || [];
  const active = all.filter((r) => r.status === "registered" && r.upcoming).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  const history = all.filter((r) => !(r.status === "registered" && r.upcoming));
  const completed = all.filter((r) => r.status === "registered" && !r.upcoming).length;
  const registeredIds = new Set(all.filter((r) => r.status === "registered").map((r) => r.event_id));
  const discover = (upcomingEvents || []).filter((e) => !registeredIds.has(e.id)).slice(0, 3);

  let body;
  if (error) body = <Empty title="Could not load" text={errorMessage(error)} />;
  else if (tab === "profile") body = <Profile />;
  else if (!regs) body = <Loading />;
  else if (tab === "events")
    body = active.length === 0
      ? <Empty title="No upcoming registrations" text="Find something you like and register."><Link to="/events" className="btn btn-primary">Browse events</Link></Empty>
      : <div className="border-b border-line">{active.map((r) => <RegistrationRow key={r.id} reg={r} onCancel={cancel} />)}</div>;
  else if (tab === "history")
    body = history.length === 0
      ? <Empty title="No history yet" text="Completed and cancelled registrations appear here." />
      : <div className="border-b border-line">{history.map((r) => <RegistrationRow key={r.id} reg={r} />)}</div>;
  else
    body = (
      <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Stat label="Registered events" value={all.filter((r) => r.status === "registered").length} highlight />
          <Stat label="Upcoming" value={active.length} />
          <Stat label="Completed" value={completed} />
          <Stat label="Cancelled" value={all.filter((r) => r.status === "cancelled").length} />
        </div>

        <div className="mt-10 grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 panel p-6 self-start">
            <p className="eyebrow">Your next event</p>
            {active[0] ? (
              <>
                <Link to={`/event/${active[0].event_id}`} className="display text-3xl mt-3 block hover:text-accent">{active[0].title}</Link>
                <p className="text-muted mt-2 text-sm">{[formatDate(active[0].date), timeRange(active[0]), active[0].venue].filter(Boolean).join(" · ")}</p>
              </>
            ) : (
              <p className="text-muted mt-3">Nothing planned yet.</p>
            )}
            <div className="mt-6 pt-4 border-t border-line text-sm text-muted">
              <p>{user?.email}</p>
              {user?.department && <p>{user.department}</p>}
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="flex justify-between items-end mb-4">
              <h2 className="display text-3xl">Discover events</h2>
              <Link to="/events" className="text-sm font-bold uppercase tracking-wider hover:text-accent">See all →</Link>
            </div>
            {discover.length === 0 ? <p className="text-muted">No other upcoming events right now.</p> : (
              <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">{discover.map((e) => <EventCard key={e.id} event={e} />)}</div>
            )}
          </div>
        </div>
      </>
    );

  return (
    <DashboardLayout
      title={tab === "overview" ? `Hello, ${user?.name?.split(" ")[0] || "student"}` : NAV.find((n) => n.to.endsWith(tab))?.label}
      nav={NAV}
    >
      {notice && <div className="mb-6"><Notice type={notice.type}>{notice.text}</Notice></div>}
      {body}
    </DashboardLayout>
  );
}

export default StudentDashboard;
