"use client"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"
import { alCambiarTema, pintarEscena } from "@/lib/hetna/tema-escena"
import { temaClaro } from "@/lib/hetna/tema-estudio"
import { CAMAS, type Cama, cabe, camaAuto, crearMesa, medidasDe, medir, ponerEnCama } from "@/lib/hetna/mesa-3d"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

import { type TramoColor, coloresPorVertice } from "@/lib/generador/colores-vista"

// Vista 3D de una malla de triángulos (9 números por triángulo, en mm, Z hacia
// arriba). La usan las herramientas que producen STL: extruir, litofanías…
//
// Con `mesa` (por omisión) la pieza se ve sobre la cama de la máquina: cuadrícula en mm con
// números, regla de altura, ejes X/Y/Z y el volumen de trabajo (lib/hetna/mesa-3d). Se elige la
// cama (o "auto", la más chica donde cabe), se cambia la vista (arriba, frente, lado, 3D) y abajo
// se ven las medidas, los triángulos y si cabe.

type Vista = "iso" | "arriba" | "frente" | "lado" | "cama"
const VISTAS: [Vista, string][] = [
  ["iso", "3D"],
  ["arriba", "Arriba"],
  ["frente", "Frente"],
  ["lado", "Lado"],
  ["cama", "Cama"],
]

const mm = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10)

