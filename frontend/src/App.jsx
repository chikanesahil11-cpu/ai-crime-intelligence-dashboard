import { useEffect, useState } from 'react'
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Popup,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import './App.css'

const API_URL = import.meta.env.VITE_API_URL || '/api'

const CITY_COORDINATES = {
  Mumbai: [19.076, 72.8777],
  Pune: [18.5204, 73.8567],
  Nagpur: [21.1458, 79.0882],
  Nashik: [19.9975, 73.7898],
  Thane: [19.2183, 72.9781],
  Aurangabad: [19.8762, 75.3433],
  'Chhatrapati Sambhajinagar': [19.8762, 75.3433],
  Kolhapur: [16.705, 74.2433],
  Solapur: [17.6599, 75.9064],
  Amravati: [20.9374, 77.7796],
  Nanded: [19.1383, 77.321],
  Sangli: [16.8524, 74.5815],
  Satara: [17.6805, 74.0183],
  Akola: [20.7002, 77.0082],
  Latur: [18.4088, 76.5604],
  Jalgaon: [21.0077, 75.5626],
  Ahmednagar: [19.0952, 74.7496],
  Ahilyanagar: [19.0952, 74.7496],
  Ratnagiri: [16.9902, 73.312],
  Dhule: [20.9042, 74.7749],
  Wardha: [20.7453, 78.6022],
  Buldhana: [20.5293, 76.1842],
  Washim: [20.1117, 77.131],
  Yavatmal: [20.3888, 78.1204],
  Gondia: [21.4624, 80.221],
  Chandrapur: [19.9615, 79.2961],
  Beed: [18.9891, 75.7601],
  Osmanabad: [18.186, 76.0419],
  Palghar: [19.6967, 72.7699],
  Bhandara: [21.1669, 79.65],
  Sindhudurg: [16.3492, 73.5594],
}

const getRiskColor = (riskLevel) => {
  switch (riskLevel?.toLowerCase()) {
    case 'high':
      return '#ff4d67'
    case 'medium':
      return '#f5a623'
    case 'low':
      return '#43e6a3'
    default:
      return '#5b8def'
  }
}

