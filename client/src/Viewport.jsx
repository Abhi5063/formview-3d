import { useState } from 'react'
import { Expand, Hand, Minimize, Minus, Mouse, MousePointer2, Orbit, Plus, RotateCcw, Triangle } from 'lucide-react'

function Tool({ label, children, ...props }) {
  return <button title={label} aria-label={label} {...props}>{children}</button>
}

export default function Viewport({ canvas, viewer, color, model, loading, zoom, expanded, expand, backToSample }) {
  const [pan, setPan] = useState(false)
  const extension = model.name.split('.').pop().toUpperCase()
  const [r, g, b] = color.slice(1).match(/../g).map(hex => parseInt(hex, 16))
  const dark = (r * 0.3 + g * 0.59 + b * 0.11) < 145

  function mode(enabled) {
    setPan(enabled)
    viewer.current?.panMode(enabled)
  }

  return (
    <main className={dark ? 'dark' : ''} style={{ backgroundColor: color }}>
      <canvas ref={canvas} className={pan ? 'pan' : ''} aria-label="Interactive 3D product" />
      <div className="model-info">
        <div><h1>{model.name.replace(/\.[^.]+$/, '')}</h1><span>{extension}</span></div>
        <p><Triangle size={14} /> {model.triangles.toLocaleString('en-US')} triangles</p>
        {backToSample && <button disabled={loading} onClick={backToSample}>Load sample camera</button>}
      </div>
      <Tool label={expanded ? 'Exit fullscreen' : 'Fullscreen'} className="expand" onClick={expand}>
        {expanded ? <Minimize /> : <Expand />}
      </Tool>
      {loading && <div className="loading" role="status">Loading model…</div>}
      <div className="toolbar" role="group" aria-label="Camera controls">
        <Tool label="Rotate" aria-pressed={!pan} onClick={() => mode(false)}><Orbit /></Tool>
        <Tool label="Pan" aria-pressed={pan} onClick={() => mode(true)}><Hand /></Tool>
        <i />
        <Tool label="Zoom out" onClick={() => viewer.current?.zoom(0.84)}><Minus /></Tool>
        <Tool label="Reset zoom" className="zoom" onClick={() => viewer.current?.zoom()}>{zoom}%</Tool>
        <Tool label="Zoom in" onClick={() => viewer.current?.zoom(1 / 0.84)}><Plus /></Tool>
        <i />
        <Tool label="Reset camera" onClick={() => viewer.current?.reset()}><RotateCcw /></Tool>
      </div>
      <div className="tips">
        <span><MousePointer2 /> Drag to {pan ? 'pan' : 'rotate'}</span>
        <span><Mouse /> Scroll to zoom</span>
        <span><Hand /> Right-drag to pan</span>
      </div>
    </main>
  )
}
