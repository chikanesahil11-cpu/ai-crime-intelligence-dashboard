import { useEffect, useState } from 'react'
import './App.css'

const API_URL = 'http://127.0.0.1:8000'

function App() {
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState([])
  const [categories, setCategories] = useState([])
  const [crimes, setCrimes] = useState([])
  const [insights, setInsights] = useState([])
  const [hotspots, setHotspots] = useState([])
  const [selectedCity, setSelectedCity] = useState('All Cities')
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadDashboard() {
      try {
        const [summaryResponse, trendsResponse, categoriesResponse, crimesResponse, insightsResponse, hotspotsResponse] =
          await Promise.all([
            fetch(`${API_URL}/api/summary`),
            fetch(`${API_URL}/api/trends`),
            fetch(`${API_URL}/api/categories`),
            fetch(`${API_URL}/api/crimes`),
            fetch(`${API_URL}/api/insights`),
            fetch(`${API_URL}/api/hotspots`),
          ])

        if (!summaryResponse.ok) {
          throw new Error('Could not load dashboard data.')
        }

        setSummary(await summaryResponse.json())
        setTrends(await trendsResponse.json())
        setCategories(await categoriesResponse.json())
        setCrimes(await crimesResponse.json())
        setInsights(await insightsResponse.json())
        setHotspots(await hotspotsResponse.json())
      } catch (err) {
        setError(err.message)
      }
    }

    loadDashboard()
  }, [])

  const cities = ['All Cities', ...new Set(crimes.map((crime) => crime.city))]

  const displayedCrimes =
    selectedCity === 'All Cities'
      ? crimes
      : crimes.filter((crime) => crime.city === selectedCity)

  const downloadReport = () => {
    const headers = ['City', 'Crime Type', 'Year', 'Month', 'Cases', 'Risk Level']
    const rows = displayedCrimes.map((crime) => [
      crime.city,
      crime.crime_type,
      crime.year,
      crime.month,
      crime.cases,
      crime.risk_level,
    ])
    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n')
    const file = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')

    link.href = url
    link.download = `crime-report-${selectedCity.toLowerCase().replaceAll(' ', '-')}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  if (error) {
    return <div className="message">{error}</div>
  }

  if (!summary) {
    return <div className="message">Loading crime intelligence data...</div>
  }

  return (
    <div className="dashboard">
      <header className="header">
        <div>
          <p className="eyebrow">MAHARASHTRA · 2026</p>
          <h1>AI Crime Intelligence</h1>
          <p>Live crime analysis and area risk overview</p>
        </div>

        <div className="status">
          <span className="status-dot"></span>
          System Online
        </div>
      </header>

      <main>
        <section className="stats-grid">
          <div className="stat-card">
            <span>Total Reported Cases</span>
            <h2>{summary.total_cases.toLocaleString()}</h2>
            <p>Across all monitored cities</p>
          </div>

          <div className="stat-card">
            <span>Recent Cases</span>
            <h2>{summary.recent_cases.toLocaleString()}</h2>
            <p>Recorded in March 2025</p>
          </div>

          <div className="stat-card">
            <span>High-Risk Areas</span>
            <h2>{summary.high_risk_areas}</h2>
            <p>Locations requiring attention</p>
          </div>

          <div className="stat-card">
            <span>Most Common Crime</span>
            <h2>{summary.most_common_crime}</h2>
            <p>Based on total reported cases</p>
          </div>
        </section>

        <section className="content-grid">
          <div className="panel">
            <div className="panel-heading">
              <div>
                <p className="eyebrow">MONTHLY OVERVIEW</p>
                <h2>Crime Trends</h2>
              </div>
            </div>

            <div className="trend-list">
              {trends.map((item) => (
                <div className="trend-row" key={item.month}>
                  <span>{item.month}</span>
                  <div className="bar-track">
                    <div
                      className="bar"
                      style={{ width: `${(item.cases / 1300) * 100}%` }}
                    ></div>
                  </div>
                  <strong>{item.cases}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <p className="eyebrow">CASE DISTRIBUTION</p>
            <h2>Crime Categories</h2>

            <div className="category-list">
              {categories.map((item) => (
                <div className="category-row" key={item.crime_type}>
                  <span>{item.crime_type}</span>
                  <strong>{item.cases}</strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="panel hotspot-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">LOCATION INTELLIGENCE</p>
              <h2>Crime Hotspots</h2>
            </div>
            <span className="record-count">Ranked by reported cases</span>
          </div>

          <div className="hotspot-list">
            {hotspots.map((hotspot, index) => (
              <div className="hotspot-row" key={hotspot.city}>
                <span className="hotspot-rank">{String(index + 1).padStart(2, '0')}</span>
                <strong>{hotspot.city}</strong>
                <div className="hotspot-bar-track">
                  <div
                    className="hotspot-bar"
                    style={{ width: `${(hotspot.cases / hotspots[0].cases) * 100}%` }}
                  ></div>
                </div>
                <span>{hotspot.cases} cases</span>
                <span className={`risk ${hotspot.risk_level.toLowerCase()}`}>
                  {hotspot.risk_level}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="insights-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">DATA-DRIVEN ANALYSIS</p>
              <h2>AI Intelligence Brief</h2>
            </div>
            <span className="insight-badge">LIVE INSIGHTS</span>
          </div>

          <div className="insights-grid">
            {insights.map((insight) => (
              <article className="insight-card" key={insight.title}>
                <span className="insight-icon">✦</span>
                <h3>{insight.title}</h3>
                <p>{insight.message}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="panel records-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">LATEST DATA</p>
              <h2>Crime Records</h2>
            </div>
            <div className="table-controls">
              <select
                value={selectedCity}
                onChange={(event) => setSelectedCity(event.target.value)}
              >
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
              <span className="record-count">{displayedCrimes.length} records</span>
              <button className="download-button" onClick={downloadReport}>
                Download Report
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>City</th>
                  <th>Crime Type</th>
                  <th>Month</th>
                  <th>Cases</th>
                  <th>Risk</th>
                </tr>
              </thead>
              <tbody>
                {displayedCrimes.map((crime, index) => (
                  <tr key={`${crime.city}-${crime.crime_type}-${index}`}>
                    <td>{crime.city}</td>
                    <td>{crime.crime_type}</td>
                    <td>{crime.month}</td>
                    <td>{crime.cases}</td>
                    <td>
                      <span className={`risk ${crime.risk_level.toLowerCase()} `}>
                        {crime.risk_level}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  )
}

export default App
