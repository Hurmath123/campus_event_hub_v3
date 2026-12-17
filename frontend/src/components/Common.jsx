import { useState } from "react";
import { Link } from "react-router-dom";
import { Clock, MapPin, Star } from "lucide-react";
import { isUpcoming, lifecycle, parseDate, posterSrc, seatsLeft, timeRange } from "../utils";

/* ---------- poster image ----------
   Shows the event image. If there is no image, or the link is not a real image
   (a very common problem when a web page URL is pasted), a typographic placeholder
   is shown instead of a broken picture. */
export function Poster({ url, title, className = "" }) {
  const [failedUrl, setFailedUrl] = useState(null);

  if (!url || failedUrl === url) {
    return (
      <div className={`relative overflow-hidden bg-surface-2 ${className}`} role="img" aria-label={title || "Event"}>
        <span className="display absolute inset-0 flex items-center justify-center text-[7rem] leading-none text-fg opacity-10 select-none">
          {(title || "E").trim().charAt(0)}
        </span>
        <span className="absolute left-0 bottom-0 h-1.5 w-1/3 bg-brand" />
      </div>
    );
  }

  return (
    <img
      src={posterSrc(url)}
      alt={title || "Event poster"}
      loading="lazy"
      referrerPolicy="no-referrer" /* many image hosts refuse requests that carry a Referer */
      onError={() => setFailedUrl(url)}
      className={`object-cover ${className}`}
    />
  );
}

/* ---------- badges ---------- */
const TONES = {
  gray: "bg-gray-500/15 text-gray-600 dark:text-gray-300",
  green: "bg-green-500/15 text-green-700 dark:text-green-400",
  orange: "bg-amber-500/20 text-amber-700 dark:text-amber-400",
  red: "bg-red-500/15 text-red-600 dark:text-red-400",
  blue: "bg-sky-500/15 text-sky-700 dark:text-sky-400",
};

export function Badge({ tone = "gray", children }) {
  return (
    <span className={`inline-block px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${TONES[tone]}`}>
      {children}
    </span>
  );
}

// One badge for the whole lifecycle: Draft / Pending Approval / Approved / Published / Rejected / Archived
export function StatusBadge({ event }) {
  const { label, tone } = lifecycle(event);
  return <Badge tone={tone}>{label}</Badge>;
}

