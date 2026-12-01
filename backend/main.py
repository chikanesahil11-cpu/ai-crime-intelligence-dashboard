import base64
import hashlib
import os
import secrets
import sqlite3
from io import StringIO
from pathlib import Path

import pandas as pd
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
DATA_FILE = BASE_DIR.parent / "data" / "crime_data.csv"
DB_FILE = BASE_DIR / "crime_intelligence.db"
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"
REQUIRED_COLUMNS = ["city", "crime_type", "year", "month", "cases", "risk_level"]

default_origins = "http://localhost:5173,http://127.0.0.1:5173"
allowed_origins = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", default_origins).split(",")
    if origin.strip()
]

app = FastAPI(title="AI Crime Intelligence Dashboard")
app.add_middleware(CORSMiddleware, allow_origins=allowed_origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"])
if (FRONTEND_DIST / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=FRONTEND_DIST / "assets"), name="assets")


class Credentials(BaseModel):
    email: str = Field(min_length=5, max_length=254)
    password: str = Field(min_length=8, max_length=128)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


def db():
    connection = sqlite3.connect(DB_FILE)
    connection.row_factory = sqlite3.Row
    return connection


def hash_password(password: str) -> str:
    salt = os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
    return f"{base64.b64encode(salt).decode()}${base64.b64encode(digest).decode()}"


def verify_password(password: str, stored: str) -> bool:
    salt_b64, digest_b64 = stored.split("$", 1)
    salt, expected = base64.b64decode(salt_b64), base64.b64decode(digest_b64)
    actual = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1)
    return secrets.compare_digest(actual, expected)


def import_dataframe(frame: pd.DataFrame, replace: bool = False):
    normalized = frame.rename(columns={column: column.strip().lower() for column in frame.columns})
    if not set(REQUIRED_COLUMNS).issubset(normalized.columns):
        missing = ", ".join(sorted(set(REQUIRED_COLUMNS) - set(normalized.columns)))
        raise HTTPException(422, f"CSV is missing required columns: {missing}")
    data = normalized[REQUIRED_COLUMNS].copy()
    data["year"] = pd.to_numeric(data["year"], errors="raise").astype(int)
    data["cases"] = pd.to_numeric(data["cases"], errors="raise").astype(int)
    if data.isnull().any().any() or (data["cases"] < 0).any():
        raise HTTPException(422, "CSV contains invalid or negative values.")
    with db() as connection:
        if replace:
            connection.execute("DELETE FROM crimes")
        connection.executemany(
            "INSERT INTO crimes (city, crime_type, year, month, cases, risk_level) VALUES (?, ?, ?, ?, ?, ?)",
            data.itertuples(index=False, name=None),
        )
    return len(data)


