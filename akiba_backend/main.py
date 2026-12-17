from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import sqlite3, hashlib, jwt, datetime, os

SECRET = "akiba-secret-change-me"
app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)

def db():
    con = sqlite3.connect("akiba.db")
    con.row_factory = sqlite3.Row
    return con

# Create tables
con = db()
con.execute("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE, password TEXT)")
con.execute("CREATE TABLE IF NOT EXISTS tx (id INTEGER PRIMARY KEY, user_id INTEGER, type TEXT, category TEXT, amount REAL, note TEXT, date TEXT)")
con.execute("CREATE TABLE IF NOT EXISTS goals (user_id INTEGER PRIMARY KEY, target REAL, title TEXT)")
con.commit(); con.close()

def hash_pw(p): return hashlib.sha256(p.encode()).hexdigest()

def get_user(token: str):
    try:
        data = jwt.decode(token, SECRET, algorithms=["HS256"])
        return data["user_id"]
    except: raise HTTPException(401, "Login again")

class Auth(BaseModel):
    email: str
    password: str

class Tx(BaseModel):
    type: str # income / expense
    category: str
    amount: float
    note: Optional[str] = ""
    date: Optional[str] = None

class Goal(BaseModel):
    target: float
    title: str

@app.post("/signup")
def signup(a: Auth):
    con = db()
    try:
        con.execute("INSERT INTO users(email,password) VALUES(?,?)", (a.email, hash_pw(a.password)))
        con.commit()
    except: raise HTTPException(400, "Email already exists")
    con.close()
    return {"ok": True}

@app.post("/login")
def login(a: Auth):
    con = db()
    u = con.execute("SELECT * FROM users WHERE email=? AND password=?", (a.email, hash_pw(a.password))).fetchone()
    con.close()
    if not u: raise HTTPException(401, "Wrong email or password")
    token = jwt.encode({"user_id": u["id"], "exp": datetime.datetime.utcnow() + datetime.timedelta(days=7)}, SECRET, algorithm="HS256")
    return {"token": token}

@app.get("/dashboard")
def dashboard(token: str):
    uid = get_user(token)
    con = db()
    rows = con.execute("SELECT * FROM tx WHERE user_id=? ORDER BY id DESC", (uid,)).fetchall()
    goal = con.execute("SELECT * FROM goals WHERE user_id=?", (uid,)).fetchone()
    con.close()
    income = sum(r["amount"] for r in rows if r["type"]=="income")
    expense = sum(r["amount"] for r in rows if r["type"]=="expense")
    balance = income - expense
    # Broke predictor - simple
    days_left = 30 - datetime.datetime.now().day + 1
    daily_spend = expense / max(1, datetime.datetime.now().day)
    broke_in = int(balance / daily_spend) if daily_spend > 0 else 999
    return {
        "balance": balance, "income": income, "expense": expense,
        "transactions": [dict(r) for r in rows],
        "goal": dict(goal) if goal else None,
        "broke_in_days": broke_in
    }

@app.post("/tx")
def add_tx(t: Tx, token: str):
    uid = get_user(token)
    con = db()
    con.execute("INSERT INTO tx(user_id,type,category,amount,note,date) VALUES(?,?,?,?,?,?)",
                (uid, t.type, t.category, t.amount, t.note, t.date or datetime.date.today().isoformat()))
    con.commit(); con.close()
    return {"ok": True}

@app.delete("/tx/{tx_id}")
def del_tx(tx_id: int, token: str):
    uid = get_user(token)
    con = db()
    con.execute("DELETE FROM tx WHERE id=? AND user_id=?", (tx_id, uid))
    con.commit(); con.close()
    return {"ok": True}

@app.post("/goal")
def set_goal(g: Goal, token: str):
    uid = get_user(token)
    con = db()
    con.execute("INSERT OR REPLACE INTO goals(user_id,target,title) VALUES(?,?,?)", (uid, g.target, g.title))
    con.commit(); con.close()
    return {"ok": True}

@app.get("/")
def root(): return {"ok": "Akiba backend live"}