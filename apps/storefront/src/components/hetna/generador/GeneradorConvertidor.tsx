"use client"

import { ProbarEjemplo } from "@/components/hetna/estudio/ProbarEjemplo"
import { ColumnaExportar, REJILLA_ESTUDIO } from "@/components/hetna/estudio/ColumnaExportar"
import { CentroFabricacion, useFabricacion } from "@/components/hetna/estudio/FabricacionPropia"
import { T } from "@/components/hetna/i18n/Idioma"
import { BotonesCam } from "./BotonesCam"
import { useMemo, useState } from "react"
import { useParams } from "next/navigation"

import {
  Dibujo,
  Malla,
  dibujoDXF,
  dibujoSVG,
  escalar,
  escalarMalla,
  leerDXF,
  leerOBJ,
  leerSTL,
  leerSVG,
  mallaOBJ,
  mallaSTL,
  medidas,
  medidasMalla,
  unir,
} from "@/lib/generador/vectores"
import { mandarACotizador, mandarAFabricar } from "@/lib/generador/aCotizador"
import { type CalidadStep, leerSTEP, stepDesdeForma, stepDesdeMalla, triangular } from "@/lib/generador/step"

type Archivo =
  | { tipo: "2d"; nombre: string; formato: "dxf" | "svg"; dibujo: Dibujo }
  | { tipo: "3d"; nombre: string; formato: "stl" | "obj" | "step"; malla: Malla; forma?: unknown }

type ModoEscala = "igual" | "espesor" | "ancho" | "porcentaje" | "unidades"

const LIMITE = 30 * 1024 * 1024
const numero = (s: string) => parseFloat((s || "").replace(",", "."))
const r1 = (x: number) => Math.round(x * 10) / 10
const r2 = (x: number) => Math.round(x * 100) / 100

