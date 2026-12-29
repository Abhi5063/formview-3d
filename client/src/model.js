import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export async function loadModel(url) {
  const { scene } = await new GLTFLoader().loadAsync(url)
  const box = new THREE.Box3().setFromObject(scene)
  const size = box.getSize(new THREE.Vector3())
  const width = Math.max(size.x, size.y, size.z)
  if (!width || !Number.isFinite(width)) {
    disposeObject(scene)
    throw new Error('The model has no visible geometry.')
  }

  // Center at the origin and scale the longest side to four scene units.
  scene.position.sub(box.getCenter(new THREE.Vector3()))
  const group = new THREE.Group()
  group.add(scene)
  group.scale.setScalar(4 / width)
  size.multiplyScalar(4 / width)

  let triangles = 0
  const materials = new Set()
  scene.traverse(child => {
    if (!child.isMesh) return
    const geometry = child.geometry
    triangles += (geometry.index || geometry.attributes.position).count / 3
    for (const material of [child.material].flat()) materials.add(material)
  })

  if (!triangles) {
    disposeObject(group)
    throw new Error('No mesh found.')
  }

  // Keep a copy of the original values so switching finishes is reversible.
  for (const material of materials) {
    material.userData.original = {
      metalness: material.metalness, roughness: material.roughness,
    }
  }

  return { group, size, materials, triangles: Math.round(triangles) }
}

export function applyFinish(model, { finish, wireframe }) {
  for (const material of model.materials) {
    material.wireframe = wireframe
    if (!material.isMeshStandardMaterial) continue
    const finishes = {
      Original: material.userData.original,
      Matte: { metalness: 0, roughness: 0.96 },
      Metal: { metalness: 0.95, roughness: 0.22 },
    }
    Object.assign(material, finishes[finish])
  }
}

export function disposeObject(object) {
  object.traverse(child => {
    child.geometry?.dispose()
    if (!child.material) return
    for (const material of [child.material].flat()) {
      for (const value of Object.values(material)) {
        if (value?.isTexture) value.dispose()
      }
      material.dispose()
    }
  })
}
