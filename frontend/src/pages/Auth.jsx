import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import API, { errorMessage } from "../api";
import { getRole, getTheme, saveSession, setTheme } from "../utils";

// Where each role lands after login.
const ROLE_HOME = { student: "/student", staff: "/staff", admin: "/admin" };

// One page for Login (mode="login") and student Sign up (mode="register").
// Students, Staff and Admins ALL sign in on /login.
// Staff accounts are created by an admin; admin accounts by scripts/createAdmin.js.
// (This file deliberately imports nothing from components/ so the login page
//  cannot be broken by a problem in another file.)
function Auth({ mode }) {
  const isLogin = mode === "login";
  const [form, setForm] = useState({ name: "", email: "", department: "", password: "" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [theme, setThemeState] = useState(getTheme());
  const navigate = useNavigate();
  const location = useLocation();

  // Already signed in -> go straight to the dashboard for the role.
  const currentRole = getRole();
  if (currentRole) return <Navigate to={ROLE_HOME[currentRole] || "/"} replace />;

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await API.post(isLogin ? "/auth/login" : "/auth/register", form);
      const { token, user } = res.data;
      saveSession(token, user);

      // student -> /student, staff -> /staff, admin -> /admin
      // The only exception: someone sent here from an event page returns to that event.
      const from = location.state?.from;
      const backToEvent = typeof from === "string" && from.startsWith("/event/");
      navigate(backToEvent ? from : ROLE_HOME[user.role] || "/", { replace: true });
    } catch (err) {
      setError(errorMessage(err, isLogin ? "Login failed" : "Registration failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Brand panel (always dark) */}
      <div className="hidden lg:flex flex-col justify-between bg-[#111111] text-white p-12">
        <Link to="/" className="flex items-center gap-2.5">
          <span className="w-9 h-9 bg-[#f5e600] text-[#111] display text-2xl flex items-center justify-center">C</span>
          <span className="display text-lg leading-[0.9]">Campus<br />Event Hub</span>
        </Link>
        <p className="display text-8xl">
          {isLogin ? "Welcome" : "Join the"}
          <br />
          <span className="text-[#f5e600]">{isLogin ? "back." : "community."}</span>
        </p>
        <p className="text-[#a5a5a5] max-w-sm">
          Register for events, run your own, or manage the whole campus programme - all from one place.
        </p>
      </div>

      <div className="flex flex-col bg-bg text-fg">
        <div className="flex items-center justify-between p-4 md:p-6">
          <Link to="/" className="font-bold uppercase tracking-wider text-sm hover:text-accent">← Campus Event Hub</Link>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
            className="px-3 h-10 border border-line hover:border-fg text-xs font-bold uppercase tracking-wider"
          >
            {theme === "dark" ? "☀ Light" : "☾ Dark"}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center px-4 pb-12">
          <form onSubmit={handleSubmit} className="w-full max-w-md space-y-5">
            <div>
              <p className="eyebrow mb-2">{isLogin ? "Login" : "Student sign up"}</p>
              <h1 className="display text-5xl">{isLogin ? "Sign in" : "Create account"}</h1>
            </div>

            {isLogin && (
              <div className="border border-line bg-surface p-4 text-sm">
                <p className="font-bold">Students, Staff and Admins all sign in here.</p>
                <p className="text-muted mt-1">
                  Use your account email and password. You will be taken to your own dashboard:
                  Student → Student dashboard, Staff → Staff dashboard, Admin → Admin dashboard.
                </p>
              </div>
            )}

            {!isLogin && (
              <>
                <div>
                  <label className="label" htmlFor="name">Full name</label>
                  <input id="name" name="name" value={form.name} onChange={handleChange} required className="input" />
                </div>
                <div>
                  <label className="label" htmlFor="department">Department (optional)</label>
                  <input id="department" name="department" value={form.department} onChange={handleChange} className="input" />
                </div>
              </>
            )}

            <div>
              <label className="label" htmlFor="email">Email</label>
              <input id="email" type="email" name="email" autoComplete="email" value={form.email} onChange={handleChange} required className="input" />
            </div>
            <div>
              <label className="label" htmlFor="password">Password</label>
              <input
                id="password"
                type="password"
                name="password"
                autoComplete={isLogin ? "current-password" : "new-password"}
                value={form.password}
                onChange={handleChange}
                required
                minLength={isLogin ? undefined : 6}
                className="input"
              />
            </div>

            {error && (
              <p className="border-l-4 border-red-500 bg-surface px-4 py-3 text-sm text-red-600 dark:text-red-400">{error}</p>
            )}

            <button disabled={loading} className="btn btn-primary w-full">
              {loading ? "Please wait..." : isLogin ? "Login" : "Sign up"}
            </button>

            <p className="text-sm text-muted">
              {isLogin ? "New student? " : "Already have an account? "}
              <Link to={isLogin ? "/register" : "/login"} className="font-bold text-fg underline hover:text-accent">
                {isLogin ? "Create a student account" : "Login"}
              </Link>
            </p>
            {isLogin && (
              <p className="text-xs text-muted">
                Students can sign up themselves. Staff accounts are created by an admin (Admin → Users).
              </p>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}

export default Auth;
