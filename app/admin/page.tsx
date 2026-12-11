"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X, LogOut, Plus, Utensils, LayoutDashboard, ClipboardList, CreditCard, ImagePlus, RefreshCw } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { Dish, MealEntry, Profile, money, periodLabel } from "@/lib/types";

type Tab = "overview" | "review" | "daily" | "accounts" | "dishes" | "payments";
export default function AdminPage() {
  const router = useRouter();
  const [profile,setProfile] = useState<Profile|null>(null);
  const [tab,setTab] = useState<Tab>("overview");
  const [entries,setEntries] = useState<MealEntry[]>([]);
  const [dishes,setDishes] = useState<Dish[]>([]);
  const [students,setStudents] = useState<{id:string;full_name:string}[]>([]);
  const [payments,setPayments] = useState<any[]>([]);\n  const [paymentStudent,setPaymentStudent] = useState("");\n  const [paymentAmount,setPaymentAmount] = useState("");\n  const [paymentNote,setPaymentNote] = useState("");\n  const [reportDate,setReportDate] = useState(new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"}));
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState<string|null>(null);
  const [message,setMessage] = useState("");
  const [error,setError] = useState("");
  const [dishForm,setDishForm] = useState({name:"",description:"",price:"",image_url:""});
  const [billStudent,setBillStudent] = useState("");
  const [billAmount,setBillAmount] = useState("");
  const [billNote,setBillNote] = useState("");
  const [paymentBill,setPaymentBill] = useState("");
  const [paymentAmount,setPaymentAmount] = useState("");
  useEffect(()=>{init();},[]);
  async function init() {
    const {data:{user}}=await supabase.auth.getUser();
    if(!user){router.replace("/");return;}
    const {data:p}=await supabase.from("profiles").select("*").eq("id",user.id).single();
    if(!p || p.role!=="admin"){router.replace(p?.role==="student"?"/student":"/");return;}
    setProfile(p); await refresh(); setLoading(false);
  }
  async function refresh() {
    const [e,d,s,p] = await Promise.all([
      supabase.from("meal_entries").select("*, student:profiles!meal_entries_student_id_fkey(full_name)").order("created_at",{ascending:false}),
      supabase.from("dishes").select("*").order("name"),
      supabase.from("profiles").select("id,full_name").eq("role","student").order("full_name"),
      supabase.from("payments").select("*, student:profiles!payments_student_id_fkey(full_name)").order("paid_at",{ascending:false})
    ]);
    if(e.error) setError(e.error.message); else setEntries((e.data||[]) as any);
    if(d.error) setError(d.error.message); else setDishes(d.data||[]);
    if(s.error) setError(s.error.message); else setStudents(s.data||[]);
    if(p.error) setError(p.error.message); else setPayments(p.data||[]);
  }
  async function logout(){await supabase.auth.signOut();router.replace("/");}
  async function setStatus(id:string,status:"verified"|"rejected"){
    setBusy(id);setError("");setMessage("");
    const {error}=await supabase.from("meal_entries").update({status}).eq("id",id);
    if(error)setError(error.message);else{setMessage(status==="verified"?"Meal entry verified.":"Meal entry rejected.");await refresh();}
    setBusy(null);
  }
  async function addDish(e:React.FormEvent){
    e.preventDefault();setError("");setMessage("");
    const price=Number(dishForm.price);
    if(!dishForm.name.trim()||!Number.isFinite(price)||price<=0){setError("Enter a dish name and a valid positive price.");return;}
    const {error}=await supabase.from("dishes").insert({name:dishForm.name.trim(),description:dishForm.description||null,price,image_url:dishForm.image_url||null});
    if(error)setError(error.message);else{setDishForm({name:"",description:"",price:"",image_url:""});setMessage("Dish added.");await refresh();}
  }
  async function toggleDish(d:Dish){
    const {error}=await supabase.from("dishes").update({is_available:!d.is_available}).eq("id",d.id);
    if(error)setError(error.message);else await refresh();
  }
  async function recordPayment(e:React.FormEvent){
    e.preventDefault();
    const amount=Number(paymentAmount);
    if(!paymentStudent||!Number.isFinite(amount)||amount<=0){setError("Choose a student and enter a valid payment amount.");return;}
    const {error}=await supabase.from("payments").insert({student_id:paymentStudent,amount,method:"cash",description:paymentNote.trim()||"Payment received"});
    if(error)setError(error.message);else{setMessage("Payment recorded.");setPaymentAmount("");setPaymentNote("");setPaymentStudent("");await refresh();}
  }
  const pending=entries.filter(x=>x.status==="pending");
  const verified=entries.filter(x=>x.status==="verified");
  const totalVerified=verified.reduce((n,x)=>n+Number(x.total_price),0);
  const today=new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"});
  const todayVerified=verified.filter(x=>new Date(x.created_at).toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"})===today).reduce((n,x)=>n+Number(x.total_price),0);
  const groups=useMemo(()=>{
    const map=new Map<string,MealEntry[]>();
    pending.forEach(x=>{const key=`${x.student_id}|${new Date(x.created_at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"})}|${x.meal_period}`;map.set(key,[...(map.get(key)||[]),x]);});
    return [...map.entries()].map(([key,items])=>({key,items,student:items[0].student?.full_name||"Student",period:items[0].meal_period,date:new Date(items[0].created_at).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"}),total:items.reduce((n,x)=>n+Number(x.total_price),0)}));
  },[pending]);
  if(loading)return <div className="loading">Opening admin dashboard…</div>;
  return <main className="app-shell">
    <header className="topbar"><div className="brand"><span className="brand-mark small"><Utensils size={19}/></span><span>Amma's Kitchen <small className="admin-tag">ADMIN</small></span></div><div className="top-actions"><button className="icon-button" onClick={refresh}><RefreshCw size={16}/> Refresh</button><button className="icon-button" onClick={logout}><LogOut size={18}/> Sign out</button></div></header>
    <div className="admin-layout"><aside className="sidebar"><p className="eyebrow">MANAGEMENT</p>
      {([{id:"overview",label:"Overview",icon:<LayoutDashboard size={18}/>},{id:"review",label:"Meal review",icon:<ClipboardList size={18}/>,count:pending.length},{id:"daily",label:"Daily report",icon:<ClipboardList size={18}/>},{id:"accounts",label:"Student accounts",icon:<CreditCard size={18}/>},{id:"dishes",label:"Menu & dishes",icon:<Utensils size={18}/>},{id:"payments",label:"Payments",icon:<CreditCard size={18}/>} ] as any[]).map(item=><button key={item.id} className={`nav-item ${tab===item.id?"active":""}`} onClick={()=>setTab(item.id)}>{item.icon}{item.label}{item.count>0&&<span className="nav-count">{item.count}</span>}</button>)}
      <div className="sidebar-bottom"><div className="avatar">{profile?.full_name?.[0]||"A"}</div><div><strong>{profile?.full_name||"Admin"}</strong><span className="tiny muted">Administrator</span></div></div>
    </aside><section className="admin-main">
      {error&&<div className="alert error">{error}</div>}{message&&<div className="alert success">{message}</div>}
      {tab==="overview"&&<><div className="page-title"><div><p className="eyebrow">YOUR KITCHEN AT A GLANCE</p><h1>Good day, {profile?.full_name?.split(" ")[0]||"Amma"} 👋</h1><p className="muted">Here's what's happening with the meal accounts.</p></div></div>
        <div className="stats-grid"><div className="stat-card"><span className="muted">Today's verified sales</span><strong>{money(todayVerified)}</strong><small>Verified entries only</small></div><div className="stat-card"><span className="muted">Pending review</span><strong>{pending.length}</strong><small>Meal entries waiting</small></div><div className="stat-card"><span className="muted">All-time verified sales</span><strong>{money(totalVerified)}</strong><small>Based on verified entries</small></div><div className="stat-card"><span className="muted">Students</span><strong>{students.length}</strong><small>Registered accounts</small></div></div>
        <div className="section-card"><div className="section-head"><div><h2>Needs your attention</h2><p className="muted">Recent meal entries awaiting verification.</p></div><button className="text-button" onClick={()=>setTab("review")}>Review all →</button></div>{groups.slice(0,3).length===0?<p className="empty-inline">You're all caught up. No pending meals.</p>:groups.slice(0,3).map(g=><div className="mini-row" key={g.key}><div><strong>{g.student}</strong><p className="tiny muted">{g.date} · {periodLabel(g.period)}</p></div><strong>{money(g.total)}</strong><span className="pending-dot">Pending</span></div>)}</div>
      </>}
      {tab==="review"&&<><div className="page-title"><div><p className="eyebrow">CHECK WHAT WAS SERVED</p><h1>Meal review</h1><p className="muted">Entries are grouped by student, date and meal period.</p></div></div>
        {groups.length===0?<div className="empty"><Check size={30}/><h3>All caught up!</h3><p>No pending meal entries to review.</p></div>:groups.map(g=><div className="review-group" key={g.key}><div className="review-head"><div><h3>{g.student}</h3><p className="muted tiny">{g.date} · {periodLabel(g.period)}</p></div><strong>{money(g.total)}</strong></div>
          {g.items.map(x=><div className="review-item" key={x.id}><div className="review-dish-img">{x.dish_image_url?<img src={x.dish_image_url} alt={x.dish_name}/>: "🍲"}</div><div className="review-dish"><strong>{x.dish_name}</strong><span className="tiny muted">{money(Number(x.unit_price))} each</span></div><span className="qty">× {x.quantity}</span><strong className="line-total">{money(Number(x.total_price))}</strong><div className="review-actions"><button title="Verify" className="approve" disabled={busy===x.id} onClick={()=>setStatus(x.id,"verified")}><Check size={17}/></button><button title="Reject" className="reject" disabled={busy===x.id} onClick={()=>setStatus(x.id,"rejected")}><X size={17}/></button></div></div>)}
          <div className="group-footer"><span className="tiny muted">{g.items.length} dish entries</span><div><button className="button secondary small-button" onClick={async()=>{for(const x of g.items) await setStatus(x.id,"rejected");}}>Reject group</button><button className="button primary small-button" onClick={async()=>{for(const x of g.items) await setStatus(x.id,"verified");}}>Verify group</button></div></div>
        </div>)}
      </>}
      {tab==="dishes"&&<><div className="page-title"><div><p className="eyebrow">WHAT'S COOKING</p><h1>Menu & dishes</h1><p className="muted">Add dishes, set prices and manage availability.</p></div></div>
        <form className="section-card dish-form" onSubmit={addDish}><h2>Add a dish</h2><div className="form-grid"><label>Dish name<input required value={dishForm.name} onChange={e=>setDishForm({...dishForm,name:e.target.value})} placeholder="e.g. Masala dosa"/></label><label>Price (₹)<input required type="number" min="0.5" step="0.5" value={dishForm.price} onChange={e=>setDishForm({...dishForm,price:e.target.value})} placeholder="e.g. 40"/></label><label className="span-two">Description (optional)<input value={dishForm.description} onChange={e=>setDishForm({...dishForm,description:e.target.value})} placeholder="Short description"/></label><label className="span-two">Image URL<input type="url" value={dishForm.image_url} onChange={e=>setDishForm({...dishForm,image_url:e.target.value})} placeholder="Paste a public image URL"/></label></div><button className="button primary"><Plus size={17}/> Add dish</button><p className="tiny muted">For this first version, upload the image to Supabase Storage and paste its public URL. Instructions are in README.</p></form>
        <div className="dish-admin-list">{dishes.map(d=><div className="dish-admin-row" key={d.id}><div className="review-dish-img">{d.image_url?<img src={d.image_url} alt={d.name}/>: "🍲"}</div><div className="dish-dets"><strong>{d.name}</strong><span className="tiny muted">{d.description||"No description"}</span></div><strong>{money(d.price)}</strong><span className={`availability ${d.is_available?"available":"unavailable"}`}>{d.is_available?"Available":"Hidden"}</span><button className="button secondary small-button" onClick={()=>toggleDish(d)}>{d.is_available?"Hide":"Show"}</button></div>)}</div>
      </>}
      {tab==="daily"&&<><div className="page-title"><div><p className="eyebrow">EVERY MEAL, EVERY STUDENT</p><h1>Daily meal report</h1><p className="muted">Review everything submitted for a selected date.</p></div><label>Date<input type="date" value={reportDate} onChange={e=>setReportDate(e.target.value)}/></label></div>
        {(()=>{const rows=entries.filter(x=>new Date(x.created_at).toLocaleDateString("en-CA",{timeZone:"Asia/Kolkata"})===reportDate);const vr=rows.filter(x=>x.status==="verified");const pr=rows.filter(x=>x.status==="pending");const sum=(xs:MealEntry[])=>xs.reduce((n,x)=>n+Number(x.total_price),0);return <><div className="stats-grid"><div className="stat-card"><span>Verified sales</span><strong>{money(sum(vr))}</strong></div><div className="stat-card"><span>Pending amount</span><strong>{money(sum(pr))}</strong></div><div className="stat-card"><span>Total submitted</span><strong>{money(sum(rows))}</strong></div><div className="stat-card"><span>Students</span><strong>{new Set(rows.map(x=>x.student_id)).size}</strong></div></div><div className="section-card"><h2>Meal entries</h2>{rows.length===0?<p className="empty-inline">No entries for this date.</p>:rows.map(x=><div className="mini-row" key={x.id}><div><strong>{x.student?.full_name||"Student"}</strong><p className="tiny muted">{x.dish_name} × {x.quantity} · {periodLabel(x.meal_period)}</p></div><strong>{money(Number(x.total_price))}</strong><span className={`availability ${x.status==="verified"?"available":"unavailable"}`}>{x.status}</span></div>)}</div></>})()}
      </>}
      {tab==="accounts"&&<><div className="page-title"><div><p className="eyebrow">INDIVIDUAL ACCOUNT LEDGERS</p><h1>Student accounts</h1><p className="muted">Meal totals and payments for each student.</p></div></div>
        {students.map(st=>{const mine=entries.filter(x=>x.student_id===st.id);const verifiedMine=mine.filter(x=>x.status==="verified").reduce((n,x)=>n+Number(x.total_price),0);const pendingMine=mine.filter(x=>x.status==="pending").reduce((n,x)=>n+Number(x.total_price),0);const paidMine=payments.filter(x=>x.student_id===st.id).reduce((n,x)=>n+Number(x.amount),0);return <div className="section-card student-account-card" key={st.id}><div className="section-head"><div><h2>{st.full_name}</h2><p className="muted tiny">{mine.length} meal entries</p></div><strong>{money(Math.max(0,verifiedMine-paidMine))} due</strong></div><div className="account-summary"><div><span className="tiny muted">VERIFIED MEALS</span><strong>{money(verifiedMine)}</strong></div><div><span className="tiny muted">PENDING</span><strong>{money(pendingMine)}</strong></div><div><span className="tiny muted">PAYMENTS</span><strong>{money(paidMine)}</strong></div></div></div>})}
      </>}
      {tab==="payments"&&<><div className="page-title"><div><p className="eyebrow">RECORD MONEY RECEIVED</p><h1>Payments</h1><p className="muted">Record weekly or monthly payments whenever students pay.</p></div></div>
        <form className="section-card payment-form" onSubmit={recordPayment}><h2>Record a payment</h2><label>Student<select required value={paymentStudent} onChange={e=>setPaymentStudent(e.target.value)}><option value="">Select student</option>{students.map(st=><option key={st.id} value={st.id}>{st.full_name}</option>)}</select></label><label>Amount received (₹)<input required type="number" min="0.01" step="0.01" value={paymentAmount} onChange={e=>setPaymentAmount(e.target.value)} placeholder="Enter amount received"/></label><label>Note (optional)<input value={paymentNote} onChange={e=>setPaymentNote(e.target.value)} placeholder="e.g. Weekly payment"/></label><button className="button primary">Save payment</button></form>
        <div className="section-card"><div className="section-head"><div><h2>Payment history</h2><p className="muted">All recorded payments.</p></div></div>{payments.length===0?<p className="empty-inline">No payments recorded yet.</p>:payments.map(p=><div className="mini-row" key={p.id}><div><strong>{p.student?.full_name||students.find(st=>st.id===p.student_id)?.full_name||"Student"}</strong><p className="tiny muted">{new Date(p.paid_at).toLocaleDateString("en-IN")} · {p.description||p.method}</p></div><strong>{money(Number(p.amount))}</strong></div>)}</div>
      </>}   </section></div>
  </main>;
}
