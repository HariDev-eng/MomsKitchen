"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, LogOut, Utensils, CheckCircle2, History, Wallet, ShoppingBasket } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Dish, Profile, money, periodLabel } from "@/lib/types";

type MealRow = {
  id: string; dish_name: string; dish_image_url: string | null; quantity: number;
  unit_price: number; total_price: number; meal_period: "morning" | "afternoon" | "night";
  status: "pending" | "verified" | "rejected"; created_at: string;
};
type PaymentRow = { id: string; amount: number; method: string; description: string | null; paid_at: string };

type Tab = "order" | "history" | "payments";

const dateLabel = (value: string) => new Date(value).toLocaleDateString("en-IN", {
  day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata"
});

export default function StudentPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [dishes, setDishes] = useState<Dish[]>([]);
  const [entries, setEntries] = useState<MealRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<Tab>("order");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { void init(); }, []);

  async function init() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { router.replace("/"); return; }

    const { data: p, error: profileError } = await supabase
      .from("profiles").select("*").eq("id", user.id).single();
    if (profileError || !p || p.role !== "student") {
      router.replace(p?.role === "admin" ? "/admin" : "/");
      return;
    }
    setProfile(p);

    const [dishResult, mealResult, paymentResult] = await Promise.all([
      supabase.from("dishes").select("*").eq("is_available", true).order("name"),
      supabase.from("meal_entries").select("id,dish_name,dish_image_url,quantity,unit_price,total_price,meal_period,status,created_at").order("created_at", { ascending: false }),
      supabase.from("payments").select("id,amount,method,description,paid_at").order("paid_at", { ascending: false })
    ]);

    if (dishResult.error) setError(dishResult.error.message);
    else setDishes(dishResult.data || []);
    if (mealResult.error) setError(mealResult.error.message);
    else setEntries((mealResult.data || []) as MealRow[]);
    if (paymentResult.error) setError(paymentResult.error.message);
    else setPayments((paymentResult.data || []) as PaymentRow[]);
    setLoading(false);
  }

  const filtered = useMemo(
    () => dishes.filter(d => d.name.toLowerCase().includes(search.toLowerCase())),
    [dishes, search]
  );
  const selected = dishes.filter(d => (quantities[d.id] || 0) > 0);
  const selectionTotal = selected.reduce((sum, d) => sum + Number(d.price) * quantities[d.id], 0);
  const verifiedTotal = entries.filter(x => x.status === "verified").reduce((sum, x) => sum + Number(x.total_price), 0);
  const pendingTotal = entries.filter(x => x.status === "pending").reduce((sum, x) => sum + Number(x.total_price), 0);
  const paidTotal = payments.reduce((sum, x) => sum + Number(x.amount), 0);
  const outstanding = Math.max(0, verifiedTotal - paidTotal);

  function change(id: string, delta: number) {
    setQuantities(old => ({ ...old, [id]: Math.max(0, Math.min(30, (old[id] || 0) + delta)) }));
    setNotice("");
  }

  async function submit() {
    if (!selected.length || saving) return;
    setSaving(true); setError(""); setNotice("");
    const rows = selected.map(d => ({ dish_id: d.id, quantity: quantities[d.id] }));
    const { error: submitError } = await supabase.from("meal_entries").insert(rows);
    if (submitError) setError(submitError.message);
    else {
      setNotice("Your meal was submitted. Amma will review it.");
      setQuantities({});
      await loadMyRecords();
    }
    setSaving(false);
  }

  async function loadMyRecords() {
    const [mealResult, paymentResult] = await Promise.all([
      supabase.from("meal_entries").select("id,dish_name,dish_image_url,quantity,unit_price,total_price,meal_period,status,created_at").order("created_at", { ascending: false }),
      supabase.from("payments").select("id,amount,method,description,paid_at").order("paid_at", { ascending: false })
    ]);
    if (mealResult.error) setError(mealResult.error.message);
    else setEntries((mealResult.data || []) as MealRow[]);
    if (paymentResult.error) setError(paymentResult.error.message);
    else setPayments((paymentResult.data || []) as PaymentRow[]);
  }

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/");
  }

  const groupedEntries = useMemo(() => {
    const groups = new Map<string, MealRow[]>();
    for (const entry of entries) {
      const day = new Date(entry.created_at).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const key = day + "|" + entry.meal_period;
      groups.set(key, [...(groups.get(key) || []), entry]);
    }
    return [...groups.entries()];
  }, [entries]);

  if (loading) return <div className="loading">Loading your kitchen…</div>;

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand"><span className="brand-mark small"><Utensils size={19} /></span><span>Amma's Kitchen</span></div>
        <button className="icon-button" onClick={logout}><LogOut size={18} /><span>Sign out</span></button>
      </header>

      <div className="content student-content">
        <section className="welcome">
          <div><p className="eyebrow">YOUR PRIVATE MEAL ACCOUNT</p><h1>Hello{profile?.full_name ? `, ${profile.full_name.split(" ")[0]}` : ""} 👋</h1><p className="muted">Your meals and payments are visible only to you and Amma.</p></div>
          <div className="privacy-pill">🔒 Private account</div>
        </section>

        <div className="student-tabs">
          <button className={tab === "order" ? "active" : ""} onClick={() => setTab("order")}><ShoppingBasket size={16} /> Order meals</button>
          <button className={tab === "history" ? "active" : ""} onClick={() => setTab("history")}><History size={16} /> My meal history</button>
          <button className={tab === "payments" ? "active" : ""} onClick={() => setTab("payments")}><Wallet size={16} /> My account</button>
        </div>

        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert success"><CheckCircle2 size={18} />{notice}</div>}

        {tab === "order" && <>
          <div className="menu-heading">
            <div><h2>Available dishes</h2><p className="muted">Choose what you ate and set the quantities.</p></div>
            <div className="search-box"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search dishes…" /></div>
          </div>
          {filtered.length === 0 ? <div className="empty"><Utensils size={28} /><h3>No dishes found</h3><p>Try another search, or check back later.</p></div> :
            <div className="dish-grid">{filtered.map(d => <article className="dish-card" key={d.id}>
              <div className="dish-photo">{d.image_url ? <img src={d.image_url} alt={d.name} /> : <div className="photo-placeholder">🍲</div>}</div>
              <div className="dish-info"><h3>{d.name}</h3>{d.description && <p className="muted dish-desc">{d.description}</p>}<strong className="price">{money(Number(d.price))}</strong>
                <div className="stepper"><button aria-label={`Remove one ${d.name}`} onClick={() => change(d.id, -1)} disabled={!quantities[d.id]}><Minus size={16} /></button><span>{quantities[d.id] || 0}</span><button aria-label={`Add one ${d.name}`} onClick={() => change(d.id, 1)}><Plus size={16} /></button></div>
              </div>
            </article>)}</div>}
          <div className="student-footer"><div><span className="muted tiny">CURRENT SELECTION · {selected.length} DISHES</span><div className="selection-total">{money(selectionTotal)}</div><span className="tiny muted">This is only the total for the order you're submitting now.</span></div><button className="button primary" disabled={!selected.length || saving} onClick={submit}>{saving ? "Submitting…" : "Submit meal"} <span>→</span></button></div>
        </>}

        {tab === "history" && <>
          <div className="section-card account-summary">
            <div><span className="muted tiny">VERIFIED MEAL TOTAL</span><strong>{money(verifiedTotal)}</strong></div>
            <div><span className="muted tiny">PENDING REVIEW</span><strong>{money(pendingTotal)}</strong></div>
            <div><span className="muted tiny">REJECTED ENTRIES</span><strong>{entries.filter(x => x.status === "rejected").length}</strong></div>
          </div>
          <div className="section-card history-card">
            <div className="section-head"><div><h2>My meal history</h2><p className="muted">Only your own submissions are shown here.</p></div><button className="text-button" onClick={loadMyRecords}>Refresh ↻</button></div>
            {groupedEntries.length === 0 ? <p className="empty-inline">No meal entries yet.</p> : groupedEntries.map(([key, rows]) => {
              const [day, period] = key.split("|");
              const total = rows.filter(x => x.status === "verified").reduce((sum, x) => sum + Number(x.total_price), 0);
              return <div className="history-group" key={key}>
                <div className="history-group-head"><div><strong>{dateLabel(day + "T12:00:00")}</strong><span className="tiny muted">{periodLabel(period as MealRow["meal_period"])}</span></div><strong>{money(total)} <small className="muted">verified</small></strong></div>
                {rows.map(row => <div className="history-row" key={row.id}>
                  <div className="history-dish">{row.dish_image_url ? <img src={row.dish_image_url} alt="" /> : <span>🍲</span>}<div><strong>{row.dish_name}</strong><small>{row.quantity} × {money(Number(row.unit_price))}</small></div></div>
                  <strong>{money(Number(row.total_price))}</strong>
                  <span className={`status-pill status-${row.status}`}>{row.status}</span>
                </div>)}
              </div>;
            })}
          </div>
        </>}

        {tab === "payments" && <>
          <div className="section-card account-summary">
            <div><span className="muted tiny">VERIFIED MEALS</span><strong>{money(verifiedTotal)}</strong></div>
            <div><span className="muted tiny">PAYMENTS RECEIVED</span><strong>{money(paidTotal)}</strong></div>
            <div><span className="muted tiny">OUTSTANDING BALANCE</span><strong>{money(outstanding)}</strong></div>
          </div>
          <div className="section-card history-card">
            <div className="section-head"><div><h2>My payment history</h2><p className="muted">Payments recorded by Amma.</p></div><button className="text-button" onClick={loadMyRecords}>Refresh ↻</button></div>
            {payments.length === 0 ? <p className="empty-inline">No payments have been recorded yet.</p> : payments.map(payment => <div className="mini-row" key={payment.id}>
              <div><strong>{dateLabel(payment.paid_at)}</strong><p className="tiny muted">{payment.description || "Payment received"} · {payment.method}</p></div><strong>{money(Number(payment.amount))}</strong>
            </div>)}
            <p className="tiny muted">Pending meal submissions are not included in the outstanding balance until Amma verifies them.</p>
          </div>
        </>}
      </div>
    </main>
  );
}
