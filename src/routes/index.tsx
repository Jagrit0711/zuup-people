import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PeopleGraph } from "@/components/PeopleGraph";
import { PersonCard } from "@/components/PersonCard";
import { supabase, SUPABASE_URL, PUBLIC_EMPLOYEE_COLUMNS, type Employee } from "@/lib/supabase";
import { ZUUP_LOGO } from "@/lib/brand";
import { Link } from "@tanstack/react-router";
import { Settings, Users, Loader2, Search, LayoutGrid, Network, UserPlus, X, CheckCircle2 } from "lucide-react";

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
  const [joinOpen, setJoinOpen] = useState(false);
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [joinDone, setJoinDone] = useState(false);
  const [joinForm, setJoinForm] = useState({ name: "", slug: "", position: "", location: "", photo_url: "" });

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
        .select(PUBLIC_EMPLOYEE_COLUMNS)
        .eq("listing_consent", true)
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

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("code");
    if (!code) return;
    window.history.replaceState({}, "", window.location.pathname);
    (async () => {
      setJoinLoading(true);
      try {
        const response = await fetch(`${SUPABASE_URL}/api/oauth/token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            code,
            client_id: "zuup_people",
            redirect_uri: window.location.origin + "/",
          }),
        });
        const data = await response.json();
        if (!response.ok || !data?.access_token) throw new Error(data?.error || data?.message || "Sign-in could not be completed");
        const { data: sessionData, error: sessionError } = await supabase.auth.setSession({
          access_token: data.access_token,
          refresh_token: data.refresh_token || "",
        });
        if (sessionError || !sessionData.user) throw new Error(sessionError?.message || "Could not save your sign-in");
        const metadata = sessionData.user.user_metadata || {};
        const displayName = metadata.full_name || metadata.name || sessionData.user.email?.split("@")[0] || "";
        setJoinForm({
          name: displayName,
          slug: String(metadata.user_name || metadata.preferred_username || displayName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          position: "",
          location: "",
          photo_url: metadata.avatar_url || metadata.picture || "",
        });
        setJoinOpen(true);
      } catch (e) {
        setJoinError(e instanceof Error ? e.message : "Sign-in could not be completed");
        setJoinOpen(true);
      } finally {
        setJoinLoading(false);
      }
    })();
  }, []);

  async function openJoinFlow() {
    setJoinError(null);
    setJoinDone(false);
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      const login = new URL(`${SUPABASE_URL}/login`);
      login.searchParams.set("client_id", "zuup_people");
      login.searchParams.set("redirect_uri", `${window.location.origin}/`);
      login.searchParams.set("scope", "openid profile email");
      login.searchParams.set("state", "people_join");
      window.location.href = login.toString();
      return;
    }
    const metadata = data.user.user_metadata || {};
    const displayName = metadata.full_name || metadata.name || data.user.email?.split("@")[0] || "";
    setJoinForm((current) => ({
      ...current,
      name: current.name || displayName,
      slug: current.slug || String(metadata.user_name || metadata.preferred_username || displayName).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
      photo_url: current.photo_url || metadata.avatar_url || metadata.picture || "",
    }));
    setJoinOpen(true);
  }

  async function submitJoin(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setJoinLoading(true);
    setJoinError(null);
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) {
      setJoinLoading(false);
      setJoinError("Please sign in with Zuup Auth first.");
      return;
    }
    const metadataRole = String(userData.user.app_metadata?.role || userData.user.user_metadata?.role || "").toLowerCase();
    const [roleResult, profileResult] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userData.user.id).limit(10),
      supabase.from("profiles").select("user_id").eq("user_id", userData.user.id).maybeSingle(),
    ]);
    const roles = (roleResult.data || []).map((row) => String(row.role || "").toLowerCase());
    const allowedRoles = new Set(["member", "employee", "staff", "founder", "owner", "admin", "developer", "support", "assistant"]);
    const verifiedRole = [metadataRole, ...roles].find((role) => allowedRoles.has(role));
    if (roleResult.error && profileResult.error) {
      setJoinLoading(false);
      setJoinError("We could not verify your Zuup account right now. Please try again in a moment.");
      return;
    }
    if (!verifiedRole && !profileResult.data) {
      setJoinLoading(false);
      setJoinError("Only verified Zuup members and employees can list themselves. Finish your Zuup account setup first.");
      return;
    }
    const slug = joinForm.slug.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    if (!joinForm.name.trim() || slug.length < 2) {
      setJoinLoading(false);
      setJoinError("Add your name and a short profile handle.");
      return;
    }
    const { data: created, error: insertError } = await supabase.from("employees").insert({
      user_id: userData.user.id,
      listing_consent: true,
      listed_at: new Date().toISOString(),
      name: joinForm.name.trim(),
      slug,
      position: joinForm.position.trim() || null,
      location: joinForm.location.trim() || null,
      photo_url: joinForm.photo_url.trim() || null,
      is_founder: false,
    }).select(PUBLIC_EMPLOYEE_COLUMNS).single();
    if (insertError) {
      setJoinError(insertError.code === "23505" ? "That handle is already in use. Try another one." : insertError.message);
    } else if (created) {
      setEmployees((current) => [created as Employee, ...current]);
      setJoinDone(true);
    }
    setJoinLoading(false);
  }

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
          <button type="button" onClick={openJoinFlow} className="glass rounded-full px-3 py-1.5 text-xs flex items-center gap-1.5 hover:text-primary">
            <UserPlus size={12} /> Join the map
          </button>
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

      {joinOpen && (
        <div className="fixed inset-0 z-50 bg-background/80 backdrop-blur-md p-4 sm:p-6 flex items-center justify-center" role="dialog" aria-modal="true" aria-labelledby="join-title">
          <div className="glass w-full max-w-lg rounded-2xl p-5 sm:p-7 shadow-2xl">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <div className="text-[10px] uppercase tracking-[0.22em] text-primary mb-2">Your choice, always</div>
                <h2 id="join-title" className="text-2xl font-display font-bold">Join the people map</h2>
                <p className="text-sm text-muted-foreground mt-1">Your signed-in Zuup account is checked before you can join. Your name, role, location, and photo will be public only after you confirm.</p>
              </div>
              <button type="button" onClick={() => setJoinOpen(false)} aria-label="Close join form" className="glass rounded-full p-2 hover:text-primary"><X size={16} /></button>
            </div>
            {joinDone ? (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-400/10 p-5 text-center">
                <CheckCircle2 className="mx-auto text-emerald-300 mb-3" />
                <h3 className="font-semibold">You’re on the map</h3>
                <p className="text-sm text-muted-foreground mt-1">Your public profile is now part of the Zuup network.</p>
                <button type="button" onClick={() => setJoinOpen(false)} className="mt-4 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium">Done</button>
              </div>
            ) : (
              <form onSubmit={submitJoin} className="space-y-4">
                {joinError && <div className="rounded-lg bg-destructive/15 border border-destructive/30 px-3 py-2 text-xs text-destructive">{joinError}</div>}
                <label className="block text-xs text-muted-foreground">Display name<input required value={joinForm.name} onChange={(e) => setJoinForm({ ...joinForm, name: e.target.value })} className="mt-1 w-full glass rounded-lg px-3 py-2.5 bg-transparent outline-none" /></label>
                <label className="block text-xs text-muted-foreground">Profile handle<input required value={joinForm.slug} onChange={(e) => setJoinForm({ ...joinForm, slug: e.target.value })} className="mt-1 w-full glass rounded-lg px-3 py-2.5 bg-transparent outline-none" /></label>
                <div className="grid sm:grid-cols-2 gap-3">
                  <label className="block text-xs text-muted-foreground">Role or focus<input value={joinForm.position} onChange={(e) => setJoinForm({ ...joinForm, position: e.target.value })} placeholder="Designer, builder…" className="mt-1 w-full glass rounded-lg px-3 py-2.5 bg-transparent outline-none" /></label>
                  <label className="block text-xs text-muted-foreground">City or chapter<input value={joinForm.location} onChange={(e) => setJoinForm({ ...joinForm, location: e.target.value })} placeholder="Delhi, remote…" className="mt-1 w-full glass rounded-lg px-3 py-2.5 bg-transparent outline-none" /></label>
                </div>
                <label className="block text-xs text-muted-foreground">Photo URL <span className="opacity-60">(your Auth/GitHub photo is prefilled)</span><input type="url" value={joinForm.photo_url} onChange={(e) => setJoinForm({ ...joinForm, photo_url: e.target.value })} placeholder="https://…" className="mt-1 w-full glass rounded-lg px-3 py-2.5 bg-transparent outline-none" /></label>
                <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={() => setJoinOpen(false)} className="glass rounded-lg px-4 py-2 text-sm">Cancel</button><button disabled={joinLoading} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-60">{joinLoading ? "Saving…" : "List me on Zuup"}</button></div>
              </form>
            )}
          </div>
        </div>
      )}

      <div className="absolute bottom-4 left-4 text-[10px] text-muted-foreground/70 pointer-events-none">
        Drag people · scroll to zoom · click to open
      </div>
    </div>
  );
}
