import { Check, ChevronDown, Grid2x2, Orbit, RotateCcw, Save, SlidersHorizontal, Box } from 'lucide-react'
import { useState } from 'react'

const colors = ['#E6F3E9', '#FFFFFF', '#232D2A', '#F7F1D5', '#ABE2B8', '#FCE3D5', '#F2E0EA']
const switches = [
  ['wireframe', 'Wireframe', Box],
  ['autoRotate', 'Auto-rotate', Orbit],
  ['grid', 'Show grid', Grid2x2],
]

function Background({ color, change }) {
  const [draft, setDraft] = useState(null)

  function edit(value) {
    setDraft(value)
    const hex = value.replace(/^#/, '')
    if (/^[a-f0-9]{6}$/i.test(hex)) change('#' + hex.toUpperCase())
  }

  return (
    <section>
      <h3>Background</h3>
      <div className="color-field">
        <label style={{ background: color }}>
          <input type="color" value={color} aria-label="Pick background color"
            onChange={event => change(event.target.value.toUpperCase())} />
          <ChevronDown size={16} />
        </label>
        <input value={draft ?? color} maxLength={7} aria-label="Background hex code"
          onFocus={event => event.target.select()} onChange={event => edit(event.target.value)}
          onBlur={() => setDraft(null)} onKeyDown={event => {
            if (event.key === 'Enter') event.target.blur()
          }} />
      </div>
      <div className="swatches">
        {colors.map(hex => (
          <button key={hex} aria-label={hex} aria-pressed={color === hex}
            style={{ background: hex }} onClick={() => change(hex)}>
            {color === hex && <Check size={16} color={color === '#232D2A' ? 'white' : '#173323'} />}
          </button>
        ))}
      </div>
    </section>
  )
}

export default function Settings({ settings, update, reset, save, busy, saving }) {
  return (
    <aside>
      <div className="panel-heading">
        <h2><SlidersHorizontal size={19} /> Viewer settings</h2>
        <button className="reset" onClick={reset}><RotateCcw size={14} /> Reset</button>
      </div>
      <Background color={settings.background} change={background => update({ background })} />
      <section>
        <h3>Material</h3>
        <div className="finishes">
          {['Original', 'Matte', 'Metal'].map(finish => (
            <button key={finish} aria-pressed={settings.finish === finish}
              onClick={() => update({ finish })}>
              <span className={'sphere ' + finish} />
              {finish}
            </button>
          ))}
        </div>
      </section>
      <section className="display">
        <h3>Display</h3>
        {switches.map(([key, label, Icon]) => (
          <button key={key} role="switch" aria-checked={settings[key]}
            onClick={() => update({ [key]: !settings[key] })}>
            <Icon size={18} /> {label} <span className="toggle" />
          </button>
        ))}
      </section>
      <button className="primary save" disabled={busy || saving} onClick={save}>
        <Save size={18} /> {saving ? 'Saving…' : 'Save view'}
      </button>
    </aside>
  )
}
