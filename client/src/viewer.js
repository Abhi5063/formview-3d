import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { applyFinish, disposeObject, loadModel } from './model'
import { addStudio } from './studio'

export function createViewer(canvas, onZoom) {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.05, 100)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.NeutralToneMapping

  const { grid, shadow, environment } = addStudio(scene, renderer)
  const controls = new OrbitControls(camera, canvas)
  controls.autoRotateSpeed = 2.5
  controls.zoomSpeed = 0.8
  let model
  let distance = 12
  let disposed = false

  function render() {
    renderer.render(scene, camera)
    onZoom(Math.round(100 * distance / controls.getDistance()))
  }

  function reset() {
    controls.target.set(0, 0, 0)
    camera.position.set(-0.56, 0.33, 1).setLength(distance)
    controls.update()
    render()
  }

  function resize() {
    const { clientWidth, clientHeight } = canvas
    if (!clientWidth || !clientHeight) return
    // Leave space at the bottom for the toolbar.
    camera.setViewOffset(clientWidth, clientHeight, 0, clientHeight * 0.047, clientWidth, clientHeight)
    renderer.setSize(clientWidth, clientHeight, false)
    const previous = distance
    distance = Math.max(12.4, 10.8 / camera.aspect)
    controls.minDistance = distance / 3
    controls.maxDistance = distance * 3
    camera.position.sub(controls.target).multiplyScalar(distance / previous).add(controls.target)
    render()
  }

  const observer = new ResizeObserver(resize)
  reset()
  resize()
  observer.observe(canvas)
  controls.addEventListener('change', render)

  async function open(url, pose) {
    const next = await loadModel(url).catch(() => {
      throw new Error('Could not load this model. Check that it contains a supported 3D mesh.')
    })
    if (disposed) return disposeObject(next.group)
    if (model) {
      scene.remove(model.group)
      disposeObject(model.group)
    }
    model = next
    scene.add(model.group)
    const { x, y, z } = model.size
    grid.position.y = shadow.position.y = -y / 2
    shadow.scale.set(x * 1.7, Math.max(2, z * 1.65), 1)
    controls.autoRotate = false
    if (pose) {
      camera.position.fromArray(pose)
      controls.target.fromArray(pose, 3)
      controls.update()
    } else {
      reset()
    }
    return model.triangles
  }

  function configure(settings) {
    if (model) applyFinish(model, settings)
    grid.visible = settings.grid
    shadow.visible = !settings.wireframe
    controls.autoRotate = settings.autoRotate
    const timer = new THREE.Timer()
    renderer.setAnimationLoop(settings.autoRotate ? time => {
      timer.update(time)
      controls.update(timer.getDelta())
    } : null)
    render()
  }

  function zoom(factor) {
    const offset = camera.position.clone().sub(controls.target)
    offset.setLength(factor ? offset.length() / factor : distance)
    camera.position.copy(controls.target).add(offset)
    controls.update()
  }

  return {
    open, configure, reset, zoom,
    pose: () => [...camera.position.toArray(), ...controls.target.toArray()],
    panMode(enabled) {
      controls.mouseButtons.LEFT = enabled ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE
      controls.touches.ONE = enabled ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE
    },
    dispose() {
      disposed = true
      observer.disconnect()
      renderer.setAnimationLoop(null)
      controls.dispose()
      disposeObject(scene)
      environment.dispose()
      renderer.dispose()
    },
  }
}
