import { useEffect, useRef, useState } from 'react'
import { ChevronRight, X } from 'lucide-react'
import { getViews } from './api'

export default function SavedViews({ close, open }) {
  const dialog = useRef(null)
  const [views, setViews] = useState([])
  const [message, setMessage] = useState('Loading saved views…')
  useEffect(() => {
    dialog.current.showModal()
    getViews().then(data => {
      setViews(data)
      setMessage(data.length ? '' : 'Choose Save view to keep your first setup here.')
    }).catch(error => setMessage(error.message))
  }, [])

  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="saved-title">
      <div className="panel-heading">
        <h2 id="saved-title">Saved views</h2>
        <button onClick={close} aria-label="Close"><X size={20} /></button>
      </div>
      {message && <p>{message}</p>}
      {views.map(view => (
        <button key={view._id} className="saved-row" onClick={() => open(view)}>
          <span className="sample" style={{ background: view.background }} />
          <span>
            <strong>{view.name}</strong>
            <small>{new Date(view.timestamp).toLocaleString()} · {view.wireframe ? 'Wireframe' : view.finish}</small>
          </span>
          <ChevronRight size={18} />
        </button>
      ))}
    </dialog>
  )
}
