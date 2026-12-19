"use client"

// CAM Studio · Relieve 3D: de los vectores de Diseñar (o de un DXF/SVG) a un
// relieve tallado. Cada forma cerrada (o grupo, con sus huecos) es un componente
// con su perfil (domo, redondo, ángulo, plano), altura y cómo se combina.
// Se ve en 4 vistas (superior, frontal, derecha y perspectiva) y sale a STL o
// directo al CAM 3D para el desbaste y el acabado.
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { useDeferredValue, useEffect, useMemo, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { ProyectosCam } from "@/components/hetna/cam/ProyectosCam"
import { useCampoProyecto } from "@/components/hetna/cam/proyecto-cam"
import { type Documento, type Forma, aplanar, desdeTrazos, documentoValido } from "@/lib/disenador/geometria"
import { irAHerramientaCam } from "@/components/hetna/cam/activa-cam"
import { guardarRelieveAlSimulador, programaDesbasteParaSimulador, programaRelieveParaSimulador } from "@/lib/relieve/a-simulador"
import { mandarALaboratorio } from "@/lib/generador/aLaboratorio"
import { leerDXF, leerSVG } from "@/lib/generador/vectores"
import { COMBINAR, type Combinar, type Componente, PERFILES, type Perfil, calcularRelieve, rango, relieveSTL, resolucion } from "@/lib/relieve/relieve"

const Relieve4Vistas = dynamic(() => import("./Relieve4Vistas"), { ssr: false })

type Ajuste = { perfil: Perfil; altura: number; angulo: number; base: number; combinar: Combinar; usar: boolean; tope?: number; inclinacion?: number; rumbo?: number }
const AJUSTE_INICIO: Ajuste = { perfil: "domo", altura: 6, angulo: 45, base: 0, combinar: "sumar", usar: true }
const LLAVE_DISENO = "hetna_disenador_v1"
const CALIDAD = [
  { id: "rapida", nombre: "Rápida", celdas: 90_000 },
  { id: "normal", nombre: "Normal", celdas: 250_000 },
  { id: "fina", nombre: "Fina", celdas: 600_000 },
] as const

// formas cerradas → componentes: las de un mismo grupo juntas (letras con sus huecos)
function componentesDe(formas: Forma[]): { id: string; nombre: string; lazos: [number, number][][] }[] {
  const grupos = new Map<string, Forma[]>()
  for (const f of formas) {
    if (!f.cerrada) continue
    const k = f.grupo || f.id
    if (!grupos.has(k)) grupos.set(k, [])
    grupos.get(k)!.push(f)
  }
  return [...grupos.entries()].map(([id, fs], i) => ({ id, nombre: `${fs.length > 1 ? "Grupo" : "Forma"} ${i + 1}`, lazos: fs.map((f) => aplanar(f, 0.1)) }))
}

export function EstudioRelieve() {
  const t = useT()
  const params = useParams() as { locale?: string }
  const locale = params?.locale || "mx"
  const [doc, setDoc] = useState<Documento | null>(null)
  const [ajustes, setAjustes] = useState<Record<string, Ajuste>>({})
  const [elegido, setElegido] = useState<string | null>(null)
  const [espesor, setEspesor] = useState(18)
  useCampoProyecto("espesor", espesor, setEspesor) // el espesor del proyecto compartido del CAM
  const [suavizado, setSuavizado] = useState(1)
  const [calidad, setCalidad] = useState<(typeof CALIDAD)[number]["id"]>("normal")
  const [cuatro, setCuatro] = useState(true)
  const [molde, setMolde] = useState(false)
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

  const traerDeDisenar = () => {
    try {
      const d = documentoValido(JSON.parse(localStorage.getItem(LLAVE_DISENO) || "null"))
      if (!d || !d.formas.some((f) => f.cerrada)) return setAviso("En Diseñar no hay formas cerradas. Dibuja o importa algo allá primero.")
      setDoc(d)
      // Si en Diseñar ya se modeló el relieve, se traen sus pasos (perfil, altura…) y sus ajustes generales
      if (d.relieve?.pasos.length) {
        setAjustes(Object.fromEntries(d.relieve.pasos.map((p) => [p.id, p])))
        setSuavizado(d.relieve.suavizado)
        setMolde(d.relieve.molde)
      }
      setAviso("")
    } catch {
      setAviso("No se pudo leer el diseño de este navegador.")
    }
  }
  useEffect(() => {
    traerDeDisenar()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const importar = async (archivo?: File | null) => {
    if (!archivo) return
    const txt = await archivo.text()
    const nombre = archivo.name.toLowerCase()
    if (nombre.endsWith(".hetna") || nombre.endsWith(".json")) {
      const d = documentoValido(JSON.parse(txt))
      if (!d) return setAviso("Ese archivo no es un diseño de HETNA.")
      return setDoc(d)
    }
    const dib = nombre.endsWith(".svg") ? leerSVG(txt) : leerDXF(txt)
    if (!dib.trazos.length) return setAviso("No encontré líneas en el archivo.")
    const formas = desdeTrazos(dib.trazos, "corte")
    const xs = formas.flatMap((f) => f.nodos.map((n) => n.p[0])), ys = formas.flatMap((f) => f.nodos.map((n) => n.p[1]))
    const x0 = Math.min(...xs), y0 = Math.min(...ys)
    const mov = formas.map((f) => ({ ...f, nodos: f.nodos.map((n) => ({ p: [n.p[0] - x0 + 10, n.p[1] - y0 + 10] as [number, number] })) }))
    setDoc({ version: 1, nombre: archivo.name.replace(/\.[^.]+$/, ""), formas: mov, capas: [], hoja: { ancho: Math.max(...xs) - x0 + 20, alto: Math.max(...ys) - y0 + 20, espesor: 18 }, unidades: "mm" })
  }

  const bases = useMemo(() => (doc ? componentesDe(doc.formas) : []), [doc])
  const ajusteDe = (id: string) => ajustes[id] || AJUSTE_INICIO
  const componentes: Componente[] = bases.filter((b) => ajusteDe(b.id).usar).map((b) => ({ ...b, ...ajusteDe(b.id) }))
  const entrada = useDeferredValue(JSON.stringify({ c: componentes.map((c) => ({ ...c, lazos: c.lazos.length + (c.lazos[0]?.length || 0) })), suavizado, calidad, molde, h: doc?.hoja }))
  const malla = useMemo(() => {
    if (!doc || !componentes.length) return null
    const celdas = CALIDAD.find((x) => x.id === calidad)!.celdas
    return calcularRelieve(componentes, doc.hoja, { res: resolucion(doc.hoja.ancho, doc.hoja.alto, celdas), suavizado, molde })
  }, [entrada]) // eslint-disable-line react-hooks/exhaustive-deps
  const r = malla ? rango(malla) : null

  const cambiar = (id: string, c: Partial<Ajuste>) => setAjustes((a) => ({ ...a, [id]: { ...ajusteDe(id), ...c } }))
  const aTodos = () => {
    if (!elegido) return
    const a = ajusteDe(elegido)
    setAjustes(Object.fromEntries(bases.map((b) => [b.id, { ...a, usar: ajusteDe(b.id).usar }])))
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
    if (!(await mandarALaboratorio(`${nombre}.stl`, b, locale))) setAviso("No se pudo pasar al CAM 3D. Descarga el STL y súbelo allá.")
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
  const sel = elegido ? bases.find((b) => b.id === elegido) : null
  const a = elegido ? ajusteDe(elegido) : null

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-[#0D1015] text-white lg:h-[calc(100dvh-3.5rem)] lg:flex-row">
      {/* componentes */}
      <aside className="flex w-full shrink-0 flex-col gap-3 border-b border-[#1F2937] bg-[#111722] p-3 lg:w-[290px] lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <h1 className="m-0 text-[15px] font-bold">
          <T>Relieve 3D</T> <span className="text-[#F28A3C]">· {doc?.nombre || t("sin diseño")}</span>
        </h1>
        <div className="grid grid-cols-2 gap-1.5">
          <button type="button" onClick={traerDeDisenar} className="rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-[12.5px] font-semibold hover:bg-[#344158]">
            <T>Traer de Diseñar</T>
          </button>
          <label className="cursor-pointer rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-center text-[12.5px] font-semibold hover:bg-[#344158]">
            <T>Abrir DXF, SVG o .hetna</T>
            <input type="file" accept=".dxf,.svg,.hetna,.json" className="hidden" onChange={(e) => {
              importar(e.target.files?.[0])
              e.target.value = ""
            }} />
          </label>
        </div>
        <h2 className="m-0 text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
          <T>Componentes</T> · {bases.length}
        </h2>
        <ul className="flex max-h-[260px] flex-col gap-1 overflow-y-auto">
          {bases.map((b) => {
            const aj = ajusteDe(b.id)
            return (
              <li key={b.id} className={`flex items-center gap-2 rounded-[8px] px-2 py-1.5 text-[12.5px] ${elegido === b.id ? "bg-[#F07A1A]/15 ring-1 ring-[#F07A1A]" : "bg-[#1C2431]"}`}>
                <input type="checkbox" checked={aj.usar} onChange={(e) => cambiar(b.id, { usar: e.target.checked })} className="accent-[#F07A1A]" aria-label={t("Usar")} />
                <button type="button" onClick={() => setElegido(b.id)} className="flex min-w-0 flex-1 justify-between text-left">
                  <span className="truncate">
                    <T>{b.nombre}</T>
                  </span>
                  <span className="text-[11px] text-[#8A97AB]">
                    <T>{PERFILES.find((p) => p.id === aj.perfil)!.nombre}</T> · {aj.altura} mm
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
        {sel && a ? (
          <div className="flex flex-col gap-2 rounded-[10px] border border-white/10 p-2.5">
            <p className="m-0 text-[12.5px] font-semibold">
              <T>{sel.nombre}</T>
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              {PERFILES.map((p) => (
                <Chip key={p.id} activo={a.perfil === p.id} onClick={() => cambiar(sel.id, { perfil: p.id })}>
                  {p.nombre}
                </Chip>
              ))}
            </div>
            <Rango etiqueta="Altura" valor={a.altura} min={0.5} max={40} paso={0.5} sufijo="mm" cambiar={(v) => cambiar(sel.id, { altura: v })} />
            {a.perfil === "angulo" && <Rango etiqueta="Ángulo" valor={a.angulo} min={5} max={85} paso={1} sufijo="°" cambiar={(v) => cambiar(sel.id, { angulo: v })} />}
            <Rango etiqueta="Base (meseta abajo)" valor={a.base} min={0} max={20} paso={0.5} sufijo="mm" cambiar={(v) => cambiar(sel.id, { base: v })} />
            {a.perfil !== "plano" && <Rango etiqueta="Tope (aplana arriba; 0 = sin tope)" valor={a.tope || 0} min={0} max={40} paso={0.5} sufijo="mm" cambiar={(v) => cambiar(sel.id, { tope: v })} />}
            <Rango etiqueta="Inclinación" valor={a.inclinacion || 0} min={0} max={45} paso={1} sufijo="°" cambiar={(v) => cambiar(sel.id, { inclinacion: v })} />
            {(a.inclinacion || 0) > 0 && (
              <div className="grid grid-cols-4 gap-1">
                {([[0, "→"], [90, "↓"], [180, "←"], [270, "↑"]] as const).map(([g, f]) => (
                  <Chip key={g} activo={(a.rumbo || 0) === g} onClick={() => cambiar(sel.id, { rumbo: g })}>
                    {f}
                  </Chip>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-1">
              {COMBINAR.map((c) => (
                <Chip key={c.id} activo={a.combinar === c.id} onClick={() => cambiar(sel.id, { combinar: c.id })}>
                  {c.nombre}
                </Chip>
              ))}
            </div>
            <button type="button" onClick={aTodos} className="rounded-[8px] bg-[#2B3648] px-2 py-1.5 text-[12px] font-semibold hover:bg-[#344158]">
              <T>Usar esto en todos</T>
            </button>
          </div>
        ) : (
          <p className="m-0 text-[12px] text-[#8A97AB]">
            <T>Toca un componente para darle su perfil y altura. Las letras agrupadas se levantan con sus huecos.</T>
          </p>
        )}
      </aside>

      {/* vistas */}
      <section className="relative flex min-h-[60vh] min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-[#1F2937] bg-[#0F141C] px-3 py-1.5 text-[12.5px]">
          <Chip activo={cuatro} onClick={() => setCuatro(true)}>4 vistas</Chip>
          <Chip activo={!cuatro} onClick={() => setCuatro(false)}>1 vista</Chip>
          <span className="ml-auto font-mono text-[12px] text-[#8A97AB]">
            {malla ? `${Math.round(malla.ancho)} × ${Math.round(malla.alto)} mm · ${t("relieve")} ${r!.min.toFixed(1)} a ${r!.max.toFixed(1)} mm · ${malla.res.toFixed(2)} mm/${t("celda")}` : t("Sin relieve")}
          </span>
        </div>
        <div className="relative min-h-0 flex-1">
          <Relieve4Vistas malla={malla} espesor={espesor} cuatro={cuatro} />
          {!malla && (
            <div className="pointer-events-none absolute inset-0 grid place-items-center px-6 text-center text-[14px] text-white/55">
              <T>Trae tu diseño de Diseñar o abre un DXF/SVG con formas cerradas.</T>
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
        <Rango etiqueta="Suavizado" valor={suavizado} min={0} max={6} paso={1} sufijo="" cambiar={setSuavizado} />
        <div className="grid grid-cols-3 gap-1">
          {CALIDAD.map((c) => (
            <Chip key={c.id} activo={calidad === c.id} onClick={() => setCalidad(c.id)}>
              {c.nombre}
            </Chip>
          ))}
        </div>
        <label className="flex min-h-[36px] cursor-pointer items-center gap-2 text-[13px]">
          <input type="checkbox" checked={molde} onChange={(e) => setMolde(e.target.checked)} className="h-4 w-4 accent-[#F07A1A]" />
          <T>Molde (relieve invertido)</T>
        </label>
        <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
          <T>Lo que se resta baja desde la cara de arriba del bloque, como un grabado. El relieve sale sobre la hoja de Diseñar.</T>
        </p>
        <h2 className="m-0 mt-2 text-[11.5px] font-bold uppercase tracking-wider text-[#8A97AB]">
          <T>Guardar en tu cuenta</T>
        </h2>
        <ProyectosCam
          herramienta="relieve"
          oscuro
          obtener={() => (doc ? { doc, ajustes, espesor, suavizado, calidad, molde } : "Trae primero un diseño.")}
          aplicar={(d) => {
            const v = documentoValido(d?.doc)
            if (!v) return false
            setDoc(v)
            if (d.ajustes && typeof d.ajustes === "object") setAjustes(d.ajustes)
            if (Number(d.espesor) > 0) setEspesor(Number(d.espesor))
            if (Number.isFinite(Number(d.suavizado))) setSuavizado(Number(d.suavizado))
            if (CALIDAD.some((c) => c.id === d.calidad)) setCalidad(d.calidad)
            setMolde(d.molde === true)
            return true
          }}
        />
        <div className="mt-auto flex flex-col gap-1.5 pt-2">
          <button type="button" onClick={alCam3D} disabled={!malla} className="rounded-[8px] bg-[#C2560A] px-4 py-2.5 text-[14px] font-bold hover:bg-[#A84A08] disabled:opacity-40">
            <T>Mandar al CAM 3D</T> →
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
            <T>En el CAM 3D eliges desbaste y acabado con fresa de bola.</T>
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
