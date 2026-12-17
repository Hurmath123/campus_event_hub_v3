import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { PublicLayout } from "../components/Layout";
import { Empty } from "../components/Common";
import { useApi, errorMessage } from "../api";
import { dateKey, formatDate, timeRange, todayKey } from "../utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function CalendarView() {
  const now = new Date();
  const [cursor, setCursor] = useState({ year: now.getFullYear(), month: now.getMonth() });
  const { data: events, error } = useApi("/events", { time: "all" });

  const { year, month } = cursor;
  const monthLabel = new Date(year, month, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });

  const byDate = useMemo(() => {
    const map = {};
    (events || []).forEach((e) => (map[String(e.date).slice(0, 10)] ||= []).push(e));
    return map;
  }, [events]);

  const cells = [
    ...Array(new Date(year, month, 1).getDay()).fill(null),
    ...Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, i) => i + 1),
  ];

  const prefix = `${year}-${String(month + 1).padStart(2, "0")}`;
  const monthEvents = Object.keys(byDate).filter((k) => k.startsWith(prefix)).sort().flatMap((k) => byDate[k]);

  const move = (delta) =>
    setCursor(({ year: y, month: m }) => {
      const d = new Date(y, m + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });

  return (
    <PublicLayout>
      <section className="bg-bg border-b border-line">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-12 md:py-16 flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="eyebrow mb-3">Calendar</p>
            <h1 className="display text-6xl md:text-8xl">{monthLabel}</h1>
          </div>
          <div className="flex gap-2">
            <button onClick={() => move(-1)} className="btn btn-outline btn-sm">← Prev</button>
            <button onClick={() => setCursor({ year: now.getFullYear(), month: now.getMonth() })} className="btn btn-outline btn-sm">Today</button>
            <button onClick={() => move(1)} className="btn btn-outline btn-sm">Next →</button>
          </div>
        </div>
      </section>

      <section className="bg-surface py-10">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          {error && <p className="text-red-500 mb-4">{errorMessage(error)}</p>}

          <div className="table-wrap border border-line bg-bg">
            <div className="min-w-[640px]">
              <div className="grid grid-cols-7 border-b border-line text-center text-xs font-bold uppercase tracking-widest text-muted">
                {WEEKDAYS.map((d) => <div key={d} className="py-3">{d}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {cells.map((day, i) => {
                  if (!day) return <div key={`b${i}`} className="min-h-28 border-b border-r border-line bg-surface/60" />;
                  const key = dateKey(year, month, day);
                  const list = byDate[key] || [];
                  return (
                    <div key={key} className="min-h-28 border-b border-r border-line p-1.5">
                      <span className={`inline-flex w-7 h-7 items-center justify-center text-sm ${key === todayKey() ? "bg-brand text-on-brand font-bold" : "text-muted"}`}>{day}</span>
                      <div className="mt-1 space-y-1">
                        {list.slice(0, 3).map((e) => (
                          <Link key={e.id} to={`/event/${e.id}`} title={e.title} className="block truncate text-xs bg-fg text-bg px-1.5 py-0.5 font-bold hover:bg-brand hover:text-on-brand">
                            {e.title}
                          </Link>
                        ))}
                        {list.length > 3 && <p className="text-xs text-muted px-1">+{list.length - 3} more</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <h2 className="display text-4xl mt-14 mb-4">Events in {monthLabel}</h2>
          {monthEvents.length === 0 ? (
            <Empty title="Nothing scheduled" text="No events this month." />
          ) : (
            <ul>
              {monthEvents.map((e) => (
                <li key={e.id}>
                  <Link to={`/event/${e.id}`} className="flex flex-wrap justify-between gap-2 border-t border-line py-4 px-2 hover:bg-bg">
                    <span className="font-bold">{e.title}</span>
                    <span className="text-muted">{[formatDate(e.date), timeRange(e)].filter(Boolean).join(" · ")}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}

export default CalendarView;
