import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

import { ProtectedRoute, PublicLayout } from "./components/Layout";
import { Empty } from "./components/Common";
import Home from "./pages/Home";
import Events from "./pages/Events";
import EventDetails from "./pages/EventDetails";
import CalendarView from "./pages/CalendarView";
import Auth from "./pages/Auth";
import StudentDashboard from "./pages/StudentDashboard";
import StaffDashboard from "./pages/StaffDashboard";
import EventEditor from "./pages/EventEditor";
import AdminDashboard from "./pages/AdminDashboard";
import AdminEvents from "./pages/AdminEvents";
import AdminPeople from "./pages/AdminPeople";

const STAFF_ADMIN = ["staff", "admin"];

function NotFound() {
  return (
    <PublicLayout>
      <div className="max-w-3xl mx-auto px-4 py-24">
        <Empty title="404 · Page not found" text="That page does not exist.">
          <Link to="/" className="btn btn-primary">Back to home</Link>
        </Empty>
      </div>
    </PublicLayout>
  );
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/events" element={<Events />} />
        <Route path="/event/:id" element={<EventDetails />} />
        <Route path="/calendar" element={<CalendarView />} />
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />

        {/* Student */}
        <Route path="/student" element={<ProtectedRoute roles={["student"]}><StudentDashboard /></ProtectedRoute>} />

        {/* Staff (and the shared event editor, which the server restricts to the owner) */}
        <Route path="/staff" element={<ProtectedRoute roles={["staff"]}><StaffDashboard /></ProtectedRoute>} />
        <Route path="/create-event" element={<ProtectedRoute roles={STAFF_ADMIN}><EventEditor /></ProtectedRoute>} />
        <Route path="/edit-event/:id" element={<ProtectedRoute roles={STAFF_ADMIN}><EventEditor /></ProtectedRoute>} />

        {/* Admin only */}
        <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
        <Route path="/admin/events" element={<ProtectedRoute><AdminEvents /></ProtectedRoute>} />
        <Route path="/admin/people" element={<ProtectedRoute><AdminPeople /></ProtectedRoute>} />

        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
