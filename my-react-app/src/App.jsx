import { useState, useEffect } from "react";
import "./App.css";

const API = "http://localhost:8000"; // change to your Render URL when deployed
const CATS = ["HELB","Pocket Money","Side Hustle","Fare","Food","Bundles","Hair","Shopping","Snacks","Going Out","Other"];

export default function App() {
  const [token, setToken] = useState(localStorage.getItem("akiba_token"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [data, setData] = useState(null);
  const [type, setType] = useState("expense");
  const [category, setCategory] = useState("Food");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("");

  const load = async () => {
    const r = await fetch(`${API}/dashboard?token=${token}`);
    if (r.ok) setData(await r.json());
  };
  useEffect(() => { if (token) load(); }, [token]);

  const auth = async () => {
    const r = await fetch(`${API}/${isSignup ? "signup" : "login"}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password })
    });
    const d = await r.json();
    if (!r.ok) return alert(d.detail || "Error");
    if (isSignup) { alert("Account created! Now login"); setIsSignup(false); }
    else { localStorage.setItem("akiba_token", d.token); setToken(d.token); }
  };

  const addTx = async () => {
    if (!amount) return alert("Enter amount");
    await fetch(`${API}/tx?token=${token}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, category, amount: parseFloat(amount), note })
    });
    setAmount(""); setNote(""); load();
  };

  const delTx = async (id) => {
    await fetch(`${API}/tx/${id}?token=${token}`, { method: "DELETE" });
    load();
  };

  const saveGoal = async () => {
    await fetch(`${API}/goal?token=${token}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: goalTitle, target: parseFloat(goalTarget) })
    });
    setGoalTitle(""); setGoalTarget(""); load();
  };

  if (!token) return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="logo">🪙 <b>Akiba.</b></div>
        <p>Save small, grow big 💚</p>
        <input placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={e=>setPassword(e.target.value)} />
        <button onClick={auth}>{isSignup ? "Create Account" : "Login"}</button>
        <span onClick={()=>setIsSignup(!isSignup)}>{isSignup ? "Have account? Login" : "New here? Create account"}</span>
      </div>
    </div>
  );

  if (!data) return <div className="loading">Loading your pesa...</div>;
  const goalProgress = data.goal ? Math.min(100, (data.balance / data.goal.target) * 100) : 0;

  return (
    <div className="app">
      <header><b>🪙 Akiba.</b><button onClick={()=>{localStorage.removeItem("akiba_token"); setToken(null);}}>Logout</button></header>

      <div className="balance-card">
        <small>Total Balance</small>
        <h1>KES {data.balance.toLocaleString()}</h1>
        <div className="stats"><span>⬆️ In: {data.income.toLocaleString()}</span><span>⬇️ Out: {data.expense.toLocaleString()}</span></div>
        <p className="broke">🔮 {data.broke_in_days >= 999 ? "You're safe bestie, you're not spending much" : `At this rate, broke in ~${data.broke_in_days} days`}</p>
      </div>

      <div className="card">
        <h3>{data.goal ? `🎯 Goal: ${data.goal.title} - KES ${data.goal.target.toLocaleString()}` : "🎯 Set a Savings Goal"}</h3>
        {data.goal && <div className="bar"><div style={{width: `${goalProgress}%`}}></div></div>}
        {data.goal && <small>{Math.round(goalProgress)}% saved</small>}
        <div className="row">
          <input placeholder="e.g. Hair / Laptop" value={goalTitle} onChange={e=>setGoalTitle(e.target.value)} />
          <input type="number" placeholder="Target KES" value={goalTarget} onChange={e=>setGoalTarget(e.target.value)} />
          <button onClick={saveGoal}>Save Goal</button>
        </div>
      </div>

      <div className="card">
        <h3>Add Transaction</h3>
        <div className="toggle">
          <button className={type==="income"?"active green":""} onClick={()=>setType("income")}>+ Income</button>
          <button className={type==="expense"?"active red":""} onClick={()=>setType("expense")}>- Expense</button>
        </div>
        <div className="row">
          <select value={category} onChange={e=>setCategory(e.target.value)}>{CATS.map(c=><option key={c}>{c}</option>)}</select>
          <input type="number" placeholder="Amount KES" value={amount} onChange={e=>setAmount(e.target.value)} />
          <input placeholder="Note (optional)" value={note} onChange={e=>setNote(e.target.value)} />
          <button onClick={addTx}>Add</button>
        </div>
      </div>

      <div className="card">
        <h3>History</h3>
        {data.transactions.length===0 && <p>No transactions yet. Add your HELB 😭</p>}
        {data.transactions.map(t=>(
          <div key={t.id} className="tx">
            <span>{t.type==="income"?"🟢":"🔴"} {t.category} <small>{t.date} {t.note && `- ${t.note}`}</small></span>
            <b>{t.type==="income"?"+":"-"} KES {t.amount.toLocaleString()}</b>
            <button onClick={()=>delTx(t.id)}>✕</button>
          </div>
        ))}
      </div>
    </div>
  );
}