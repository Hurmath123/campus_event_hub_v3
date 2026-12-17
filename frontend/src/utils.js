// Small helpers shared by the whole frontend: API address, login session,
// theme, dates/times, lifecycle labels and CSV export.

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

/* ---------- login session (stored in the browser) ---------- */
export const getToken = () => localStorage.getItem("token");

export const getUser = () => {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
};

// "student" | "staff" | "admin" | null (not logged in)
export const getRole = () => (getToken() ? getUser()?.role ?? null : null);

// Where each role lands after login.
export const homePathFor = (role) =>
  ({ admin: "/admin", staff: "/staff", student: "/student" }[role] || "/");

export const saveSession = (token, user) => {
  localStorage.setItem("token", token);
  localStorage.setItem("user", JSON.stringify(user));
};

export const clearSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

/* ---------- theme (dark is the default; see index.html for the no-flash script) ---------- */
export const getTheme = () => (document.documentElement.classList.contains("dark") ? "dark" : "light");

export const setTheme = (theme) => {
  document.documentElement.classList.toggle("dark", theme === "dark");
  try {
    localStorage.setItem("theme", theme);
  } catch {
    /* private mode: the theme just will not be remembered */
  }
};

/* ---------- dates and times ----------
   The API sends dates as plain "YYYY-MM-DD" strings and times as "HH:MM:SS".
   Build local Date objects from the parts so the day never shifts with timezones. */
export const parseDate = (value) => {
  if (!value) return null;
  const [y, m, d] = String(value).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};

export const dateKey = (year, monthIndex, day) =>
  `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

export const todayKey = () => {
  const t = new Date();
  return dateKey(t.getFullYear(), t.getMonth(), t.getDate());
};

export const formatDate = (value, long = true) => {
  const date = parseDate(value);
  if (!date) return "Date to be announced";
  return date.toLocaleDateString(undefined, long
    ? { weekday: "short", day: "numeric", month: "short", year: "numeric" }
    : { day: "numeric", month: "short", year: "numeric" });
};

export const formatTime = (value) => {
  if (!value) return "";
  const [h, m] = String(value).split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};

export const timeRange = (event) =>
  event.start_time
    ? event.end_time
      ? `${formatTime(event.start_time)} – ${formatTime(event.end_time)}`
      : formatTime(event.start_time)
    : "";

export const isUpcoming = (value) => String(value).slice(0, 10) >= todayKey();

/* ---------- event helpers ---------- */
// Seats left for an event with a capacity, or null when capacity is not limited.
export const seatsLeft = (event) =>
  event.capacity == null ? null : Math.max(0, event.capacity - (event.registration_count || 0));

// Combines the two database fields (status + approval_status) into ONE label for people.
export function lifecycle(event) {
  if (event.status === "archived") return { label: "Archived", tone: "gray" };
  if (event.approval_status === "rejected") return { label: "Rejected", tone: "red" };
  if (event.approval_status === "pending") return { label: "Pending Approval", tone: "orange" };
  if (event.approval_status === "draft") return { label: "Draft", tone: "gray" };
  if (event.status === "published") return { label: "Published", tone: "green" };
  // approved but not published yet (admin-created drafts show as Draft)
  return event.reviewed_by ? { label: "Approved", tone: "blue" } : { label: "Draft", tone: "gray" };
}

// Turns whatever link the user pasted into something an <img> can actually load.
export function posterSrc(url) {
  if (!url) return "";
  if (url.startsWith("/uploads/")) return API_URL + url; // uploaded to our own server
  const drive =
    url.match(/drive\.google\.com\/file\/d\/([\w-]+)/) ||
    url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]+)/);
  if (drive) return `https://lh3.googleusercontent.com/d/${drive[1]}`; // Google Drive share link
  if (/dropbox\.com/.test(url)) return url.replace(/dl=0/, "raw=1"); // Dropbox share link
  return url;
}

/* ---------- CSV export ---------- */
// columns: [["Header", row => value], ...]
export function downloadCsv(filename, rows, columns) {
  const escape = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [
    columns.map(([header]) => escape(header)).join(","),
    ...rows.map((row) => columns.map(([, get]) => escape(get(row))).join(",")),
  ];
  const blob = new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

/* ---------- sidebar navigation for the staff and admin dashboards ---------- */
export const NAV = {
  staff: [
    { label: "Dashboard", to: "/staff" },
    { label: "New Event", to: "/create-event" },
  ],
  admin: [
    { label: "Overview", to: "/admin" },
    { label: "Events", to: "/admin/events" },
    { label: "Approvals", to: "/admin/events?tab=approvals" },
    { label: "Categories", to: "/admin/events?tab=categories" },
    { label: "Users", to: "/admin/people" },
    { label: "Registrations", to: "/admin/people?tab=registrations" },
  ],
};