function App() {
  const [summary, setSummary] = useState(null)
  const [trends, setTrends] = useState([])
  const [categories, setCategories] = useState([])
  const [crimes, setCrimes] = useState([])
  const [insights, setInsights] = useState([])
  const [hotspots, setHotspots] = useState([])
  const [selectedCity, setSelectedCity] = useState('All Cities')
  const [error, setError] = useState('')
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)

  const [authMode, setAuthMode] = useState('login')

  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
  })

  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem('crimeUser') || 'null'
      )
    } catch {
      return null
    }
  })

  const [authError, setAuthError] = useState('')
  const [uploadFile, setUploadFile] = useState(null)
  const [adminMessage, setAdminMessage] = useState('')

  const [chatMessages, setChatMessages] = useState([
    {
      role: 'assistant',
      text: 'Ask me about the dashboard trends, crime categories, or city totals.',
    },
  ])

  useEffect(() => {
    if (!user) return

    async function loadDashboard() {
      try {
        setError('')

        const responses = await Promise.all([
          fetch(`${API_URL}/summary`),
          fetch(`${API_URL}/trends`),
          fetch(`${API_URL}/categories`),
          fetch(`${API_URL}/crimes`),
          fetch(`${API_URL}/insights`),
          fetch(`${API_URL}/hotspots`),
        ])

        if (responses.some((response) => !response.ok)) {
          throw new Error('Could not load dashboard data.')
        }

        const [
          summaryData,
          trendsData,
          categoriesData,
          crimesData,
          insightsData,
          hotspotsData,
        ] = await Promise.all(
          responses.map((response) => response.json())
        )

        setSummary(summaryData)
        setTrends(trendsData)
        setCategories(categoriesData)
        setCrimes(crimesData)
        setInsights(insightsData)
        setHotspots(hotspotsData)
      } catch (err) {
        setError(err.message)
      }
    }

    loadDashboard()
  }, [user])

  const cities = [
    'All Cities',
    ...new Set(crimes.map((crime) => crime.city)),
  ]

  const displayedCrimes =
    selectedCity === 'All Cities'
      ? crimes
      : crimes.filter(
          (crime) => crime.city === selectedCity
        )

  const trendMaximum = Math.max(
    ...trends.map((item) => item.cases),
    1
  )

  const hotspotMaximum = Math.max(
    ...hotspots.map((hotspot) => hotspot.cases),
    1
  )

  const mappedHotspots = hotspots
    .map((hotspot) => ({
      ...hotspot,
      coordinates: CITY_COORDINATES[hotspot.city],
    }))
    .filter((hotspot) => hotspot.coordinates)

  const downloadReport = () => {
    const headers = [
      'City',
      'Crime Type',
      'Year',
      'Month',
      'Cases',
      'Risk Level',
    ]

    const rows = displayedCrimes.map((crime) => [
      crime.city,
      crime.crime_type,
      crime.year,
      crime.month,
      crime.cases,
      crime.risk_level,
    ])

    const csv = [headers, ...rows]
      .map((row) => row.join(','))
      .join('\n')

    const url = URL.createObjectURL(
      new Blob([csv], {
        type: 'text/csv;charset=utf-8;',
      })
    )

    const link = document.createElement('a')

    link.href = url
    link.download = `crime-report-${selectedCity
      .toLowerCase()
      .replaceAll(' ', '-')}.csv`

    link.click()

    URL.revokeObjectURL(url)
  }

  const sendChat = async (event) => {
    event.preventDefault()

    const message = chatInput.trim()

    if (!message || chatLoading) return

    setChatMessages((current) => [
      ...current,
      {
        role: 'user',
        text: message,
      },
    ])

    setChatInput('')
    setChatLoading(true)

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail ||
            'The AI assistant could not answer right now.'
        )
      }

      setChatMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: data.reply,
        },
      ])
    } catch (chatError) {
      setChatMessages((current) => [
        ...current,
        {
          role: 'assistant',
          text: chatError.message,
        },
      ])
    } finally {
      setChatLoading(false)
    }
  }

  const submitAuth = async (event) => {
    event.preventDefault()
    setAuthError('')

    try {
      const response = await fetch(
        `${API_URL}/auth/${authMode}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(authForm),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Could not sign in.'
        )
      }

      localStorage.setItem('crimeToken', data.token)

      localStorage.setItem(
        'crimeUser',
        JSON.stringify(data.user)
      )

      setUser(data.user)

      setAuthForm({
        email: '',
        password: '',
      })
    } catch (authFailure) {
      setAuthError(authFailure.message)
    }
  }

  const logout = async () => {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem(
            'crimeToken'
          )}`,
        },
      })
    } catch {
      // Continue local logout even if the server request fails.
    }

    localStorage.removeItem('crimeToken')
    localStorage.removeItem('crimeUser')

    setUser(null)
  }

  const uploadData = async (event) => {
    event.preventDefault()

    if (!uploadFile) return

    const body = new FormData()
    body.append('file', uploadFile)

    try {
      const response = await fetch(
        `${API_URL}/admin/crimes/upload`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${localStorage.getItem(
              'crimeToken'
            )}`,
          },
          body,
        }
      )

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.detail || 'Upload failed.'
        )
      }

      setAdminMessage(
        `${data.imported} records imported. Refreshing dashboard...`
      )

      window.location.reload()
    } catch (uploadError) {
      setAdminMessage(uploadError.message)
    }
  }

  if (!user) {
    return (
      <div className="login-page">
        <form
          className="login-card"
          onSubmit={submitAuth}
        >
          <p className="eyebrow">
            SECURE PLATFORM
          </p>

          <h1>AI Crime Intelligence</h1>

          <p className="login-copy">
            Sign in to access the crime intelligence dashboard.
          </p>

          <label>
            Email

            <input
              type="email"
              required
              placeholder="Enter your email"
              value={authForm.email}
              onChange={(event) =>
                setAuthForm({
                  ...authForm,
                  email: event.target.value,
                })
              }
            />
          </label>

          <label>
            Password

            <input
              type="password"
              required
              minLength="8"
              placeholder="Enter your password"
              value={authForm.password}
              onChange={(event) =>
                setAuthForm({
                  ...authForm,
                  password: event.target.value,
                })
              }
            />
          </label>

          <button
            className="login-button"
            type="submit"
          >
            {authMode === 'login'
              ? 'Login'
              : 'Register'}
          </button>

          <button
            className="text-button"
            type="button"
            onClick={() =>
              setAuthMode(
                authMode === 'login'
                  ? 'register'
                  : 'login'
              )
            }
          >
            {authMode === 'login'
              ? "Don't have an account? Register"
              : 'Already have an account? Login'}
          </button>

          {authError && (
            <p className="form-error">
              {authError}
            </p>
          )}
        </form>
      </div>
    )
  }

  if (error) {
    return (
      <div className="message">
        {error}
      </div>
    )
  }

  if (!summary) {
    return (
      <div className="message">
        Loading crime intelligence data...
      </div>
    )
  }

  return (
    <div className="dashboard">
      <header className="header">
        <div>
          <p className="eyebrow">
            MAHARASHTRA · 2025
          </p>

          <h1>AI Crime Intelligence</h1>

          <p>
            Crime analysis and area risk overview
          </p>
        </div>

        <div className="status">
          <span className="status-dot"></span>

          {user.email}

          <button
            className="header-logout"
            onClick={logout}
          >
            Sign out
          </button>
        </div>
      </header>

      <main>
        {user?.role === 'admin' && (
          <section className="panel admin-panel">
            <p className="eyebrow">
              ADMIN PANEL
            </p>

            <h2>Upload Crime Data</h2>

            <p>
              CSV columns: city, crime_type, year,
              month, cases, risk_level.
            </p>

            <form
              className="upload-form"
              onSubmit={uploadData}
            >
              <input
                type="file"
                accept=".csv,text/csv"
                onChange={(event) =>
                  setUploadFile(
                    event.target.files[0]
                  )
                }
              />

              <button
                className="download-button"
                type="submit"
              >
                Import CSV
              </button>
            </form>

            {adminMessage && (
              <p className="form-error">
                {adminMessage}
              </p>
            )}
          </section>
        )}

        <section className="stats-grid">
          <div className="stat-card">
            <span>Total Reported Cases</span>

            <h2>
              {summary.total_cases.toLocaleString()}
            </h2>

            <p>
              Across all monitored cities
            </p>
          </div>

          <div className="stat-card">
            <span>Recent Cases</span>

            <h2>
              {summary.recent_cases.toLocaleString()}
            </h2>

            <p>
              Recorded in March 2025
            </p>
          </div>

          <div className="stat-card">
            <span>High-Risk Areas</span>

            <h2>
              {summary.high_risk_areas}
            </h2>

            <p>
              Locations requiring attention
            </p>
          </div>

          <div className="stat-card">
            <span>Most Common Crime</span>

            <h2>
              {summary.most_common_crime}
            </h2>

            <p>
              Based on total reported cases
            </p>
          </div>
        </section>

        <section className="content-grid">
          <div className="panel">
            <p className="eyebrow">
              MONTHLY OVERVIEW
            </p>

            <h2>Crime Trends</h2>

            <div className="trend-list">
              {trends.map((item) => (
                <div
                  className="trend-row"
                  key={item.month}
                >
                  <span>{item.month}</span>

                  <div className="bar-track">
                    <div
                      className="bar"
                      style={{
                        width: `${
                          (item.cases /
                            trendMaximum) *
                          100
                        }%`,
                      }}
                    ></div>
                  </div>

                  <strong>
                    {item.cases}
                  </strong>
                </div>
              ))}
            </div>
          </div>

          <div className="panel">
            <p className="eyebrow">
              CASE DISTRIBUTION
            </p>

            <h2>Crime Categories</h2>

            <div className="category-list">
              {categories.map((item) => (
                <div
                  className="category-row"
                  key={item.crime_type}
                >
                  <span>
                    {item.crime_type}
                  </span>

                  <strong>
                    {item.cases}
                  </strong>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* HOTSPOT RANKING */}
        <section className="panel hotspot-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">
                LOCATION INTELLIGENCE
              </p>

              <h2>Crime Hotspots</h2>
            </div>

            <span className="record-count">
              Ranked by reported cases
            </span>
          </div>

          <div className="hotspot-list">
            {hotspots.map((hotspot, index) => (
              <div
                className="hotspot-row"
                key={hotspot.city}
              >
                <span className="hotspot-rank">
                  {String(index + 1).padStart(
                    2,
                    '0'
                  )}
                </span>

                <strong>
                  {hotspot.city}
                </strong>

                <div className="hotspot-bar-track">
                  <div
                    className="hotspot-bar"
                    style={{
                      width: `${
                        (hotspot.cases /
                          hotspotMaximum) *
                        100
                      }%`,
                    }}
                  ></div>
                </div>

                <span>
                  {hotspot.cases} cases
                </span>

                <span
                  className={`risk ${hotspot.risk_level.toLowerCase()}`}
                >
                  {hotspot.risk_level}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* CRIME HOTSPOT MAP */}
        <section className="panel hotspot-map-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">
                GEOGRAPHIC INTELLIGENCE
              </p>

              <h2>Crime Hotspot Map</h2>
            </div>

            <span className="record-count">
              Approximate city-level locations
            </span>
          </div>

          <div className="map-legend">
            <span className="legend-item">
              <span className="legend-dot high"></span>
              High Risk
            </span>

            <span className="legend-item">
              <span className="legend-dot medium"></span>
              Medium Risk
            </span>

            <span className="legend-item">
              <span className="legend-dot low"></span>
              Low Risk
            </span>

            <span className="legend-note">
              Circle size represents reported cases
            </span>
          </div>

          <div className="hotspot-map">
            <MapContainer
              center={[19.7515, 75.7139]}
              zoom={6}
              scrollWheelZoom={false}
              style={{
                height: '520px',
                width: '100%',
              }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              {mappedHotspots.map((hotspot) => {
                const intensity =
                  hotspot.cases /
                  hotspotMaximum

                const radius = Math.max(
                  8,
                  Math.min(
                    30,
                    8 + intensity * 22
                  )
                )

                const riskColor =
                  getRiskColor(
                    hotspot.risk_level
                  )

                return (
                  <CircleMarker
                    key={hotspot.city}
                    center={hotspot.coordinates}
                    radius={radius}
                    pathOptions={{
                      color: riskColor,
                      fillColor: riskColor,
                      fillOpacity: 0.65,
                      weight: 2,
                    }}
                  >
                    <Popup>
                      <div className="map-popup">
                        <strong>
                          {hotspot.city}
                        </strong>

                        <div>
                          Reported cases:{' '}
                          {hotspot.cases.toLocaleString()}
                        </div>

                        <div>
                          Risk level:{' '}
                          <strong>
                            {hotspot.risk_level}
                          </strong>
                        </div>

                        <small>
                          Approximate city-level
                          location
                        </small>
                      </div>
                    </Popup>
                  </CircleMarker>
                )
              })}
            </MapContainer>
          </div>

          {mappedHotspots.length === 0 &&
            hotspots.length > 0 && (
              <p className="map-warning">
                No matching city coordinates are
                available for the current hotspot
                data. The ranked hotspot list above
                is still available.
              </p>
            )}

          <p className="map-disclaimer">
            Map markers represent approximate
            city-level locations for visualization.
            They do not represent exact incident
            locations.
          </p>
        </section>

        <section className="insights-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">
                DATA-DRIVEN ANALYSIS
              </p>

              <h2>AI Intelligence Brief</h2>
            </div>

            <span className="insight-badge">
              LIVE INSIGHTS
            </span>
          </div>

          <div className="insights-grid">
            {insights.map((insight) => (
              <article
                className="insight-card"
                key={insight.title}
              >
                <span className="insight-icon">
                  ✦
                </span>

                <h3>{insight.title}</h3>

                <p>{insight.message}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="panel records-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">
                LATEST DATA
              </p>

              <h2>Crime Records</h2>
            </div>

            <div className="table-controls">
              <select
                value={selectedCity}
                onChange={(event) =>
                  setSelectedCity(
                    event.target.value
                  )
                }
              >
                {cities.map((city) => (
                  <option
                    key={city}
                    value={city}
                  >
                    {city}
                  </option>
                ))}
              </select>

              <span className="record-count">
                {displayedCrimes.length} records
              </span>

              <button
                className="download-button"
                onClick={downloadReport}
              >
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
                {displayedCrimes.map(
                  (crime, index) => (
                    <tr
                      key={`${crime.city}-${crime.crime_type}-${index}`}
                    >
                      <td>{crime.city}</td>

                      <td>
                        {crime.crime_type}
                      </td>

                      <td>{crime.month}</td>

                      <td>{crime.cases}</td>

                      <td>
                        <span
                          className={`risk ${crime.risk_level.toLowerCase()}`}
                        >
                          {crime.risk_level}
                        </span>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel chatbot-panel">
          <div>
            <p className="eyebrow">
              AI ASSISTANT
            </p>

            <h2>Ask the Dashboard</h2>
          </div>

          <div
            className="chat-messages"
            aria-live="polite"
          >
            {chatMessages.map(
              (chat, index) => (
                <p
                  className={`chat-message ${chat.role}`}
                  key={`${chat.role}-${index}`}
                >
                  {chat.text}
                </p>
              )
            )}
          </div>

          <form
            className="chat-form"
            onSubmit={sendChat}
          >
            <input
              value={chatInput}
              onChange={(event) =>
                setChatInput(
                  event.target.value
                )
              }
              placeholder="Ask about the crime data..."
              maxLength="1000"
            />

            <button
              className="download-button"
              type="submit"
              disabled={chatLoading}
            >
              {chatLoading
                ? 'Thinking...'
                : 'Ask AI'}
            </button>
          </form>
        </section>
      </main>
    </div>
  )
}

export default App