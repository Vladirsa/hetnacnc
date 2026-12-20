"use client"

// CAM Studio · Maquinar → Relieve 3D: el relieve que se modeló en Diseñar (doble clic sobre una forma
// cerrada) se ve aquí en 4 vistas y sale a la máquina: STL, 3-4-5 ejes, o desbaste y acabado al simulador.
// Aquí ya no se diseña: el perfil y la altura de cada forma se cambian en Diseñar.
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { ProyectosCam } from "@/components/hetna/cam/ProyectosCam"
import { useCampoProyecto } from "@/components/hetna/cam/proyecto-cam"
import { type Documento, documentoValido } from "@/lib/disenador/geometria"
import { irAHerramientaCam } from "@/components/hetna/cam/activa-cam"
import { guardarRelieveAlSimulador, programaDesbasteParaSimulador, programaRelieveParaSimulador } from "@/lib/relieve/a-simulador"
import { mandarALaboratorio } from "@/lib/generador/aLaboratorio"
import { docConRelieveDeAjustes } from "@/lib/relieve/de-ajustes"
import { componentesDePasos } from "@/lib/relieve/pasos"
import { calcularRelieve, rango, relieveSTL, resolucion } from "@/lib/relieve/relieve"

const Relieve4Vistas = dynamic(() => import("./Relieve4Vistas"), { ssr: false })

const LLAVE_DISENO = "hetna_disenador_v1"
const CALIDAD = [
  { id: "rapida", nombre: "Rápida", celdas: 90_000 },
  { id: "normal", nombre: "Normal", celdas: 250_000 },
  { id: "fina", nombre: "Fina", celdas: 600_000 },
] as const
const SIN_RELIEVE = "Tu diseño todavía no tiene relieve. En Diseñar, haz doble clic sobre una forma cerrada para levantarla."

