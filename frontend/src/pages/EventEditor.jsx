import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "../components/Layout";
import { Empty, Loading, Notice } from "../components/Common";
import API, { useApi, errorMessage } from "../api";
import { NAV, getRole, getUser, posterSrc } from "../utils";

const EMPTY = {
  title: "", description: "", category: "", organizer: "", date: "", start_time: "", end_time: "",
  registration_deadline: "", capacity: "", venue: "", registration_link: "", poster_url: "",
  registration_open: true, status: "published", featured: false,
};

// Turns an event from the API into form values (null -> "", times "18:30:00" -> "18:30").
const toForm = (event) => {
  const form = { ...EMPTY };
  Object.keys(EMPTY).forEach((k) => {
    if (event?.[k] !== undefined && event?.[k] !== null) form[k] = event[k];
  });
  form.date = String(form.date).slice(0, 10);
  form.registration_deadline = String(form.registration_deadline).slice(0, 10);
  form.start_time = String(form.start_time).slice(0, 5);
  form.end_time = String(form.end_time).slice(0, 5);
  form.capacity = form.capacity === "" ? "" : String(form.capacity);
  return form;
};

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="label">{label}</label>
      {children}
      {hint && <p className="text-xs text-muted mt-1">{hint}</p>}
    </div>
  );
}

