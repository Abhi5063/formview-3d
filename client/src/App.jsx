import { useEffect, useRef, useState } from 'react'
import { History, Upload, X } from 'lucide-react'
import { saveView, uploadModel } from './api'
import { createViewer } from './viewer'
import Settings from './Settings'
import Viewport from './Viewport'
import SavedViews from './SavedViews'

const defaults = {
  background: '#E6F3E9', finish: 'Original', grid: false, autoRotate: false, wireframe: false,
}
const sample = { name: 'Retro Camera.glb', url: '/camera.glb', triangles: 0 }

export default function App() {
  const canvas = useRef(null)
  const viewer = useRef(null)
  const input = useRef(null)
  const [model, setModel] = useState(sample)
  const [settings, setSettings] = useState(defaults)
  const [zoom, setZoom] = useState(100)
  const [expanded, setExpanded] = useState(false)
  const [history, setHistory] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    try {
      viewer.current = createViewer(canvas.current, setZoom)
      open(sample)
    } catch {
      setNotice('WebGL 2 is unavailable. Enable graphics acceleration and reload.')
      setLoading(false)
      return
    }
    const escape = event => {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', escape)
    return () => {
      window.removeEventListener('keydown', escape)
      viewer.current.dispose()
    }
  }, [])

  useEffect(() => {
    viewer.current?.configure(settings)
  }, [settings, model])

  useEffect(() => {
    if (!notice || !viewer.current) return
    const timer = setTimeout(() => setNotice(''), 4500)
    return () => clearTimeout(timer)
  }, [notice])

  async function open(source) {
    setHistory(false)
    setNotice('')
    setLoading(true)
    try {
      const { url, name } = source instanceof File ? await uploadModel(source) : source
      const triangles = await viewer.current.open(url, source.camera)
      if (source.timestamp) {
        const { background, finish, grid, autoRotate, wireframe } = source
        setSettings({ background, finish, grid, autoRotate, wireframe })
      }
      setModel({ name, url, triangles })
    } catch (error) {
      setNotice(error.message)
    } finally {
      setLoading(false)
    }
  }

  async function save() {
    setSaving(true)
    try {
      await saveView({ ...settings, name: model.name, url: model.url, camera: viewer.current.pose() })
      setNotice('View saved')
    } catch (error) {
      setNotice(error.message)
    } finally {
      setSaving(false)
    }
  }

  function reset() {
    setSettings(defaults)
    viewer.current?.reset()
  }

  return (
    <div className={expanded ? 'app expanded' : 'app'}>
      <header>
        <div className="brand"><img width="33" src="/logo.svg" alt="" />Formview</div>
        <span className="subtitle">3D Product Viewer</span>
        <button className="history" aria-label="Saved views" disabled={loading || !viewer.current} onClick={() => setHistory(true)}>
          <History size={18} /><span>Saved views</span>
        </button>
        <input type="file" ref={input} hidden accept=".glb,.gltf" onChange={event => {
          const file = event.target.files[0]
          if (file) open(file)
          event.target.value = ''
        }} />
        <button className="primary" disabled={loading || !viewer.current} onClick={() => input.current.click()}>
          <Upload size={18} /> Upload model
        </button>
      </header>
      <Viewport canvas={canvas} viewer={viewer} color={settings.background} model={model}
        backToSample={model.url !== sample.url ? () => open(sample) : null}
        loading={loading} zoom={zoom} expanded={expanded} expand={() => setExpanded(!expanded)} />
      <Settings settings={settings} update={patch => setSettings({ ...settings, ...patch })}
        reset={reset} save={save} busy={loading || !model.triangles} saving={saving} />
      {history && <SavedViews close={() => setHistory(false)} open={open} />}
      {notice && <div className="toast" role="status">{notice}
        <button onClick={() => setNotice('')} aria-label="Dismiss"><X size={16} /></button>
      </div>}
    </div>
  )
}