export function EstudioRelieve() {
  const t = useT()
  const params = useParams() as { locale?: string }
  const locale = params?.locale || "mx"
  const [doc, setDoc] = useState<Documento | null>(null)
  const [espesor, setEspesor] = useState(18)
  useCampoProyecto("espesor", espesor, setEspesor) // el espesor del proyecto compartido del CAM
  const [calidad, setCalidad] = useState<(typeof CALIDAD)[number]["id"]>("normal")
  const [cuatro, setCuatro] = useState(true)
  const [aviso, setAviso] = useState("")
  // fresa y avance para probar el acabado en el simulador
  const [fresaD, setFresaD] = useState(6)
  const [fresaTipo, setFresaTipo] = useState<"bola" | "plana">("bola")
  const [avanceSim, setAvanceSim] = useState(1500)
  const [rpmSim, setRpmSim] = useState(18000)
  const [pasoSim, setPasoSim] = useState(12)
  // desbaste con fresa plana
  const [desbD, setDesbD] = useState(6)
  const [desbCapa, setDesbCapa] = useState(3)
  const [desbMargen, setDesbMargen] = useState(0.4)

  // El diseño (con su relieve) se toma de Diseñar cada vez que se abre esta sección
  useEffect(() => {
    try {
      setDoc(documentoValido(JSON.parse(localStorage.getItem(LLAVE_DISENO) || "null")))
    } catch {
      setAviso("No se pudo leer el diseño de este navegador.")
    }
  }, [])

  const componentes = useMemo(() => (doc ? componentesDePasos(doc.formas, doc.relieve) : []), [doc])
  const malla = useMemo(() => {
    if (!doc || !componentes.length) return null
    const celdas = CALIDAD.find((x) => x.id === calidad)!.celdas
    return calcularRelieve(componentes, doc.hoja, { res: resolucion(doc.hoja.ancho, doc.hoja.alto, celdas), suavizado: doc.relieve?.suavizado ?? 1, molde: doc.relieve?.molde === true })
  }, [doc, componentes, calidad])
  const r = malla ? rango(malla) : null
  const irADisenar = () => {
    if (!irAHerramientaCam("disenar")) window.location.href = `/${locale}/cam/disenar`
  }

  const nombre = (doc?.nombre || "relieve").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "relieve"
  const stl = () => (malla ? relieveSTL(malla, espesor, Math.max(1, Math.round(Math.max(malla.nx, malla.ny) / 700))) : null)
  const descargar = () => {
    const b = stl()
    if (!b) return
    const url = URL.createObjectURL(new Blob([b], { type: "model/stl" }))
    const a = document.createElement("a")
    a.href = url
    a.download = `${nombre}.stl`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }
  const alCam3D = async () => {
    const b = stl()
    if (!b) return
    if (!(await mandarALaboratorio(`${nombre}.stl`, b, locale))) setAviso("No se pudo pasar a 3, 4 y 5 ejes. Descarga el STL y súbelo allá.")
  }
  const alSimulador = () => {
    if (!malla) return
    const r = programaRelieveParaSimulador({ malla, espesor, fresa: { diametro: fresaD, tipo: fresaTipo }, avance: avanceSim, rpm: rpmSim, pasoLateralPct: pasoSim })
    if (!r.ok) return setAviso(r.motivo)
    if (!guardarRelieveAlSimulador(r.programa)) return setAviso("Tu navegador no deja pasar el programa al simulador.")
    setAviso(r.programa.avisos.join(" "))
    if (!irAHerramientaCam("simulador")) window.location.href = `/${locale}/cam/simulador`
  }
  const desbastarEnSimulador = () => {
    if (!malla) return
    const r = programaDesbasteParaSimulador({ malla, espesor, diametro: desbD, avance: avanceSim, rpm: rpmSim, pasada: desbCapa, margen: desbMargen })
    if (!r.ok) return setAviso(r.motivo)
    if (!guardarRelieveAlSimulador(r.programa)) return setAviso("Tu navegador no deja pasar el programa al simulador.")
    setAviso(r.programa.avisos.join(" "))
    if (!irAHerramientaCam("simulador")) window.location.href = `/${locale}/cam/simulador`
  }
  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0D1015] text-white lg:h-[calc(100dvh-3.5rem)] lg:flex-row">
      {/* vistas */}
      <section className="relative flex min-h-[60vh] min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-[#1F2937] bg-[#0F141C] px-3 py-1.5 text-[12.5px]">
          <h1 className="m-0 mr-2 text-[14px] font-bold">
            <T>Relieve 3D</T> <span className="text-[#F28A3C]">· {doc?.nombre || t("sin diseño")}</span>
          </h1>
          <Chip activo={cuatro} onClick={() => setCuatro(true)}>4 vistas</Chip>
          <Chip activo={!cuatro} onClick={() => setCuatro(false)}>1 vista</Chip>
          <span className="ml-auto font-mono text-[12px] text-[#8A97AB]">
            {malla ? `${Math.round(malla.ancho)} × ${Math.round(malla.alto)} mm · ${t("relieve")} ${r!.min.toFixed(1)} a ${r!.max.toFixed(1)} mm · ${malla.res.toFixed(2)} mm/${t("celda")}` : t("Sin relieve")}
          </span>
        </div>
        <div className="relative min-h-0 flex-1">
          <Relieve4Vistas malla={malla} espesor={espesor} cuatro={cuatro} />
          {!malla && (
            <div className="absolute inset-0 grid place-items-center px-6 text-center">
              <div className="flex max-w-[420px] flex-col items-center gap-3 rounded-[12px] bg-[#111722]/90 p-5">
                <p className="m-0 text-[14px] text-white/80"><T>{SIN_RELIEVE}</T></p>
                <button type="button" onClick={irADisenar} className="rounded-[8px] bg-[#F07A1A] px-4 py-2 text-[14px] font-bold hover:bg-[#D96A10]" style={{ color: "#fff" }}>
                  ← <T>Ir a Diseñar</T>
                </button>
              </div>
            </div>
          )}
          {aviso && (
            <div role="status" className="absolute bottom-3 left-1/2 max-w-[90%] -translate-x-1/2 rounded-[10px] bg-[#3A1F12] px-3 py-2 text-[13px] text-[#FBD3B5]">
              <T>{aviso}</T>
            </div>
          )}
        </div>
      </section>

      {/* material y salida */}
      <aside className="flex w-full shrink-0 flex-col gap-3 border-t border-[#1F2937] bg-[#111722] p-3 lg:w-[290px] lg:overflow-y-auto lg:border-l lg:border-t-0">
        <h2 className="m-0 text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
          <T>Material y calidad</T>
        </h2>
        <Rango etiqueta="Espesor del bloque" valor={espesor} min={3} max={60} paso={1} sufijo="mm" cambiar={setEspesor} />
        <div className="grid grid-cols-3 gap-1">
          {CALIDAD.map((c) => (
            <Chip key={c.id} activo={calidad === c.id} onClick={() => setCalidad(c.id)}>
              {c.nombre}
            </Chip>
          ))}
        </div>
        <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
          <T>El perfil, la altura, el suavizado y el molde de cada forma se cambian en Diseñar; aquí se prepara para la máquina.</T>
        </p>
        <button type="button" onClick={irADisenar} className="rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-[12.5px] font-semibold hover:bg-[#344158]">
          ← <T>Cambiar el relieve en Diseñar</T>
        </button>
        <h2 className="m-0 mt-2 text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
          <T>Guardar en tu cuenta</T>
        </h2>
        <ProyectosCam
          herramienta="relieve"
          oscuro
          obtener={() => (doc ? { doc, espesor, calidad } : "Trae primero un diseño.")}
          aplicar={(d) => {
            // los proyectos guardados antes traían el perfil de cada forma aparte ("ajustes"): se pasan al diseño
            const v = docConRelieveDeAjustes(documentoValido(d?.doc), d?.ajustes, d?.suavizado, d?.molde)
            if (!v) return false
            setDoc(v)
            if (Number(d.espesor) > 0) setEspesor(Number(d.espesor))
            if (CALIDAD.some((c) => c.id === d.calidad)) setCalidad(d.calidad)
            return true
          }}
        />
        <div className="mt-auto flex flex-col gap-1.5 pt-2">
          <button type="button" onClick={alCam3D} disabled={!malla} className="rounded-[8px] bg-[#C2560A] px-4 py-2.5 text-[14px] font-bold hover:bg-[#A84A08] disabled:opacity-40">
            <T>Pasar a 3, 4 y 5 ejes</T> →
          </button>
          <button type="button" onClick={descargar} disabled={!malla} className="rounded-[8px] bg-[#2B3648] px-4 py-2 text-[13px] font-semibold hover:bg-[#344158] disabled:opacity-40">
            <T>Descargar STL</T>
          </button>
          <h2 className="m-0 mt-2 text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
            <T>1. Desbaste con fresa plana</T>
          </h2>
          <Rango etiqueta="Diámetro de la fresa plana" valor={desbD} min={2} max={25} paso={0.5} sufijo="mm" cambiar={setDesbD} />
          <Rango etiqueta="Profundidad de cada capa" valor={desbCapa} min={0.5} max={8} paso={0.5} sufijo="mm" cambiar={setDesbCapa} />
          <Rango etiqueta="Material que se deja para el acabado" valor={desbMargen} min={0} max={2} paso={0.1} sufijo="mm" cambiar={setDesbMargen} />
          <button type="button" onClick={desbastarEnSimulador} disabled={!malla} className="rounded-[8px] bg-[#2B3648] px-4 py-2.5 text-[14px] font-bold hover:bg-[#344158] disabled:opacity-40">
            <T>Probar el desbaste en el simulador</T> →
          </button>
          <h2 className="m-0 mt-2 text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
            <T>2. Acabado en el simulador</T>
          </h2>
          <div className="grid grid-cols-2 gap-1">
            <Chip activo={fresaTipo === "bola"} onClick={() => setFresaTipo("bola")}>Punta de bola</Chip>
            <Chip activo={fresaTipo === "plana"} onClick={() => setFresaTipo("plana")}>Fresa plana</Chip>
          </div>
          <Rango etiqueta="Diámetro de la fresa" valor={fresaD} min={1} max={25} paso={0.5} sufijo="mm" cambiar={setFresaD} />
          <Rango etiqueta="Separación entre líneas" valor={pasoSim} min={3} max={80} paso={1} sufijo="%" cambiar={setPasoSim} />
          <Rango etiqueta="Avance de corte" valor={avanceSim} min={200} max={6000} paso={100} sufijo="mm/min" cambiar={setAvanceSim} />
          <Rango etiqueta="Giro del husillo" valor={rpmSim} min={6000} max={24000} paso={1000} sufijo="rpm" cambiar={setRpmSim} />
          <button type="button" onClick={alSimulador} disabled={!malla} className="rounded-[8px] bg-[#F07A1A] px-4 py-2.5 text-[14px] font-bold hover:bg-[#D96A10] disabled:opacity-40" style={{ color: "#fff" }}>
            <T>Probar en el simulador</T> →
          </button>
          <span className="text-center text-[11.5px] text-[#8A97AB]">
            <T>Cada pasada se prueba por separado, porque el simulador usa una fresa a la vez: primero el desbaste, luego el acabado. El avance y las rpm de abajo se usan en las dos.</T>
          </span>
          <span className="text-center text-[11.5px] text-[#8A97AB]">
            <T>En «3, 4 y 5 ejes» eliges desbaste y acabado con fresa de bola y sale el G-code.</T>
          </span>
        </div>
      </aside>
    </div>
  )
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick} className={`rounded-[8px] px-2 py-1.5 text-[12px] font-semibold ${activo ? "bg-[#F07A1A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#252F3F]"}`}>
      <T>{children}</T>
    </button>
  )
}

function Rango({ etiqueta, valor, min, max, paso, sufijo, cambiar }: { etiqueta: string; valor: number; min: number; max: number; paso: number; sufijo: string; cambiar: (v: number) => void }) {
  const t = useT()
  return (
    <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
      <span className="flex justify-between">
        <T>{etiqueta}</T>
        <span className="font-mono text-white">
          {valor} {sufijo}
        </span>
      </span>
      <input type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => cambiar(Number(e.target.value))} className="accent-[#F07A1A]" aria-label={t(etiqueta)} />
    </label>
  )
}
