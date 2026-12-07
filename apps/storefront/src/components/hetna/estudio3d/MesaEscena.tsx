"use client"

// La mesa de trabajo (lib/hetna/mesa-3d) para cualquier visor three.js que ya tenga su escena,
// cámara y controles: cuadrícula en mm con números, regla de altura, ejes X/Y/Z, el volumen de la
// cama, selector de cama, botones de vista (3D, arriba, frente, lado, cama) y la barra de medidas.
//
// No mueve la pieza del visor (sus selecciones, arrastres y explosiones siguen igual): mide la
// pieza en la escena y pone la cama debajo, centrada y a la altura de su base. Si la pieza sólo
// cabe girada, se gira la cama. Malla3D hace lo mismo para mallas sueltas.
//
// Uso: llamar el hook DESPUÉS del useEffect que crea la escena, pasar `clave` que cambie cuando
// la pieza cambie (o cuando la escena quede lista) y pintar `overlay` dentro del contenedor
// relativo del visor. El visor debe quitar su propia rejilla o piso.

import { T, useIdioma, useT } from "@/components/hetna/i18n/Idioma"
import { useEffect, useRef, useState } from "react"
import { useTemaClaro } from "@/lib/hetna/tema-estudio"
import { CAMAS, type Cama, cabe, camaAuto, crearMesa, girar } from "@/lib/hetna/mesa-3d"
import * as THREE from "three"

export type VistaMesa = "iso" | "arriba" | "frente" | "lado" | "cama"
const VISTAS: [VistaMesa, string][] = [
  ["iso", "3D"],
  ["arriba", "Arriba"],
  ["frente", "Frente"],
  ["lado", "Lado"],
  ["cama", "Cama"],
]
// direcciones de la cámara en three (Y arriba; el frente de la máquina mira hacia +Z de three)
const DIRECCION: Record<VistaMesa, THREE.Vector3> = {
  iso: new THREE.Vector3(0.75, 0.75, 1).normalize(),
  arriba: new THREE.Vector3(0, 1, 0.0001).normalize(),
  frente: new THREE.Vector3(0, 0.12, 1).normalize(),
  lado: new THREE.Vector3(1, 0.12, 0).normalize(),
  cama: new THREE.Vector3(0.55, 0.85, 1).normalize(),
}

const mm = (n: number) => (n >= 100 ? Math.round(n) : Math.round(n * 10) / 10)

export type VisorMesa = {
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  controls: { target: THREE.Vector3; update: () => unknown }
  redibujar: () => void
}

type Info = { medidas: { x: number; y: number; z: number }; auto: Cama; cabe: boolean; girada: boolean }

