"use client"

import { useEffect, useRef, useState } from "react"
import type * as Tres from "three"

import { T } from "@/components/hetna/i18n/Idioma"

// Visor de ejemplos reales de "Imagen a 3D" (dic 2026, idea de Vlado tomada de
// Hunyuan 3D): el modelo que generó la IA se gira en la página y se cambia entre
// "Con color", "Solo forma" (modelo blanco, como para imprimir) y "Malla".
// El GLB pesa varios MB: se baja sólo cuando la persona toca "Gíralo en 3D",
// por /api/muestras-3d/<id>/modelo (mismo dominio, sin CORS). three.js se carga
// también hasta ese momento, para no hacer lenta la página.

export type MuestraVisor = { id: string; titulo: string; foto: string; modelo: string; tipo?: string }
type Modo = "color" | "forma" | "malla"

const GRIS = 0xc9ced6

export function VisorMuestras3D({ muestras }: { muestras: MuestraVisor[] }) {
  const [sel, setSel] = useState(0)
  const [activo, setActivo] = useState(false)
  const [modo, setModo] = useState<Modo>("color")
  const [estado, setEstado] = useState<"quieto" | "cargando" | "listo" | "error">("quieto")
  const lienzo = useRef<HTMLDivElement>(null)
  const ctrl = useRef<{ modo: (m: Modo) => void } | null>(null)
  const m = muestras[sel]
  const soloForma = m?.tipo === "Geometry"

  useEffect(() => {
    if (soloForma && modo === "color") setModo("forma")
  }, [soloForma, modo])

  useEffect(() => {
    ctrl.current?.modo(modo)
  }, [modo])

  useEffect(() => {
    if (!activo || !m || !lienzo.current) return
    let vivo = true
    let limpiar = () => {}
    setEstado("cargando")
    ;(async () => {
      const THREE = await import("three")
      const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js")
      const { GLTFLoader } = await import("three/examples/jsm/loaders/GLTFLoader.js")
      const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js")
      const caja = lienzo.current
      if (!vivo || !caja) return

      const ancho = caja.clientWidth
      const alto = caja.clientHeight
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(ancho, alto)
      renderer.outputColorSpace = THREE.SRGBColorSpace
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      caja.appendChild(renderer.domElement)

      const escena = new THREE.Scene()
      const pmrem = new THREE.PMREMGenerator(renderer)
      escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
      escena.environmentIntensity = 0.7
      const luz = new THREE.DirectionalLight(0xffffff, 1.1)
      luz.position.set(3, 5, 4)
      escena.add(luz)
      const rejilla = new THREE.GridHelper(8, 32, 0x3a4a63, 0x243249)
      escena.add(rejilla)

      const camara = new THREE.PerspectiveCamera(32, ancho / alto, 0.01, 100)
      const controles = new OrbitControls(camara, renderer.domElement)
      controles.enableDamping = true
      controles.autoRotate = true
      controles.autoRotateSpeed = 1.6
      controles.enablePan = false
      controles.addEventListener("start", () => { controles.autoRotate = false })

      const gris = new THREE.MeshStandardMaterial({ color: GRIS, roughness: 0.82, metalness: 0 })
      const alambre = new THREE.MeshBasicMaterial({ color: 0xff8a47, wireframe: true, transparent: true, opacity: 0.22 })
      const originales = new Map<Tres.Mesh, Tres.Material | Tres.Material[]>()
      const alambres: Tres.Mesh[] = []

      let cuadro = 0
      const dibujar = () => {
        cuadro = requestAnimationFrame(dibujar)
        controles.update()
        renderer.render(escena, camara)
      }

      const alCambiarTam = () => {
        const w = caja.clientWidth
        const h = caja.clientHeight
        renderer.setSize(w, h)
        camara.aspect = w / h
        camara.updateProjectionMatrix()
      }
      const ro = new ResizeObserver(alCambiarTam)
      ro.observe(caja)

      limpiar = () => {
        cancelAnimationFrame(cuadro)
        ro.disconnect()
        controles.dispose()
        escena.traverse((o) => {
          const malla = o as Tres.Mesh
          if (malla.isMesh) {
            malla.geometry?.dispose()
            const mats = Array.isArray(malla.material) ? malla.material : [malla.material]
            mats.forEach((x: Tres.Material | undefined) => x?.dispose())
          }
        })
        originales.forEach((mat) => (Array.isArray(mat) ? mat : [mat]).forEach((x) => x.dispose()))
        gris.dispose()
        alambre.dispose()
        pmrem.dispose()
        renderer.dispose()
        renderer.domElement.remove()
      }

      new GLTFLoader().load(
        `/api/muestras-3d/${m.id}/modelo`,
        (gltf) => {
          if (!vivo) return
          const modelo = gltf.scene
          // Centrar, llevar a 2 unidades de alto/ancho y apoyar sobre la rejilla
          const bb = new THREE.Box3().setFromObject(modelo)
          const tam = bb.getSize(new THREE.Vector3())
          const escala = 2 / Math.max(tam.x, tam.y, tam.z, 0.0001)
          modelo.scale.setScalar(escala)
          const bb2 = new THREE.Box3().setFromObject(modelo)
          const centro = bb2.getCenter(new THREE.Vector3())
          modelo.position.sub(new THREE.Vector3(centro.x, bb2.min.y, centro.z))
          escena.add(modelo)
          // primero se juntan las mallas y luego se les cuelga el alambre (si se
          // agrega dentro de traverse, lo recorre otra vez sin fin)
          const mallas: Tres.Mesh[] = []
          modelo.traverse((o) => {
            if ((o as Tres.Mesh).isMesh) mallas.push(o as Tres.Mesh)
          })
          for (const malla of mallas) {
            originales.set(malla, malla.material)
            const w = new THREE.Mesh(malla.geometry, alambre)
            w.visible = false
            malla.add(w)
            alambres.push(w)
          }
          const altura = (bb2.max.y - bb2.min.y) || 2
          controles.target.set(0, altura / 2, 0)
          camara.position.set(0, altura * 0.8, 5.6)
          controles.update()

          ctrl.current = {
            modo: (x: Modo) => {
              originales.forEach((mat, malla) => {
                malla.material = x === "color" ? mat : gris
              })
              alambres.forEach((w) => { w.visible = x === "malla" })
            },
          }
          ctrl.current.modo(soloForma ? "forma" : modo)
          setEstado("listo")
          dibujar()
        },
        undefined,
        () => {
          if (vivo) setEstado("error")
        }
      )
    })().catch(() => {
      if (vivo) setEstado("error")
    })
    return () => {
      vivo = false
      ctrl.current = null
      limpiar()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activo, sel])

  if (!m) return null

  const boton = (id: Modo, texto: string, deshabilitado = false) => (
    <button
      key={id}
      type="button"
      disabled={deshabilitado}
      aria-pressed={modo === id}
      onClick={() => setModo(id)}
      className={`min-h-[40px] rounded-[10px] px-3.5 text-[13.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${
        modo === id ? "bg-[#E8792B] text-white" : "bg-white/10 text-white hover:bg-white/20"
      }`}
    >
      <T>{texto}</T>
    </button>
  )

  return (
    <div className="grid gap-5 lg:grid-cols-[1.55fr_1fr]" data-testid="visor-muestras-3d">
      <div
        className="relative aspect-[4/3] overflow-hidden rounded-[22px] border border-[#243249]"
        style={{ background: "radial-gradient(110% 80% at 50% 20%, #22314A, #0E1622 75%)" }}
      >
        <div ref={lienzo} className="absolute inset-0" />
        {estado !== "listo" && (
          <div className="absolute inset-0 grid place-items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={m.modelo} alt={`Modelo 3D generado: ${m.titulo}`} className="absolute inset-0 h-full w-full object-contain opacity-90" />
            {estado === "quieto" && (
              <button
                type="button"
                onClick={() => setActivo(true)}
                className="relative inline-flex min-h-[52px] items-center gap-2 rounded-full bg-[#B34D07] px-6 text-[16px] font-bold text-white shadow-[0_10px_30px_rgba(0,0,0,0.35)] hover:bg-[#9A4206]"
              >
                ⟲ <T>Gíralo en 3D</T>
              </button>
            )}
            {estado === "cargando" && (
              <span className="relative rounded-full bg-black/60 px-4 py-2 text-[14px] font-semibold text-white"><T>Cargando el modelo 3D…</T></span>
            )}
            {estado === "error" && (
              <span className="relative rounded-full bg-black/60 px-4 py-2 text-[14px] font-semibold text-white"><T>No se pudo cargar el modelo. Intenta con otro ejemplo.</T></span>
            )}
          </div>
        )}
        <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2">
          {boton("color", "Con color", soloForma)}
          {boton("forma", "Solo forma")}
          {boton("malla", "Malla")}
          {estado === "listo" && (
            <span className="ml-auto hidden rounded-full bg-black/40 px-3 py-1 text-[12px] text-white/80 sm:inline"><T>Arrastra para girar · rueda para acercar</T></span>
          )}
        </div>
        <span className="absolute left-3 top-3 rounded-full bg-[#E8792B] px-3 py-1 text-[12px] font-extrabold tracking-[0.06em] text-white"><T>MODELO 3D REAL</T></span>
      </div>

      <div className="flex flex-col gap-4">
        <figure className="relative m-0 overflow-hidden rounded-[18px] border border-[#ECEAE4] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={m.foto} alt={`Foto original: ${m.titulo}`} className="aspect-[4/3] w-full object-contain" />
          <figcaption className="absolute left-3 top-3 rounded-full bg-[#142033] px-3 py-1 text-[12px] font-bold text-white"><T>Foto de entrada</T></figcaption>
        </figure>
        <div>
          <p className="m-0 text-[18px] font-bold text-[#142033]"><T>{m.titulo}</T></p>
          <p className="m-0 mt-1 text-[14px] leading-relaxed text-[#5C5B55]">
            <T>Una sola foto → modelo con color y su forma lista para imprimir o maquinar.</T>
          </p>
        </div>
        {muestras.length > 1 && (
          <ul className="m-0 grid list-none grid-cols-4 gap-2 p-0" aria-label="Otros ejemplos">
            {muestras.map((x, i) => (
              <li key={x.id}>
                <button
                  type="button"
                  onClick={() => { setSel(i); setEstado(activo ? "cargando" : "quieto") }}
                  aria-pressed={i === sel}
                  aria-label={x.titulo}
                  className={`block aspect-square w-full overflow-hidden rounded-[12px] border-2 bg-white ${i === sel ? "border-[#B34D07]" : "border-[#ECEAE4] hover:border-[#E3B992]"}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={x.foto} alt="" loading="lazy" className="h-full w-full object-contain" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
