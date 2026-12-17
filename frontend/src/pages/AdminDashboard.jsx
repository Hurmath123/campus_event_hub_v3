import { Link } from "react-router-dom";
import { DashboardLayout } from "../components/Layout";
import { BarChart, ColumnChart, Donut, Empty, Loading, Notice, Stat } from "../components/Common";
import { useApi, errorMessage } from "../api";
import { NAV } from "../utils";

const monthLabel = (ym) => {
  const [y, m] = ym.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" });
};

function Panel({ title, children }) {
  return (
    <div className="panel p-6">
      <h2 className="display text-3xl mb-5">{title}</h2>
      {children}
    </div>
  );
}

function AdminDashboard() {
  const { data: stats, error } = useApi("/events/stats");

  return (
    <DashboardLayout
      title="Admin overview"
      nav={NAV.admin}
      actions={<Link to="/create-event" className="btn btn-primary">+ New event</Link>}
    >
      {error ? (
        <Empty title="Could not load statistics" text={errorMessage(error)} />
      ) : !stats ? (
        <Loading />
      ) : (
        <>
          {stats.pending > 0 && (
            <div className="mb-8">
              <Notice type="info">
                <b>{stats.pending}</b> event{stats.pending === 1 ? " is" : "s are"} waiting for approval.{" "}
                <Link to="/admin/events?tab=approvals" className="underline font-bold">Review now →</Link>
              </Notice>
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Total events" value={stats.total} highlight />
            <Stat label="Published" value={stats.published} />
            <Stat label="Drafts" value={stats.draft} />
            <Stat label="Archived" value={stats.archived} />
            <Stat label="Pending approval" value={stats.pending} />
            <Stat label="Students" value={stats.users.student} />
            <Stat label="Staff" value={stats.users.staff} />
            <Stat label="Registrations" value={stats.registrations.active} />
          </div>

          <div className="grid xl:grid-cols-2 gap-6 mt-8">
            <Panel title="Events by status">
              <Donut
                parts={[
                  { label: "Published", value: stats.published, color: "#22c55e" },
                  { label: "Draft", value: stats.draft, color: "#9ca3af" },
                  { label: "Archived", value: stats.archived, color: "#6b7280" },
                ]}
              />
              <p className="text-sm text-muted mt-5">
                Approval: {stats.pending} pending · {stats.rejected} rejected · {stats.upcoming} upcoming live events
              </p>
            </Panel>

            <Panel title="Events by category">
              <BarChart rows={stats.byCategory} labelOf={(r) => r.category} />
            </Panel>

            <Panel title="Events per month">
              <ColumnChart rows={stats.byMonth.slice(-12)} labelOf={(r) => monthLabel(r.month)} />
            </Panel>

            <Panel title="Most popular events">
              <BarChart
                rows={stats.topEvents}
                labelOf={(r) => r.title}
                note={(r) => (r.avg_rating ? `· ★ ${r.avg_rating}` : "")}
              />
              <p className="text-sm text-muted mt-5">By active registrations.</p>
            </Panel>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}

export default AdminDashboard;
