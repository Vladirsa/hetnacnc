"use client"

import { T, useIdioma, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"
import { alCambiarTema, pintarEscena } from "@/lib/hetna/tema-escena"
import { useTemaClaro } from "@/lib/hetna/tema-estudio"
import { type Cama, cabe, crearMesa, girar, medidasDe, medir } from "@/lib/hetna/mesa-3d"
import { camaPara, useCamaElegida } from "@/lib/hetna/cama-elegida"
import { SelectorCama } from "@/components/hetna/estudio3d/SelectorCama"
import * as THREE from "three"
import { crearRendererSeguro } from "@/lib/hetna/webgl-seguro"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

import { type TramoColor, coloresPorVertice } from "@/lib/generador/colores-vista"

// Vista 3D de una malla de triángulos (9 números por triángulo, en mm, Z hacia
// arriba). La usan las herramientas que producen STL: extruir, litofanías…
//
// Con `mesa` (por omisión) la pieza se ve sobre la cama de la máquina: cuadrícula en mm con
// números, regla de altura, ejes X/Y/Z y el volumen de trabajo (lib/hetna/mesa-3d). Se elige la
// cama (o "auto", la más chica donde cabe), se cambia la vista (arriba, frente, lado, 3D) y abajo
// se ven las medidas, los triángulos y si cabe.
//
// El visor (escena, cámara, controles, WebGL) se crea una vez; al mover un control sólo se cambia
// la pieza, y la mesa sólo si cambia la cama o el tema.

type Vista = "iso" | "arriba" | "frente" | "lado" | "cama"
const VISTAS: [Vista, string][] = [
  ["iso", "3D"],
  ["arriba", "Arriba"],
  ["frente", "Frente"],
  ["lado", "Lado"],
  ["cama", "Cama"],
]
// direcciones de la cámara en three (Y arriba; el frente de la máquina mira hacia +Z de three)
const DIRECCION: Record<Vista, THREE.Vector3> = {
  iso: new THREE.Vector3(0.75, 0.75, 1).normalize(),
  arriba: new THREE.Vector3(0, 1, 0.0001).normalize(),
  frente: new THREE.Vector3(0, 0.12, 1).normalize(),
  lado: new THREE.Vector3(1, 0.12, 0).normalize(),
  cama: new THREE.Vector3(0.55, 0.85, 1).normalize(),
}

// Cómo se pinta la pieza (cotizador: ver el modelo de varias formas)
type Modo = "solido" | "alambre" | "rayos" | "caras"
const MODOS: [Modo, string][] = [
  ["solido", "Sólido"],
  ["alambre", "Alambre"],
  ["rayos", "Rayos X"],
  ["caras", "Caras"],
]
function aplicarModo(mat: THREE.MeshStandardMaterial, modo: Modo) {
  mat.wireframe = modo === "alambre"
  mat.transparent = modo === "rayos"
  mat.opacity = modo === "rayos" ? 0.32 : 1
  mat.depthWrite = modo !== "rayos"
  mat.flatShading = modo === "caras"
  mat.needsUpdate = true
}

const mm = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10)

