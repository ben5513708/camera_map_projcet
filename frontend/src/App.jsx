import { useEffect, useState } from 'react'
import CameraMap from './components/CameraMap'
import { fetchCameras } from './api/cameras'
import './App.css'

function App() {
  const [cameras, setCameras] = useState([])
  const [bounds, setBounds] = useState(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!bounds) {
      return
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true)
        setError('')
        const data = await fetchCameras({ bounds, search })
        setCameras(data)
      } catch (err) {
        setError('無法取得監視器資料，請確認後端 API 是否已啟動。')
      } finally {
        setLoading(false)
      }
    }, 250)

    return () => clearTimeout(timer)
  }, [bounds, search])

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1>道路即時監視器地圖</h1>
          <p>拖曳或縮放地圖時，只載入目前視窗範圍內的監視器。</p>
        </div>

        <div className="toolbar">
          <label className="search-field">
            <span>篩選</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="輸入道路、國道或里程"
            />
          </label>
          <div className="status-panel">
            {loading ? '載入中' : `${cameras.length} 個點位`}
          </div>
        </div>
      </header>

      {error && <div className="error-banner">{error}</div>}

      <CameraMap cameras={cameras} onBoundsChange={setBounds} />
    </main>
  )
}

export default App
