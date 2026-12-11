"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, LogOut, Utensils, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Dish, Profile, money } from "@/lib/types";

export default function StudentPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { init(); }, []);
  async function init() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/"); return; }
    const { data: p } = await supabase.from("profiles").select("*").eq("id", user.id).single();
    if (!p || p.role !== "student") { router.replace(p?.role === "admin" ? "/admin" : "/"); return; }
    setProfile(p);
    const { data, error } = await supabase.from("dishes").select("*").eq("is_available", true).order("name");
    if (error) setError(error.message); else setDishes(data || []);
    setLoading(false);
  }
  const filtered = useMemo(() => dishes.filter(d => d.name.toLowerCase().includes(search.toLowerCase())), [dishes, search]);
  const selected = dishes.filter(d => (quantities[d.id] || 0) > 0);
  const total = selected.reduce((sum,d) => sum + d.price * quantities[d.id], 0);
  function change(id: string, delta: number) {
    setQuantities(old => ({...old, [id]: Math.max(0, Math.min(30, (old[id] || 0) + delta))}));
    setNotice("");
  }
  async function submit() {
    if (!selected.length) return;
    setSaving(true); setError(""); setNotice("");
    const rows = selected.map(d => ({ dish_id: d.id, quantity: quantities[d.id] }));
    const { error } = await supabase.from("meal_entries").insert(rows);
    if (error) setError(error.message);
    else { setNotice("Your meal was submitted. Amma will review it."); setQuantities({}); }
    setSaving(false);
  }
  async function logout() { await supabase.auth.signOut(); router.replace("/"); }
  if (loading) return <div className="loading">Loading your kitchen…</div>;
  return <main className="app-shell">
    <header className="topbar"><div className="brand"><span className="brand-mark small"><Utensils size={19}/></span><span>Amma's Kitchen</span></div><button className="icon-button" onClick={logout}><LogOut size={18}/><span>Sign out</span></button></header>
    <div className="content">
      <section className="welcome"><div><p className="eyebrow">YOUR MEAL BOOK</p><h1>Hello{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""} 👋</h1><p className="muted">What did you eat today?</p></div><div className="privacy-pill">🔒 Your entries are private</div></section>
      <div className="menu-heading"><div><h2>Today's menu</h2><p className="muted">Choose your dishes and quantities.</p></div><div className="search-box"><Search size={18}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search dishes…"/></div></div>
      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success"><CheckCircle2 size={18}/>{notice}</div>}
      {filtered.length === 0 ? <div className="empty"><Utensils size={28}/><h3>No dishes found</h3><p>Try another search, or check back later.</p></div> :
        <div className="dish-grid">{filtered.map(d => <article className="dish-card" key={d.id}>
          <div className="dish-photo">{d.image_url ? <img src={d.image_url} alt={d.name}/> : <div className="photo-placeholder">🍲</div>}</div>
          <div className="dish-info"><h3>{d.name}</h3>{d.description && <p className="muted dish-desc">{d.description}</p>}<strong className="price">{money(d.price)}</strong>
            <div className="stepper"><button aria-label={`Remove one ${d.name}`} onClick={()=>change(d.id,-1)} disabled={!quantities[d.id]}><Minus size={16}/></button><span>{quantities[d.id] || 0}</span><button aria-label={`Add one ${d.name}`} onClick={()=>change(d.id,1)}><Plus size={16}/></button></div>
          </div>
        </article>)}</div>}
      <div className="student-footer"><div><span className="muted tiny">YOUR SELECTION · {selected.length} ITEMS</span><div className="selection-total">{money(total)}</div><span className="tiny muted">Only the price of this selection is shown.</span></div><button className="button primary" disabled={!selected.length || saving} onClick={submit}>{saving ? "Submitting…" : "Submit meal"} <span>→</span></button></div>
    </div>
  </main>;
}
