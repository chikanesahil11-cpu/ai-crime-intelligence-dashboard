# AI Crime Intelligence Dashboard

A full-stack portfolio dashboard for analysing demonstration crime records across Maharashtra cities. It combines a React interface with a FastAPI analytics service.

**Live Demo:** https://ai-crime-intelligence-dashboard.onrender.com *(Hosted on Render Free tier — first load may take 30–60 seconds if the service is waking from sleep.)*

## Features

- KPI cards, monthly crime trends, and category totals
- Crime-hotspot ranking and interactive Leaflet map by city
- Data-driven intelligence brief and AI Q&A assistant
- Account authentication and admin CSV upload
- City filter and CSV report download
- Responsive React interface

## Technology

- Frontend: React, Vite, Leaflet, CSS
- Backend: Python, FastAPI, Pandas, SQLite
- Deployment: Docker, Render
- Data: CSV

## Run the project

Open two terminals from the project folder.

### Backend

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8000
```

### Frontend

```powershell
cd frontend
npm.cmd run dev
```

Open `http://localhost:5173`.

## Accounts and admin access

Anyone can register a standard account. To create the first administrator, copy `backend/.env.example` to `backend/.env`, set a private `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then start the backend. Never commit `.env`.

Administrators can upload CSV records using these columns: `city, crime_type, year, month, cases, risk_level`.

## Enable the AI chatbot

The chatbot is ready but requires your own OpenAI API key. Create `backend/.env` from `backend/.env.example`, then add your key:

```text
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_MODEL=gpt-5-mini
```

Restart the backend after saving. Never commit `backend/.env`; it is already ignored by `.gitignore`.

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
| `/api/chat` | AI answers about the loaded demonstration data |

## Deployment (Docker / Render)

The repository includes a multi-stage `Dockerfile` and `render.yaml` that build the React frontend and serve it directly from FastAPI on port `8000` (or `$PORT`). Optional environment variables (`OPENAI_API_KEY`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `CORS_ORIGINS`) can be configured in the hosting dashboard.

## Data notice

`data/crime_data.csv` contains demonstration records created for this portfolio project. It is not official or live crime data and must not be used for real-world conclusions.
