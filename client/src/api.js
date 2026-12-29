async function request(path, options) {
  const response = await fetch('/api/' + path, options).catch(() => {
    throw new Error('Could not reach the server. Try again.')
  })
  const data = await response.json().catch(() => null)
  if (!response.ok || !data) {
    throw new Error(data?.error || 'Could not reach the server. Try again.')
  }
  return data
}

export function uploadModel(file) {
  const body = new FormData()
  body.append('model', file)
  return request('models', { method: 'POST', body })
}

export function saveView(view) {
  return request('settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(view),
  })
}

export function getViews() {
  return request('settings')
}