function EditorForm({ initial, id, role }) {
  const navigate = useNavigate();
  const admin = role === "admin";
  const fileInput = useRef(null);

  const [form, setForm] = useState(() => toForm(initial));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [probe, setProbe] = useState({ url: "", ok: null }); // did the poster link load as an image?

  const { data: categories } = useApi("/categories");

  const change = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({ ...f, [name]: type === "checkbox" ? checked : value }));
  };

  // Upload a poster file to our own server and use the returned address.
  const uploadFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) return setError("Please choose an image file");
    if (file.size > 4 * 1024 * 1024) return setError("Image is too large (max 4 MB)");

    setUploading(true);
    setError("");
    try {
      const data = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("Could not read the file"));
        reader.readAsDataURL(file);
      });
      const res = await API.post("/events/upload-poster", { data });
      setForm((f) => ({ ...f, poster_url: res.data.url }));
    } catch (err) {
      setError(errorMessage(err, "Upload failed"));
    } finally {
      setUploading(false);
    }
  };

  // submit = true -> send to admin for approval (staff only; admins publish directly)
  const save = async (submit) => {
    setSaving(true);
    setError("");
    try {
      const body = { ...form, submit };
      if (id) await API.put(`/events/${id}`, body);
      else await API.post("/events", body);
      navigate(admin ? "/admin/events" : "/staff");
    } catch (err) {
      setError(errorMessage(err, "Could not save the event"));
      setSaving(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    save(true);
  };
  const saveDraft = (e) => {
    if (e.currentTarget.form.reportValidity()) save(false);
  };

  const posterStatus = probe.url === form.poster_url ? probe.ok : null;
  const resubmits = !admin && id && ["pending", "approved"].includes(initial?.approval_status);

  return (
    <form onSubmit={onSubmit} className="max-w-4xl space-y-8">
      <div className="panel p-6 grid md:grid-cols-2 gap-5">
        <div className="md:col-span-2"><Field label="Title *"><input name="title" value={form.title} onChange={change} required maxLength={255} className="input" /></Field></div>
        <div className="md:col-span-2"><Field label="Description"><textarea name="description" value={form.description} onChange={change} className="input h-32" /></Field></div>
        <Field label="Category" hint={categories?.length === 0 ? "No categories yet - an admin can add them." : undefined}>
          <select name="category" value={form.category} onChange={change} className="input">
            <option value="">— None —</option>
            {(categories || []).map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Organizer" hint="Club, department or person running the event"><input name="organizer" value={form.organizer} onChange={change} className="input" /></Field>
        <Field label="Venue"><input name="venue" value={form.venue} onChange={change} className="input" /></Field>
        <Field label="Capacity" hint="Leave empty for unlimited seats"><input type="number" min="1" name="capacity" value={form.capacity} onChange={change} className="input" /></Field>
      </div>

      <div className="panel p-6 grid md:grid-cols-2 lg:grid-cols-4 gap-5">
        <Field label="Date *"><input type="date" name="date" value={form.date} onChange={change} required className="input" /></Field>
        <Field label="Start time"><input type="time" name="start_time" value={form.start_time} onChange={change} className="input" /></Field>
        <Field label="End time"><input type="time" name="end_time" value={form.end_time} onChange={change} className="input" /></Field>
        <Field label="Registration deadline"><input type="date" name="registration_deadline" value={form.registration_deadline} max={form.date || undefined} onChange={change} className="input" /></Field>
      </div>

      <div className="panel p-6 space-y-5">
        <Field label="External registration link (optional)"><input name="registration_link" value={form.registration_link} onChange={change} placeholder="https://..." className="input" /></Field>

        <div>
          <label className="label">Event poster</label>
          <div className="flex flex-col sm:flex-row gap-3">
            <input name="poster_url" value={form.poster_url} onChange={change} placeholder="Paste an image link (https://...)" className="input" />
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={uploadFile} className="hidden" />
            <button type="button" onClick={() => fileInput.current.click()} disabled={uploading} className="btn btn-outline shrink-0">
              {uploading ? "Uploading..." : "Upload image"}
            </button>
          </div>
          <p className="text-xs text-muted mt-1">
            Best option: upload the file. If you paste a link it must be a <b>direct image link</b> (usually ends in .jpg / .png) -
            not a web page. Google Drive and Dropbox share links are converted automatically.
          </p>

          {form.poster_url && (
            <div className="mt-4 flex flex-wrap gap-4 items-start">
              <img
                key={form.poster_url}
                src={posterSrc(form.poster_url)}
                alt="Poster preview"
                referrerPolicy="no-referrer"
                onLoad={() => setProbe({ url: form.poster_url, ok: true })}
                onError={() => setProbe({ url: form.poster_url, ok: false })}
                className={`h-40 w-auto max-w-full object-cover border border-line ${posterStatus === false ? "hidden" : ""}`}
              />
              <div className="text-sm">
                {posterStatus === null && <p className="text-muted">Checking image...</p>}
                {posterStatus === true && <p className="text-green-600 dark:text-green-400 font-bold">✓ Image loaded - it will show on the website.</p>}
                {posterStatus === false && (
                  <Notice type="error">
                    This link did not load as an image, so visitors would see a placeholder. Use a direct image link or upload the file instead.
                  </Notice>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="panel p-6 grid md:grid-cols-3 gap-5 items-end">
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" name="registration_open" checked={form.registration_open} onChange={change} className="w-5 h-5" />
          <span className="font-bold">Registration open</span>
        </label>
        {admin && (
          <>
            <Field label="Publication status">
              <select name="status" value={form.status} onChange={change} className="input">
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
            </Field>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" name="featured" checked={form.featured} onChange={change} className="w-5 h-5" />
              <span className="font-bold">Featured event</span>
            </label>
          </>
        )}
      </div>

      {!admin && (
        <Notice>
          {resubmits
            ? "Saving changes sends this event back to an admin for approval."
            : "Events are reviewed by an admin. Save as a draft, or submit it for approval when it is ready."}
        </Notice>
      )}
      {error && <Notice type="error">{error}</Notice>}

      <div className="flex flex-wrap gap-3">
        <button disabled={saving || uploading} className="btn btn-primary">
          {saving ? "Saving..." : admin ? (id ? "Save changes" : "Create event") : resubmits ? "Save changes" : "Submit for approval"}
        </button>
        {!admin && !resubmits && (
          <button type="button" onClick={saveDraft} disabled={saving || uploading} className="btn btn-outline">Save as draft</button>
        )}
        <button type="button" onClick={() => navigate(-1)} className="btn btn-outline">Cancel</button>
      </div>
    </form>
  );
}

// Create (/create-event) and edit (/edit-event/:id) share this one page.
function EventEditor() {
  const { id } = useParams();
  const role = getRole();
  const { data: event, loading, error } = useApi(`/events/${id}`, undefined, Boolean(id));

  let content;
  if (id && !event && loading) content = <Loading />;
  else if (id && (error || !event)) content = <Empty title="Event not found" text={errorMessage(error)} />;
  else if (id && role === "staff" && event.created_by !== getUser()?.id)
    // courtesy message only - the server refuses the update anyway (SQL ownership check)
    content = <Empty title="Not your event" text="You can only edit events that you created." />;
  else content = <EditorForm key={id || "new"} initial={event} id={id} role={role} />;

  return (
    <DashboardLayout title={id ? "Edit event" : "New event"} nav={NAV[role] || []}>
      {content}
    </DashboardLayout>
  );
}

export default EventEditor;
