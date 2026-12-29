// A GLB starts with a 12-byte header and an 8-byte JSON chunk header.
export function checkModel(buffer, extension) {
  if (!['.glb', '.gltf'].includes(extension)) return 'Choose a GLB or glTF file.'
  try {
    let json = buffer
    if (extension === '.glb') {
      if (buffer.toString('ascii', 0, 4) !== 'glTF' || buffer.readUInt32LE(4) !== 2 ||
          buffer.readUInt32LE(8) !== buffer.length || buffer.toString('ascii', 16, 20) !== 'JSON') {
        return 'Invalid GLB header.'
      }
      const length = buffer.readUInt32LE(12)
      if (length > buffer.length - 20) return 'Invalid GLB chunk length.'
      json = buffer.subarray(20, 20 + length)
    }

    const model = JSON.parse(json.toString('utf8'))
    if (model.asset?.version !== '2.0' || !model.meshes?.some(mesh => mesh.primitives?.length)) {
      return 'Choose a glTF 2.0 model with a mesh.'
    }
    const resources = [...(model.buffers || []), ...(model.images || [])]
    if (resources.some(item => item.uri && !item.uri.startsWith('data:'))) {
      return 'External files are missing. Export one GLB or embed all glTF resources.'
    }
  } catch {
    return 'This file could not be read as a 3D model.'
  }
}

// Copy only known fields into MongoDB. A saved view can also include a camera pose.
export function readSettings(body = {}) {
  const {
    background, wireframe, autoRotate = false, grid = false, finish = 'Original',
    name = 'Retro Camera.glb', url = '/camera.glb', camera = null,
  } = body
  if (typeof background !== 'string' || !/^#[0-9a-f]{6}$/i.test(background)) return
  if (![wireframe, autoRotate, grid].every(value => typeof value === 'boolean')) return
  if (!['Original', 'Matte', 'Metal'].includes(finish)) return
  if (typeof name !== 'string' || !name.trim() || name.length > 255) return
  if (typeof url !== 'string' || !/^\/(camera\.glb|uploads\/[a-f0-9-]{36}\.gl(b|tf))$/.test(url)) return
  if (camera !== null && (!Array.isArray(camera) || camera.length !== 6 || !camera.every(Number.isFinite))) return
  return { background, wireframe, autoRotate, grid, finish, name, url, camera }
}
