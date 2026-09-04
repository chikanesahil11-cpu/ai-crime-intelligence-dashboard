from pathlib import Path

import pandas as pd
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(title="AI Crime Intelligence Dashboard")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "crime_data.csv"


def load_data():
    if not DATA_FILE.exists():
        raise HTTPException(status_code=404, detail="Crime data file not found.")
    return pd.read_csv(DATA_FILE)


@app.get("/")
def home():
    return {"message": "AI Crime Intelligence Dashboard API is running"}


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.get("/api/summary")
def summary():
    df = load_data()

    total_cases = int(df["cases"].sum())
    high_risk_areas = int(df[df["risk_level"] == "High"]["city"].nunique())
    most_common_crime = (
        df.groupby("crime_type")["cases"].sum().idxmax()
    )
    latest_month_cases = int(
        df[df["month"] == "March"]["cases"].sum()
    )

    return {
        "total_cases": total_cases,
        "recent_cases": latest_month_cases,
        "high_risk_areas": high_risk_areas,
        "most_common_crime": most_common_crime,
    }


@app.get("/api/trends")
def trends():
    df = load_data()

    result = (
        df.groupby("month", sort=False)["cases"]
        .sum()
        .reset_index()
        .to_dict(orient="records")
    )

    return result


@app.get("/api/categories")
def categories():
    df = load_data()

    result = (
        df.groupby("crime_type")["cases"]
        .sum()
        .sort_values(ascending=False)
        .reset_index()
        .to_dict(orient="records")
    )

    return result


@app.get("/api/insights")
def insights():
    df = load_data()

    city_totals = df.groupby("city")["cases"].sum().sort_values(ascending=False)
    category_totals = df.groupby("crime_type")["cases"].sum().sort_values(ascending=False)
    monthly_totals = df.groupby("month", sort=False)["cases"].sum()

    highest_risk_city = df[df["risk_level"] == "High"]["city"].value_counts().index[0]

    return [
        {
            "title": "Priority location",
            "message": f"{city_totals.index[0]} has the highest reported crime volume with {int(city_totals.iloc[0])} cases.",
        },
        {
            "title": "Primary threat",
            "message": f"{category_totals.index[0]} is the most reported crime category with {int(category_totals.iloc[0])} cases.",
        },
        {
            "title": "Risk signal",
            "message": f"{highest_risk_city} is flagged as a high-risk location and needs priority monitoring.",
        },
        {
            "title": "Peak period",
            "message": f"{monthly_totals.idxmax()} recorded the highest monthly volume with {int(monthly_totals.max())} cases.",
        },
    ]


@app.get("/api/hotspots")
def hotspots():
    df = load_data()

    total_cases = df.groupby("city", as_index=False)["cases"].sum()
    risk_levels = (
        df.groupby("city")["risk_level"]
        .agg(lambda levels: "High" if "High" in levels.values else "Medium" if "Medium" in levels.values else "Low")
        .reset_index()
    )

    return (
        total_cases.merge(risk_levels, on="city")
        .sort_values("cases", ascending=False)
        .to_dict(orient="records")
    )


@app.get("/api/crimes")
def crimes(city: str | None = None):
    df = load_data()

    if city:
        df = df[df["city"].str.lower() == city.lower()]

    return df.to_dict(orient="records")