function descargar(nombre: string, contenido: string | ArrayBuffer | Blob, tipo: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: tipo }))
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const Opcion = ({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) => (
  <button
    type="button"
    onClick={onClick}
    className={`px-3 py-2 rounded-[8px] text-[13px] font-semibold border ${
      activa ? "bg-[#142033] text-white border-[#142033]" : "bg-white text-[#1B1B18] border-[#E7E4DC] hover:border-[#C2560A]"
    }`}
  >
    {children}
  </button>
)

const Campo = ({ etiqueta, valor, cambiar, sufijo }: { etiqueta: string; valor: string; cambiar: (v: string) => void; sufijo: string }) => (
  <label className="flex flex-col gap-1">
    <span className="text-[13px] font-semibold text-[#1B1B18]"><T>{etiqueta}</T></span>
    <span className="flex items-center bg-white border border-[#E7E4DC] rounded-[10px] focus-within:border-[#C2560A]">
      <input
        type="text"
        inputMode="decimal"
        value={valor}
        onChange={(e) => cambiar(e.target.value)}
        className="w-full min-w-0 px-3 py-2.5 text-[16px] text-[#1B1B18] bg-transparent outline-none"
      />
      <span className="pr-3 text-[13px] text-[#9A978C]">{sufijo}</span>
    </span>
  </label>
)

export function GeneradorConvertidor({ cabecera }: { cabecera?: React.ReactNode }) {
  const { locale } = useParams<{ locale: string }>()
  const [avisoCotizar, setAvisoCotizar] = useState("")
  const [archivo, setArchivo] = useState<Archivo | null>(null)
  const [error, setError] = useState("")
  const [cargando, setCargando] = useState(false)
  const [juntar, setJuntar] = useState(true)
  const [modo, setModo] = useState<ModoEscala>("igual")
  const [espAntes, setEspAntes] = useState("3")
  const [espDespues, setEspDespues] = useState("6")
  const [anchoNuevo, setAnchoNuevo] = useState("")
  const [porcentaje, setPorcentaje] = useState("100")
  const [factorUnidades, setFactorUnidades] = useState(25.4)
  const [calidad, setCalidad] = useState<CalidadStep>("normal")
  const [avisoCarga, setAvisoCarga] = useState("")
  const [haciendoStep, setHaciendoStep] = useState(false)

  const abrir = async (f: File | undefined) => {
    setError("")
    if (!f) return
    if (f.size > LIMITE) { setError("El archivo pesa más de 30 MB."); return }
    const ext = (f.name.split(".").pop() || "").toLowerCase()
    setCargando(true)
    setAvisoCarga(ext === "step" || ext === "stp" ? "Abriendo el STEP con el motor CAD (la primera vez baja ~23 MB y luego queda guardado)..." : "")
    try {
      if (ext === "dxf") setArchivo({ tipo: "2d", nombre: f.name, formato: "dxf", dibujo: leerDXF(await f.text()) })
      else if (ext === "svg") setArchivo({ tipo: "2d", nombre: f.name, formato: "svg", dibujo: leerSVG(await f.text()) })
      else if (ext === "stl") setArchivo({ tipo: "3d", nombre: f.name, formato: "stl", malla: leerSTL(await f.arrayBuffer()) })
      else if (ext === "obj") setArchivo({ tipo: "3d", nombre: f.name, formato: "obj", malla: leerOBJ(await f.text()) })
      else if (ext === "step" || ext === "stp") {
        const { malla, forma } = await leerSTEP(f, calidad)
        setArchivo({ tipo: "3d", nombre: f.name, formato: "step", malla, forma })
      } else setError("Formato no compatible. Sube un DXF, SVG, STL, OBJ o STEP.")
      setModo("igual")
    } catch (e) {
      setError(ext === "step" || ext === "stp" ? (e as Error).message : "No pude leer el archivo. Revisa que no esté dañado.")
    } finally {
      setCargando(false)
      setAvisoCarga("")
    }
  }

  // STEP: otro detalle de triangulado (más fino = más triángulos)
  const cambiarCalidad = async (c: CalidadStep) => {
    setCalidad(c)
    if (archivo?.tipo !== "3d" || archivo.formato !== "step" || !archivo.forma) return
    setCargando(true)
    try {
      const malla = await triangular(archivo.forma, c)
      setArchivo({ ...archivo, malla })
    } finally {
      setCargando(false)
    }
  }

  // dibujo 2D ya unido
  const base2d = useMemo(() => (archivo?.tipo === "2d" ? (juntar ? unir(archivo.dibujo) : archivo.dibujo) : null), [archivo, juntar])
  const med0 = useMemo(() => (base2d ? medidas(base2d) : null), [base2d])
  const med3d0 = useMemo(() => (archivo?.tipo === "3d" ? medidasMalla(archivo.malla) : null), [archivo])

  // factor de escala
  const factor = (() => {
    if (modo === "espesor") { const a = numero(espAntes), b = numero(espDespues); return a > 0 && b > 0 ? b / a : NaN }
    if (modo === "ancho") { const w = numero(anchoNuevo); const w0 = med0 ? med0.ancho : med3d0?.x || 0; return w > 0 && w0 > 0 ? w / w0 : NaN }
    if (modo === "porcentaje") { const p = numero(porcentaje); return p > 0 ? p / 100 : NaN }
    if (modo === "unidades") return factorUnidades
    return 1
  })()
  const factorOk = Number.isFinite(factor) && factor > 0

  const salida2d = useMemo(() => (base2d && factorOk ? escalar(base2d, factor) : null), [base2d, factor, factorOk])
  const med = useMemo(() => (salida2d ? medidas(salida2d) : null), [salida2d])
  const vista = useMemo(() => (salida2d && salida2d.trazos.length ? dibujoSVG(salida2d, "vista") : ""), [salida2d])
  const salida3d = archivo?.tipo === "3d" && factorOk ? escalarMalla(archivo.malla, factor) : null
  const med3d = salida3d ? medidasMalla(salida3d) : null

  // revisión para fabricar y simulación del 2D (el material se cambia en el panel)
  const materialFab = `MDF de ${modo === "espesor" && numero(espDespues) > 0 ? numero(espDespues) : 3} mm`
  const fab = useFabricacion(salida2d && salida2d.trazos.length ? salida2d : null, materialFab)
  // el kerf compensado sólo va en las descargas: al Cotizador, al taller y al CAM va tal cual
  const paraBajar = (d: Dibujo) => (fab.usarKerf ? fab.aplicar(d) : d)

  const raiz = archivo ? archivo.nombre.replace(/\.[^.]+$/, "") + (factorOk && factor !== 1 ? `-x${r2(factor)}` : "") : ""

  // STEP de salida: el sólido original (escalado) si vino de STEP; si no, caras planas de la malla
  const bajarSTEP = async () => {
    if (archivo?.tipo !== "3d" || !salida3d) return
    setHaciendoStep(true)
    await new Promise((ok) => setTimeout(ok, 30)) // que se pinte "Preparando..."
    try {
      if (archivo.formato === "step" && archivo.forma) descargar(`${raiz}.step`, await stepDesdeForma(archivo.forma, factor), "model/step")
      else descargar(`${raiz}.step`, stepDesdeMalla(salida3d, raiz), "model/step")
    } catch {
      setError("No se pudo armar el STEP. Intenta con otro archivo.")
    } finally {
      setHaciendoStep(false)
    }
  }

  return (
    <div className="w-full bg-[#FFFFFF]">
      <section className="px-4 lg:px-8 pt-4 pb-3">
        <span className="inline-block text-[12px] font-bold tracking-wide uppercase bg-[#E6F4EC] text-[#16794F] px-3 py-1 rounded-full">
          <T>Gratis</T>
        </span>
        <h1 className="font-display text-[26px] lg:text-[34px] font-bold m-0 mt-2 text-[#1B1B18]">
          <T>Convertidor y reescalador de archivos</T>
        </h1>
        <p className="m-0 mt-1 text-[15px] text-[#6B6A63] max-w-[720px]">
          <T>Pasa tu archivo de DXF a SVG (o al revés), de STEP a STL u OBJ y de STL a STEP, cambia su tamaño o ajústalo a otro espesor de material. Tu archivo no se sube a ningún servidor: todo se hace en tu navegador.</T>
        </p>
      </section>

      <div className={`px-4 lg:px-4 xl:px-8 pb-12 ${REJILLA_ESTUDIO}`}>
        <section className="bg-white border border-[#E7E4DC] rounded-[14px] p-4 lg:p-5 flex flex-col gap-4">
          {cabecera}
          <label className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-[#E7E4DC] rounded-[12px] cursor-pointer hover:border-[#C2560A] hover:bg-[#FFF8F1] text-center">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#C2560A" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" />
            </svg>
            <span className="text-[14px] font-semibold text-[#1B1B18]">{archivo ? archivo.nombre : <T>Sube tu archivo</T>}</span>
            <span className="text-[12px] text-[#6B6A63]"><T>DXF, SVG, STL, OBJ o STEP · hasta 30 MB</T></span>
            <input type="file" accept=".dxf,.svg,.stl,.obj,.step,.stp" className="hidden" onChange={(e) => abrir(e.target.files?.[0])} />
          </label>
          <ProbarEjemplo slug="convertidor" abrir={abrir} />
          {cargando && <p className="m-0 text-[13px] text-[#6B6A63]"><T>{avisoCarga || "Leyendo archivo..."}</T></p>}
          {error && <p className="m-0 text-[13.5px] text-[#8A1C1C]"><T>{error}</T></p>}

          {archivo && (
            <>
              {archivo.tipo === "2d" && (
                <label className="flex items-center gap-2 text-[14px] text-[#1B1B18]">
                  <input type="checkbox" checked={juntar} onChange={(e) => setJuntar(e.target.checked)} className="w-4 h-4 accent-[#C2560A]" />
                  <T>Unir líneas sueltas en contornos</T>
                </label>
              )}

              <div className="flex flex-col gap-2">
                <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Tamaño</T></span>
                <div className="flex flex-wrap gap-2">
                  <Opcion activa={modo === "igual"} onClick={() => setModo("igual")}><T>Igual</T></Opcion>
                  {archivo.tipo === "2d" && <Opcion activa={modo === "espesor"} onClick={() => setModo("espesor")}><T>Otro espesor</T></Opcion>}
                  <Opcion activa={modo === "ancho"} onClick={() => setModo("ancho")}><T>A un ancho</T></Opcion>
                  <Opcion activa={modo === "porcentaje"} onClick={() => setModo("porcentaje")}><T>Porcentaje</T></Opcion>
                  <Opcion activa={modo === "unidades"} onClick={() => setModo("unidades")}><T>Corregir unidades</T></Opcion>
                </div>
              </div>

              {modo === "espesor" && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Campo etiqueta="Espesor del diseño" valor={espAntes} cambiar={setEspAntes} sufijo="mm" />
                    <Campo etiqueta="Espesor nuevo" valor={espDespues} cambiar={setEspDespues} sufijo="mm" />
                  </div>
                  <p className="m-0 text-[12.5px] text-[#6B6A63]">
                    <T>Para diseños con ranuras y encastres: todo el dibujo crece o se achica en la misma proporción para que las ranuras midan lo mismo que tu material nuevo.</T>
                  </p>
                </>
              )}
              {modo === "ancho" && <Campo etiqueta="Ancho nuevo" valor={anchoNuevo} cambiar={setAnchoNuevo} sufijo="mm" />}
              {modo === "porcentaje" && <Campo etiqueta="Porcentaje" valor={porcentaje} cambiar={setPorcentaje} sufijo="%" />}
              {modo === "unidades" && (
                <div className="flex flex-wrap gap-2">
                  <Opcion activa={factorUnidades === 25.4} onClick={() => setFactorUnidades(25.4)}><T>Estaba en pulgadas</T></Opcion>
                  <Opcion activa={factorUnidades === 10} onClick={() => setFactorUnidades(10)}><T>Estaba en cm</T></Opcion>
                  <Opcion activa={factorUnidades === 1000} onClick={() => setFactorUnidades(1000)}><T>Estaba en metros</T></Opcion>
                  <Opcion activa={factorUnidades === 1 / 25.4} onClick={() => setFactorUnidades(1 / 25.4)}><T>Pasar mm a pulgadas</T></Opcion>
                </div>
              )}
              {!factorOk && <p className="m-0 text-[13px] text-[#8A1C1C]"><T>Escribe medidas mayores que cero.</T></p>}
            </>
          )}
        </section>

        <section className="flex flex-col gap-4 min-w-0">
          {!archivo && (
            <div className="bg-white border border-[#E7E4DC] rounded-[14px] p-6 text-[14px] text-[#6B6A63] flex flex-col gap-2">
              <p className="m-0 font-semibold text-[#1B1B18]"><T>¿Para qué sirve?</T></p>
              <ul className="m-0 pl-5 flex flex-col gap-1">
                <li><T>Abrir en LightBurn o VCarve un diseño que solo tienes en SVG, o en Inkscape uno que tienes en DXF.</T></li>
                <li><T>Cortar en MDF de 6 mm un diseño hecho para 3 mm, sin que las ranuras queden flojas.</T></li>
                <li><T>Arreglar archivos que salen diminutos o gigantes porque venían en pulgadas.</T></li>
                <li><T>Pasar un modelo STL a OBJ (o al revés) para tu programa de 3D.</T></li>
              </ul>
            </div>
          )}

          {archivo?.tipo === "2d" && (
            <>
              {archivo.dibujo.avisos.length > 0 && (
                <ul className="m-0 pl-5 text-[13.5px] text-[#5A3A12] bg-[#FFF6E8] border border-[#F2C98F] rounded-[12px] py-3 pr-4">
                  {archivo.dibujo.avisos.map((a) => <li key={a}><T>{a}</T></li>)}
                </ul>
              )}
              {vista && (
                <CentroFabricacion dibujo={salida2d} material={materialFab} revision={fab.revision} verZonas={fab.verZonas} ocultarZonas={() => fab.setVerZonas(false)}>
                <div className="bg-white border border-[#E7E4DC] rounded-[14px] p-3 lg:p-5">
                  <div className="w-full [&>svg]:w-full [&>svg]:h-auto [&>svg]:max-h-[520px]" dangerouslySetInnerHTML={{ __html: vista }} />
                  <div className="mt-3 flex flex-wrap gap-4 text-[12.5px] text-[#6B6A63]">
                    <span className="flex items-center gap-2"><span className="w-6 border-t-2 border-[#C2560A]" /> <T>Contorno cerrado</T></span>
                    <span className="flex items-center gap-2"><span className="w-6 border-t-2 border-[#1F5FBF]" /> <T>Línea abierta</T></span>
                  </div>
                </div>
                </CentroFabricacion>
              )}
              {med && med0 && (
                <dl className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4 gap-2 m-0">
                  {[
                    ["Tamaño", `${r1(med.ancho)} × ${r1(med.alto)} mm`],
                    ["Antes", `${r1(med0.ancho)} × ${r1(med0.alto)} mm`],
                    ["Longitud de corte", `${r2(med.largo / 1000)} m`],
                    ["Contornos", `${med.cerrados} cerrados · ${med.abiertos} abiertos`],
                  ].map(([t, v]) => (
                    <div key={t} className="bg-white border border-[#E7E4DC] rounded-[12px] px-3 py-2.5">
                      <dt className="text-[12px] text-[#6B6A63]"><T>{t}</T></dt>
                      <dd className="m-0 text-[14px] font-semibold text-[#1B1B18]"><T>{v}</T></dd>
                    </div>
                  ))}
                </dl>
              )}
              {med && med.abiertos > 0 && (
                <p className="m-0 text-[13px] text-[#5A3A12]">
                  <T>{`Hay ${med.abiertos} líneas abiertas (en azul): en el CAM no podrás hacer corte por dentro o por fuera en ellas. Si deben cerrar, revisa el dibujo o pide el servicio de Preparación para CAM.`}</T>
                </p>
              )}
            </>
          )}

          {archivo?.tipo === "3d" && med3d && med3d0 && (
            <>
              {archivo.malla.avisos.length > 0 && <p className="m-0 text-[13.5px] text-[#8A1C1C]">{archivo.malla.avisos.join(" ")}</p>}
              {archivo.formato === "step" && (
                <div className="flex flex-col gap-2">
                  <span className="text-[13px] font-semibold text-[#1B1B18]"><T>Detalle del STL u OBJ</T></span>
                  <div className="flex flex-wrap gap-2">
                    <Opcion activa={calidad === "normal"} onClick={() => cambiarCalidad("normal")}><T>Normal (0.05 mm)</T></Opcion>
                    <Opcion activa={calidad === "fina"} onClick={() => cambiarCalidad("fina")}><T>Fino (0.01 mm)</T></Opcion>
                  </div>
                  <span className="text-[12.5px] text-[#6B6A63]"><T>Qué tanto se aparta la malla de la superficie real. Fino = curvas más lisas y archivo más grande.</T></span>
                </div>
              )}
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2 m-0">
                {[
                  ["Tamaño", `${r1(med3d.x)} × ${r1(med3d.y)} × ${r1(med3d.z)} mm`],
                  ["Antes", `${r1(med3d0.x)} × ${r1(med3d0.y)} × ${r1(med3d0.z)} mm`],
                  ["Triángulos", med3d.triangulos.toLocaleString("es-MX")],
                ].map(([t, v]) => (
                  <div key={t} className="bg-white border border-[#E7E4DC] rounded-[12px] px-3 py-2.5">
                    <dt className="text-[12px] text-[#6B6A63]"><T>{t}</T></dt>
                    <dd className="m-0 text-[14px] font-semibold text-[#1B1B18]"><T>{v}</T></dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>

        <ColumnaExportar listo={!!((archivo?.tipo === "2d" && salida2d?.trazos.length) || (archivo?.tipo === "3d" && salida3d?.tris.length))}>
          {archivo?.tipo === "2d" && salida2d && salida2d.trazos.length > 0 && (
            <>
            <button
              type="button"
              onClick={() => { if (!mandarACotizador(`${raiz}.dxf`, dibujoDXF(salida2d), locale, { origen: "Convertidor" })) setAvisoCotizar("El archivo es muy grande para pasarlo al Cotizador. Descárgalo y súbelo ahí.") }}
              className="w-full bg-[#16794F] hover:bg-[#12623F] text-white font-semibold py-3.5 rounded-[10px] text-[15px] flex items-center justify-center gap-2"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h4" /></svg>
              <T>Pedir precio a los talleres</T>
            </button>
            <button
              type="button"
              onClick={() => { if (!mandarAFabricar(`${raiz}.dxf`, dibujoDXF(salida2d), locale, { pieza: "Archivo convertido", proceso: "Corte láser" })) setAvisoCotizar("El archivo es muy grande para mandarlo. Descárgalo y súbelo en la solicitud.") }}
              className="w-full bg-[#FF6A1A] hover:bg-[#E65C12] text-white font-extrabold py-3.5 rounded-[10px] text-[15px] flex items-center justify-center gap-2"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9H3z" /><path d="M9 20v-6h6v6" /></svg>
              <T>Fabrícamelo: que un taller la corte</T>
            </button>
            <BotonesCam nombre={raiz} dxf={() => dibujoDXF(salida2d)} />
            {avisoCotizar && <p className="m-0 text-[13px] text-[#8A1C1C]"><T>{avisoCotizar}</T></p>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => descargar(`${raiz}.dxf`, dibujoDXF(paraBajar(salida2d)), "application/dxf")} className="bg-[#142033] hover:bg-[#0F1826] text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>Descargar DXF</T>
              </button>
              <button type="button" onClick={() => descargar(`${raiz}.svg`, dibujoSVG(paraBajar(salida2d), "corte"), "image/svg+xml")} className="bg-[#142033] hover:bg-[#0F1826] text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>Descargar SVG</T>
              </button>
            </div>
            {fab.usarKerf && <p className="m-0 text-[12.5px] text-[#6B6A63]"><T>{`Con kerf compensado (${fab.kerf} mm) en DXF y SVG. Al Cotizador, al taller y al CAM va sin compensar.`}</T></p>}
            {fab.panel}
            </>
          )}
          {archivo?.tipo === "3d" && med3d && med3d0 && salida3d && salida3d.tris.length > 0 && (
            <>
            <button
              type="button"
              onClick={() => { if (!mandarACotizador(`${raiz}.stl`, mallaSTL(salida3d), locale, { origen: "Convertidor", servicio: "impresion_3d" })) setAvisoCotizar("El archivo es muy grande para pasarlo al Cotizador. Descárgalo y súbelo ahí.") }}
              className="w-full bg-[#16794F] hover:bg-[#12623F] text-white font-semibold py-3.5 rounded-[10px] text-[15px] flex items-center justify-center gap-2"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h4" /></svg>
              <T>Pedir precio a los talleres</T>
            </button>
            <button
              type="button"
              onClick={() => { if (!mandarAFabricar(`${raiz}.stl`, mallaSTL(salida3d), locale, { pieza: "Archivo convertido", proceso: "Impresión 3D" })) setAvisoCotizar("El archivo es muy grande para mandarlo. Descárgalo y súbelo en la solicitud.") }}
              className="w-full bg-[#FF6A1A] hover:bg-[#E65C12] text-white font-extrabold py-3.5 rounded-[10px] text-[15px] flex items-center justify-center gap-2"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-7 9 7v9H3z" /><path d="M9 20v-6h6v6" /></svg>
              <T>Fabrícamelo: que un taller la corte</T>
            </button>
            {avisoCotizar && <p className="m-0 text-[13px] text-[#8A1C1C]"><T>{avisoCotizar}</T></p>}
            <BotonesCam nombre={raiz} stl={() => mallaSTL(salida3d)} />
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 gap-2">
              <button type="button" onClick={() => descargar(`${raiz}.stl`, mallaSTL(salida3d), "model/stl")} className="bg-[#142033] hover:bg-[#0F1826] text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>Descargar STL</T>
              </button>
              <button type="button" onClick={() => descargar(`${raiz}.obj`, mallaOBJ(salida3d), "model/obj")} className="bg-[#142033] hover:bg-[#0F1826] text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>Descargar OBJ</T>
              </button>
              <button type="button" disabled={haciendoStep} onClick={bajarSTEP} className="bg-[#142033] hover:bg-[#0F1826] disabled:opacity-60 text-white font-semibold py-3 rounded-[10px] text-[14px]">
                <T>{haciendoStep ? "Preparando..." : "Descargar STEP"}</T>
              </button>
            </div>
            {archivo.formato !== "step" && (
              <p className="m-0 text-[12.5px] text-[#6B6A63]">
                <T>El STEP desde STL u OBJ sale con caras planas (los mismos triángulos): lo abren SolidWorks, Fusion, FreeCAD o tu CAM, pero no recupera las curvas originales.</T>
                <T>{salida3d.tris.length / 9 > 100000 ? " Esta malla es muy grande: el STEP puede pesar decenas de MB y tardar en abrir." : ""}</T>
              </p>
            )}
            </>
          )}
        </ColumnaExportar>
      </div>
    </div>
  )
}
