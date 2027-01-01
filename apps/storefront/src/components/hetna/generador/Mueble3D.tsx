"use client"

// Mueble armado en 3D, pieza por pieza, y editor tipo SketchUp.
//
// - Cada pieza es su contorno real extruido (espigas, mortajas, alivios) con su
//   propio color y aristas marcadas, para que las uniones se lean bien.
// - Explotar separa las piezas sobre su grosor: se ven las espigas salir de
//   las mortajas. Rayos X deja ver a través del mueble.
// - Tocar una pieza la selecciona (y guarda el punto tocado, para agregar
//   repisas o huecos ahí). Con una pieza seleccionada, arrastrar una de sus
//   caras la empuja o la jala; si es la cara grande, mueve el tablero completo.
//
// Ejes del mueble: X ancho, Y fondo (0 = frente), Z alto. three usa Y arriba:
// (x, y, z) del mueble → (x, z, -y).

import { type Apertura, type Aperturas, type PiezaQueAbre, aperturasDePiezas } from "@/lib/muebles/aperturas"
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import { alCambiarTema, pintarEscena } from "@/lib/hetna/tema-escena"
import { hexValido } from "@/lib/generador/accesorios"
import * as THREE from "three"
import { crearRendererSeguro } from "@/lib/hetna/webgl-seguro"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

import { ALCANCE_IMAN } from "@/lib/generador/imanes"
import { aMueble, type PiezaEnsamble } from "@/lib/generador/ensamble"

type Eje = 0 | 1 | 2
type Pt = [number, number, number]
export type PiezaVista = PiezaEnsamble & {
  indice: number
  color?: string // color del material (si no, uno por tipo de pieza)
  veta?: boolean
  // herrajes (opcional): barrenos de cara y de canto, en coordenadas de la pieza
  barrenos?: { u: number; v: number; d: number; prof: number; cara: 0 | 1 }[]
  cantos?: { u: number; v: number; du: number; dv: number; d: number; prof: number }[]
  ranuras?: { u0: number; v0: number; u1: number; v1: number; prof: number; cara: 0 | 1; decor?: boolean }[]
}
// cilindro de radio y alto 1 (se escala por barreno); materiales compartidos
const CILINDRO = new THREE.CylinderGeometry(1, 1, 1, 18)
// rebaje de diseño (shaker, estriado, uñero): sombra suave sobre la cara
const MAT_REBAJE = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
const MAT_BARRENO = new THREE.MeshBasicMaterial({ color: 0x15100a })
const CAJA = new THREE.BoxGeometry(1, 1, 1)
const MAT_CANTO = new THREE.MeshBasicMaterial({ color: 0x2f6fd6 })
const EJE_Y = new THREE.Vector3(0, 1, 0)
// punto del mueble en coordenadas de three
const enThree = (p: PiezaEnsamble, u: number, v: number, w: number) => {
  const q = aMueble(p, u, v, w)
  return new THREE.Vector3(q[0], q[2], -q[1])
}
function herrajes(p: PiezaVista): THREE.Object3D[] {
  const out: THREE.Object3D[] = []
  const e = p.grosor
  // dirección del grosor de la pieza en three
  const normal = enThree(p, 0, 0, 1).sub(enThree(p, 0, 0, 0)).normalize()
  for (const b of p.barrenos || []) {
    const c = enThree(p, b.u, b.v, b.cara === 1 ? e - b.prof / 2 + 0.2 : b.prof / 2 - 0.2)
    const m = new THREE.Mesh(CILINDRO, MAT_BARRENO)
    m.position.copy(c)
    m.scale.set(b.d / 2, b.prof + 0.4, b.d / 2)
    m.quaternion.setFromUnitVectors(EJE_Y, normal)
    out.push(m)
  }
  for (const rr of p.ranuras || []) {
    // canal: una caja oscura delgada en la cara de la pieza
    const w0 = rr.cara === 1 ? e - rr.prof : 0, w1 = rr.cara === 1 ? e + 0.2 : rr.prof
    const a = enThree(p, rr.u0, rr.v0, w0), b = enThree(p, rr.u1, rr.v1, w1)
    const m = new THREE.Mesh(CAJA, rr.decor ? MAT_REBAJE : MAT_BARRENO)
    m.position.copy(a.clone().add(b).multiplyScalar(0.5))
    m.scale.set(Math.max(0.5, Math.abs(b.x - a.x)), Math.max(0.5, Math.abs(b.y - a.y)), Math.max(0.5, Math.abs(b.z - a.z)))
    out.push(m)
  }
  for (const k of p.cantos || []) {
    const a = enThree(p, k.u, k.v, e / 2), z = enThree(p, k.u + k.du * k.prof, k.v + k.dv * k.prof, e / 2)
    const dir = z.clone().sub(a)
    const m = new THREE.Mesh(CILINDRO, MAT_CANTO)
    m.position.copy(a.clone().add(z).multiplyScalar(0.5))
    m.scale.set(k.d / 2, dir.length(), k.d / 2)
    m.quaternion.setFromUnitVectors(EJE_Y, dir.normalize())
    out.push(m)
  }
  return out
}
export type CajaVista = { lo: Pt; hi: Pt }
// patas y jaladeras (de catálogo): sólo se dibujan
export type AccesorioVista = { tipo: "pata"; x: number; y: number; z0: number; z1: number; d: number } | { tipo: "jaladera"; a: Pt; b: Pt; sale: Pt } | { tipo: "tubo"; a: Pt; b: Pt; d: number }
const FONDO_REALISTA = 0xece8e1 // pared clara y cálida de la vista realista
const MAT_METAL = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.7, roughness: 0.35 })
const MAT_PATA = new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.3, roughness: 0.6 })
function cilindroEntre(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
  const d = b.clone().sub(a)
  const m = new THREE.Mesh(CILINDRO, mat)
  m.position.copy(a.clone().add(b).multiplyScalar(0.5))
  m.scale.set(r, d.length(), r)
  m.quaternion.setFromUnitVectors(EJE_Y, d.normalize())
  return m
}

const COLOR: Record<string, number> = { lateral: 0xd6b48a, horizontal: 0xe8cfa6, frontal: 0xc7a175 }
const SELECCION = 0xff8a3d
const PEGADA = 0x1fa971 // quedó pegada, al ras o al centro
const TINTE_SELECCION = new THREE.Color(SELECCION)
export type ModoArrastre = "mover" | "inicio" | "fin"
/** Una pieza que se mueve con la mano (repisa, división): se toma de su orilla, que se pinta en naranja. */
export type PiezaTirable = {
  piezas: number[] // se mueven juntas
  eje: Eje
  borde: [Pt, Pt] // la orilla, en mm del mueble
  /** a cuánto queda de su lugar si se jala `delta` mm (con sus topes), y qué se lee mientras tanto */
  medir: (delta: number, fino: boolean) => { ds: number; texto: string }
  soltar: (ds: number) => void
}
/** Lugar de unas piezas en la pantalla, en px dentro del visor, y el tamaño del visor. */
export type RectPantalla = { x0: number; y0: number; x1: number; y1: number; ancho: number; alto: number }
export type ArrastreMueble = {
  dir: [number, number] // hacia dónde crece "s" del mueble, en la planta del cuarto
  empezar: (punto: Pt) => ModoArrastre | null // qué hace el arrastre según dónde se tomó (punto en el cuarto)
  medir: (modo: ModoArrastre, dsLibre: number, mmPorPx: number) => { ds: number; texto: string }
  soltar: (modo: ModoArrastre, ds: number) => void
}
const aThree = (p: Pt) => new THREE.Vector3(p[0], p[2], -p[1])
const deThree = (v: THREE.Vector3): Pt => [v.x, -v.z, v.y]

// cocina en habitación: cada tramo se fabrica derecho y aquí se gira a su lugar
export type ColocacionVista = { x0: number; x1: number; origen: number; giro: number; dx: number; dy: number }
export type AmbienteVista = { muros: { lo: Pt; hi: Pt; eje?: "x" | "y" }[]; vidrios: { lo: Pt; hi: Pt; eje?: "x" | "y" }[]; aparatos?: { tipo: string; lo: Pt; hi: Pt; frente?: "x-" | "x+" | "y-" | "y+"; color?: string }[] }
/** Cuánto aire se deja al encuadrar: más si la vista es más alta que ancha; menos si es una franja
 *  baja (el 3D arriba de un panel en celular) y lo que se ve es más ancho que alto, como una cocina. */
const margenVista = (w: number, h: number, tam?: THREE.Vector3) => (w < h ? 1.5 : h < 320 && w > h * 1.4 && tam && tam.x > tam.y * 1.4 ? 0.8 : 1.05)
const matrizTramo = (c: ColocacionVista) =>
  new THREE.Matrix4().makeTranslation(c.dx, 0, -c.dy).multiply(new THREE.Matrix4().makeRotationY(c.giro)).multiply(new THREE.Matrix4().makeTranslation(-c.origen, 0, 0))

