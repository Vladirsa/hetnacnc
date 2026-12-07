// Mesa de trabajo de las vistas 3D: la cama de la máquina con cuadrícula en mm, números en los
// bordes, regla de altura, el volumen de trabajo en líneas finas y los ejes X (rojo), Y (verde) y
// Z (azul) en el origen, que es la esquina de enfrente a la izquierda, como en las impresoras 3D y
// las CNC. Todo se arma en coordenadas de máquina (X derecha, Y al fondo, Z arriba, mm) dentro de
// un grupo girado para three.js, que usa Y hacia arriba.
import * as THREE from "three"

import { cadaNumero, marcas, pasoRegla } from "./regla-mm"

export type Cama = { id: string; nombre: string; x: number; y: number; z: number }

// camas comunes; "auto" elige la más chica donde cabe la pieza
export const CAMAS: Cama[] = [
  { id: "180", nombre: "Impresora chica 180 × 180", x: 180, y: 180, z: 180 },
  { id: "220", nombre: "Impresora 220 × 220", x: 220, y: 220, z: 250 },
  { id: "256", nombre: "Impresora 256 × 256", x: 256, y: 256, z: 256 },
  { id: "350", nombre: "Impresora grande 350 × 350", x: 350, y: 350, z: 400 },
  { id: "laser", nombre: "Láser 600 × 400", x: 600, y: 400, z: 50 },
  { id: "cnc", nombre: "CNC 1220 × 2440", x: 1220, y: 2440, z: 150 },
]

export function cabe(cama: Cama, d: { x: number; y: number; z: number }) {
  return d.x <= cama.x + 1e-6 && d.y <= cama.y + 1e-6 && d.z <= cama.z + 1e-6
}

// La cama más chica donde cabe la pieza (acostada como viene, o girada 90° en la cama); si no cabe
// en ninguna, la más grande
export function camaAuto(d: { x: number; y: number; z: number }): Cama {
  const girada = { x: d.y, y: d.x, z: d.z }
  return CAMAS.find((c) => cabe(c, d) || cabe(c, girada)) ?? CAMAS[CAMAS.length - 1]
}

const COLORES = {
  oscuro: { cama: 0x141c28, linea: 0x1f2a3a, fuerte: 0x33445c, borde: 0x4a5d78, volumen: 0x2a3648, numero: "#7D8DA6" },
  claro: { cama: 0xffffff, linea: 0xe6e2d9, fuerte: 0xcdc6b8, borde: 0xa89f8e, volumen: 0xd8d2c6, numero: "#7A756A" },
}

// Texto como sprite (siempre de frente a la cámara); `alto` en mm
function etiqueta(texto: string, alto: number, color: string): THREE.Sprite {
  const c = document.createElement("canvas")
  const px = 48
  const g = c.getContext("2d")!
  g.font = `600 ${px}px ui-monospace, monospace`
  c.width = Math.ceil(g.measureText(texto).width) + 8
  c.height = px + 12
  g.font = `600 ${px}px ui-monospace, monospace`
  g.fillStyle = color
  g.textAlign = "center"
  g.textBaseline = "middle"
  g.fillText(texto, c.width / 2, c.height / 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }))
  s.scale.set((alto * c.width) / c.height, alto, 1)
  return s
}

function segmentos(pares: number[], color: number, opacidad = 1): THREE.LineSegments {
  const geo = new THREE.BufferGeometry()
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pares, 3))
  return new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: opacidad < 1, opacity: opacidad }))
}

export type Mesa = { grupo: THREE.Group; tam: number; liberar: () => void }

