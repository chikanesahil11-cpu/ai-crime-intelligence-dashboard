# AI Crime Intelligence Dashboard

A full-stack dashboard for analysing reported crime data across cities. It combines a React interface with a FastAPI analytics service and presents actionable, data-driven intelligence.

## Features

- Live dashboard KPI cards: total cases, recent cases, high-risk areas, and most common crime
- Monthly crime-trend visualisation
- Crime-category breakdown
- Ranked crime-hotspot list by city
- AI Intelligence Brief generated from the dataset
- City filter for crime records
- Responsive dashboard layout

## Technology

- Frontend: React, Vite, CSS
- Backend: Python, FastAPI, Pandas
- Data: CSV

## Run the project

Open two terminals from the project folder.

### Backend

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

The API will be available at `http://127.0.0.1:8000`.

### Frontend

```powershell
cd frontend
npm.cmd run dev
```

Open `http://localhost:5173` in your browser.

## API endpoints

| Endpoint | Purpose |
| --- | --- |
| `/health` | Confirms the API is running |
| `/api/summary` | Dashboard KPI values |
| `/api/trends` | Monthly crime trends |
| `/api/categories` | Crime-category totals |
| `/api/hotspots` | City hotspot ranking |
| `/api/insights` | Generated intelligence findings |
| `/api/crimes` | Crime records, with optional `city` filter |

## Data

The dashboard currently uses a small demonstration dataset in `data/crime_data.csv`. Replace it with a verified public dataset before presenting real-world conclusions.