/* ---------- ratings ---------- */
export function Stars({ value = 0, size = 14 }) {
  return (
    <span className="inline-flex text-accent" aria-label={`${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} fill={i <= Math.round(value) ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

/* ---------- event card ---------- */
export function DateBlock({ date }) {
  const d = parseDate(date);
  if (!d) return null;
  return (
    <div className="bg-brand text-on-brand w-14 py-1.5 text-center leading-none">
      <div className="display text-3xl">{d.getDate()}</div>
      <div className="text-[10px] font-bold uppercase tracking-widest mt-0.5">
        {d.toLocaleDateString(undefined, { month: "short" })}
      </div>
    </div>
  );
}

export function EventCard({ event, large = false }) {
  const upcoming = isUpcoming(event.date);
  const left = seatsLeft(event);

  return (
    <Link
      to={`/event/${event.id}`}
      className="group flex flex-col bg-surface border border-line hover:border-fg transition-colors h-full"
    >
      <div className="relative overflow-hidden">
        <Poster
          url={event.poster_url}
          title={event.title}
          className={`w-full ${large ? "aspect-[16/10]" : "aspect-[4/3]"} transition-transform duration-500 group-hover:scale-105 ${
            upcoming ? "" : "grayscale"
          }`}
        />
        <div className="absolute top-0 left-0">
          <DateBlock date={event.date} />
        </div>
        {event.featured && (
          <span className="absolute top-3 right-3 bg-fg text-bg text-[11px] font-bold uppercase tracking-wider px-2.5 py-1">
            Featured
          </span>
        )}
      </div>

      <div className="p-5 flex flex-col flex-1">
        <p className="eyebrow">{event.category || "Campus event"}</p>
        <h3 className={`display mt-2 ${large ? "text-4xl" : "text-2xl"}`}>{event.title}</h3>

        <div className="mt-4 space-y-1 text-sm text-muted">
          {(event.start_time || event.venue) && (
            <p className="flex items-center gap-2">
              {event.start_time ? <Clock size={14} /> : <MapPin size={14} />}
              {[timeRange(event), event.venue].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>

        <div className="mt-auto pt-5 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
          <span className={!upcoming ? "text-muted" : left === 0 ? "text-red-500" : "text-accent"}>
            {!upcoming ? "Ended" : left === 0 ? "Full" : left !== null ? `${left} seats left` : "Open"}
          </span>
          <span className="group-hover:translate-x-1 transition-transform">View →</span>
        </div>
      </div>
    </Link>
  );
}

/* ---------- dashboard bits ---------- */
export function Stat({ label, value, highlight = false }) {
  return (
    <div className={`p-5 border ${highlight ? "bg-brand text-on-brand border-brand" : "bg-surface border-line"}`}>
      <p className={`eyebrow ${highlight ? "!text-on-brand opacity-70" : ""}`}>{label}</p>
      <p className="display text-5xl mt-2">{value ?? "–"}</p>
    </div>
  );
}

export function Empty({ title, text, children }) {
  return (
    <div className="border border-dashed border-line py-14 px-6 text-center">
      <p className="display text-3xl">{title}</p>
      {text && <p className="text-muted mt-2">{text}</p>}
      {children && <div className="mt-5">{children}</div>}
    </div>
  );
}

export function Loading({ text = "Loading..." }) {
  return <p className="text-muted py-10 text-center animate-pulse">{text}</p>;
}

export function Notice({ type = "info", children }) {
  const styles = {
    success: "border-green-500 text-green-700 dark:text-green-400",
    error: "border-red-500 text-red-600 dark:text-red-400",
    info: "border-line text-fg",
  };
  return <div className={`border-l-4 bg-surface px-4 py-3 text-sm ${styles[type]}`}>{children}</div>;
}

/* ---------- charts (plain CSS/SVG, no chart library) ---------- */
export function BarChart({ rows, labelOf, getValue = (r) => r.count, note }) {
  if (!rows || rows.length === 0) return <p className="text-muted text-sm">No data yet.</p>;
  const max = Math.max(1, ...rows.map(getValue));
  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={i}>
          <div className="flex justify-between gap-4 text-sm mb-1">
            <span className="truncate">{labelOf(row)}</span>
            <span className="font-bold shrink-0">
              {getValue(row)}
              {note && <span className="text-muted font-normal"> {note(row)}</span>}
            </span>
          </div>
          <div className="h-2.5 bg-surface-2">
            <div className="h-2.5 bg-chart" style={{ width: `${(getValue(row) / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ColumnChart({ rows, labelOf }) {
  if (!rows || rows.length === 0) return <p className="text-muted text-sm">No data yet.</p>;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="flex items-end gap-2 h-48">
      {rows.map((row, i) => (
        <div key={i} className="flex-1 flex flex-col items-center justify-end h-full min-w-0">
          <span className="text-xs font-bold mb-1">{row.count}</span>
          <div className="w-full bg-chart" style={{ height: `${(row.count / max) * 80}%`, minHeight: 4 }} />
          <span className="text-[10px] text-muted mt-2 whitespace-nowrap">{labelOf(row)}</span>
        </div>
      ))}
    </div>
  );
}

// parts: [{ label, value, color }]
export function Donut({ parts }) {
  const total = parts.reduce((sum, p) => sum + p.value, 0);
  const radius = 15.9155; // circumference = 100, so values map straight to percentages

  // each slice starts where the previous one ended
  const slices = parts.reduce((list, p) => {
    const pct = total ? (p.value / total) * 100 : 0;
    const start = list.length ? list[list.length - 1].start + list[list.length - 1].pct : 0;
    return [...list, { ...p, pct, start }];
  }, []);

  return (
    <div className="flex flex-wrap items-center gap-6">
      <svg viewBox="0 0 36 36" className="w-40 h-40 shrink-0" role="img" aria-label="Events by status">
        <circle cx="18" cy="18" r={radius} fill="none" stroke="var(--surface-2)" strokeWidth="5" />
        {slices.map((s) => (
          <circle
            key={s.label}
            cx="18" cy="18" r={radius} fill="none" stroke={s.color} strokeWidth="5"
            strokeDasharray={`${s.pct} ${100 - s.pct}`} strokeDashoffset={25 - s.start}
          />
        ))}
        <text x="18" y="19.5" textAnchor="middle" fontSize="7" fill="var(--fg)" fontFamily="Anton, Impact, sans-serif">
          {total}
        </text>
      </svg>
      <ul className="space-y-2 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span className="w-3 h-3 shrink-0" style={{ background: p.color }} />
            <span>{p.label}</span>
            <span className="font-bold ml-auto pl-4">{p.value}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
