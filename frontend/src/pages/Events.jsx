import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { PublicLayout } from "../components/Layout";
import { EventCard, Empty, Loading } from "../components/Common";
import { useApi, errorMessage } from "../api";

const TIMES = [
  ["upcoming", "Upcoming"],
  ["past", "Past"],
  ["all", "All"],
];

function Events() {
  const [urlParams] = useSearchParams();
  const [search, setSearch] = useState(urlParams.get("search") || "");
  const [debounced, setDebounced] = useState(search.trim());
  const [category, setCategory] = useState(urlParams.get("category") || "All");
  const [time, setTime] = useState("upcoming");
  const [featured, setFeatured] = useState(urlParams.get("featured") === "true");

  // wait until the visitor stops typing before asking the server
  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const { data: categories } = useApi("/categories");
  const { data: events, loading, error } = useApi("/events", {
    search: debounced || undefined,
    category: category === "All" ? undefined : category,
    featured: featured ? "true" : undefined,
    time,
  });

  const chip = (active) => `chip ${active ? "chip-active" : ""}`;

  return (
    <PublicLayout>
      <section className="bg-bg border-b border-line">
        <div className="max-w-7xl mx-auto px-4 md:px-8 py-12 md:py-16">
          <p className="eyebrow mb-3">Discover</p>
          <h1 className="display text-6xl md:text-8xl">All events</h1>

          <div className="mt-10 flex flex-col lg:flex-row gap-4 lg:items-center lg:justify-between">
            <div className="flex border border-fg lg:w-[28rem]">
              <span className="px-4 flex items-center text-muted"><Search size={18} /></span>
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by title, venue or category"
                aria-label="Search events"
                className="flex-1 min-w-0 bg-transparent py-3 pr-4 outline-none placeholder:text-muted"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {TIMES.map(([value, label]) => (
                <button key={value} onClick={() => setTime(value)} className={chip(time === value)}>{label}</button>
              ))}
              <button onClick={() => setFeatured(!featured)} className={chip(featured)}>★ Featured</button>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <button onClick={() => setCategory("All")} className={chip(category === "All")}>All categories</button>
            {(categories || []).map((c) => (
              <button key={c.id} onClick={() => setCategory(c.name)} className={chip(category === c.name)}>{c.name}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-surface min-h-[50vh] py-12">
        <div className="max-w-7xl mx-auto px-4 md:px-8">
          {error ? (
            <Empty title="Could not load events" text={errorMessage(error)} />
          ) : !events ? (
            <Loading text="Loading events..." />
          ) : events.length === 0 ? (
            <Empty title="No events found" text="Try a different search, category or time filter." />
          ) : (
            <>
              <p className="text-sm text-muted mb-6">{events.length} event{events.length === 1 ? "" : "s"}</p>
              <div className={`grid sm:grid-cols-2 lg:grid-cols-3 gap-6 transition-opacity ${loading ? "opacity-50" : ""}`}>
                {events.map((e) => <EventCard key={e.id} event={e} />)}
              </div>
            </>
          )}
        </div>
      </section>
    </PublicLayout>
  );
}

export default Events;