def initialise_database():
    with db() as connection:
        connection.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', created_at TEXT DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY(user_id) REFERENCES users(id)
            );
            CREATE TABLE IF NOT EXISTS crimes (
                id INTEGER PRIMARY KEY, city TEXT NOT NULL, crime_type TEXT NOT NULL, year INTEGER NOT NULL,
                month TEXT NOT NULL, cases INTEGER NOT NULL, risk_level TEXT NOT NULL
            );
        """)
        count = connection.execute("SELECT COUNT(*) FROM crimes").fetchone()[0]
    if count == 0 and DATA_FILE.exists():
        import_dataframe(pd.read_csv(DATA_FILE))
    email, password = os.getenv("ADMIN_EMAIL"), os.getenv("ADMIN_PASSWORD")
    if email and password:
        with db() as connection:
            exists = connection.execute("SELECT 1 FROM users WHERE email = ?", (email.lower(),)).fetchone()
            if not exists:
                connection.execute("INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'admin')", (email.lower(), hash_password(password)))


@app.on_event("startup")
def startup():
    initialise_database()


def load_data():
    with db() as connection:
        rows = connection.execute("SELECT city, crime_type, year, month, cases, risk_level FROM crimes").fetchall()
    if not rows:
        raise HTTPException(404, "No crime records are available.")
    return pd.DataFrame([dict(row) for row in rows])


def current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(401, "Sign in is required.")
    token = authorization.removeprefix("Bearer ")
    with db() as connection:
        user = connection.execute("SELECT users.id, users.email, users.role FROM sessions JOIN users ON users.id = sessions.user_id WHERE sessions.token = ?", (token,)).fetchone()
    if not user:
        raise HTTPException(401, "Your session has expired. Please sign in again.")
    return dict(user)


def admin_user(user=Depends(current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access is required.")
    return user


def create_token(user_id: int):
    token = secrets.token_urlsafe(32)
    with db() as connection:
        connection.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user_id))
    return token


def dashboard_context(frame):
    return f"Demonstration portfolio data, not official crime data. City totals: {frame.groupby('city')['cases'].sum().to_dict()}. Category totals: {frame.groupby('crime_type')['cases'].sum().to_dict()}."


@app.get("/")
def home():
    if FRONTEND_INDEX.is_file():
        return FileResponse(FRONTEND_INDEX)
    return {"message": "AI Crime Intelligence Dashboard API is running"}


@app.get("/health")
def health(): return {"status": "healthy"}


@app.post("/api/auth/register")
def register(credentials: Credentials):
    email = credentials.email.strip().lower()
    try:
        with db() as connection:
            cursor = connection.execute("INSERT INTO users (email, password_hash) VALUES (?, ?)", (email, hash_password(credentials.password)))
        return {"token": create_token(cursor.lastrowid), "user": {"email": email, "role": "user"}}
    except sqlite3.IntegrityError:
        raise HTTPException(409, "An account already exists with this email.")


@app.post("/api/auth/login")
def login(credentials: Credentials):
    with db() as connection:
        user = connection.execute("SELECT id, email, password_hash, role FROM users WHERE email = ?", (credentials.email.strip().lower(),)).fetchone()
    if not user or not verify_password(credentials.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password.")
    return {"token": create_token(user["id"]), "user": {"email": user["email"], "role": user["role"]}}


@app.get("/api/auth/me")
def me(user=Depends(current_user)): return user


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        with db() as connection: connection.execute("DELETE FROM sessions WHERE token = ?", (authorization.removeprefix("Bearer "),))
    return {"ok": True}


@app.get("/api/summary")
def summary():
    frame = load_data()
    return {"total_cases": int(frame.cases.sum()), "recent_cases": int(frame[frame.month == "March"].cases.sum()), "high_risk_areas": int(frame[frame.risk_level == "High"].city.nunique()), "most_common_crime": frame.groupby("crime_type").cases.sum().idxmax()}


@app.get("/api/trends")
def trends(): return load_data().groupby("month", sort=False).cases.sum().reset_index().to_dict(orient="records")


@app.get("/api/categories")
def categories(): return load_data().groupby("crime_type").cases.sum().sort_values(ascending=False).reset_index().to_dict(orient="records")


@app.get("/api/hotspots")
def hotspots():
    frame = load_data()
    totals = frame.groupby("city", as_index=False).cases.sum()
    risks = frame.groupby("city").risk_level.agg(lambda values: "High" if "High" in values.values else "Medium" if "Medium" in values.values else "Low").reset_index()
    return totals.merge(risks, on="city").sort_values("cases", ascending=False).to_dict(orient="records")


@app.get("/api/insights")
def insights():
    frame = load_data(); cities = frame.groupby("city").cases.sum().sort_values(ascending=False); categories = frame.groupby("crime_type").cases.sum().sort_values(ascending=False); months = frame.groupby("month", sort=False).cases.sum()
    high = frame[frame.risk_level == "High"].city.value_counts()
    return [{"title":"Priority location","message":f"{cities.index[0]} has the highest reported volume with {int(cities.iloc[0])} cases."},{"title":"Primary threat","message":f"{categories.index[0]} is the most reported category with {int(categories.iloc[0])} cases."},{"title":"Risk signal","message":f"{high.index[0] if not high.empty else 'No city'} is flagged for priority monitoring."},{"title":"Peak period","message":f"{months.idxmax()} recorded the highest sample volume with {int(months.max())} cases."}]


@app.get("/api/crimes")
def crimes(city: str | None = None):
    frame = load_data()
    return (frame if not city else frame[frame.city.str.lower() == city.lower()]).to_dict(orient="records")


@app.post("/api/admin/crimes/upload")
async def upload_crimes(file: UploadFile = File(...), replace: bool = False, user=Depends(admin_user)):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(415, "Upload a CSV file.")
    try:
        frame = pd.read_csv(StringIO((await file.read()).decode("utf-8-sig")))
        return {"imported": import_dataframe(frame, replace), "mode": "replace" if replace else "append"}
    except UnicodeDecodeError:
        raise HTTPException(422, "CSV must be UTF-8 encoded.")
    except ValueError:
        raise HTTPException(422, "CSV contains invalid numeric values.")


@app.get("/api/admin/stats")
def admin_stats(user=Depends(admin_user)):
    with db() as connection:
        return {"users": connection.execute("SELECT COUNT(*) FROM users").fetchone()[0], "records": connection.execute("SELECT COUNT(*) FROM crimes").fetchone()[0]}


@app.get("/api/chat/status")
def chat_status(): return {"enabled": bool(os.getenv("OPENAI_API_KEY"))}


@app.post("/api/chat")
def chat(request: ChatRequest):
    if not os.getenv("OPENAI_API_KEY"):
        raise HTTPException(503, "AI chat is not configured. Add OPENAI_API_KEY to backend/.env and restart the backend.")

    # Keep the rest of the dashboard available if the optional AI client is
    # unavailable or incompatible with the local Python installation.
    try:
        from openai import OpenAI, OpenAIError
    except (ImportError, OSError) as error:
        raise HTTPException(503, "AI chat is unavailable because its optional client could not start. The dashboard data features are still available.") from error

    try:
        response = OpenAI().responses.create(model=os.getenv("OPENAI_MODEL", "gpt-5-mini"), instructions="Answer only from the supplied dashboard context. Clearly say this is demonstration data, not official statistics. Keep responses concise.", input=f"{dashboard_context(load_data())}\nQuestion: {request.message}", max_output_tokens=350)
        return {"reply": response.output_text}
    except (OpenAIError, OSError):
        raise HTTPException(502, "The AI service could not answer right now.")


@app.get("/{full_path:path}")
def serve_frontend(full_path: str):
    if full_path == "api" or full_path.startswith("api/"):
        raise HTTPException(404, "Not found")
    if FRONTEND_DIST.is_dir():
        candidate = (FRONTEND_DIST / full_path).resolve()
        if candidate.is_relative_to(FRONTEND_DIST.resolve()) and candidate.is_file():
            return FileResponse(candidate)
    if FRONTEND_INDEX.is_file():
        return FileResponse(FRONTEND_INDEX)
    raise HTTPException(404, "Not found")
