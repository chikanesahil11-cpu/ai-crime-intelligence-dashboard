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
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [chatMessages, setChatMessages] = useState([
    { role: 'assistant', text: 'Ask me about the dashboard trends, crime categories, or city totals.' },
  ])

  useEffect(() => {
    async function loadDashboard() {
      try {
        const responses = await Promise.all([
          fetch(`${API_URL}/api/summary`), fetch(`${API_URL}/api/trends`), fetch(`${API_URL}/api/categories`),
          fetch(`${API_URL}/api/crimes`), fetch(`${API_URL}/api/insights`), fetch(`${API_URL}/api/hotspots`),
        ])
        if (responses.some((response) => !response.ok)) throw new Error('Could not load dashboard data.')
        const [summaryData, trendsData, categoriesData, crimesData, insightsData, hotspotsData] = await Promise.all(responses.map((response) => response.json()))
        setSummary(summaryData); setTrends(trendsData); setCategories(categoriesData); setCrimes(crimesData); setInsights(insightsData); setHotspots(hotspotsData)
      } catch (err) { setError(err.message) }
    }
    loadDashboard()
  }, [])

  const cities = ['All Cities', ...new Set(crimes.map((crime) => crime.city))]
  const displayedCrimes = selectedCity === 'All Cities' ? crimes : crimes.filter((crime) => crime.city === selectedCity)
  const trendMaximum = Math.max(...trends.map((item) => item.cases), 1)

  const downloadReport = () => {
    const headers = ['City', 'Crime Type', 'Year', 'Month', 'Cases', 'Risk Level']
    const rows = displayedCrimes.map((crime) => [crime.city, crime.crime_type, crime.year, crime.month, crime.cases, crime.risk_level])
    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n')
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }))
    const link = document.createElement('a')
    link.href = url; link.download = `crime-report-${selectedCity.toLowerCase().replaceAll(' ', '-')}.csv`; link.click(); URL.revokeObjectURL(url)
  }

  const sendChat = async (event) => {
    event.preventDefault()
    const message = chatInput.trim()
    if (!message || chatLoading) return

    setChatMessages((current) => [...current, { role: 'user', text: message }])
    setChatInput('')
    setChatLoading(true)
    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'The AI assistant could not answer right now.')
      setChatMessages((current) => [...current, { role: 'assistant', text: data.reply }])
    } catch (chatError) {
      setChatMessages((current) => [...current, { role: 'assistant', text: chatError.message }])
    } finally {
      setChatLoading(false)
    }
  }

  if (error) return <div className="message">{error}</div>
  if (!summary) return <div className="message">Loading crime intelligence data...</div>

  return <div className="dashboard">
    <header className="header"><div><p className="eyebrow">MAHARASHTRA · 2025</p><h1>AI Crime Intelligence</h1><p>Crime analysis and area risk overview</p></div><div className="status"><span className="status-dot"></span>System Online</div></header>
    <main>
      <aside className="data-notice"><strong>Demonstration data:</strong> This dashboard uses sample CSV records for portfolio purposes and does not represent official crime statistics.</aside>
      <section className="stats-grid">
        <div className="stat-card"><span>Total Reported Cases</span><h2>{summary.total_cases.toLocaleString()}</h2><p>Across all monitored cities</p></div>
        <div className="stat-card"><span>Recent Cases</span><h2>{summary.recent_cases.toLocaleString()}</h2><p>Recorded in March 2025</p></div>
        <div className="stat-card"><span>High-Risk Areas</span><h2>{summary.high_risk_areas}</h2><p>Locations requiring attention</p></div>
        <div className="stat-card"><span>Most Common Crime</span><h2>{summary.most_common_crime}</h2><p>Based on total reported cases</p></div>
      </section>
      <section className="content-grid"><div className="panel"><p className="eyebrow">MONTHLY OVERVIEW</p><h2>Crime Trends</h2><div className="trend-list">{trends.map((item) => <div className="trend-row" key={item.month}><span>{item.month}</span><div className="bar-track"><div className="bar" style={{ width: `${(item.cases / trendMaximum) * 100}%` }}></div></div><strong>{item.cases}</strong></div>)}</div></div>
      <div className="panel"><p className="eyebrow">CASE DISTRIBUTION</p><h2>Crime Categories</h2><div className="category-list">{categories.map((item) => <div className="category-row" key={item.crime_type}><span>{item.crime_type}</span><strong>{item.cases}</strong></div>)}</div></div></section>
      <section className="panel hotspot-panel"><div className="panel-heading"><div><p className="eyebrow">LOCATION INTELLIGENCE</p><h2>Crime Hotspots</h2></div><span className="record-count">Ranked by reported cases</span></div><div className="hotspot-list">{hotspots.map((hotspot, index) => <div className="hotspot-row" key={hotspot.city}><span className="hotspot-rank">{String(index + 1).padStart(2, '0')}</span><strong>{hotspot.city}</strong><div className="hotspot-bar-track"><div className="hotspot-bar" style={{ width: `${(hotspot.cases / hotspots[0].cases) * 100}%` }}></div></div><span>{hotspot.cases} cases</span><span className={`risk ${hotspot.risk_level.toLowerCase()}`}>{hotspot.risk_level}</span></div>)}</div></section>
      <section className="insights-section"><div className="section-heading"><div><p className="eyebrow">DATA-DRIVEN ANALYSIS</p><h2>AI Intelligence Brief</h2></div><span className="insight-badge">LIVE INSIGHTS</span></div><div className="insights-grid">{insights.map((insight) => <article className="insight-card" key={insight.title}><span className="insight-icon">✦</span><h3>{insight.title}</h3><p>{insight.message}</p></article>)}</div></section>
      <section className="panel records-panel"><div className="panel-heading"><div><p className="eyebrow">LATEST DATA</p><h2>Crime Records</h2></div><div className="table-controls"><select value={selectedCity} onChange={(event) => setSelectedCity(event.target.value)}>{cities.map((city) => <option key={city} value={city}>{city}</option>)}</select><span className="record-count">{displayedCrimes.length} records</span><button className="download-button" onClick={downloadReport}>Download Report</button></div></div><div className="table-wrap"><table><thead><tr><th>City</th><th>Crime Type</th><th>Month</th><th>Cases</th><th>Risk</th></tr></thead><tbody>{displayedCrimes.map((crime, index) => <tr key={`${crime.city}-${crime.crime_type}-${index}`}><td>{crime.city}</td><td>{crime.crime_type}</td><td>{crime.month}</td><td>{crime.cases}</td><td><span className={`risk ${crime.risk_level.toLowerCase()}`}>{crime.risk_level}</span></td></tr>)}</tbody></table></div></section>
      <section className="panel chatbot-panel">
        <div><p className="eyebrow">AI ASSISTANT</p><h2>Ask the Dashboard</h2></div>
        <div className="chat-messages" aria-live="polite">
          {chatMessages.map((chat, index) => <p className={`chat-message ${chat.role}`} key={`${chat.role}-${index}`}>{chat.text}</p>)}
        </div>
        <form className="chat-form" onSubmit={sendChat}>
          <input value={chatInput} onChange={(event) => setChatInput(event.target.value)} placeholder="Ask about the sample crime data..." maxLength="1000" />
          <button className="download-button" type="submit" disabled={chatLoading}>{chatLoading ? 'Thinking...' : 'Ask AI'}</button>
        </form>
      </section>
    </main>
  </div>
}

export default App
