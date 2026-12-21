"use client"

// Vista del relieve en 4 ventanas, como en los programas de CAD: Superior,
// Frontal, Derecha (ortogonales) y Perspectiva (se gira con el ratón). Con
// "una vista" sólo la perspectiva, a pantalla completa. Ejes: X ancho, Y fondo, Z alto.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef } from "react"
import { temaClaro } from "@/lib/hetna/tema-estudio"
import { alCambiarTema } from "@/lib/hetna/tema-escena"
import * as THREE from "three"
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js"

import type { Malla } from "@/lib/relieve/relieve"

type Estado3D = { persp: THREE.PerspectiveCamera; orto: THREE.OrthographicCamera[]; ctl: OrbitControls; caja: { cx: number; cy: number; L: number; alto: number } }
/** Acomoda las cámaras a la pieza. La de perspectiva sólo la primera vez, para no mover la vista mientras se dibuja. */
function encuadrar(s: Estado3D, ancho: number, alto: number, altoPieza: number, espesor: number) {
  const cx = ancho / 2, cy = alto / 2, L = Math.max(ancho, alto)
  s.caja = { cx, cy, L, alto: altoPieza }
  s.persp.near = Math.max(0.5, L / 200)
  s.persp.far = L * 50
  if (!s.persp.userData.encuadrada) {
    s.persp.position.set(cx - L * 0.7, cy - L * 1.3, L * 1.15)
    s.ctl.target.set(cx, cy, espesor)
    s.persp.userData.encuadrada = true
  }
  const [sup, fre, der] = s.orto
  sup.position.set(cx, cy, 10000)
  sup.lookAt(cx, cy, 0)
  sup.userData.ancho = ancho
  sup.userData.alto = alto
  fre.position.set(cx, -10000, altoPieza / 2)
  fre.lookAt(cx, 0, altoPieza / 2)
  fre.userData.ancho = ancho
  fre.userData.alto = altoPieza * 1.6
  der.position.set(10000, cy, altoPieza / 2)
  der.lookAt(0, cy, altoPieza / 2)
  der.userData.ancho = alto
  der.userData.alto = altoPieza * 1.6
}

/** Un vector del dibujo para verlo sobre el material en 3D. */
export type Trazo3D = { pts: [number, number][]; cerrada: boolean; color: string }
type Mirada = "iso" | "superior" | "frontal" | "derecha" | "atras" | "abajo"