export function crearMesa(cama: Cama, claro: boolean): Mesa {
  const col = claro ? COLORES.claro : COLORES.oscuro
  const { x: W, y: D, z: Z } = cama
  const maquina = new THREE.Group()
  maquina.rotation.x = -Math.PI / 2 // máquina Z arriba → three Y arriba

  // cama (un poco abajo de 0 para que la pieza no parpadee contra ella)
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: col.cama, side: THREE.DoubleSide }))
  placa.position.set(W / 2, D / 2, -0.4)
  maquina.add(placa)

  // cuadrícula: líneas finas cada paso/2 (o cada 10 mm) y fuertes donde va número
  const paso = pasoRegla(Math.max(W, D), 12)
  const fino = paso >= 20 ? paso / 2 : paso
  const z0 = -0.2
  const finas: number[] = []
  const fuertes: number[] = []
  const mx = marcas(W, fino)
  const my = marcas(D, fino)
  for (const v of mx) (Math.abs(v / paso - Math.round(v / paso)) < 1e-6 ? fuertes : finas).push(v, 0, z0, v, D, z0)
  for (const v of my) (Math.abs(v / paso - Math.round(v / paso)) < 1e-6 ? fuertes : finas).push(0, v, z0, W, v, z0)
  maquina.add(segmentos(finas, col.linea))
  maquina.add(segmentos(fuertes, col.fuerte))
  maquina.add(segmentos([0, 0, 0, W, 0, 0, W, 0, 0, W, D, 0, W, D, 0, 0, D, 0, 0, D, 0, 0, 0, 0], col.borde))

  // volumen de trabajo: aristas verticales y el marco de arriba, tenues
  const v = [
    ...[0, 0, W, 0, W, D, 0, D].flatMap((n, i, a) => (i % 2 ? [] : [a[i], a[i + 1], 0, a[i], a[i + 1], Z])),
    0, 0, Z, W, 0, Z, W, 0, Z, W, D, Z, W, D, Z, 0, D, Z, 0, D, Z, 0, 0, Z,
  ]
  maquina.add(segmentos(v, col.volumen, 0.3))

  // números en mm: frente (X) y lado izquierdo (Y), y regla de altura (Z) en la esquina del fondo
  const letra = Math.max(W, D) / 30
  const nx = marcas(W, paso)
  const ny = marcas(D, paso)
  const cada = cadaNumero(Math.max(nx.length, ny.length), 16)
  nx.forEach((n, i) => {
    if (i % cada) return
    const s = etiqueta(String(n), letra, col.numero)
    s.position.set(n, -letra * 1.1, 0)
    maquina.add(s)
  })
  ny.forEach((n, i) => {
    if (i % cada || n === 0) return
    const s = etiqueta(String(n), letra, col.numero)
    s.position.set(-letra * 1.8, n, 0)
    maquina.add(s)
  })
  const pz = pasoRegla(Z, 10)
  const nz = marcas(Z, pz)
  const tics: number[] = []
  nz.forEach((n, i) => {
    tics.push(0, D, n, -letra * 0.6, D, n)
    if (n === 0 || i % cadaNumero(nz.length, 10)) return
    const s = etiqueta(String(n), letra * 0.9, col.numero)
    s.position.set(-letra * 1.9, D, n)
    maquina.add(s)
  })
  tics.push(0, D, 0, 0, D, Z)
  maquina.add(segmentos(tics, col.borde))

  // ejes en el origen
  const largo = Math.max(W, D) * 0.14
  const ejes: [THREE.Vector3, number, string][] = [
    [new THREE.Vector3(1, 0, 0), 0xe5484d, "X"],
    [new THREE.Vector3(0, 1, 0), 0x30a46c, "Y"],
    [new THREE.Vector3(0, 0, 1), 0x3e8ef7, "Z"],
  ]
  for (const [dir, color, nombre] of ejes) {
    const flecha = new THREE.ArrowHelper(dir, new THREE.Vector3(0, 0, 0), largo, color, largo * 0.22, largo * 0.11)
    maquina.add(flecha)
    const s = etiqueta(nombre, letra * 1.3, "#" + color.toString(16).padStart(6, "0"))
    s.position.copy(dir.clone().multiplyScalar(largo * 1.18))
    maquina.add(s)
  }

  const grupo = new THREE.Group()
  grupo.add(maquina)
  return {
    grupo,
    tam: Math.hypot(W, D),
    liberar: () =>
      grupo.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : []
        for (const mat of mats) {
          ;(mat as THREE.SpriteMaterial).map?.dispose()
          mat.dispose()
        }
      }),
  }
}

export type Caja3 = { x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }

export function medir(tris: ArrayLike<number>): Caja3 {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let i = 0; i + 2 < tris.length; i += 3) {
    const x = tris[i], y = tris[i + 1], z = tris[i + 2]
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
    if (z < z0) z0 = z
    if (z > z1) z1 = z
  }
  return { x0, y0, z0, x1, y1, z1 }
}

export const medidasDe = (c: Caja3) => ({ x: c.x1 - c.x0, y: c.y1 - c.y0, z: c.z1 - c.z0 })

// Mueve la malla (triángulos en mm, Z arriba) para que quede centrada en la cama y apoyada en Z = 0
export function ponerEnCama(tris: ArrayLike<number>, cama: Cama, c: Caja3 = medir(tris)): Float32Array {
  const dx = cama.x / 2 - (c.x0 + c.x1) / 2
  const dy = cama.y / 2 - (c.y0 + c.y1) / 2
  const out = new Float32Array(tris.length)
  for (let i = 0; i + 2 < tris.length; i += 3) {
    out[i] = tris[i] + dx
    out[i + 1] = tris[i + 1] + dy
    out[i + 2] = tris[i + 2] - c.z0
  }
  return out
}
