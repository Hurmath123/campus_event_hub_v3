import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import { PublicLayout } from "../components/Layout";
import { EventCard, Poster, Loading, Empty } from "../components/Common";
import { useApi, errorMessage } from "../api";
import { dateKey, formatDate, getRole, homePathFor, isUpcoming, parseDate, todayKey } from "../utils";

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

function Hero({ upcoming }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const role = getRole();
  const tiles = upcoming.slice(0, 2);

  const search = (e) => {
    e.preventDefault();
    navigate(`/events${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ""}`);
  };

  return (
    <section className="bg-bg border-b border-line">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-14 md:py-24 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7">
          <p className="eyebrow mb-6">Campus Event Hub · {new Date().getFullYear()}</p>
          <h1 className="display text-6xl sm:text-7xl md:text-8xl xl:text-[8.5rem]">
            Make your campus life{" "}
            <span className="bg-brand text-on-brand px-3 inline-block">count.</span>
          </h1>
          <p className="mt-8 max-w-xl text-lg text-muted">
            Discover exciting campus events, connect with your community and never miss an opportunity
            to participate.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/events" className="btn btn-primary">
              Explore Events <ArrowRight size={16} />
            </Link>
            <Link to={role ? homePathFor(role) : "/register"} className="btn btn-outline">
              {role ? "My Dashboard" : "Join Community"}
            </Link>
          </div>

          <form onSubmit={search} className="mt-10 flex max-w-xl border border-fg">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search events, venues or categories..."
              aria-label="Search events"
              className="flex-1 min-w-0 bg-transparent px-4 py-3 outline-none placeholder:text-muted"
            />
            <button className="bg-brand text-on-brand px-5 flex items-center gap-2 font-bold uppercase text-sm tracking-wider">
              <Search size={16} /> <span className="hidden sm:inline">Search</span>
            </button>
          </form>
        </div>

        {/* Poster collage built from real events */}
        <div className="lg:col-span-5 grid grid-cols-5 gap-3">
          <Link to={tiles[0] ? `/event/${tiles[0].id}` : "/events"} className="col-span-3 row-span-2 relative overflow-hidden group">
            <Poster url={tiles[0]?.poster_url} title={tiles[0]?.title || "Event"} className="w-full h-full min-h-[22rem] group-hover:scale-105 transition-transform duration-500" />
            {tiles[0] && (
              <span className="absolute bottom-0 left-0 right-0 bg-black/70 text-white p-3 text-sm font-bold uppercase tracking-wide">
                {tiles[0].title}
              </span>
            )}
          </Link>
          <Link to={tiles[1] ? `/event/${tiles[1].id}` : "/events"} className="col-span-2 relative overflow-hidden group">
            <Poster url={tiles[1]?.poster_url} title={tiles[1]?.title || "Event"} className="w-full aspect-square group-hover:scale-105 transition-transform duration-500" />
          </Link>
          <div className="col-span-2 bg-brand text-on-brand p-4 flex flex-col justify-between">
            <span className="display text-6xl">{upcoming.length}</span>
            <span className="text-xs font-bold uppercase tracking-widest">Upcoming events</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function SectionHead({ eyebrow, title, to, link }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
      <div>
        <p className="eyebrow mb-3">{eyebrow}</p>
        <h2 className="display text-5xl md:text-6xl">{title}</h2>
      </div>
      {to && (
        <Link to={to} className="font-bold uppercase text-sm tracking-wider flex items-center gap-1 hover:text-accent">
          {link} <ArrowUpRight size={16} />
        </Link>
      )}
    </div>
  );
}

function Featured({ events }) {
  if (events.length === 0) return null;
  const [first, ...rest] = events.slice(0, 3);
  return (
    <section className="bg-surface border-b border-line py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <SectionHead eyebrow="Don't miss" title="Featured events" to="/events?featured=true" link="All featured" />
        {events.length >= 3 ? (
          <div className="grid lg:grid-cols-3 lg:grid-rows-2 gap-6">
            <div className="lg:col-span-2 lg:row-span-2"><EventCard event={first} large /></div>
            {rest.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-6">
            {events.map((e) => <EventCard key={e.id} event={e} />)}
          </div>
        )}
      </div>
    </section>
  );
}

function Categories({ categories }) {
  const list = (categories || []).filter((c) => c.published_count > 0).slice(0, 8);
  if (list.length === 0) return null;
  return (
    <section className="bg-surface border-b border-line py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <SectionHead eyebrow="Find your thing" title="Browse by category" />
        <div className="border-b border-line">
          {list.map((c, i) => (
            <Link
              key={c.id}
              to={`/events?category=${encodeURIComponent(c.name)}`}
              className="group flex items-center gap-4 md:gap-8 border-t border-line py-5 md:py-7 px-2 hover:bg-brand hover:text-on-brand"
            >
              <span className="text-sm font-bold text-muted group-hover:text-on-brand w-8">{String(i + 1).padStart(2, "0")}</span>
              <span className="display text-4xl md:text-7xl flex-1">{c.name}</span>
              <span className="text-sm font-bold uppercase tracking-wider">{c.published_count} events</span>
              <ArrowUpRight className="group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

function CalendarPreview({ events }) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const cells = [...Array(new Date(year, month, 1).getDay()).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const withEvents = new Set(events.map((e) => String(e.date).slice(0, 10)));
  const next = events.filter((e) => isUpcoming(e.date)).slice(0, 5);

  return (
    <section className="bg-bg border-b border-line py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 md:px-8">
        <SectionHead eyebrow="Plan ahead" title="Event calendar" to="/calendar" link="Full calendar" />
        <div className="grid lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 panel p-5">
            <p className="font-bold uppercase tracking-wider mb-4">
              {now.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
            </p>
            <div className="grid grid-cols-7 gap-1 text-center text-sm">
              {WEEKDAYS.map((d, i) => <span key={i} className="text-xs text-muted py-1">{d}</span>)}
              {cells.map((day, i) => {
                if (!day) return <span key={`b${i}`} />;
                const key = dateKey(year, month, day);
                const has = withEvents.has(key);
                return (
                  <Link
                    key={key}
                    to="/calendar"
                    className={`py-2 ${has ? "bg-brand text-on-brand font-bold" : "hover:bg-surface-2"} ${key === todayKey() && !has ? "border border-fg" : ""}`}
                  >
                    {day}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-7">
            {next.length === 0 ? (
              <p className="text-muted">No upcoming events yet.</p>
            ) : (
              next.map((e) => (
                <Link key={e.id} to={`/event/${e.id}`} className="group flex items-center gap-5 border-t border-line py-4 last:border-b hover:bg-surface px-2">
                  <span className="display text-4xl w-16 shrink-0">
                    {parseDate(e.date).getDate()}
                    <span className="block text-xs font-sans font-bold tracking-widest text-muted">
                      {parseDate(e.date).toLocaleDateString(undefined, { month: "short" }).toUpperCase()}
                    </span>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-bold truncate">{e.title}</span>
                    <span className="block text-sm text-muted truncate">{[formatDate(e.date), e.venue].filter(Boolean).join(" · ")}</span>
                  </span>
                  <ArrowUpRight size={18} className="group-hover:text-accent shrink-0" />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Community() {
  const points = [
    ["01", "Discover", "Every approved workshop, fest, seminar and match in one searchable place."],
    ["02", "Register", "Reserve your seat in a click and manage all your registrations from your dashboard."],
    ["03", "Show up", "Add events to your Google Calendar, meet people, and tell organisers how it went."],
  ];
  return (
    <section className="bg-brand text-on-brand py-16 md:py-24">
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-bold uppercase tracking-[0.18em] mb-4">Why Campus Event Hub</p>
          <h2 className="display text-6xl md:text-7xl">Not just events. A community.</h2>
          <Link to="/register" className="mt-8 inline-flex items-center gap-2 bg-on-brand text-brand px-6 py-3 font-bold uppercase text-sm tracking-wider hover:opacity-90">
            Create your account <ArrowRight size={16} />
          </Link>
        </div>
        <div className="lg:col-span-7">
          {points.map(([n, title, text]) => (
            <div key={n} className="flex gap-6 border-t-2 border-on-brand py-6">
              <span className="display text-5xl">{n}</span>
              <div>
                <h3 className="display text-3xl">{title}</h3>
                <p className="mt-2 max-w-md">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Home() {
  const { data: events, error } = useApi("/events", { time: "all" });
  const { data: categories } = useApi("/categories");

  const upcoming = (events || []).filter((e) => isUpcoming(e.date));

  return (
    <PublicLayout>
      <Hero upcoming={upcoming} />
      {error ? (
        <div className="max-w-7xl mx-auto px-4 py-16"><Empty title="Could not load events" text={errorMessage(error)} /></div>
      ) : !events ? (
        <Loading text="Loading events..." />
      ) : (
        <>
          <Featured events={upcoming.filter((e) => e.featured)} />

          <section className="bg-bg border-b border-line py-16 md:py-24">
            <div className="max-w-7xl mx-auto px-4 md:px-8">
              <SectionHead eyebrow="Coming up" title="Upcoming campus events" to="/events" link="All events" />
              {upcoming.length === 0 ? (
                <Empty title="No upcoming events" text="Check back soon - new events are published regularly." />
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {upcoming.slice(0, 6).map((e) => <EventCard key={e.id} event={e} />)}
                </div>
              )}
            </div>
          </section>

          <Categories categories={categories} />
          <CalendarPreview events={events} />
        </>
      )}
      <Community />
    </PublicLayout>
  );
}

export default Home;