// textura de veta de madera (procedural, una sola para todo): líneas onduladas claras y oscuras
let veta: THREE.CanvasTexture | null = null
function texturaVeta() {
  if (veta) return veta
  const c = document.createElement("canvas")
  c.width = 1024
  c.height = 256
  const g = c.getContext("2d")!
  g.fillStyle = "#e9e4dc"
  g.fillRect(0, 0, c.width, c.height)
  let semilla = 7
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647
  for (let k = 0; k < 70; k++) {
    const y0 = azar() * c.height
    const amp = 2 + azar() * 6
    const fase = azar() * 6.28
    const oscuro = 150 + Math.floor(azar() * 70)
    g.strokeStyle = `rgba(${oscuro - 40},${oscuro - 60},${oscuro - 80},${0.15 + azar() * 0.3})`
    g.lineWidth = 0.6 + azar() * 2.2
    g.beginPath()
    for (let x = 0; x <= c.width; x += 8) {
      const y = y0 + Math.sin(x / 90 + fase) * amp + Math.sin(x / 23 + fase * 2) * amp * 0.25
      if (x === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
  }
  veta = new THREE.CanvasTexture(c)
  veta.wrapS = veta.wrapT = THREE.RepeatWrapping
  veta.colorSpace = THREE.SRGBColorSpace
  veta.anisotropy = 4
  return veta
}

// letrero de una cota (siempre de frente a la cámara)
function letrero(texto: string, alto: number) {
  const c = document.createElement("canvas")
  const g = c.getContext("2d")!
  const fs = 44
  g.font = `600 ${fs}px system-ui, sans-serif`
  const w = Math.ceil(g.measureText(texto).width) + 28
  c.width = w
  c.height = fs + 22
  g.font = `600 ${fs}px system-ui, sans-serif`
  g.fillStyle = "rgba(11,15,21,0.85)"
  g.beginPath()
  g.roundRect(0, 0, c.width, c.height, 12)
  g.fill()
  g.fillStyle = "#ffffff"
  g.textBaseline = "middle"
  g.fillText(texto, 14, c.height / 2 + 2)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true }))
  sp.scale.set((alto * c.width) / c.height, alto, 1)
  sp.renderOrder = 10
  return sp
}

async function geometrias(piezas: PiezaVista[]) {
  const { extruir } = await import("@/lib/generador/extruir")
  return piezas.map((p) => {
    const r = extruir(
      { trazos: [{ pts: p.contorno, cerrado: true, capa: "c" }, ...p.huecos.map((h) => ({ pts: h, cerrado: true, capa: "c" }))], avisos: [], unidades: "mm" },
      { alto: p.grosor, base: 0, margenBase: 0, redondearBase: 0, espejo: false },
    )
    const t = r.malla.tris
    const pos = new Float32Array(t.length)
    for (let i = 0; i < t.length; i += 3) {
      const q = aMueble(p, t[i], t[i + 1], t[i + 2])
      pos[i] = q[0]
      pos[i + 1] = q[2]
      pos[i + 2] = -q[1]
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    g.computeVertexNormals()
    g.computeBoundingBox()
    // coordenadas de textura: proyección por cara, con la veta a lo largo del lado más largo de la pieza
    const bb = g.boundingBox!
    const ext = [bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z]
    const largo = ext.indexOf(Math.max(...ext))
    const nor = g.getAttribute("normal") as THREE.BufferAttribute
    const uv = new Float32Array((pos.length / 3) * 2)
    for (let v = 0; v < pos.length / 3; v++) {
      const n = [Math.abs(nor.getX(v)), Math.abs(nor.getY(v)), Math.abs(nor.getZ(v))]
      const cara = n.indexOf(Math.max(...n))
      const ejes = [0, 1, 2].filter((i) => i !== cara)
      const u = ejes.includes(largo) ? largo : ejes[ext[ejes[0]] >= ext[ejes[1]] ? 0 : 1]
      const w = ejes.find((i) => i !== u)!
      uv[v * 2] = pos[v * 3 + u] / 900
      uv[v * 2 + 1] = pos[v * 3 + w] / 260
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2))
    return g
  })
}

// vistas estándar, como en SketchUp (en three: y arriba, z al frente, x a la derecha)
export type VistaEstandar = "iso" | "arriba" | "frente" | "derecha" | "atras" | "izquierda" | "abajo"
const DIR_VISTA: Record<VistaEstandar, THREE.Vector3> = {
  iso: new THREE.Vector3(0.75, 0.55, 1),
  arriba: new THREE.Vector3(0, 1, 0.0001),
  frente: new THREE.Vector3(0, 0, 1),
  derecha: new THREE.Vector3(1, 0, 0),
  atras: new THREE.Vector3(0, 0, -1),
  izquierda: new THREE.Vector3(-1, 0, 0),
  abajo: new THREE.Vector3(0, -1, 0.0001),
}

// Listas vacías fijas: una lista nueva en cada dibujo ([] como valor por omisión) hacía que
// el efecto que arma las mallas (depende de sueltos y accesorios) se repitiera sin parar
const SIN_SUELTOS: CajaVista[] = []
const SIN_ACCESORIOS: AccesorioVista[] = []

/** Opciones de la captura grande (render). */
export type OpcionCaptura = { ancho: number }

/**
 * Pone puertas, cajones y sus jaladeras donde van con el mueble abierto un tanto `s.abierto`.
 * Cada objeto guarda su lugar de origen; al explotar el mueble no se abre (cada pieza va a lo suyo).
 */
function colocarAbiertas(s: { abierto: number; mallas: THREE.Mesh[]; extras: THREE.Group }, aperturas: Aperturas | undefined, explotado: boolean) {
  const t = explotado ? 0 : s.abierto
  const q = new THREE.Quaternion()
  const mover = (o: THREE.Object3D, a: Apertura | null | undefined, conOrigen: boolean) => {
    if (conOrigen && !o.userData.p0) {
      o.userData.p0 = o.position.clone()
      o.userData.q0 = o.quaternion.clone()
    }
    const p0: THREE.Vector3 = conOrigen ? o.userData.p0 : new THREE.Vector3(), q0: THREE.Quaternion | null = conOrigen ? o.userData.q0 : null
    if (!a || t === 0) {
      if (conOrigen) o.position.copy(p0)
      o.quaternion.copy(q0 || q.identity())
      return
    }
    // en un cuarto, el tramo del mueble está girado: el movimiento se lleva a su lugar con la misma matriz
    const M: THREE.Matrix4 | undefined = o.userData.M
    const cero = M ? new THREE.Vector3().applyMatrix4(M) : null
    const flecha = (v: THREE.Vector3) => (M && cero ? v.applyMatrix4(M).sub(cero) : v)
    if (a.tipo === "corre") {
      o.position.copy(p0).add(flecha(aThree(a.mover)).multiplyScalar(t))
      o.quaternion.copy(q0 || q.identity())
      return
    }
    const eje = flecha(aThree(a.eje)).normalize(), pivote = aThree(a.pivote)
    if (M) pivote.applyMatrix4(M)
    q.setFromAxisAngle(eje, a.angulo * t)
    o.position.copy(p0).sub(pivote).applyQuaternion(q).add(pivote)
    o.quaternion.copy(q)
    if (q0) o.quaternion.multiply(q0)
  }
  // las piezas viven en el origen; al explotar cada una trae su propio desplazamiento y no se abre
  for (const m of s.mallas) {
    const a = aperturas?.piezas[m.userData.indice]
    if (explotado || !a || t === 0) {
      if (m.userData.abierta) {
        m.quaternion.identity()
        if (!explotado) m.position.set(0, 0, 0)
        m.userData.abierta = false
      }
      continue
    }
    mover(m, a, false)
    m.userData.abierta = true
  }
  for (const o of s.extras.children) if (o.userData.accesorio !== undefined) mover(o, aperturas?.accesorios[o.userData.accesorio], true)
}