type Visor = { scene: THREE.Scene; camera: THREE.PerspectiveCamera; controls: OrbitControls; redibujar: () => void }
type Info = { medidas: { x: number; y: number; z: number }; cama: Cama; auto: Cama; cabe: boolean; girada: boolean }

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
  tris: ArrayLike<number>
  alto?: number
  oscuro?: boolean
  color?: number
  colores?: TramoColor[]
  mesa?: boolean
}) {
  const t = useT()
  const idioma = useIdioma()
  const claro = useTemaClaro()
  const ref = useRef<HTMLDivElement>(null)
  const visorRef = useRef<Visor | null>(null)
  const verRef = useRef<(v: Vista) => void>(() => {})
  const encuadreRef = useRef("")
  // la cama elegida es la misma en todos los visores (lib/hetna/cama-elegida)
  const elegida = useCamaElegida()
  const [info, setInfo] = useState<Info | null>(null)
  const [modo, setModo] = useState<Modo>("solido")
  const matRef = useRef<THREE.MeshStandardMaterial | null>(null)
  const modoRef = useRef<Modo>("solido")
  useEffect(() => {
    modoRef.current = modo
    if (matRef.current) {
      aplicarModo(matRef.current, modo)
      visorRef.current?.redibujar()
    }
  }, [modo])
  const claveColores = colores?.map((c) => `${c.triangulos}${c.hex}`).join(",") || ""

  // 1) el visor: una vez por montaje (o si la página cambia de oscuro a claro)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const scene = new THREE.Scene()
    scene.background = new THREE.Color(oscuro ? 0x0f151e : 0xffffff)
    // en los estudios (oscuro) sigue el botón ☀️/🌙 de la barra
    if (oscuro) pintarEscena(scene)

    const camera = new THREE.PerspectiveCamera(42, Math.max(1, el.clientWidth) / Math.max(1, el.clientHeight), 0.5, 20000)
    const renderer = crearRendererSeguro(el)
    // Sin WebGL queda el aviso en el recuadro; al salir se quita (Fase 11)
    if (!renderer) return () => el.querySelector("[data-sin-3d]")?.remove()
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

    let activo = true
    // se dibuja sólo cuando la cámara se mueve (o al cambiar algo)
    let sucio = 3
    const animar = () => {
      if (!activo) return
      if (controls.update() || sucio > 0) {
        renderer.render(scene, camera)
        if (sucio > 0) sucio--
      }
      requestAnimationFrame(animar)
    }
    animar()
    visorRef.current = { scene, camera, controls, redibujar: () => (sucio = 3) }

    const ro = new ResizeObserver(() => {
      const w = el.clientWidth || 300
      const h = el.clientHeight || 300
      renderer.setSize(w, h)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      sucio = 3
    })
    ro.observe(el)
    const quitarTema = oscuro
      ? alCambiarTema(() => {
          pintarEscena(scene)
          sucio = 2
        })
      : () => {}

    return () => {
      activo = false
      visorRef.current = null
      encuadreRef.current = ""
      quitarTema()
      ro.disconnect()
      controls.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      if (renderer.domElement.parentNode === el) el.removeChild(renderer.domElement)
    }
  }, [oscuro])

  const caja = tris.length >= 9 ? medir(tris) : null
  const medidas = caja ? medidasDe(caja) : null
  const elegidaCama = medidas ? camaPara(elegida, medidas) : null
  const auto = elegidaCama?.auto ?? null
  const cama = mesa && elegidaCama ? elegidaCama.cama : null
  // (con las medidas: "tu máquina" puede cambiar de tamaño sin cambiar de id)
  const idCama = cama ? `${cama.id}:${cama.x}x${cama.y}x${cama.z}` : ""
  const mesaClara = !oscuro || claro

  // 2) la mesa: sólo cuando cambia la cama o el tema
  useEffect(() => {
    const v = visorRef.current
    if (!v || !cama) return
    const m = crearMesa(cama, mesaClara)
    // planos de la cámara a la medida de la cama (en la CNC, el cercano más lejos: menos parpadeo)
    v.camera.near = Math.max(0.5, m.tam / 2000)
    v.camera.far = Math.max(20000, m.tam * 20)
    v.camera.updateProjectionMatrix()
    v.scene.add(m.grupo)
    v.redibujar()
    return () => {
      v.scene.remove(m.grupo)
      m.liberar()
      v.redibujar()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idCama, mesaClara, oscuro])

  // 3) la pieza: cada vez que cambian los triángulos o los colores
  useEffect(() => {
    const v = visorRef.current
    if (!v || !caja || !medidas) {
      setInfo(null)
      return
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.Float32BufferAttribute(tris, 3))
    geo.computeVertexNormals()
    const col = coloresPorVertice(colores, tris.length / 9)
    if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3))
    const mat = new THREE.MeshStandardMaterial({ color: col ? 0xffffff : color, vertexColors: !!col, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide })
    aplicarModo(mat, modoRef.current)
    matRef.current = mat
    const malla = new THREE.Mesh(geo, mat)

    // en coordenadas de máquina: la pieza centrada en su caja y apoyada en Z = 0 …
    malla.position.set(-(caja.x0 + caja.x1) / 2, -(caja.y0 + caja.y1) / 2, -caja.z0)
    const derecho = cama ? cabe(cama, medidas) : true
    const girada = !!cama && !derecho && cabe(cama, girar(medidas))
    const pivote = new THREE.Group()
    pivote.add(malla)
    // … girada 90° si sólo así cabe, y al centro de la cama (o al origen, sin mesa)
    if (girada) pivote.rotation.z = Math.PI / 2
    if (cama) pivote.position.set(cama.x / 2, cama.y / 2, 0)
    else pivote.position.set(0, 0, -medidas.z / 2)
    // el dibujo está en XY con Z arriba; three mira con Y arriba
    const grupo = new THREE.Group()
    grupo.rotation.x = -Math.PI / 2
    grupo.add(pivote)
    v.scene.add(grupo)

    const tamPieza = Math.hypot(medidas.x, medidas.y, medidas.z) || 1
    let rejilla: THREE.GridHelper | null = null
    if (!cama) {
      rejilla = new THREE.GridHelper(Math.ceil(tamPieza * 1.5), 20, 0xd9d5c9, 0xe7e4dc)
      rejilla.position.y = -medidas.z / 2 - 0.5
      v.scene.add(rejilla)
    }

    // centro de la pieza en three: máquina (x, y, z) → three (x, z, −y)
    const centro = cama ? new THREE.Vector3(cama.x / 2, medidas.z / 2, -cama.y / 2) : new THREE.Vector3(0, 0, 0)
    // la pieza bien visible, pero que se alcance a ver la cama alrededor
    const tamVista = cama ? Math.max(tamPieza * 2, Math.hypot(cama.x, cama.y) * 0.4) : tamPieza
    const ver = (vista: Vista) => {
      const { camera, controls } = v
      const vfov = (camera.fov * Math.PI) / 180
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
      const tam = vista === "cama" && cama ? Math.hypot(cama.x, cama.y) * 1.05 : tamVista
      const d = Math.max(tam / 2 / Math.sin(vfov / 2), tam / 2 / Math.sin(hfov / 2)) * 1.05
      const objetivo = vista === "cama" && cama ? new THREE.Vector3(cama.x / 2, 0, -cama.y / 2) : centro
      controls.target.copy(objetivo)
      camera.position.copy(DIRECCION[vista]).multiplyScalar(d).add(objetivo)
      camera.lookAt(objetivo)
      controls.update()
      v.redibujar()
    }
    verRef.current = ver
    // se encuadra al abrir y al cambiar de cama; al mover un control, la cámara se queda donde está
    const clave = cama ? idCama : "sin-mesa"
    if (encuadreRef.current !== clave) {
      encuadreRef.current = clave
      ver("iso")
    }
    v.redibujar()
    setInfo(cama && auto ? { medidas, cama, auto, cabe: derecho || girada, girada } : null)

    return () => {
      v.scene.remove(grupo)
      if (rejilla) {
        v.scene.remove(rejilla)
        rejilla.geometry.dispose()
        ;(rejilla.material as THREE.Material).dispose()
      }
      geo.dispose()
      mat.dispose()
      if (matRef.current === mat) matRef.current = null
      verRef.current = () => {}
      v.redibujar()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tris, color, claveColores, idCama, oscuro])

  const enOscuro = oscuro && !claro
  const boton = enOscuro
    ? "bg-[#0F151E]/85 text-[#C9D2E0] hover:bg-[#1C2431] hover:text-white border-[#2A3648]"
    : "bg-white/90 text-[#142033] hover:bg-white border-[#E2DED4]"

  return (
    <div style={alto ? { height: alto } : undefined} className={`relative w-full rounded-[12px] overflow-hidden ${alto ? "" : "h-full min-h-[260px]"}`}>
      <div ref={ref} className="absolute inset-0 cursor-grab active:cursor-grabbing" />
      {mesa && info && (
        <>
          <SelectorCama elegida={elegida} auto={info.auto} className={`absolute top-2 left-2 z-10 max-w-[calc(100%-11rem)] rounded-[8px] border px-2 py-1 text-[12px] ${boton}`} />
          {/* en visores bajos (vista previa del cotizador, 220–260 px) las vistas van en fila */}
          <div className={`absolute top-12 right-2 z-10 flex gap-1 ${alto && alto < 320 ? "flex-row" : "flex-col"}`} role="group" aria-label={t("Vistas")}>
            {VISTAS.map(([v, nombre]) => (
              <button key={v} type="button" onClick={() => verRef.current(v)} className={`rounded-[7px] border px-2 py-1 text-[11.5px] font-semibold ${boton}`}>
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          <div className="absolute top-12 left-2 z-10 flex flex-wrap gap-1 max-w-[calc(100%-9rem)]" role="group" aria-label={t("Modo de vista")}>
            {MODOS.map(([m, nombre]) => (
              <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)} className={`rounded-[7px] border px-2 py-1 text-[11.5px] font-semibold ${boton} ${modo === m ? "!border-[#C2560A] !text-[#C2560A]" : ""}`}>
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          {/* en móvil, arriba de la ayuda de Visor3D (abajo a la izquierda); en pantalla ancha, a su lado */}
          <div data-testid="datos-mesa" className={`pointer-events-none absolute bottom-10 right-2 z-10 max-w-[calc(100%-1rem)] rounded-[6px] px-2 py-1 text-right text-[11.5px] sm:bottom-2 sm:max-w-[62%] ${enOscuro ? "bg-black/55 text-[#C9D2E0]" : "bg-white/85 text-[#4A4943]"}`}>
            <b>{mm(info.medidas.x)} × {mm(info.medidas.y)} × {mm(info.medidas.z)}</b> <T>mm</T> · {Math.round(tris.length / 9).toLocaleString(idioma === "en" ? "en-US" : "es-MX")} <T>triángulos</T> ·{" "}
            {info.cabe ? (
              <span className="text-[#30A46C]"><T>{info.girada ? "Cabe en la cama girada 90°" : "Cabe en la cama"}</T></span>
            ) : (
              <span className="text-[#E5484D]"><T>No cabe en esta cama</T></span>
            )}
          </div>
        </>
      )}
    </div>
  )
}
