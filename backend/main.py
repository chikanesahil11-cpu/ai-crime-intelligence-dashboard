import os
from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from openai import OpenAI, OpenAIError
from pydantic import BaseModel, Field

app = FastAPI(title="AI Crime Intelligence Dashboard")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "crime_data.csv"


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1000)


def load_data():
    if not DATA_FILE.exists():
        raise HTTPException(status_code=404, detail="Crime data file not found.")
    return pd.read_csv(DATA_FILE)


def dashboard_context(df):
    city_totals = df.groupby("city")["cases"].sum().sort_values(ascending=False)
    category_totals = df.groupby("crime_type")["cases"].sum().sort_values(ascending=False)
    monthly_totals = df.groupby("month", sort=False)["cases"].sum()
    return (
        "This is demonstration data for a portfolio project, not official crime data.\n"
        f"Total sample cases: {int(df['cases'].sum())}.\n"
        f"City totals: {city_totals.to_dict()}.\n"
        f"Crime-category totals: {category_totals.to_dict()}.\n"
        f"Monthly totals: {monthly_totals.to_dict()}."
    )


@app.get("/")
def home():
    return {"message": "AI Crime Intelligence Dashboard API is running"}


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/api/summary")
def summary():
    df = load_data()
    return {
        "total_cases": int(df["cases"].sum()),
        "recent_cases": int(df[df["month"] == "March"]["cases"].sum()),
        "high_risk_areas": int(df[df["risk_level"] == "High"]["city"].nunique()),
        "most_common_crime": df.groupby("crime_type")["cases"].sum().idxmax(),
    }


@app.get("/api/trends")
def trends():
    df = load_data()
    return df.groupby("month", sort=False)["cases"].sum().reset_index().to_dict(orient="records")


@app.get("/api/categories")
def categories():
    df = load_data()
    return df.groupby("crime_type")["cases"].sum().sort_values(ascending=False).reset_index().to_dict(orient="records")


@app.get("/api/insights")
def insights():
    df = load_data()
    city_totals = df.groupby("city")["cases"].sum().sort_values(ascending=False)
    category_totals = df.groupby("crime_type")["cases"].sum().sort_values(ascending=False)
    monthly_totals = df.groupby("month", sort=False)["cases"].sum()
    highest_risk_city = df[df["risk_level"] == "High"]["city"].value_counts().index[0]
    return [
        {"title": "Priority location", "message": f"{city_totals.index[0]} has the highest reported crime volume with {int(city_totals.iloc[0])} cases."},
        {"title": "Primary threat", "message": f"{category_totals.index[0]} is the most reported crime category with {int(category_totals.iloc[0])} cases."},
        {"title": "Risk signal", "message": f"{highest_risk_city} is flagged as a high-risk location and needs priority monitoring."},
        {"title": "Peak period", "message": f"{monthly_totals.idxmax()} recorded the highest monthly volume with {int(monthly_totals.max())} cases."},
    ]


@app.get("/api/hotspots")
def hotspots():
    df = load_data()
    total_cases = df.groupby("city", as_index=False)["cases"].sum()
    risk_levels = df.groupby("city")["risk_level"].agg(
        lambda levels: "High" if "High" in levels.values else "Medium" if "Medium" in levels.values else "Low"
    ).reset_index()
    return total_cases.merge(risk_levels, on="city").sort_values("cases", ascending=False).to_dict(orient="records")


@app.get("/api/crimes")
def crimes(city: str | None = None):
    df = load_data()
    if city:
        df = df[df["city"].str.lower() == city.lower()]
    return df.to_dict(orient="records")


@app.get("/api/chat/status")
def chat_status():
    return {"enabled": bool(os.getenv("OPENAI_API_KEY"))}


@app.post("/api/chat")
def chat(request: ChatRequest):
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=503, detail="AI chat is not configured. Add OPENAI_API_KEY to backend/.env and restart the backend.")

    try:
        response = OpenAI(api_key=api_key).responses.create(
            model=os.getenv("OPENAI_MODEL", "gpt-5-mini"),
            instructions=(
                "You are the AI assistant for a crime-intelligence portfolio dashboard. "
                "Answer only from the supplied dashboard context. State clearly that the records are demonstration data, "
                "not official statistics. Keep answers concise and do not provide policing, legal, or emergency advice."
            ),
            input=f"Dashboard context:\n{dashboard_context(load_data())}\n\nUser question: {request.message}",
            max_output_tokens=350,
        )
    except OpenAIError:
        raise HTTPException(status_code=502, detail="The AI service could not answer right now. Please try again.")

    return {"reply": response.output_text}
