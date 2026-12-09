import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PeopleGraph } from "@/components/PeopleGraph";
import { PersonCard } from "@/components/PersonCard";
import { supabase, type Employee } from "@/lib/supabase";
import { ZUUP_LOGO } from "@/lib/brand";
import { Link } from "@tanstack/react-router";
import { Settings, Users, Loader2, Search, LayoutGrid, Network } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Zuup — People" },
      { name: "description", content: "The Zuup org — a living, breathing network of people." },
      { property: "og:title", content: "Zuup — People" },
      { property: "og:description", content: "The Zuup org — a living network of people." },
    ],
  }),
  component: Index,
});

function Index() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selected, setSelected] = useState<Employee | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"graph" | "grid">("graph");

  const filteredEmployees = employees.filter((e) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      e.name.toLowerCase().includes(q) ||
      (e.position || "").toLowerCase().includes(q) ||
      (e.department || "").toLowerCase().includes(q) ||
      (e.chapter || "").toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("employees")
        .select("*")
        .order("is_founder", { ascending: false });
      if (!active) return;
      if (error) setError(error.message);
      else setEmployees(data as Employee[]);
      setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="min-h-[100dvh] h-[100dvh] w-full flex flex-col">
      <header className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-4 sm:px-6 py-4 pointer-events-none flex-wrap">
        <div className="flex items-center gap-3 pointer-events-auto">
          <img src={ZUUP_LOGO} alt="Zuup" className="h-8 w-auto" />
          <div className="hidden sm:block">
            <div className="text-xs text-muted-foreground uppercase tracking-widest">People</div>
            <div className="text-sm font-display font-semibold">The Zuup network</div>
          </div>
        </div>
        <div className="flex items-center gap-2 pointer-events-auto flex-wrap">
          <label className="glass rounded-full px-3 py-1 text-xs flex items-center gap-1.5">
            <Search size={12} className="text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Find person..."
              aria-label="Search people"
              className="bg-transparent outline-none w-28 sm:w-36 text-xs placeholder:text-muted-foreground"
            />
          </label>
          <button
            type="button"
            onClick={() => setViewMode((v) => (v === "graph" ? "grid" : "graph"))}
            className="glass rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 hover:text-primary"
          >
            {viewMode === "graph" ? <LayoutGrid size={12} /> : <Network size={12} />}
            {viewMode === "graph" ? "Directory" : "Graph"}
          </button>
          <div className="glass rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5">
            <Users size={12} className="text-primary" /> {filteredEmployees.length} members
          </div>
          <Link
            to="/admin"
            className="glass rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 hover:text-primary"
          >
            <Settings size={12} /> Admin
          </Link>
        </div>
      </header>

      <main className="flex-1 relative overflow-auto">
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
            <Loader2 className="animate-spin mr-2" /> Loading the network…
          </div>
        )}
        {error && (
          <div className="absolute inset-0 flex items-center justify-center text-destructive p-8 text-center">
            <div>
              <p className="font-semibold mb-2">Couldn't load people</p>
              <p className="text-sm text-muted-foreground">{error}</p>
              <p className="text-xs mt-4 text-muted-foreground">
                Head to <Link to="/admin" className="text-primary underline">/admin</Link> to manage network data.
              </p>
            </div>
          </div>
        )}
        {!loading && !error && filteredEmployees.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center text-center p-8">
            <div className="max-w-sm">
              <h2 className="text-2xl font-display font-bold mb-2">
                {employees.length === 0 ? "No people yet" : "No matching members"}
              </h2>
              <p className="text-sm text-muted-foreground mb-4">
                {employees.length === 0 ? (
                  <>Head to <Link to="/admin" className="text-primary underline">admin</Link> to add people to the network.</>
                ) : (
                  "Try clearing your search filter."
                )}
              </p>
            </div>
          </div>
        )}
        {!loading && !error && filteredEmployees.length > 0 && viewMode === "graph" && (
          <PeopleGraph employees={filteredEmployees} onSelect={setSelected} />
        )}
        {!loading && !error && filteredEmployees.length > 0 && viewMode === "grid" && (
          <div className="pt-24 pb-12 px-6 max-w-6xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredEmployees.map((emp) => (
              <button
                key={emp.id}
                type="button"
                onClick={() => setSelected(emp)}
                className="glass rounded-xl p-5 text-left hover:border-primary/50 transition-all flex items-center gap-4"
              >
                <div className="w-14 h-14 rounded-full overflow-hidden bg-secondary flex-shrink-0 flex items-center justify-center font-display text-lg">
                  {emp.photo_url ? (
                    <img src={emp.photo_url} alt={emp.name} className="w-full h-full object-cover" />
                  ) : (
                    emp.name.split(" ").map((p) => p[0]).join("").slice(0, 2)
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold truncate">{emp.name}</div>
                  {emp.position && <div className="text-xs text-primary truncate">{emp.position}</div>}
                  <div className="text-xs text-muted-foreground truncate mt-0.5">
                    {[emp.department, emp.chapter].filter(Boolean).join(" · ") || `/${emp.slug}`}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </main>

      <PersonCard employee={selected} open={!!selected} onClose={() => setSelected(null)} />

      <div className="absolute bottom-4 left-4 text-[10px] text-muted-foreground/70 pointer-events-none">
        Drag people · scroll to zoom · click to open
      </div>
    </div>
  );
}
