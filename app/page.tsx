"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { Utensils, LockKeyhole } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (data.session) await routeByRole(data.session.user.id);
    });
  }, []);

  async function routeByRole(id: string) {
    console.log("Checking profile for authenticated user:", id);

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, role")
      .eq("id", id)
      .maybeSingle();

    console.log("Profile data:", data);
    console.log("Profile query error:", error);

    if (error) {
      setError(`Profile lookup failed: ${error.message}`);
      return;
    }

    if (!data) {
      setError("No profile found for this authenticated user.");
      return;
    }

    if (data.role === "admin") {
      router.replace("/admin");
    } else if (data.role === "student") {
      router.replace("/student");
    } else {
      setError(`Unexpected account role: ${data.role}`);
    }
  }

  
async function login(e: React.FormEvent) {
  e.preventDefault();
  setBusy(true);
  setError("");

  const identifier = email.trim();

  let loginEmail = identifier;

  // If this isn't an email, resolve it as a student username.
  if (!identifier.includes("@")) {
    const { data, error: usernameError } = await supabase.rpc(
      "get_student_login_email",
      { p_username: identifier }
    );

    if (usernameError || !data) {
      setError("Invalid username or password.");
      setBusy(false);
      return;
    }

    loginEmail = data;
  }

  const { data, error: loginError } =
    await supabase.auth.signInWithPassword({
      email: loginEmail,
      password,
    });

  if (loginError) {
    setError("Invalid username/email or password.");
    setBusy(false);
    return;
  }

  await routeByRole(data.user.id);
  setBusy(false);
}

  return <main className="login-shell">
    <section className="login-card">
      <div className="brand-mark"><Utensils size={27} /></div>
      <p className="eyebrow">HOME-COOKED · HONEST ACCOUNTS</p>
      <h1>Amma's Kitchen</h1>
      <p className="muted intro">A simpler way to keep track of your meals.</p>
      <form onSubmit={login} className="form-stack">
<label>
  Username or email address
  <input
    type="text"
    autoComplete="username"
    required
    value={email}
    onChange={e => setEmail(e.target.value)}
    placeholder="Enter username or admin email"
  />
</label>        <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} placeholder="Enter your password" /></label>
        {error && <p className="error">{error}</p>}
        <button className="button primary full" disabled={busy}>{busy ? "Signing in…" : "Sign in"} <LockKeyhole size={16} /></button>
      </form>
      <p className="tiny muted center">Your account is private. Only you can access your meal entries.</p>
    </section>
  </main>;
}
