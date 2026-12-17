import { useState } from "react";
import { Link, NavLink, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Sun, Moon, Menu, X, LogOut } from "lucide-react";
import { clearSession, getRole, getTheme, getUser, homePathFor, setTheme } from "../utils";

/* ---------- small pieces ---------- */
export function Logo({ to = "/" }) {
  return (
    <Link to={to} className="flex items-center gap-2.5">
      <span className="w-9 h-9 bg-brand text-on-brand display text-2xl flex items-center justify-center">C</span>
      <span className="display text-lg leading-[0.9]">
        Campus
        <br />
        Event Hub
      </span>
    </Link>
  );
}

// Sun/Moon button. The choice is saved in localStorage by setTheme().
export function ThemeToggle() {
  const [theme, setThemeState] = useState(getTheme());

  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  };

  return (
    <button
      onClick={toggle}
      aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
      className="w-10 h-10 flex items-center justify-center border border-line hover:border-fg text-fg"
    >
      {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  );
}

/* ---------- public site ---------- */
const navLinkClass = ({ isActive }) =>
  `py-1 text-sm font-bold uppercase tracking-wider border-b-2 ${
    isActive ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg"
  }`;

export function Navbar() {
  const navigate = useNavigate();
  const role = getRole();
  const [open, setOpen] = useState(false);

  const logout = () => {
    clearSession();
    setOpen(false);
    navigate("/");
  };

  const links = (
    <>
      <NavLink to="/events" className={navLinkClass} onClick={() => setOpen(false)}>
        Events
      </NavLink>
      <NavLink to="/calendar" className={navLinkClass} onClick={() => setOpen(false)}>
        Calendar
      </NavLink>
    </>
  );

  const account = role ? (
    <>
      <Link to={homePathFor(role)} className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>
        {role === "student" ? "My Dashboard" : "Dashboard"}
      </Link>
      <button onClick={logout} className="btn btn-outline btn-sm">
        <LogOut size={14} /> Logout
      </button>
    </>
  ) : (
    <>
      <Link to="/login" className="text-sm font-bold uppercase tracking-wider hover:text-accent" onClick={() => setOpen(false)}>
        Login
      </Link>
      <Link to="/register" className="btn btn-primary btn-sm" onClick={() => setOpen(false)}>
        Sign up
      </Link>
    </>
  );

  return (
    <header className="sticky top-0 z-40 bg-bg border-b border-line">
      <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 flex items-center justify-between">
        <Logo />

        <nav className="hidden md:flex items-center gap-8">{links}</nav>

        <div className="hidden md:flex items-center gap-4">
          <ThemeToggle />
          {account}
        </div>

        <div className="md:hidden flex items-center gap-2">
          <ThemeToggle />
          <button
            onClick={() => setOpen(!open)}
            aria-label="Toggle menu"
            className="w-10 h-10 flex items-center justify-center border border-line"
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {open && (
        <div className="md:hidden border-t border-line bg-bg px-4 py-5 flex flex-col gap-4 items-start">
          {links}
          <div className="flex items-center gap-3 pt-2">{account}</div>
        </div>
      )}
    </header>
  );
}

// The footer stays dark in both themes (part of the brand rhythm).
export function Footer() {
  return (
    <footer className="bg-[#111111] text-white border-t border-[#333333]">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-14 grid gap-10 md:grid-cols-12">
        <div className="md:col-span-6">
          <p className="display text-4xl md:text-5xl leading-[0.95]">
            Your campus.
            <br />
            <span className="text-[#f5e600]">Your events.</span>
          </p>
          <p className="mt-4 max-w-md text-[#a5a5a5]">
            Campus Event Hub brings every workshop, fest, seminar and match into one place.
          </p>
        </div>
        <div className="md:col-span-3">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a5a5a5] mb-4">Explore</p>
          <ul className="space-y-2">
            <li><Link to="/events" className="hover:text-[#f5e600]">All events</Link></li>
            <li><Link to="/calendar" className="hover:text-[#f5e600]">Calendar</Link></li>
          </ul>
        </div>
        <div className="md:col-span-3">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#a5a5a5] mb-4">Account</p>
          <ul className="space-y-2">
            <li><Link to="/login" className="hover:text-[#f5e600]">Login</Link></li>
            <li><Link to="/register" className="hover:text-[#f5e600]">Student sign up</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-[#333333] py-5 text-center text-xs text-[#a5a5a5]">
        © {new Date().getFullYear()} Campus Event Hub · Frough Hurmath S
      </div>
    </footer>
  );
}

export function PublicLayout({ children }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

/* ---------- dashboards (student, staff, admin) ----------
   nav = [{ label, to }]  - the active item is the one whose `to` equals the current URL */
export function DashboardLayout({ title, nav, children, actions }) {
  const navigate = useNavigate();
  const location = useLocation();
  const user = getUser();
  const current = location.pathname + location.search;

  const logout = () => {
    clearSession();
    navigate("/login");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-bg border-b border-line">
        <div className="px-4 md:px-8 h-16 flex items-center justify-between">
          <Logo />
          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-muted">
              {user?.name} · <span className="uppercase tracking-wider text-xs font-bold">{user?.role}</span>
            </span>
            <ThemeToggle />
            <button onClick={logout} className="btn btn-outline btn-sm">
              <LogOut size={14} /> <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 md:grid md:grid-cols-[220px_1fr]">
        <aside className="bg-surface border-b md:border-b-0 md:border-r border-line">
          <nav className="flex md:flex-col overflow-x-auto md:overflow-visible p-2 md:p-4 gap-1">
            {nav.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className={`whitespace-nowrap px-4 py-2.5 text-sm font-bold uppercase tracking-wider ${
                  current === item.to ? "bg-brand text-on-brand" : "text-muted hover:text-fg hover:bg-surface-2"
                }`}
              >
                {item.label}
              </Link>
            ))}
            <Link to="/" className="whitespace-nowrap px-4 py-2.5 text-sm text-muted hover:text-fg md:mt-6">
              ← Back to site
            </Link>
          </nav>
        </aside>

        <main className="p-4 md:p-8 min-w-0">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <h1 className="display text-4xl md:text-5xl">{title}</h1>
            {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}

// Frontend route guard. (The backend enforces the same rules - this only avoids
// showing pages that would fail.)  roles defaults to admin only.
export function ProtectedRoute({ children, roles = ["admin"] }) {
  const location = useLocation();
  const role = getRole();

  if (!role) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (!roles.includes(role)) return <Navigate to={homePathFor(role)} replace />;
  return children;
}