export function useMesaEscena({
  visor,
  objeto,
  clave,
  oscuro,
  armado = false,
  triangulos,
  activa = true,
  compacto = false,
  encuadrar = true,
  clases = {},
}: {
  visor: () => VisorMesa | null
  objeto: () => THREE.Object3D | null
  // cambia cuando la pieza cambia de forma o la escena queda lista
  clave: unknown
  oscuro: boolean
  // pieza armada (mueble, caja): sin el aviso de si cabe en la cama
  armado?: boolean
  triangulos?: number
  activa?: boolean
  // sólo el selector de cama con el aviso (el visor ya tiene sus vistas y su barra de medidas)
  compacto?: boolean
  // encuadrar la cámara al abrir y al cambiar de cama (el visor puede tener su propio encuadre)
  encuadrar?: boolean
  // posiciones del selector, los botones y la barra si chocan con los del visor
  clases?: { cama?: string; vistas?: string; datos?: string }
}) {
  const t = useT()
  const idioma = useIdioma()
  const claro = useTemaClaro()
  const mesaClara = !oscuro || claro
  const [camaId, setCamaId] = useState("auto")
  const [info, setInfo] = useState<Info | null>(null)
  const verRef = useRef<(v: VistaMesa) => void>(() => {})
  const encuadreRef = useRef("")
  // el visor y la pieza se leen al correr el efecto (refs del visor)
  const visorRef = useRef(visor)
  const objetoRef = useRef(objeto)
  visorRef.current = visor
  objetoRef.current = objeto

  useEffect(() => {
    const v = activa ? visorRef.current() : null
    const o = activa ? objetoRef.current() : null
    if (!v || !o) {
      setInfo(null)
      verRef.current = () => {}
      return
    }
    o.updateMatrixWorld(true)
    const caja = new THREE.Box3().setFromObject(o)
    if (caja.isEmpty()) {
      setInfo(null)
      return
    }
    const tam3 = caja.getSize(new THREE.Vector3())
    // three (x, y arriba, z) → máquina (x, y al fondo, z arriba)
    const medidas = { x: tam3.x, y: tam3.z, z: tam3.y }
    const auto = camaAuto(medidas)
    const cama = camaId === "auto" ? auto : CAMAS.find((c) => c.id === camaId) ?? auto
    const derecho = cabe(cama, medidas)
    const girada = !derecho && cabe(cama, girar(medidas))

    const mesa = crearMesa(cama, mesaClara)
    const centro = caja.getCenter(new THREE.Vector3())
    // la cama centrada bajo la pieza, a la altura de su base (girada 90° si sólo así cabe)
    const pivote = new THREE.Group()
    pivote.position.set(centro.x, caja.min.y, centro.z)
    if (girada) pivote.rotation.y = Math.PI / 2
    mesa.grupo.position.set(-cama.x / 2, 0, cama.y / 2)
    pivote.add(mesa.grupo)
    v.scene.add(pivote)
    // (se guardan los planos del visor y se devuelven al quitar la mesa)
    const { near, far } = v.camera
    v.camera.near = Math.max(0.5, mesa.tam / 2000)
    v.camera.far = Math.max(20000, mesa.tam * 20)
    v.camera.updateProjectionMatrix()

    const tamPieza = Math.hypot(tam3.x, tam3.y, tam3.z) || 1
    // la pieza bien visible, pero que se alcance a ver la cama alrededor
    const tamVista = Math.max(tamPieza * 1.6, Math.min(mesa.tam * 0.4, tamPieza * 4))
    const ver = (vista: VistaMesa) => {
      const { camera, controls } = v
      const vfov = (camera.fov * Math.PI) / 180
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect)
      const tam = vista === "cama" ? Math.max(mesa.tam * 1.05, tamPieza) : tamVista
      const d = Math.max(tam / 2 / Math.sin(vfov / 2), tam / 2 / Math.sin(hfov / 2)) * 1.05
      const objetivo = vista === "cama" ? pivote.position.clone() : centro.clone()
      controls.target.copy(objetivo)
      camera.position.copy(DIRECCION[vista]).multiplyScalar(d).add(objetivo)
      camera.lookAt(objetivo)
      controls.update()
      v.redibujar()
    }
    verRef.current = ver
    // se encuadra al abrir y al cambiar de cama; al cambiar la pieza, la cámara se queda
    if (encuadrar && encuadreRef.current !== cama.id) {
      encuadreRef.current = cama.id
      ver("iso")
    }
    v.redibujar()
    setInfo({ medidas, auto, cabe: derecho || girada, girada })

    return () => {
      v.scene.remove(pivote)
      mesa.liberar()
      v.camera.near = near
      v.camera.far = far
      v.camera.updateProjectionMatrix()
      v.redibujar()
    }
  }, [clave, camaId, mesaClara, activa])

  // si el visor se vuelve a crear, se encuadra de nuevo
  useEffect(() => () => void (encuadreRef.current = ""), [])

  const enOscuro = oscuro && !claro
  const boton = enOscuro
    ? "bg-[#0F151E]/85 text-[#C9D2E0] hover:bg-[#1C2431] hover:text-white border-[#2A3648]"
    : "bg-white/90 text-[#142033] hover:bg-white border-[#E2DED4]"

  const overlay =
    activa && info ? (
      <>
        <label className={`absolute z-10 flex max-w-[calc(100%-11rem)] items-center gap-1.5 rounded-[8px] border px-2 py-1 text-[12px] ${boton} ${clases.cama ?? "top-2 left-2"}`}>
          <span className="font-semibold"><T>Cama</T></span>
          <select value={camaId} onChange={(e) => setCamaId(e.target.value)} className="min-w-0 truncate bg-transparent text-[12px] outline-none" aria-label={t("Cama de la máquina")}>
            <option value="auto">{t("Automática")} ({info.auto.x} × {info.auto.y})</option>
            {CAMAS.map((c) => (
              <option key={c.id} value={c.id}>
                {t(c.nombre)}
              </option>
            ))}
          </select>
          {compacto && !armado && (
            <span className={`shrink-0 font-semibold ${info.cabe ? "text-[#30A46C]" : "text-[#E5484D]"}`}>
              <T>{info.cabe ? (info.girada ? "Cabe girada" : "Cabe") : "No cabe"}</T>
            </span>
          )}
        </label>
        {!compacto && (
        <>
        <div className={`absolute z-10 flex flex-col gap-1 ${clases.vistas ?? "top-12 right-2"}`} role="group" aria-label={t("Vistas")}>
          {VISTAS.map(([v, nombre]) => (
            <button key={v} type="button" onClick={() => verRef.current(v)} className={`rounded-[7px] border px-2 py-1 text-[11.5px] font-semibold ${boton}`}>
              <T>{nombre}</T>
            </button>
          ))}
        </div>
        <div
          data-testid="datos-mesa"
          className={`pointer-events-none absolute z-10 max-w-[calc(100%-1rem)] rounded-[6px] px-2 py-1 text-right text-[11.5px] sm:max-w-[62%] ${enOscuro ? "bg-black/55 text-[#C9D2E0]" : "bg-white/85 text-[#4A4943]"} ${clases.datos ?? "bottom-10 right-2 sm:bottom-2"}`}
        >
          <b>{mm(info.medidas.x)} × {mm(info.medidas.y)} × {mm(info.medidas.z)}</b> <T>mm</T>
          {triangulos ? (
            <>
              {" "}· {Math.round(triangulos).toLocaleString(idioma === "en" ? "en-US" : "es-MX")} <T>triángulos</T>
            </>
          ) : null}
          {!armado && (
            <>
              {" "}·{" "}
              {info.cabe ? (
                <span className="text-[#30A46C]"><T>{info.girada ? "Cabe en la cama girada 90°" : "Cabe en la cama"}</T></span>
              ) : (
                <span className="text-[#E5484D]"><T>No cabe en esta cama</T></span>
              )}
            </>
          )}
        </div>
        </>
        )}
      </>
    ) : null

  return { overlay, ver: (v: VistaMesa) => verRef.current(v) }
}