export default function Mueble3D({
  piezas,
  sueltos = SIN_SUELTOS,
  accesorios = SIN_ACCESORIOS,
  seleccion,
  explotar = 0,
  realista = false,
  abrir: abrirDeFuera,
  aperturas: aperturasDeFuera,
  sinAbrir = false,
  rayosX = false,
  cotas = true,
  editable = false,
  ajustar = 0,
  vista,
  colocacion,
  ambiente,
  punto,
  alSeleccionar,
  alDobleClic,
  arrastreMueble,
  tirable = null,
  alEmpujar,
  alJalar,
  cajaDe,
  resaltar,
  capturar,
  ubicar,
}: {
  piezas: PiezaVista[]
  sueltos?: CajaVista[] // tableros que no tocan al mueble (se muestran en rojo)
  accesorios?: AccesorioVista[]
  seleccion: number | null // índice de la pieza
  explotar?: number // 0 a 1
  realista?: boolean // vista para enseñar el mueble: piso, luz cálida y sin rejilla ni marcas de trabajo
  abrir?: number // 0 = cerrado, 1 = puertas y cajones abiertos (se anima)
  aperturas?: Aperturas // cómo se abre cada pieza y accesorio; sin `abrir` ni esto, el 3D las saca de las piezas y pone su propio botón «Abrir»
  sinAbrir?: boolean // no poner el botón propio de abrir
  rayosX?: boolean
  cotas?: boolean // líneas de medida del mueble y de la pieza seleccionada
  editable?: boolean
  ajustar?: number // cambiarlo vuelve a encuadrar la cámara
  vista?: { cual: VistaEstandar; n: number } // vista estándar (cambiar n la vuelve a poner)
  colocacion?: ColocacionVista[] // tramos girados a su lugar en la habitación
  ambiente?: AmbienteVista // muros y vidrios de la habitación
  punto?: Pt | null
  alSeleccionar?: (indice: number | null, punto: Pt | null) => void
  alDobleClic?: (indice: number) => void // doble clic en una pieza (p. ej. para elegir todo su mueble)
  arrastreMueble?: ArrastreMueble | null // con un mueble resaltado: arrastrarlo lo mueve por su pared o lo estira de una orilla
  tirable?: PiezaTirable | null // la pieza elegida, si se puede mover de su orilla
  alEmpujar?: (indice: number, eje: Eje, lado: 0 | 1, delta: number) => void
  /** mientras se jala: cuánto se mueve de verdad (iman: mm a los que se pega), cuántas piezas van con ella y a qué se pegó */
  alJalar?: (indice: number, eje: Eje, lado: 0 | 1, delta: number, iman: number) => { delta: number; siguen: number; pegada?: string }
  cajaDe?: (indice: number) => CajaVista | null // caja del tablero (para la vista previa al arrastrar)
  resaltar?: number[] // piezas que se pintan como elegidas además de la seleccionada (un mueble entero)
  ubicar?: { current: ((indices: number[]) => RectPantalla | null) | null } // aquí se deja una función que dice dónde se ven esas piezas (px dentro del visor)
  capturar?: { current: ((opc?: OpcionCaptura) => string | null) | null } // aquí se deja una función que dibuja la vista y la regresa como JPEG (PDF) o, con opciones, como PNG grande y limpio (render)
}) {
  const ref = useRef<HTMLDivElement>(null)
  const st = useRef<{
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    renderer: THREE.WebGLRenderer
    controls: OrbitControls
    grupo: THREE.Group
    extras: THREE.Group
    fantasma: THREE.Mesh
    marca: THREE.Mesh
    orilla: THREE.Mesh // la orilla de donde se toma la pieza que se puede mover
    rejilla: THREE.GridHelper | null
    mallas: THREE.Mesh[]
    lineas: THREE.LineSegments[]
    centro: THREE.Vector3
    encuadrado: boolean
    luz: THREE.DirectionalLight
    piso: THREE.Mesh
    suelo: THREE.Mesh // piso de verdad, sólo en la vista realista
    cotasG: THREE.Group
    abierto: number // qué tan abiertas van puertas y cajones ahora (0 a 1)
    sucio: number // cuadros que faltan por dibujar (sólo se dibuja cuando algo cambia)
  } | null>(null)
  // abrir puertas y cajones: lo maneja quien usa el 3D (pasa `abrir`) o, si no, el 3D con su propio botón
  const propio = abrirDeFuera === undefined && !editable && !sinAbrir
  const [abiertoPropio, setAbiertoPropio] = useState(false)
  const aperturasPropias = useMemo(() => {
    if (!propio) return undefined
    const a = aperturasDePiezas(piezas as PiezaQueAbre[], accesorios as { tipo: string; a?: [number, number, number]; b?: [number, number, number] }[])
    if (!a.piezas.some(Boolean)) return undefined
    // el 3D busca cada pieza por su `indice`, que no siempre es su lugar en la lista
    const porIndice: Aperturas["piezas"] = []
    piezas.forEach((p, k) => (porIndice[p.indice] = a.piezas[k]))
    return { piezas: porIndice, accesorios: a.accesorios }
  }, [propio, piezas, accesorios])
  const aperturas = propio ? aperturasPropias : aperturasDeFuera
  const abrir = propio ? (abiertoPropio ? 1 : 0) : abrirDeFuera || 0
  const props = useRef({ seleccion, editable, alSeleccionar, alDobleClic, alEmpujar, alJalar, cajaDe, explotar, resaltar, arrastreMueble, abrir, aperturas, realista, tirable })
  props.current = { seleccion, editable, alSeleccionar, alDobleClic, alEmpujar, alJalar, cajaDe, explotar, resaltar, arrastreMueble, abrir, aperturas, realista, tirable }
  const [etiqueta, setEtiqueta] = useState<{ x: number; y: number; texto: string } | null>(null)
  const [listo, setListo] = useState(0)

  // escena, cámara y controles: una sola vez (la cámara no brinca al editar)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x0f151e)
    const camera = new THREE.PerspectiveCamera(40, Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight), 1, 50000)
    const renderer = crearRendererSeguro(el)
    // Sin WebGL queda el aviso en el recuadro; al salir se quita (Fase 11)
    if (!renderer) return () => el.querySelector("[data-sin-3d]")?.remove()
    pintarEscena(scene) // fondo blanco o negro según el botón de la barra
    const quitarTema = alCambiarTema(() => {
      pintarEscena(scene)
      if (props.current.realista) scene.background = new THREE.Color(FONDO_REALISTA)
      if (st.current) st.current.sucio = Math.max(st.current.sucio, 2)
    })
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(el.clientWidth || 300, el.clientHeight || 300)
    el.appendChild(renderer.domElement)
    scene.add(new THREE.HemisphereLight(0xffffff, 0x3a3328, 0.85))
    const luz = new THREE.DirectionalLight(0xffffff, 1.1)
    luz.position.set(0.6, 1.4, 1.0)
    luz.castShadow = true
    luz.shadow.mapSize.set(2048, 2048)
    luz.shadow.bias = -0.0004
    scene.add(luz, luz.target)
    // piso que recibe la sombra
    const piso = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.32 }))
    piso.rotation.x = -Math.PI / 2
    piso.receiveShadow = true
    scene.add(piso)
    const suelo = new THREE.Mesh(new THREE.CircleGeometry(0.5, 64), new THREE.MeshStandardMaterial({ color: 0xd8d2c8, roughness: 0.95, metalness: 0 }))
    suelo.rotation.x = -Math.PI / 2
    suelo.receiveShadow = true
    suelo.visible = false
    scene.add(suelo)
    const cotasG = new THREE.Group()
    scene.add(cotasG)
    const luz2 = new THREE.DirectionalLight(0xffffff, 0.4)
    luz2.position.set(-1, 0.4, -0.8)
    scene.add(luz2)
    const grupo = new THREE.Group()
    const extras = new THREE.Group()
    scene.add(grupo, extras)
    const fantasma = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: SELECCION, transparent: true, opacity: 0.28, depthWrite: false }))
    fantasma.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: SELECCION })))
    fantasma.visible = false
    scene.add(fantasma)
    const marca = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x4fd1ff }))
    marca.visible = false
    scene.add(marca)
    // la orilla de la pieza que se puede mover: se ve aunque las puertas estén cerradas
    const orilla = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), new THREE.MeshBasicMaterial({ color: SELECCION, depthTest: false, transparent: true }))
    orilla.renderOrder = 10
    orilla.visible = false
    scene.add(orilla)
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    st.current = { abierto: 0, scene, camera, renderer, controls, grupo, extras, fantasma, marca, orilla, rejilla: null, mallas: [], lineas: [], centro: new THREE.Vector3(), encuadrado: false, luz, piso, suelo, cotasG, sucio: 3 }

    let activo = true
    // se dibuja sólo cuando la cámara se mueve o algo cambió: con el mueble quieto
    // no gasta procesador ni batería (una cocina grande pesa en cada cuadro)
    const animar = () => {
      if (!activo) return
      const s = st.current
      const movio = controls.update()
      // puertas y cajones: se acercan poco a poco a abierto o cerrado
      if (s) {
        const meta = props.current.explotar > 0 || !props.current.aperturas ? 0 : Math.max(0, Math.min(1, props.current.abrir))
        if (Math.abs(meta - s.abierto) > 0.002) {
          s.abierto += (meta - s.abierto) * 0.16
          if (Math.abs(meta - s.abierto) <= 0.002) s.abierto = meta
          colocarAbiertas(s, props.current.aperturas, props.current.explotar > 0)
          s.sucio = Math.max(s.sucio, 1)
        }
      }
      if (s && (movio || s.sucio > 0)) {
        // los muros que quedan entre la cámara y los muebles se esconden (como en los programas de cocinas)
        const amb = scene.getObjectByName("ambiente")
        if (amb)
          for (const o of amb.children) {
            const e = o.userData.eje as "x" | "z" | undefined
            if (!e) continue
            const adentro = s.centro[e] - o.position[e], camara = camera.position[e] - o.position[e]
            o.visible = Math.abs(adentro) < 1 || Math.sign(adentro) === Math.sign(camara)
          }
        renderer.render(scene, camera)
        if (s.sucio > 0) s.sucio--
      }
      requestAnimationFrame(animar)
    }
    animar()
    let antes = { w: el.clientWidth || 300, h: el.clientHeight || 300 }
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth || 300, h = el.clientHeight || 300
      renderer.setSize(w, h)
      // al pasar de alto a ancho (o al revés) la cámara se acerca o se aleja lo que pide «encuadrar»,
      // sin perder el ángulo ni el acercamiento de la persona
      const tam = st.current?.encuadrado ? new THREE.Box3().setFromObject(st.current.grupo).getSize(new THREE.Vector3()) : undefined
      const k = margenVista(w, h, tam) / margenVista(antes.w, antes.h, tam)
      antes = { w, h }
      if (k !== 1 && st.current?.encuadrado) camera.position.sub(st.current.controls.target).multiplyScalar(k).add(st.current.controls.target)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      if (st.current) st.current.sucio = 3
    })
    ro.observe(el)

    // ---- tocar y arrastrar ----
    const ray = new THREE.Raycaster()
    const ndc = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect()
      return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    }
    const golpe = (e: PointerEvent) => {
      const s = st.current!
      ray.setFromCamera(ndc(e), camera)
      return ray.intersectObjects(s.mallas, false)[0] || null
    }
    let inicio: { x: number; y: number } | null = null
    // El dedo se corre al tocar (el teléfono mismo perdona unos 8 px): hasta 12 px es un toque, no un
    // arrastre, y el arrastre con dedo cuenta desde esa orilla para que nada brinque. El ratón, como siempre.
    const holgura = (e: PointerEvent) => (e.pointerType === "mouse" ? 5 : 12)
    const corrido = (e: PointerEvent, yaSeMovia: boolean) => {
      const m = new THREE.Vector2(e.clientX - inicio!.x, e.clientY - inicio!.y)
      const l = m.length(), h = holgura(e)
      if (e.pointerType === "mouse") return yaSeMovia || l >= h ? m : null
      return l >= h ? m.multiplyScalar((l - h) / l) : yaSeMovia ? m.set(0, 0) : null
    }
    let arrastre: { indice: number; eje: Eje; lado: 0 | 1; delgada: boolean; base: CajaVista; dir: THREE.Vector2; mmPorPx: number; delta: number } | null = null
    const aPantalla = (v: THREE.Vector3) => {
      const p = v.clone().project(camera)
      const r = renderer.domElement.getBoundingClientRect()
      return new THREE.Vector2(((p.x + 1) / 2) * r.width, ((1 - p.y) / 2) * r.height)
    }
    const ponerFantasma = (c: CajaVista) => {
      const a = aThree(c.lo), b = aThree(c.hi)
      fantasma.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      fantasma.scale.set(Math.max(1, Math.abs(b.x - a.x)), Math.max(1, Math.abs(b.y - a.y)), Math.max(1, Math.abs(b.z - a.z)))
      fantasma.visible = true
      if (st.current) st.current.sucio = 3
    }
    // verde cuando quedó pegada, al ras o al centro
    const pintarFantasma = (pegada: boolean) => {
      const color = pegada ? PEGADA : SELECCION
      ;(fantasma.material as THREE.MeshBasicMaterial).color.set(color)
      ;((fantasma.children[0] as THREE.LineSegments).material as THREE.LineBasicMaterial).color.set(color)
    }
    // arrastre del mueble resaltado (todas sus piezas): mover por su pared o estirar de una orilla
    let grupoArr: { modo: ModoArrastre; dir3: THREE.Vector3; dirPx: THREE.Vector2; mmPorPx: number; mallas: THREE.Mesh[]; caja: THREE.Box3; ds: number; movio: boolean } | null = null
    const empezarGrupo = (e: PointerEvent) => {
      const pr = props.current
      const am = pr.arrastreMueble
      if (e.button !== 0 || !am || !pr.resaltar?.length || pr.explotar > 0) return false
      const g = golpe(e)
      if (!g || !pr.resaltar.includes(g.object.userData.indice as number)) return false
      const pt = g.point.clone().sub(st.current!.grupo.position)
      const modo = am.empezar(deThree(pt))
      if (!modo) return false
      const dir3 = aThree([am.dir[0], am.dir[1], 0]).normalize()
      const s0 = aPantalla(g.point), s1 = aPantalla(g.point.clone().add(dir3.clone().multiplyScalar(100)))
      const d = s1.clone().sub(s0)
      if (d.length() < 2) return false
      const mallas = st.current!.mallas.filter((m) => pr.resaltar!.includes(m.userData.indice as number))
      const caja = new THREE.Box3()
      for (const m of mallas) caja.expandByObject(m)
      grupoArr = { modo, dir3, dirPx: d.clone().normalize(), mmPorPx: 100 / d.length(), mallas, caja, ds: 0, movio: false }
      controls.enabled = false
      renderer.domElement.setPointerCapture(e.pointerId)
      return true
    }
    const moverGrupo = (e: PointerEvent) => {
      const a = grupoArr
      if (!a || !inicio) return
      const m = corrido(e, a.movio)
      if (!m) return
      a.movio = true
      const r0 = props.current.arrastreMueble!.medir(a.modo, m.dot(a.dirPx) * a.mmPorPx, a.mmPorPx)
      a.ds = r0.ds
      if (a.modo === "mover") {
        for (const x of a.mallas) x.position.copy(a.dir3.clone().multiplyScalar(a.ds))
      } else {
        // la orilla que se jala se recorre ds a lo largo de la pared
        const c = a.caja.clone()
        const k = Math.abs(a.dir3.x) > 0.5 ? "x" : "z"
        const sg = Math.sign(a.dir3[k])
        const haciaMas = (a.modo === "fin") === sg > 0
        if (haciaMas) c.max[k] += a.ds * sg
        else c.min[k] += a.ds * sg
        const centro = c.getCenter(new THREE.Vector3()), tam = c.getSize(new THREE.Vector3())
        fantasma.position.copy(centro)
        fantasma.scale.set(Math.max(1, tam.x), Math.max(1, tam.y), Math.max(1, tam.z))
        fantasma.visible = true
      }
      if (st.current) st.current.sucio = 3
      const r = renderer.domElement.getBoundingClientRect()
      setEtiqueta({ x: e.clientX - r.left, y: e.clientY - r.top, texto: r0.texto })
    }
    const soltarGrupo = () => {
      const a = grupoArr
      grupoArr = null
      if (!a) return
      for (const x of a.mallas) x.position.set(0, 0, 0)
      fantasma.visible = false
      controls.enabled = true
      setEtiqueta(null)
      if (st.current) st.current.sucio = 3
      if (a.movio && a.ds) props.current.arrastreMueble?.soltar(a.modo, a.ds)
      return a.movio
    }
    // ---- mover una repisa o división tomándola de su orilla (o de cualquier parte de la pieza ya elegida) ----
    let tiron: { t: PiezaTirable; dir3: THREE.Vector3; dirPx: THREE.Vector2; mmPorPx: number; mallas: THREE.Mesh[]; orilla0: THREE.Vector3; ds: number; movio: boolean } | null = null
    const tocaTirable = (e: PointerEvent): THREE.Vector3 | null => {
      const t = props.current.tirable
      if (!t || props.current.explotar > 0) return null
      const r = renderer.domElement.getBoundingClientRect()
      const q = new THREE.Vector2(e.clientX - r.left, e.clientY - r.top)
      const A = aThree(t.borde[0]), B = aThree(t.borde[1])
      const a = aPantalla(A), b = aPantalla(B), ab = b.clone().sub(a)
      const k = Math.max(0, Math.min(1, q.clone().sub(a).dot(ab) / Math.max(1, ab.lengthSq())))
      // el dedo es más gordo que el puntero
      if (q.distanceTo(a.clone().add(ab.multiplyScalar(k))) <= (e.pointerType === "touch" ? 24 : 12)) return A.lerp(B, k)
      const g = golpe(e)
      return g && t.piezas.includes(g.object.userData.indice as number) ? g.point.clone() : null
    }
    const empezarTiron = (e: PointerEvent) => {
      if (e.button !== 0) return false
      const p0 = tocaTirable(e)
      if (!p0) return false
      const t = props.current.tirable!
      const u: Pt = [0, 0, 0]
      u[t.eje] = 1
      const dir3 = aThree(u)
      const d = aPantalla(p0.clone().add(dir3.clone().multiplyScalar(100))).sub(aPantalla(p0))
      if (d.length() < 4) return false // de frente al eje no se puede medir: que gire la vista
      tiron = { t, dir3, dirPx: d.clone().normalize(), mmPorPx: 100 / d.length(), mallas: st.current!.mallas.filter((m) => t.piezas.includes(m.userData.indice as number)), orilla0: orilla.position.clone(), ds: 0, movio: false }
      controls.enabled = false
      renderer.domElement.setPointerCapture(e.pointerId)
      return true
    }
    const seguirTiron = (e: PointerEvent) => {
      if (!tiron || !inicio) return
      const m = corrido(e, tiron.movio)
      if (!m) return
      tiron.movio = true
      const x = tiron.t.medir(m.dot(tiron.dirPx) * tiron.mmPorPx, e.shiftKey)
      tiron.ds = x.ds
      const v = tiron.dir3.clone().multiplyScalar(x.ds)
      for (const o of tiron.mallas) o.position.copy(v)
      orilla.position.copy(tiron.orilla0).add(v)
      if (st.current) st.current.sucio = 3
      const r = renderer.domElement.getBoundingClientRect()
      setEtiqueta({ x: e.clientX - r.left, y: e.clientY - r.top, texto: x.texto })
    }
    const soltarTiron = (vale: boolean) => {
      const a = tiron
      tiron = null
      if (!a) return false
      for (const o of a.mallas) o.position.set(0, 0, 0)
      orilla.position.copy(a.orilla0)
      controls.enabled = true
      setEtiqueta(null)
      if (st.current) st.current.sucio = 3
      if (vale && a.movio && a.ds) a.t.soltar(a.ds)
      return a.movio
    }
    const cancela = () => {
      if (tiron) {
        soltarTiron(false)
        inicio = null
      }
    }
    const abajo = (e: PointerEvent) => {
      if (tiron) return // un segundo dedo no estorba
      inicio = { x: e.clientX, y: e.clientY }
      if (empezarTiron(e)) return
      if (empezarGrupo(e)) return
      const pr = props.current
      if (!pr.editable || pr.seleccion === null || pr.explotar > 0 || !pr.cajaDe) return
      const g = golpe(e)
      if (!g || (g.object.userData.indice as number) !== pr.seleccion || !g.face) return
      const base = pr.cajaDe(pr.seleccion)
      if (!base) return
      // eje de la cara tocada (normal en coordenadas del mueble)
      const n = g.face.normal.clone()
      const nm: Pt = [n.x, -n.z, n.y]
      const eje = [0, 1, 2].reduce((a, i) => (Math.abs(nm[i]) > Math.abs(nm[a]) ? i : a), 0) as Eje
      const lado = nm[eje] > 0 ? 1 : 0
      const ext = [0, 1, 2].map((i) => base.hi[i] - base.lo[i])
      const delgada = ext[eje] === Math.min(...ext)
      // dirección del eje en pantalla: cuántos mm por pixel
      const p0 = g.point.clone()
      const u: Pt = [0, 0, 0]
      u[eje] = 100
      const p1 = p0.clone().add(aThree(u))
      const s0 = aPantalla(p0), s1 = aPantalla(p1)
      const d = s1.clone().sub(s0)
      if (d.length() < 2) return
      controls.enabled = false
      arrastre = { indice: pr.seleccion, eje, lado: lado as 0 | 1, delgada, base, dir: d.clone().normalize(), mmPorPx: 100 / d.length(), delta: 0 }
      ponerFantasma(base)
      renderer.domElement.setPointerCapture(e.pointerId)
    }
    const mueve = (e: PointerEvent) => {
      if (tiron) return seguirTiron(e)
      // sobre la orilla, el puntero avisa que se puede jalar
      if (!inicio && e.pointerType === "mouse") {
        const t = props.current.tirable
        renderer.domElement.style.cursor = t && tocaTirable(e) ? (t.eje === 2 ? "ns-resize" : "ew-resize") : ""
      }
      if (grupoArr) return moverGrupo(e)
      if (!arrastre || !inicio) return
      const m = corrido(e, true)!
      const paso = e.shiftKey ? 1 : 5
      const pide = Math.round((m.dot(arrastre.dir) * arrastre.mmPorPx) / paso) * paso
      // el imán alcanza unos 8 pixeles, sin pasar de 12 mm; con Shift no jala
      const j = props.current.alJalar?.(arrastre.indice, arrastre.eje, arrastre.lado, pide, e.shiftKey ? 0 : Math.min(ALCANCE_IMAN, 8 * arrastre.mmPorPx))
      const delta = j ? j.delta : pide
      arrastre.delta = delta
      const c: CajaVista = { lo: [...arrastre.base.lo] as Pt, hi: [...arrastre.base.hi] as Pt }
      if (arrastre.delgada) {
        c.lo[arrastre.eje] += delta
        c.hi[arrastre.eje] += delta
      } else if (arrastre.lado === 1) c.hi[arrastre.eje] = Math.max(c.lo[arrastre.eje] + 20, c.hi[arrastre.eje] + delta)
      else c.lo[arrastre.eje] = Math.min(c.hi[arrastre.eje] - 20, c.lo[arrastre.eje] + delta)
      ponerFantasma(c)
      pintarFantasma(!!j?.pegada)
      const r = renderer.domElement.getBoundingClientRect()
      const ejeTxt = ["ancho", "fondo", "alto"][arrastre.eje]
      setEtiqueta({ x: e.clientX - r.left, y: e.clientY - r.top, texto: `${arrastre.delgada ? "Mover" : "Estirar"} ${delta > 0 ? "+" : ""}${delta} mm (${ejeTxt})${arrastre.delgada ? (j?.siguen ? ` · ${j.siguen} ${j.siguen === 1 ? "pieza sigue" : "piezas siguen"}` : "") : ` · ${Math.round(c.hi[arrastre.eje] - c.lo[arrastre.eje])} mm`}${j?.pegada ? ` · ${j.pegada}` : ""}` })
    }
    const arriba = (e: PointerEvent) => {
      const movido = inicio ? Math.hypot(e.clientX - inicio.x, e.clientY - inicio.y) : 0
      if (tiron && soltarTiron(true)) {
        inicio = null
        return
      }
      if (grupoArr && soltarGrupo()) {
        inicio = null
        return
      }
      if (arrastre) {
        const a = arrastre
        arrastre = null
        controls.enabled = true
        fantasma.visible = false
        pintarFantasma(false)
        if (st.current) st.current.sucio = 3
        setEtiqueta(null)
        if (a.delta) props.current.alEmpujar?.(a.indice, a.eje, a.lado, a.delta)
      } else if (movido < holgura(e)) {
        // con el dedo cuenta dónde se apoyó, no a dónde se corrió al levantarlo
        const g = golpe(e.pointerType === "mouse" || !inicio ? e : ({ clientX: inicio.x, clientY: inicio.y } as PointerEvent))
        const pt = g ? g.point.clone().sub(st.current!.grupo.position) : null
        if (pt && g!.object.userData.inv) pt.applyMatrix4(g!.object.userData.inv as THREE.Matrix4)
        props.current.alSeleccionar?.(g ? (g.object.userData.indice as number) : null, pt ? deThree(pt) : null)
      }
      inicio = null
    }
    const doble = (e: MouseEvent) => {
      const g = golpe(e as PointerEvent)
      if (g) props.current.alDobleClic?.(g.object.userData.indice as number)
    }
    renderer.domElement.addEventListener("dblclick", doble)
    renderer.domElement.addEventListener("pointerdown", abajo)
    renderer.domElement.addEventListener("pointermove", mueve)
    renderer.domElement.addEventListener("pointerup", arriba)
    renderer.domElement.addEventListener("pointercancel", cancela)
    // dibujar y copiar en el mismo paso: así no hace falta guardar cada cuadro (preserveDrawingBuffer)
    if (ubicar)
      ubicar.current = (indices) => {
        const s = st.current
        const caja = new THREE.Box3()
        for (const m of s?.mallas || []) if (indices.includes(m.userData.indice as number)) caja.expandByObject(m)
        if (caja.isEmpty()) return null
        camera.updateMatrixWorld()
        const xs: number[] = [], ys: number[] = []
        for (const x of [caja.min.x, caja.max.x]) for (const y of [caja.min.y, caja.max.y]) for (const z of [caja.min.z, caja.max.z]) {
          const p = aPantalla(new THREE.Vector3(x, y, z))
          xs.push(p.x)
          ys.push(p.y)
        }
        const r = renderer.domElement.getBoundingClientRect()
        return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys), ancho: r.width, alto: r.height }
      }
    if (capturar)
      capturar.current = (opc) => {
        if (!renderer.domElement.width) return null
        if (!opc) {
          renderer.render(scene, camera)
          return renderer.domElement.toDataURL("image/jpeg", 0.9)
        }
        // render: la misma vista, más grande, sin rejilla, cotas ni marcas y con sombras más finas
        const s = st.current
        if (!s) return null
        const w0 = renderer.domElement.width, h0 = renderer.domElement.height, pr = renderer.getPixelRatio()
        const tam0 = renderer.getSize(new THREE.Vector2()) // tamaño en píxeles CSS, tal cual estaba
        const tope = Math.min(4096, renderer.capabilities.maxTextureSize || 4096)
        // el lado más largo no pasa del tope (si el panel es muy alto, se reduce el ancho en proporción)
        const k = Math.min(tope / Math.max(w0, h0), Math.max(1, opc.ancho / w0))
        const ancho = Math.round(w0 * k), alto = Math.round(h0 * k)
        const ocultar: THREE.Object3D[] = []
        for (const o of [s.fantasma, s.marca, s.orilla, s.rejilla, s.cotasG]) if (o) ocultar.push(o)
        const visibles = ocultar.map((o) => o.visible)
        const sombra = (n: number) => {
          s.luz.shadow.mapSize.set(n, n)
          s.luz.shadow.map?.dispose()
          s.luz.shadow.map = null
        }
        try {
          ocultar.forEach((o) => (o.visible = false))
          renderer.setPixelRatio(1)
          renderer.setSize(ancho, alto, false)
          sombra(4096)
          renderer.render(scene, camera)
          return renderer.domElement.toDataURL("image/png")
        } finally {
          sombra(2048)
          ocultar.forEach((o, i) => (o.visible = visibles[i]))
          renderer.setPixelRatio(pr)
          renderer.setSize(tam0.x, tam0.y, false)
          renderer.render(scene, camera)
        }
      }

    return () => {
      activo = false
      if (ubicar) ubicar.current = null
      if (capturar) capturar.current = null
      quitarTema()
      ro.disconnect()
      renderer.domElement.removeEventListener("dblclick", doble)
      renderer.domElement.removeEventListener("pointerdown", abajo)
      renderer.domElement.removeEventListener("pointermove", mueve)
      renderer.domElement.removeEventListener("pointerup", arriba)
      renderer.domElement.removeEventListener("pointercancel", cancela)
      controls.dispose()
      renderer.dispose()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
      st.current = null
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps -- capturar y ubicar son refs: sólo se leen al montar

  // cualquier cambio que pase por React vuelve a dibujar unos cuadros
  useEffect(() => {
    if (st.current) st.current.sucio = 3
  })

  // piezas: se rehacen las mallas cuando cambia el diseño
  useEffect(() => {
    let vivo = true
    geometrias(piezas).then((geos) => {
      const s = st.current
      if (!vivo || !s) return
      for (const m of s.mallas) {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
      }
      for (const l of s.lineas) {
        l.geometry.dispose()
        ;(l.material as THREE.Material).dispose()
      }
      s.grupo.clear()
      s.mallas = []
      s.lineas = []
      const matrices = (colocacion || []).map((c) => ({ c, M: matrizTramo(c) }))
      const colocar = (x: number) => matrices.find((k) => x >= k.c.x0 && x <= k.c.x1)?.M || null
      geos.forEach((g, i) => {
        const p = piezas[i]
        g.computeBoundingBox()
        const M = matrices.length ? colocar(g.boundingBox!.getCenter(new THREE.Vector3()).x) : null
        if (M) {
          g.applyMatrix4(M)
          g.computeBoundingBox()
        }
        const mat = new THREE.MeshStandardMaterial({ map: p.veta ? texturaVeta() : null, color: p.color ? new THREE.Color(p.color) : (COLOR[p.plano] ?? 0xd8b98e), roughness: 0.62, metalness: 0.02, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
        const m = new THREE.Mesh(g, mat)
        m.userData.indice = p.indice
        m.userData.plano = p.plano
        m.userData.color = p.color ? new THREE.Color(p.color).getHex() : (COLOR[p.plano] ?? 0xd8b98e)
        const l = new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), new THREE.LineBasicMaterial({ color: 0x2b1d10 }))
        m.add(l)
        for (const h of herrajes(p)) {
          h.userData.herraje = true
          if (M) h.applyMatrix4(M)
          m.add(h)
        }
        if (M) {
          m.userData.inv = M.clone().invert()
          m.userData.M = M
        }
        m.castShadow = true
        m.receiveShadow = true
        s.grupo.add(m)
        s.mallas.push(m)
        s.lineas.push(l)
      })
      // tableros sueltos: cajas rojas
      s.extras.clear()
      for (const c of sueltos) {
        const a = aThree(c.lo), b = aThree(c.hi)
        const caja = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.z - a.z)), new THREE.MeshBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.35, depthWrite: false }))
        caja.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
        const M = colocar((c.lo[0] + c.hi[0]) / 2)
        if (M) caja.applyMatrix4(M)
        s.extras.add(caja)
      }
      // patas y jaladeras
      const antes = s.extras.children.length
      accesorios.forEach((ac, nAc) => {
        const desde = s.extras.children.length
        if (ac.tipo === "pata") s.extras.add(cilindroEntre(aThree([ac.x, ac.y, ac.z0]), aThree([ac.x, ac.y, ac.z1]), ac.d / 2, MAT_PATA))
        else if (ac.tipo === "tubo") s.extras.add(cilindroEntre(aThree(ac.a), aThree(ac.b), ac.d / 2, MAT_METAL))
        else {
          const a = aThree(ac.a), b = aThree(ac.b)
          const sale = aThree(ac.sale).sub(aThree([0, 0, 0]))
          const a2 = a.clone().add(sale), b2 = b.clone().add(sale)
          s.extras.add(cilindroEntre(a, a2, 5, MAT_METAL), cilindroEntre(b, b2, 5, MAT_METAL))
          const largo = b2.clone().sub(a2)
          const ext = largo.clone().normalize().multiplyScalar(25)
          s.extras.add(cilindroEntre(a2.clone().sub(ext), b2.clone().add(ext), 6, MAT_METAL))
        }
        for (const o of s.extras.children.slice(desde)) o.userData.accesorio = nAc
      })
      // patas y jaladeras de los tramos girados
      if (matrices.length)
        for (const o of s.extras.children.slice(antes)) {
          const M = colocar(o.position.x)
          if (M) {
            o.applyMatrix4(M)
            o.userData.M = M
          }
        }
      const caja = new THREE.Box3().setFromObject(s.grupo)
      s.centro = caja.getCenter(new THREE.Vector3())
      if (!s.encuadrado) encuadrar()
      else ajustarEscena()
      setListo((n) => n + 1)
    })
    return () => {
      vivo = false
    }
  }, [piezas, sueltos, accesorios, colocacion]) // eslint-disable-line react-hooks/exhaustive-deps

  // muros y ventanas de la habitación (sólo se ven; no se tocan)
  useEffect(() => {
    const s = st.current
    if (!s) return
    let amb = s.scene.getObjectByName("ambiente") as THREE.Group | undefined
    if (amb) {
      for (const o of amb.children) {
        ;(o as THREE.Mesh).geometry.dispose()
        ;((o as THREE.Mesh).material as THREE.Material).dispose()
      }
      s.scene.remove(amb)
    }
    if (!ambiente) return
    amb = new THREE.Group()
    amb.name = "ambiente"
    const caja = (c: { lo: Pt; hi: Pt; eje?: "x" | "y" }, mat: THREE.Material, muro = false) => {
      const a = aThree(c.lo), b = aThree(c.hi)
      const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(b.x - a.x), Math.abs(b.y - a.y), Math.abs(b.z - a.z)), mat)
      m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
      m.receiveShadow = true
      // eje delgado del muro: con él se sabe de qué lado queda la cámara
      // (si no lo dicen, se adivina por la medida más delgada; "y" del generador es "z" en three)
      if (muro) m.userData.eje = c.eje ? (c.eje === "x" ? "x" : "z") : Math.abs(b.x - a.x) < Math.abs(b.z - a.z) ? "x" : "z"
      amb!.add(m)
    }
    for (const c of ambiente.muros) caja(c, new THREE.MeshStandardMaterial({ color: 0xe4e0d8, roughness: 0.95 }), true)
    for (const c of ambiente.vidrios) caja(c, new THREE.MeshStandardMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.35, roughness: 0.1, depthWrite: false }), true)
    // electrodomésticos: acero, negro y detalles sencillos
    const acero = () => new THREE.MeshStandardMaterial({ color: 0xc9ced4, metalness: 0.6, roughness: 0.35 })
    const negro = () => new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.2, roughness: 0.4 })
    for (const ap of ambiente.aparatos || []) {
      // accesorios (refri, mesa, silla…): formas sencillas del color elegido, sin caja completa
      if (ap.tipo.startsWith("acc-")) {
        const color = new THREE.MeshStandardMaterial({ color: hexValido(ap.color) || "#9AA0A8", roughness: 0.6 })
        const [x0, y0, z0] = ap.lo, [x1, y1, z1] = ap.hi
        const f = ap.frente || "y-"
        const sobreY = f === "y-" || f === "y+"
        // medidas locales: A = ancho de frente, P = profundidad, H = alto; (u, v) desde la esquina izquierda del frente
        const A = sobreY ? x1 - x0 : y1 - y0, P = sobreY ? y1 - y0 : x1 - x0, H = z1 - z0
        const L = (u0: number, u1: number, v0: number, v1: number, za: number, zb: number, m = color) => {
          const pt = (u: number, v: number): [number, number] =>
            f === "y-" ? [x0 + u, y0 + v] : f === "y+" ? [x1 - u, y1 - v] : f === "x-" ? [x0 + v, y1 - u] : [x1 - v, y0 + u]
          const p = pt(u0, v0), q = pt(u1, v1)
          caja({ lo: [Math.min(p[0], q[0]), Math.min(p[1], q[1]), z0 + za], hi: [Math.max(p[0], q[0]), Math.max(p[1], q[1]), z0 + zb] }, m)
        }
        const patas = (zt: number, ins = 0) => {
          const t = Math.min(40, A / 10, P / 10)
          for (const [u, v] of [[ins, ins], [A - ins - t, ins], [ins, P - ins - t], [A - ins - t, P - ins - t]]) L(u, u + t, v, v + t, 0, zt)
        }
        switch (ap.tipo) {
          case "acc-refri": {
            L(0, A, 0, P, 0, H, new THREE.MeshStandardMaterial({ color: hexValido(ap.color) || "#C9CED4", metalness: 0.1, roughness: 0.5 }))
            // línea del congelador y manijas, de frente
            L(5, A - 5, -2, 0, H * 0.68, H * 0.68 + 8, negro())
            L(A * 0.08, A * 0.12, -12, -2, H * 0.7, H * 0.95, negro())
            L(A * 0.08, A * 0.12, -12, -2, H * 0.3, H * 0.62, negro())
            break
          }
          case "acc-lavadora": {
            L(0, A, 0, P, 0, H)
            L(A * 0.25, A * 0.75, -4, 0, H * 0.2, H * 0.65, new THREE.MeshStandardMaterial({ color: 0x1b1d20, metalness: 0.2, roughness: 0.3 }))
            L(5, A - 5, -2, 0, H - 60, H - 15, negro())
            break
          }
          case "acc-mesa": {
            L(0, A, 0, P, H - 35, H)
            patas(H - 35, Math.min(60, A / 12))
            break
          }
          case "acc-silla": {
            const asiento = H < 800 ? H * 0.95 : H * 0.5
            L(0, A, 0, P, asiento - 30, asiento)
            patas(asiento - 30, 10)
            if (H >= 800) L(0, A, P - 30, P, asiento, H) // respaldo: del lado contrario al frente
            break
          }
          case "acc-sillon": {
            const br = Math.min(110, A * 0.12)
            L(0, A, 0, P, 90, H * 0.45) // asiento
            L(0, A, P * 0.78, P, H * 0.45, H) // respaldo
            L(0, br, 0, P, 90, H * 0.65) // brazos
            L(A - br, A, 0, P, 90, H * 0.65)
            patas(90, 15)
            break
          }
          case "acc-isla": {
            L(20, A - 20, 20, P - 20, 0, H - 40) // cuerpo
            L(0, A, 0, P, H - 40, H, new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.4 })) // cubierta
            break
          }
          case "acc-lampara": {
            const cu = A / 2, cv = P / 2
            L(A * 0.1, A * 0.9, P * 0.1, P * 0.9, 0, 20, negro()) // base
            L(cu - 12, cu + 12, cv - 12, cv + 12, 20, H * 0.82, negro()) // poste
            L(0, A, 0, P, H * 0.82, H) // pantalla
            break
          }
        }
        continue
      }
      caja(ap, ap.tipo === "parrilla" ? negro() : acero())
      const [x0, y0, z0] = ap.lo, [x1, y1, z1] = ap.hi
      // quemadores: parrilla y estufa
      if (ap.tipo === "parrilla" || ap.tipo === "estufa") {
        const zq = z1 + 1
        const w = x1 - x0, d = y1 - y0
        for (const [fx, fy] of [[0.28, 0.3], [0.72, 0.3], [0.28, 0.7], [0.72, 0.7]]) {
          const r = Math.min(w, d) * 0.11
          const q = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 4, 24), ap.tipo === "parrilla" ? acero() : negro())
          const c = aThree([x0 + w * fx, y0 + d * fy, zq])
          q.position.copy(c)
          amb!.add(q)
        }
      }
      // refri: línea de las puertas (congelador arriba)
      if (ap.tipo === "refri") caja({ lo: [x0 + 5, y0 - 2, z0 + (z1 - z0) * 0.68], hi: [x1 - 5, y0, z0 + (z1 - z0) * 0.68 + 8] }, negro())
      // lavavajillas y estufa: tablero de mandos negro arriba al frente
      // (en la cara que mira al cuarto: -y si no se dice)
      if (ap.tipo === "lavavajillas" || ap.tipo === "estufa") {
        const f = ap.frente || "y-"
        const za = z1 - 90, zb = z1 - 20
        const panel: { lo: Pt; hi: Pt } =
          f === "y-" ? { lo: [x0 + 5, y0 - 2, za], hi: [x1 - 5, y0, zb] }
          : f === "y+" ? { lo: [x0 + 5, y1, za], hi: [x1 - 5, y1 + 2, zb] }
          : f === "x-" ? { lo: [x0 - 2, y0 + 5, za], hi: [x0, y1 - 5, zb] }
          : { lo: [x1, y0 + 5, za], hi: [x1 + 2, y1 - 5, zb] }
        caja(panel, negro())
      }
    }
    s.scene.add(amb)
  }, [ambiente])

  // rejilla, piso de sombra y luz según el tamaño del mueble (no mueve la cámara)
  const ajustarEscena = () => {
    const s = st.current
    if (!s || !s.mallas.length) return
    const caja = new THREE.Box3().setFromObject(s.grupo)
    const tam = caja.getSize(new THREE.Vector3())
    const centro = caja.getCenter(new THREE.Vector3())
    if (s.rejilla) s.scene.remove(s.rejilla)
    const rej = new THREE.GridHelper(Math.ceil((Math.max(tam.x, tam.z) * 2.2) / 100) * 100, 22, 0x3b4658, 0x222b38)
    // el piso queda bajo las patas (si hay)
    const conExtras = caja.clone().union(new THREE.Box3().setFromObject(s.extras))
    const pisoY = Math.min(caja.min.y, conExtras.min.y)
    rej.position.set(centro.x, pisoY - 0.5, centro.z)
    s.scene.add(rej)
    s.rejilla = rej
    pintarEscena(s.scene)
    const lado = Math.max(tam.x, tam.z) * 4
    s.piso.scale.set(lado, lado, 1)
    s.piso.position.set(centro.x, pisoY - 0.2, centro.z)
    s.suelo.scale.set(lado * 2.5, lado * 2.5, 1)
    s.suelo.position.set(centro.x, pisoY - 0.6, centro.z)
    // la luz que da sombra sigue al mueble
    const r2 = tam.length()
    s.luz.position.copy(centro.clone().add(new THREE.Vector3(0.45, 1.3, 0.7).normalize().multiplyScalar(r2 * 1.5)))
    s.luz.target.position.copy(centro)
    const cam = s.luz.shadow.camera
    cam.left = cam.bottom = -r2
    cam.right = cam.top = r2
    cam.near = r2 * 0.1
    cam.far = r2 * 4
    cam.updateProjectionMatrix()
  }
  const dirVista = useRef(new THREE.Vector3(0.75, 0.55, 1))
  const encuadrar = () => {
    const s = st.current
    if (!s || !s.mallas.length) return
    const caja = new THREE.Box3().setFromObject(s.grupo)
    const tam = caja.getSize(new THREE.Vector3())
    const centro = caja.getCenter(new THREE.Vector3())
    const r = tam.length() / 2 || 500
    const dist = r / Math.sin(((s.camera.fov * Math.PI) / 180) / 2) * margenVista(s.renderer.domElement.clientWidth, s.renderer.domElement.clientHeight, tam)
    s.camera.position.copy(centro.clone().add(dirVista.current.clone().normalize().multiplyScalar(dist)))
    s.controls.target.copy(centro)
    s.camera.near = Math.max(1, dist / 200)
    s.camera.far = dist * 20
    s.camera.updateProjectionMatrix()
    ajustarEscena()
    s.encuadrado = true
  }
  useEffect(() => {
    if (!vista) return
    dirVista.current.copy(DIR_VISTA[vista.cual])
    encuadrar()
  }, [vista?.cual, vista?.n]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!ajustar) return
    dirVista.current.set(0.75, 0.55, 1)
    encuadrar()
    // si el mueble se está rehaciendo, se vuelve a encuadrar cuando termine
    if (st.current) st.current.encuadrado = false
  }, [ajustar]) // eslint-disable-line react-hooks/exhaustive-deps

  // cotas: ancho, alto y fondo del mueble, y las medidas de la pieza seleccionada
  useEffect(() => {
    const s = st.current
    if (!s) return
    for (const o of [...s.cotasG.children]) {
      s.cotasG.remove(o)
      o.traverse((x) => {
        const mm = x as THREE.Mesh
        mm.geometry?.dispose?.()
        const mat = mm.material as THREE.Material & { map?: THREE.Texture }
        mat?.map?.dispose?.()
        mat?.dispose?.()
      })
    }
    if (!cotas || explotar > 0 || (propio && abiertoPropio) || !s.mallas.length) return
    const caja = new THREE.Box3().setFromObject(s.grupo)
    if (s.extras.children.length) caja.union(new THREE.Box3().setFromObject(s.extras))
    const tam = caja.getSize(new THREE.Vector3())
    const off = Math.max(60, tam.length() * 0.06)
    const alto = Math.max(30, tam.length() * 0.035)
    const matL = new THREE.LineBasicMaterial({ color: 0x7fd3ff, depthTest: false, transparent: true })
    const cota = (a: THREE.Vector3, b: THREE.Vector3, hacia: THREE.Vector3, texto: string, mat = matL) => {
      const t = hacia.clone().normalize().multiplyScalar(off * 0.35)
      const pts = [a, b, a.clone().sub(t), a.clone().add(t), b.clone().sub(t), b.clone().add(t)]
      const geo = new THREE.BufferGeometry().setFromPoints([pts[0], pts[1], pts[2], pts[3], pts[4], pts[5]])
      const l = new THREE.LineSegments(geo, mat)
      l.renderOrder = 9
      s.cotasG.add(l)
      const sp = letrero(texto, alto)
      sp.position.copy(a.clone().add(b).multiplyScalar(0.5).add(hacia.clone().normalize().multiplyScalar(off * 0.6)))
      s.cotasG.add(sp)
    }
    const { min, max } = caja
    const mm = (v: number) => `${Math.round(v)} mm`
    // ancho: al frente, abajo; alto: a la izquierda, al frente; fondo: a la derecha, abajo
    cota(new THREE.Vector3(min.x, min.y, max.z + off), new THREE.Vector3(max.x, min.y, max.z + off), new THREE.Vector3(0, 0, 1), mm(tam.x))
    cota(new THREE.Vector3(min.x - off, min.y, max.z), new THREE.Vector3(min.x - off, max.y, max.z), new THREE.Vector3(-1, 0, 0), mm(tam.y))
    cota(new THREE.Vector3(max.x + off, min.y, min.z), new THREE.Vector3(max.x + off, min.y, max.z), new THREE.Vector3(1, 0, 0), mm(tam.z))
    // pieza seleccionada: sus dos medidas grandes, pegadas a ella
    const sel = s.mallas.find((m) => m.userData.indice === seleccion)
    if (sel) {
      const b = new THREE.Box3().setFromObject(sel)
      const e = b.getSize(new THREE.Vector3())
      const matS = new THREE.LineBasicMaterial({ color: 0xffb070, depthTest: false, transparent: true })
      const ejes = (["x", "y", "z"] as const).filter((k) => e[k] > Math.min(e.x, e.y, e.z) + 0.5)
      for (const k of ejes.slice(0, 2)) {
        const a = b.min.clone(), z = b.min.clone()
        z[k] = b.max[k]
        // sobre la cara del frente (z mayor) para que se vea
        a.z = z.z = Math.max(b.max.z, k === "z" ? b.min.z : b.max.z)
        if (k === "z") {
          a.z = b.min.z
          z.z = b.max.z
          a.x = z.x = b.max.x
        }
        const hacia = k === "x" ? new THREE.Vector3(0, -1, 0) : k === "y" ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(1, 0, 0)
        const t = hacia.clone().multiplyScalar(off * 0.5)
        cota(a.clone().add(t), z.clone().add(t), hacia, mm(e[k]), matS)
      }
    }
  }, [cotas, explotar, seleccion, listo, propio, abiertoPropio])

  // selección, rayos X y explosión: sólo materiales y posiciones
  useEffect(() => {
    const s = st.current
    if (!s) return
    const caja = new THREE.Box3().setFromObject(s.grupo)
    const tam = caja.getSize(new THREE.Vector3())
    // las patas y jaladeras no se separan: se esconden al explotar
    s.extras.visible = explotar === 0
    for (const m of s.mallas) {
      const mat = m.material as THREE.MeshStandardMaterial
      const elegida = m.userData.indice === seleccion
      // resaltada: su color con un tinte naranja (el mueble entero se ve elegido sin perder su material)
      const resaltada = !elegida && !!resaltar?.includes(m.userData.indice)
      const sel = elegida || resaltada
      if (resaltada) mat.color.setHex(m.userData.color).lerp(TINTE_SELECCION, 0.45)
      else mat.color.setHex(elegida ? SELECCION : m.userData.color)
      mat.emissive.setHex(elegida ? 0x401800 : resaltada ? 0x2a1000 : 0x000000)
      const transparente = rayosX && !sel
      mat.transparent = transparente
      mat.opacity = transparente ? 0.22 : 1
      mat.depthWrite = !transparente
      mat.needsUpdate = true
      // en rayos X los herrajes se ven a través del mueble
      for (const h of m.children) if (h.userData.herraje) ((h as THREE.Mesh).renderOrder = rayosX ? 2 : 0)
      const l = m.children[0] as THREE.LineSegments
      ;(l.material as THREE.LineBasicMaterial).color.setHex(rayosX ? 0xb98a5a : 0x2b1d10)
      // explotar: cada pieza se aleja del centro sobre su grosor
      m.position.set(0, 0, 0)
      if (explotar > 0) {
        const g = m.geometry.boundingBox!
        const c = g.getCenter(new THREE.Vector3())
        const d = c.clone().sub(s.centro)
        const tg = g.getSize(new THREE.Vector3())
        const eje = tg.x <= tg.y && tg.x <= tg.z ? "x" : tg.y <= tg.z ? "y" : "z"
        const lado = Math.abs(d[eje]) < 1 ? 0 : Math.sign(d[eje])
        const t = tam[eje] || 1
        m.position[eje] = explotar * (d[eje] * 0.7 + lado * t * 0.12)
      }
    }
    colocarAbiertas(s, aperturas, explotar > 0)
    s.sucio = Math.max(s.sucio, 2)
  }, [seleccion, rayosX, explotar, listo, resaltar, aperturas])

  // vista realista: el mueble como se verá puesto (piso, luz cálida, sin rejilla ni marcas de trabajo)
  useEffect(() => {
    const s = st.current
    if (!s) return
    if (s.rejilla) s.rejilla.visible = !realista
    s.piso.visible = !realista
    s.suelo.visible = realista
    for (const m of s.mallas) {
      for (const h of m.children) if (h.userData.herraje) h.visible = !realista
      // las aristas se quedan, muy tenues: separan un tablero del otro sin verse a dibujo técnico
      const l = (m.children[0] as THREE.LineSegments).material as THREE.LineBasicMaterial
      l.transparent = realista
      l.opacity = realista ? 0.22 : 1
      l.needsUpdate = true
    }
    s.renderer.toneMapping = realista ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping
    s.renderer.toneMappingExposure = realista ? 1.12 : 1
    if (realista) s.scene.background = new THREE.Color(FONDO_REALISTA)
    else pintarEscena(s.scene)
    s.sucio = Math.max(s.sucio, 3)
  }, [realista, listo])

  // la orilla de la pieza que se puede mover
  const clave = tirable && explotar === 0 ? JSON.stringify([tirable.borde, tirable.eje]) : ""
  useEffect(() => {
    const s = st.current
    if (!s) return
    s.orilla.visible = !!clave
    if (clave) {
      const [a, b] = (JSON.parse(clave)[0] as [Pt, Pt]).map(aThree)
      const caja = new THREE.Box3().setFromObject(s.grupo)
      const r = Math.max(4, Math.min(9, caja.getSize(new THREE.Vector3()).length() / 330))
      const d = b.clone().sub(a)
      s.orilla.position.copy(a).add(b).multiplyScalar(0.5)
      s.orilla.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())
      s.orilla.scale.set(r, d.length(), r)
    }
    s.sucio = Math.max(s.sucio, 3)
  }, [clave, listo])

  // punto tocado (donde se agrega una repisa o se abre un hueco)
  useEffect(() => {
    const s = st.current
    if (!s) return
    if (punto && explotar === 0) {
      s.marca.position.copy(aThree(punto))
      const c = (colocacion || []).find((k) => punto[0] >= k.x0 && punto[0] <= k.x1)
      if (c) s.marca.position.applyMatrix4(matrizTramo(c))
      const caja = new THREE.Box3().setFromObject(s.grupo)
      s.marca.scale.setScalar(Math.max(6, caja.getSize(new THREE.Vector3()).length() / 160))
      s.marca.visible = true
    } else s.marca.visible = false
  }, [punto, explotar, listo])

  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="h-full min-h-[var(--min-visor,260px)] w-full cursor-grab overflow-hidden active:cursor-grabbing" />
      {propio && aperturasPropias && explotar === 0 && (
        <button type="button" onClick={() => setAbiertoPropio((v) => !v)} aria-pressed={abiertoPropio} data-testid="abrir-3d" className={`absolute bottom-3 left-3 min-h-[36px] rounded-full border px-3.5 text-[12px] font-semibold backdrop-blur transition ${abiertoPropio ? "border-[#F07A1A] bg-[#F07A1A] text-white" : "border-white/25 bg-black/55 text-white hover:border-white/60"}`}>
          <T>{abiertoPropio ? "Cerrar puertas" : "Abrir puertas"}</T>
        </button>
      )}
      {etiqueta && (
        <span className="pointer-events-none absolute rounded-[6px] bg-black/75 px-2 py-1 text-[12px] font-semibold text-white" style={{ left: etiqueta.x + 14, top: etiqueta.y - 10 }}>
          <T>{etiqueta.texto}</T>
        </span>
      )}
    </div>
  )
}
