import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// A soft transparent shadow gives the product a sense of scale on any background.
function makeShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  gradient.addColorStop(0, 'rgba(17, 25, 43, 0.42)')
  gradient.addColorStop(0.45, 'rgba(17, 25, 43, 0.24)')
  gradient.addColorStop(1, 'rgba(17, 25, 43, 0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false,
  })
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(), material)
  shadow.rotation.x = -Math.PI / 2
  return shadow
}

export function addStudio(scene, renderer) {
  const light = new THREE.DirectionalLight(0xfff9ee, 2.15)
  light.position.set(3, 6, 4)
  scene.add(light, new THREE.AmbientLight(0xffffff, 0.54))

  // Generate soft indoor reflections locally, especially visible on metal.
  const room = new RoomEnvironment()
  const generator = new THREE.PMREMGenerator(renderer)
  const environment = generator.fromScene(room, 0.03)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.66
  generator.dispose()
  room.dispose()

  const shadow = makeShadow()
  const grid = new THREE.GridHelper(20, 40, 0x7a899e, 0x91a0b8)
  grid.material.transparent = true
  grid.material.opacity = 0.35
  grid.visible = false
  scene.add(shadow, grid)
  return { grid, shadow, environment }
}