export default function Relieve4Vistas({ malla, espesor, cuatro, hoja, trazos }: { malla: Malla | null; espesor: number; cuatro: boolean; /** sin relieve: se ve la hoja de material con los vectores encima */ hoja?: { ancho: number; alto: number }; trazos?: Trazo3D[] }) {
  const ref = useRef<HTMLDivElement>(null)
  const st = useRef<{ r: THREE.WebGLRenderer; escena: THREE.Scene; persp: THREE.PerspectiveCamera; orto: THREE.OrthographicCamera[]; ctl: OrbitControls; malla: THREE.Mesh | null; bloque: THREE.Mesh | null; lineas: THREE.Group | null; caja: { cx: number; cy: number; L: number; alto: number }; sucio: boolean } | null>(null)
  const cuatroRef = useRef(cuatro)
  cuatroRef.current = cuatro

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const r = new THREE.WebGLRenderer({ antialias: true })
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
    r.setScissorTest(true)
    el.appendChild(r.domElement)
    const escena = new THREE.Scene()
    escena.add(new THREE.HemisphereLight(0xffffff, 0x2a2420, 0.9))
    const sol = new THREE.DirectionalLight(0xffffff, 1.2)
    sol.position.set(-0.6, -0.8, 1.4)
    escena.add(sol)
    const persp = new THREE.PerspectiveCamera(35, 1, 1, 100000)
    persp.up.set(0, 0, 1)
    const orto = [0, 1, 2].map(() => {
      const c = new THREE.OrthographicCamera(-1, 1, 1, -1, -100000, 100000)
      c.up.set(0, 0, 1)
      return c
    })
    orto[0].up.set(0, 1, 0)
    const ctl = new OrbitControls(persp, r.domElement)
    ctl.enableDamping = true
    // giro libre en los 360°: izquierdo gira, derecho (o dos dedos) mueve, rueda acerca
    ctl.minPolarAngle = 0
    ctl.maxPolarAngle = Math.PI
    ctl.minAzimuthAngle = -Infinity
    ctl.maxAzimuthAngle = Infinity
    ctl.screenSpacePanning = true
    ctl.zoomToCursor = true
    st.current = { r, escena, persp, orto, ctl, malla: null, bloque: null, lineas: null, caja: { cx: 0, cy: 0, L: 100, alto: 10 }, sucio: true }
    ctl.addEventListener("change", () => st.current && (st.current.sucio = true))
    const ro = new ResizeObserver(() => st.current && (st.current.sucio = true))
    ro.observe(el)
    let vivo = true
    const cuadro = () => {
      if (!vivo) return
      requestAnimationFrame(cuadro)
      const s = st.current
      if (!s) return
      ctl.update()
      if (!s.sucio) return
      s.sucio = false
      const w = el.clientWidth, h = el.clientHeight
      r.setSize(w, h, false)
      r.domElement.style.width = `${w}px`
      r.domElement.style.height = `${h}px`
      const vistas: [THREE.Camera, number, number, number, number][] = cuatroRef.current
        ? [
            [s.orto[0], 0, h / 2, w / 2, h / 2],
            [s.persp, w / 2, h / 2, w / 2, h / 2],
            [s.orto[1], 0, 0, w / 2, h / 2],
            [s.orto[2], w / 2, 0, w / 2, h / 2],
          ]
        : [[s.persp, 0, 0, w, h]]
      for (const [cam, x, y, vw, vh] of vistas) {
        r.setViewport(x, y, vw, vh)
        r.setScissor(x, y, vw, vh)
        // fondo blanco o negro según el botón de la barra
        r.setClearColor(temaClaro() ? (cam === s.persp ? 0xf4f2ec : 0xebe7de) : cam === s.persp ? 0x0f151e : 0x121a26)
        if (cam instanceof THREE.PerspectiveCamera) {
          cam.aspect = vw / Math.max(1, vh)
          cam.updateProjectionMatrix()
        } else if (cam instanceof THREE.OrthographicCamera) {
          const asp = vw / Math.max(1, vh)
          // que quepa lo ancho y lo alto de la pieza en la ventana
          const half = Math.max((cam.userData.ancho || 200) * 0.55 / asp, (cam.userData.alto || 100) * 0.55)
          cam.left = -half * asp
          cam.right = half * asp
          cam.top = half
          cam.bottom = -half
          cam.updateProjectionMatrix()
        }
        r.render(s.escena, cam)
      }
    }
    cuadro()
    const quitarTema = alCambiarTema(() => st.current && (st.current.sucio = true))
    return () => {
      vivo = false
      quitarTema()
      ro.disconnect()
      ctl.dispose()
      r.dispose()
      if (r.domElement.parentNode === el) el.removeChild(r.domElement)
      st.current = null
    }
  }, [])

  useEffect(() => {
    const s = st.current
    if (s) s.sucio = true
  }, [cuatro])

  // la superficie: una malla de hasta 300 × 300 vértices
  useEffect(() => {
    const s = st.current
    if (!s) return
    for (const o of [s.malla, s.bloque]) {
      if (!o) continue
      s.escena.remove(o)
      o.geometry.dispose()
      ;(o.material as THREE.Material).dispose()
    }
    s.malla = s.bloque = null
    if (!malla) {
      if (hoja) {
        // sólo vectores: la hoja de material tal cual, para girarla y ver el dibujo encima
        const bloque = new THREE.Mesh(new THREE.BoxGeometry(hoja.ancho, hoja.alto, Math.max(0.1, espesor)), new THREE.MeshStandardMaterial({ color: 0xc9a26b, roughness: 0.7 }))
        bloque.position.set(hoja.ancho / 2, hoja.alto / 2, espesor / 2)
        s.bloque = bloque
        s.escena.add(bloque)
        encuadrar(s, hoja.ancho, hoja.alto, espesor, espesor)
      }
      s.sucio = true
      return
    }
    const paso = Math.max(1, Math.ceil(Math.max(malla.nx, malla.ny) / 300))
    const vx = Math.floor((malla.nx - 1) / paso) + 1, vy = Math.floor((malla.ny - 1) / paso) + 1
    const geo = new THREE.PlaneGeometry(malla.ancho, malla.alto, vx - 1, vy - 1)
    const pos = geo.attributes.position as THREE.BufferAttribute
    for (let j = 0; j < vy; j++)
      for (let i = 0; i < vx; i++) {
        // PlaneGeometry: filas de arriba (y+) hacia abajo
        const k = j * vx + i
        const mj = Math.min(malla.ny - 1, (vy - 1 - j) * paso), mi = Math.min(malla.nx - 1, i * paso)
        pos.setXYZ(k, i * paso * malla.res, mj * malla.res, espesor + malla.z[mj * malla.nx + mi])
      }
    pos.needsUpdate = true
    geo.computeVertexNormals()
    const mat = new THREE.MeshStandardMaterial({ color: 0xc9a26b, roughness: 0.55, metalness: 0.02, side: THREE.DoubleSide })
    s.malla = new THREE.Mesh(geo, mat)
    s.escena.add(s.malla)
    // el bloque de material debajo
    // un poco más bajo que la superficie para que no se peleen en pantalla
    const L0 = Math.max(malla.ancho, malla.alto), hueco = Math.min(espesor * 0.5, Math.max(0.3, L0 * 0.002))
    const bloque = new THREE.Mesh(new THREE.BoxGeometry(malla.ancho, malla.alto, Math.max(0.1, espesor - hueco)), new THREE.MeshStandardMaterial({ color: 0x9c7a4f, roughness: 0.7 }))
    bloque.position.set(malla.ancho / 2, malla.alto / 2, (espesor - hueco) / 2)
    s.bloque = bloque
    s.escena.add(bloque)
    let zmax = 0
    for (let i = 0; i < malla.z.length; i++) if (malla.z[i] > zmax) zmax = malla.z[i]
    encuadrar(s, malla.ancho, malla.alto, espesor + zmax, espesor)
    s.sucio = true
  }, [malla, espesor, hoja?.ancho, hoja?.alto])

  // los vectores del dibujo, pintados sobre la cara de arriba del material
  useEffect(() => {
    const s = st.current
    if (!s) return
    if (s.lineas) {
      s.escena.remove(s.lineas)
      s.lineas.traverse((o) => { if (o instanceof THREE.Line) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
      s.lineas = null
    }
    if (trazos?.length && !malla) {
      const g = new THREE.Group()
      const mats = new Map<string, THREE.LineBasicMaterial>()
      for (const tr of trazos) {
        if (tr.pts.length < 2) continue
        const v: number[] = []
        for (const [x, y] of tr.pts) v.push(x, y, 0)
        const geo = new THREE.BufferGeometry()
        geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3))
        let m = mats.get(tr.color)
        if (!m) mats.set(tr.color, (m = new THREE.LineBasicMaterial({ color: new THREE.Color(tr.color) })))
        g.add(tr.cerrada ? new THREE.LineLoop(geo, m) : new THREE.Line(geo, m))
      }
      // un pelo arriba de la cara para que la línea no se pelee con el material
      g.position.z = espesor + Math.max(0.05, s.caja.L * 0.0006)
      s.lineas = g
      s.escena.add(g)
    }
    s.sucio = true
  }, [trazos, malla, espesor])

  const mirar = (m: Mirada) => {
    const s = st.current
    if (!s) return
    const { cx, cy, L, alto } = s.caja
    const d = L * 2.3 // con el lente de 35° la pieza entera cabe con margen
    const desde: Record<Mirada, [number, number, number]> = {
      iso: [cx - L * 0.7, cy - L * 1.3, L * 1.15],
      // la superior y la de abajo llevan un pelo de inclinación: justo en el polo la cámara no sabe hacia dónde es «arriba»
      superior: [cx, cy - d * 0.001, d],
      abajo: [cx, cy - d * 0.001, -d],
      frontal: [cx, cy - d, alto / 2],
      atras: [cx, cy + d, alto / 2],
      derecha: [cx + d, cy, alto / 2],
    }
    s.persp.position.set(...desde[m])
    s.ctl.target.set(cx, cy, m === "iso" ? alto : alto / 2)
    s.ctl.update()
    s.sucio = true
  }


  const etiqueta = "pointer-events-none absolute rounded-[6px] bg-black/55 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-white/85"
  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="h-full w-full cursor-grab active:cursor-grabbing" />
      {cuatro ? (
        <>
          <span className={`${etiqueta} left-2 top-2`}>Superior</span>
          <span className={`${etiqueta} left-[calc(50%+8px)] top-2`}>Perspectiva</span>
          <span className={`${etiqueta} left-2 top-[calc(50%+8px)]`}>Frontal</span>
          <span className={`${etiqueta} left-[calc(50%+8px)] top-[calc(50%+8px)]`}>Derecha</span>
          <span className="pointer-events-none absolute left-1/2 top-0 h-full w-px bg-white/15" />
          <span className="pointer-events-none absolute left-0 top-1/2 h-px w-full bg-white/15" />
        </>
      ) : (
        <>
          <div className="absolute left-2 top-2 flex flex-wrap gap-1" data-testid="miradas-3d">
            {([["iso", "Isométrica"], ["superior", "Arriba"], ["frontal", "Frente"], ["derecha", "Derecha"], ["atras", "Atrás"], ["abajo", "Abajo"]] as const).map(([m, n]) => (
              <button key={m} type="button" onClick={() => mirar(m)} className="rounded-[6px] bg-black/60 px-2 py-1 text-[11.5px] font-semibold text-white/90 hover:bg-[#F07A1A] hover:text-white">
                <T>{n}</T>
              </button>
            ))}
          </div>
          <span className={`${etiqueta} bottom-2 left-2`}><T>Arrastra: girar · Botón derecho: mover · Rueda: acercar</T></span>
        </>
      )}
    </div>
  )
}