// Sin `alto` llena el contenedor (Visor3D); con `alto` mide eso en px.
// `colores`: piezas de varios colores, tramos de `tris` en orden (triángulos y #rrggbb)
export default function Malla3D({
  tris,
  alto,
  oscuro = false,
  color = 0xff6a1a,
  colores,
  mesa = true,
}: {
  tris: number[]
  alto?: number
  oscuro?: boolean
  color?: number
  colores?: TramoColor[]
  mesa?: boolean
}) {
  const t = useT()
  const ref = useRef<HTMLDivElement>(null)
  const verRef = useRef<(v: Vista) => void>(() => {})
  const [camaId, setCamaId] = useState("auto")
  const [info, setInfo] = useState<{ medidas: { x: number; y: number; z: number }; cama: Cama; cabe: boolean; girada: boolean } | null>(null)
  const claveColores = colores?.map((c) => `${c.triangulos}${c.hex}`).join(",") || ""

  useEffect(() => {
    const el = ref.current
    if (!el || tris.length < 9) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(oscuro ? 0x0f151e : 0xf7f3ee)
    // en los estudios (oscuro) sigue el botón ☀️/🌙 de la barra
    if (oscuro) pintarEscena(scene)

    const caja = medir(tris)
    const medidas = medidasDe(caja)
    const cama = mesa ? (camaId === "auto" ? camaAuto(medidas) : CAMAS.find((c) => c.id === camaId) ?? camaAuto(medidas)) : null
    const pos = cama ? ponerEnCama(tris, cama, caja) : new Float32Array(tris)

    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    geo.computeVertexNormals()
    const col = coloresPorVertice(colores, tris.length / 9)
    const pintar = !!col
    if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3))
    const mat = new THREE.MeshStandardMaterial({ color: pintar ? 0xffffff : color, vertexColors: pintar, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide })
    const malla = new THREE.Mesh(geo, mat)
    // el dibujo está en XY con Z arriba; three mira con Y arriba
    malla.rotation.x = -Math.PI / 2
    const grupo = new THREE.Group()
    grupo.add(malla)
    if (!cama) {
      // sin mesa: la pieza al centro, sobre una rejilla simple
      const c = new THREE.Box3().setFromObject(grupo).getCenter(new THREE.Vector3())
      grupo.position.sub(c)
    }
    scene.add(grupo)

    const cajaVista = new THREE.Box3().setFromObject(grupo)
    const centro = cajaVista.getCenter(new THREE.Vector3())
    const tamPieza = cajaVista.getSize(new THREE.Vector3()).length() || 1

    let mesaActual = cama ? crearMesa(cama, !oscuro || temaClaro()) : null
    if (mesaActual) scene.add(mesaActual.grupo)
    let rejilla: THREE.GridHelper | null = null
    if (!cama) {
      rejilla = new THREE.GridHelper(Math.ceil(tamPieza * 1.5), 20, 0xd9d5c9, 0xe7e4dc)
      rejilla.position.y = -cajaVista.getSize(new THREE.Vector3()).y / 2 - 0.5
      scene.add(rejilla)
    }

    const tamCama = mesaActual?.tam ?? tamPieza
    const camera = new THREE.PerspectiveCamera(42, Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight), 0.5, Math.max(20000, tamCama * 20))

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(el.clientWidth || 300, el.clientHeight || 300)
    el.appendChild(renderer.domElement)

    scene.add(new THREE.AmbientLight(0xffffff, 0.7))
    const luz = new THREE.DirectionalLight(0xffffff, 1)
    luz.position.set(1, 2, 1)
    scene.add(luz)
    const luz2 = new THREE.DirectionalLight(0xffffff, 0.35)
    luz2.position.set(-1, 0.5, -1)
    scene.add(luz2)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true

    let sucio = 3
    // Distancia justa para que una esfera de diámetro `tam` llene la vista sin salirse
    const distancia = (tam: number) => {
      const vfov = (camera.fov * Math.PI) / 180
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
      return Math.max(tam / 2 / Math.sin(vfov / 2), tam / 2 / Math.sin(hfov / 2)) * 1.05
    }
    // la pieza bien visible, pero que se alcance a ver la cama alrededor
    const tamVista = cama ? Math.max(tamPieza * 2, Math.hypot(cama.x, cama.y) * 0.4) : tamPieza
    const ver = (v: Vista) => {
      // direcciones en three (Y arriba; el frente de la máquina mira hacia +Z de three)
      const dir = { iso: [0.75, 0.75, 1], arriba: [0, 1, 0.0001], frente: [0, 0.12, 1], lado: [1, 0.12, 0], cama: [0.55, 0.85, 1] }[v]
      const objetivo = v === "cama" && cama ? new THREE.Vector3(cama.x / 2, 0, -cama.y / 2) : centro
      const d = distancia(v === "cama" && mesaActual ? mesaActual.tam * 1.05 : tamVista)
      controls.target.copy(objetivo)
      camera.position.copy(new THREE.Vector3(...(dir as [number, number, number])).normalize().multiplyScalar(d).add(objetivo))
      camera.lookAt(objetivo)
      controls.update()
      sucio = 3
    }
    verRef.current = ver
    ver("iso")

    if (cama) {
      const derecho = cabe(cama, medidas)
      const girada = !derecho && cabe(cama, { x: medidas.y, y: medidas.x, z: medidas.z })
      setInfo({ medidas, cama, cabe: derecho || girada, girada })
    }
    else setInfo(null)

    let activo = true
    // se dibuja sólo cuando la cámara se mueve (o al abrir y al cambiar de tamaño)
    const animar = () => {
      if (!activo) return
      if (controls.update() || sucio > 0) {
        renderer.render(scene, camera)
        if (sucio > 0) sucio--
      }
      requestAnimationFrame(animar)
    }
    animar()

    const onResize = () => {
      const w = el.clientWidth || 300
      const h = el.clientHeight || 300
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      sucio = 3
    }
    const ro = new ResizeObserver(onResize)
    ro.observe(el)
    const quitarTema = oscuro
      ? alCambiarTema(() => {
          pintarEscena(scene)
          if (cama && mesaActual) {
            scene.remove(mesaActual.grupo)
            mesaActual.liberar()
            mesaActual = crearMesa(cama, temaClaro())
            scene.add(mesaActual.grupo)
          }
          sucio = 2
        })
      : () => {}

    return () => {
      activo = false
      verRef.current = () => {}
      quitarTema()
      ro.disconnect()
      controls.dispose()
      geo.dispose()
      mat.dispose()
      mesaActual?.liberar()
      rejilla?.geometry.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tris, color, oscuro, claveColores, mesa, camaId])

  const boton = oscuro
    ? "bg-[#0F151E]/85 text-[#C9D2E0] hover:bg-[#1C2431] hover:text-white border-[#2A3648]"
    : "bg-white/90 text-[#142033] hover:bg-white border-[#E2DED4]"

  return (
    <div style={alto ? { height: alto } : undefined} className="relative w-full h-full min-h-[300px] rounded-[12px] overflow-hidden">
      <div ref={ref} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      {mesa && info && (
        <>
          <label className={`absolute top-2 left-2 z-10 flex items-center gap-1.5 rounded-[8px] border px-2 py-1 text-[12px] ${boton}`}>
            <span className="font-semibold"><T>Cama</T></span>
            <select value={camaId} onChange={(e) => setCamaId(e.target.value)} className="bg-transparent text-[12px] outline-none" aria-label={t("Cama de la máquina")}>
              <option value="auto">{t("Automática")} ({info.cama.x} × {info.cama.y})</option>
              {CAMAS.map((c) => (
                <option key={c.id} value={c.id}>
                  {t(c.nombre)}
                </option>
              ))}
            </select>
          </label>
          <div className="absolute top-12 right-2 z-10 flex flex-col gap-1" role="group" aria-label={t("Vistas")}>
            {VISTAS.map(([v, nombre]) => (
              <button key={v} type="button" onClick={() => verRef.current(v)} className={`rounded-[7px] border px-2 py-1 text-[11.5px] font-semibold ${boton}`}>
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          <div data-testid="datos-mesa" className={`pointer-events-none absolute bottom-2 right-2 z-10 max-w-[62%] rounded-[6px] text-right px-2 py-1 text-[11.5px] ${oscuro ? "bg-black/55 text-[#C9D2E0]" : "bg-white/85 text-[#4A4943]"}`}>
            <b>{mm(info.medidas.x)} × {mm(info.medidas.y)} × {mm(info.medidas.z)}</b> <T>mm</T> · {Math.round(tris.length / 9).toLocaleString("es-MX")} <T>triángulos</T> ·{" "}
            {info.cabe ? <span className="text-[#30A46C]"><T>{info.girada ? "Cabe en la cama si la giras 90°" : "Cabe en la cama"}</T></span> : <span className="text-[#E5484D]"><T>No cabe en esta cama</T></span>}
          </div>
        </>
      )}
    </div>
  )
}
