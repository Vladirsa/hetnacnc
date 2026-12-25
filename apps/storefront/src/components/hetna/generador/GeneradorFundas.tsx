"use client"

// Fundas de celular en el 3D Studio (25 dic 2026, pedido de Vlado): eliges tu
// celular, la funda sale a su medida y la personalizas con texto, un ícono, tu
// imagen o un patrón. Se descarga el STL o se pide a un taller, en TPU.
//  · Medidas de los celulares: lib/generador/celulares.ts
//  · Geometría: lib/generador/fundas3d.ts (en un Web Worker)
//  · Acomodo del diseño: lib/generador/fundasDiseno.ts
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

import { Aviso, Boton, CampoNum, Etiqueta, Interruptor, Opciones, Seccion, TarjetaExport, descargar, numero, r1 } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { mandarArchivosAFabricar, slugArchivo } from "@/lib/generador/aCotizador"
import { CELULARES, MARCAS_CELULAR, type Celular, celularPorId } from "@/lib/generador/celulares"
import { FUENTES, instalarFuentesVista } from "@/lib/generador/fuentes"
import { FUNDA_FABRICA, MODOS_DISENO, type ModoDiseno, PATRONES, type Patron, type ResultadoFunda, TOPES_FUNDA, fondoAlFinal, hacerFunda, plantillaSVG, revisarCelular, verEspalda } from "@/lib/generador/fundas3d"
import { type Lugar, componerDiseno } from "@/lib/generador/fundasDiseno"
import { TIPOS_LOGO, logoDeArchivo } from "@/lib/generador/logoContornos"
import { partesConColor } from "@/lib/generador/multicolor"
import { entradaImpresion } from "@/lib/generador/precioTrabajo"
import { ICONOS_TEXTURA, type IconoTextura } from "@/lib/generador/texturizador"
import { type P, mallaSTL } from "@/lib/generador/vectores"

import { CalcarCamara } from "./CalcarCamara"
import { EspaldaFunda } from "./EspaldaFunda"
import { PanelColores, TarjetaColores, useMulticolor } from "./Multicolor"
import { PrecioTrabajo } from "./PrecioTrabajo"
import { useFuente } from "./useFuente"

const Estudio3D = dynamic(() => import("@/components/hetna/estudio3d/Estudio3D").then((m) => m.Estudio3D), { ssr: false })

const campo = "w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const MAX_TEXTO = 60

/** Lo que el cliente puede corregir de un celular sin plano del fabricante. */
type Medidas = Record<"largo" | "ancho" | "grueso" | "esquina" | "camX" | "camY" | "camAncho" | "camAlto" | "derDe" | "derA" | "izqDe" | "izqA", string>
const medidasDe = (c: Celular): Medidas => {
  const k = c.camara[0], d = c.derecha[0], i = c.izquierda[0]
  return {
    largo: String(c.largo), ancho: String(c.ancho), grueso: String(c.grueso), esquina: String(typeof c.esquina === "number" ? c.esquina : 12),
    camX: String(r1(k.x0)), camY: String(r1(k.y0)), camAncho: String(r1(k.x1 - k.x0)), camAlto: String(r1(k.y1 - k.y0)),
    derDe: String(d ? r1(d.c - d.m) : 0), derA: String(d ? r1(d.c + d.m) : 0), izqDe: String(i ? r1(i.c - i.m) : 0), izqA: String(i ? r1(i.c + i.m) : 0),
  }
}
const conMedidas = (c: Celular, m: Medidas): Celular => {
  const n = (k: keyof Medidas) => numero(m[k])
  // sólo un 0 escrito quita los botones; un campo vacío (NaN) lo detecta revisarCelular
  const boton = (de: number, a: number) => (a !== 0 ? [{ c: (de + a) / 2, m: (a - de) / 2 }] : [])
  return {
    ...c, largo: n("largo"), ancho: n("ancho"), grueso: n("grueso"), esquina: n("esquina"),
    camara: [{ x0: n("camX"), y0: n("camY"), x1: n("camX") + n("camAncho"), y1: n("camY") + n("camAlto"), r: c.camara[0].r }],
    derecha: boton(n("derDe"), n("derA")), izquierda: boton(n("izqDe"), n("izqA")),
  }
}

export function GeneradorFundas() {
  const t = useT()
  const { locale } = useParams<{ locale: string }>()
  const [id, setId] = useState("poco-f6-pro")
  const base = celularPorId(id)!
  const [medidas, setMedidas] = useState<Medidas>(() => medidasDe(base))
  const [corregir, setCorregir] = useState(false)
  // personalización
  const [texto, setTexto] = useState("Sofía")
  const [fuenteId, setFuenteId] = useState("lobster")
  const [tamTexto, setTamTexto] = useState(70)
  const [parado, setParado] = useState(false)
  const [lugarTexto, setLugarTexto] = useState<Lugar>(null)
  const [icono, setIcono] = useState<IconoTextura | "">("corazon")
  const [logo, setLogo] = useState<P[][] | null>(null)
  const [logoAviso, setLogoAviso] = useState("")
  const [tamFigura, setTamFigura] = useState(55)
  const [lugarFigura, setLugarFigura] = useState<Lugar>(null)
  const [modoDiseno, setModoDiseno] = useState<ModoDiseno>("grabado")
  const [patron, setPatron] = useState<Patron>("liso")
  const [modoPatron, setModoPatron] = useState<ModoDiseno>("calado")
  const [tamano, setTamano] = useState(FUNDA_FABRICA.tamano)
  // funda
  const [espalda, setEspalda] = useState(String(FUNDA_FABRICA.espalda))
  const [pared, setPared] = useState(String(FUNDA_FABRICA.pared))
  const [holgura, setHolgura] = useState(String(FUNDA_FABRICA.holgura))
  const [ceja, setCeja] = useState(String(FUNDA_FABRICA.ceja))
  const [lado, setLado] = useState<"espalda" | "dentro">("espalda")
  const [aviso, setAviso] = useState("")

  const { fuente, error: errorFuente } = useFuente(fuenteId, !!texto.trim())
  useEffect(() => { instalarFuentesVista() }, [])

  const elegir = (nuevo: string) => {
    const c = celularPorId(nuevo)
    if (!c) return
    setId(c.id)
    setMedidas(medidasDe(c))
    setCorregir(c.id === "otro")
  }

  // Liga para compartir: /disenar/fundas-celular?celular=poco-f6&texto=Ana&icono=luna&patron=panal
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    if (q.get("celular")) elegir(q.get("celular")!)
    if (q.has("texto")) setTexto(q.get("texto")!.slice(0, MAX_TEXTO))
    if (FUENTES.some((f) => f.id === q.get("fuente"))) setFuenteId(q.get("fuente")!)
    if (q.has("icono")) setIcono(ICONOS_TEXTURA.find((i) => i.id === q.get("icono"))?.id || "")
    const p = PATRONES.find((x) => x.id === q.get("patron"))
    if (p) setPatron(p.id)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const plano = base.medidas === "plano"
  const celular = useMemo(() => (plano || !corregir ? base : conMedidas(base, medidas)), [base, plano, corregir, medidas])
  const problema = useMemo(() => revisarCelular(celular), [celular])
  // para calcar la foto basta con un largo y un ancho posibles; si se está escribiendo otro, el de la lista
  const tamFoto = celular.largo >= 80 && celular.largo <= 220 && celular.ancho >= 45 && celular.ancho <= 120 ? celular : base

  const piezas = useMemo(() => {
    if (problema) return []
    try {
      return componerDiseno(fuente, celular, { texto, tamTexto, parado, lugarTexto, icono, logo, tamFigura, lugarFigura })
    } catch {
      return []
    }
  }, [problema, fuente, celular, texto, tamTexto, parado, lugarTexto, icono, logo, tamFigura, lugarFigura])

  const opciones = useMemo(
    () => ({ espalda: numero(espalda), pared: numero(pared), holgura: numero(holgura), ceja: numero(ceja), patron, modoPatron, tamano, diseno: piezas.map((x) => x.contornos), modoDiseno, prueba: false }),
    [espalda, pared, holgura, ceja, patron, modoPatron, tamano, piezas, modoDiseno]
  )

  // La funda se arma en un Web Worker; si el navegador no deja, aquí mismo
  const [hecho, setHecho] = useState<{ funda: ResultadoFunda; celular: Celular; opciones: typeof opciones } | null>(null)
  const r = hecho?.funda || null
  // lo que se ve puede ir un paso atrás; lo que se descarga o se manda, no
  const alDia = !!hecho && hecho.celular === celular && hecho.opciones === opciones
  const [error, setError] = useState("")
  const trabajador = useRef<Worker | null>(null)
  const sinTrabajador = useRef(false)
  const ultimo = useRef(0)
  useEffect(() => () => trabajador.current?.terminate(), [])
  useEffect(() => {
    const n = ++ultimo.current
    if (problema) return setHecho(null)
    const listo = (f: ResultadoFunda) => { if (n === ultimo.current) { setHecho({ funda: f, celular, opciones }); setError("") } }
    const aqui = () => hacerFunda(celular, opciones).then(listo).catch(() => {
      if (n !== ultimo.current) return
      setHecho(null)
      setError("No se pudo armar la funda con esas medidas. Prueba con otras.")
    })
    const espera = setTimeout(() => {
      if (!trabajador.current && !sinTrabajador.current && typeof Worker !== "undefined") {
        try {
          trabajador.current = new Worker(new URL("../../../lib/generador/fundas3d.worker.ts", import.meta.url))
        } catch {
          sinTrabajador.current = true
        }
      }
      const w = trabajador.current
      if (!w) return void aqui()
      const rendirse = () => {
        w.terminate()
        trabajador.current = null
        sinTrabajador.current = true
        if (n === ultimo.current) void aqui()
      }
      w.onmessage = (e: MessageEvent<{ id: number; funda?: ResultadoFunda }>) => {
        if (e.data.id !== ultimo.current) return
        if (e.data.funda) listo(e.data.funda)
        else rendirse()
      }
      w.onerror = rendirse
      w.postMessage({ id: n, celular, opciones })
    }, 150)
    return () => clearTimeout(espera)
  }, [problema, celular, opciones])

  const mc = useMulticolor(r?.malla)
  const dosColores = (r?.malla.partes?.length || 0) > 1
  const { setActivo } = mc
  useEffect(() => { setActivo(dosColores) }, [dosColores, setActivo])

  // En un color, lo hundido se pinta más oscuro para que se distinga en pantalla
  const pintada = useMemo(() => (r && !dosColores ? fondoAlFinal(r.malla.tris) : null), [r, dosColores])
  const vista = useMemo(() => {
    const tris = pintada?.tris || r?.malla.tris
    return tris && (lado === "espalda" ? verEspalda(tris) : tris)
  }, [r, pintada, lado])
  const tramos = useMemo(
    () => (pintada?.fondo ? [{ triangulos: pintada.tris.length / 9 - pintada.fondo, tono: 1 }, { triangulos: pintada.fondo, tono: 0.45 }] : undefined),
    [pintada]
  )
  // las marcas ajenas, sólo para decir con qué es compatible
  const nombreFunda = base.id === "otro" ? "Funda a la medida" : base.marca === "iPhone" ? `Funda compatible con ${base.nombre}` : `Funda para ${base.nombre}`
  const archivo = `funda-${base.id === "otro" ? "a-la-medida" : base.id}${texto.trim() ? `-${slugArchivo(texto, "diseno")}` : ""}`
  const entrada = useMemo(() => {
    const e = r ? entradaImpresion(r.malla.tris) : null
    return e ? { ...e, material: "TPU (flexible)" } : null
  }, [r])
  const materialDe = "impresa en TPU (flexible)"

  const carga = useRef(0)
  const subirLogo = async (f?: File) => {
    if (!f) return
    setLogoAviso("")
    const n = ++carga.current
    try {
      const contornos = await logoDeArchivo(f)
      if (n !== carga.current) return // mientras cargaba eligió otra cosa
      setLogo(contornos)
      setLugarFigura(null)
    } catch (e) {
      if (n === carga.current) setLogoAviso(e instanceof Error ? e.message : "No se pudo leer la imagen.")
    }
  }

  const bajarPrueba = async () => {
    setAviso("")
    try {
      const p = await hacerFunda(celular, { ...opciones, diseno: [], patron: "liso", prueba: true })
      descargar(`prueba-de-ajuste-${base.id}.stl`, mallaSTL(p.malla), "model/stl")
    } catch {
      setAviso("No se pudo armar la prueba de ajuste con esas medidas.")
    }
  }

  const fabricar = (cantidad: number, notaPrecio: string) => {
    if (!r || !alDia) return false
    // en dos colores va un STL por color; si no, uno solo
    const archivos = dosColores
      ? partesConColor(r.malla, mc.colores).map((p, i) => ({ nombre: `${archivo}-${i + 1}-${slugArchivo(p.nombre, "parte")}.stl`, contenido: mallaSTL({ tris: p.tris, avisos: [] }) }))
      : [{ nombre: `${archivo}.stl`, contenido: mallaSTL(r.malla) }]
    return mandarArchivosAFabricar(archivos, locale, {
      pieza: nombreFunda,
      medidas: `${r.medidas.map(r1).join(" × ")} mm`,
      proceso: "Impresión 3D",
      material: "TPU",
      cantidad: String(cantidad),
      nota: [
        `${nombreFunda}, hecha en HETNA, en TPU flexible (95A).`,
        texto.trim() ? `Texto: «${texto.trim().replace(/\n/g, " / ")}».` : "",
        dosColores ? "De dos colores: un STL por color, en la misma posición." : "",
        plano ? "" : "La cámara y los botones de este modelo son aproximados: antes de imprimirla completa, probar el ajuste con el celular.",
        notaPrecio,
      ].filter(Boolean).join(" "),
    })
  }

  const med = (k: keyof Medidas, etiqueta: string) => <CampoNum etiqueta={etiqueta} valor={medidas[k]} cambiar={(v) => setMedidas((m) => ({ ...m, [k]: v }))} />
  const tam = (valor: number, cambiar: (n: number) => void, min: number, max: number, etiqueta: string, unidad: string, paso = 1) => (
    <label className="flex items-center gap-3">
      <span className="w-[74px] text-[12.5px] text-[#C9D2E0]"><T>{etiqueta}</T></span>
      <input type="range" min={min} max={max} step={paso} value={valor} onChange={(e) => cambiar(Number(e.target.value))} className="min-w-0 flex-1 accent-[#C2560A]" />
      <span className="w-[48px] text-right text-[12.5px] text-[#C9D2E0]">{valor}{unidad}</span>
    </label>
  )
  const modos = MODOS_DISENO.map(({ id: x, nombre }) => ({ id: x, nombre }))
  const hayFigura = !!logo || !!icono

  const panel = (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Etiqueta><T>¿Qué celular tienes?</T></Etiqueta>
        <div className="grid grid-cols-[2fr_3fr] gap-2">
          <select value={base.marca} onChange={(e) => elegir(CELULARES.find((c) => c.marca === e.target.value)!.id)} className={`${campo} min-w-0 text-[15px] font-semibold`} aria-label={t("Marca")} data-testid="marca-celular">
            {MARCAS_CELULAR.map((m) => <option key={m} value={m}>{t(m === "iPhone" ? "Compatible con iPhone" : m)}</option>)}
          </select>
          <select value={id} onChange={(e) => elegir(e.target.value)} className={`${campo} min-w-0 text-[15px] font-semibold`} aria-label={t("Modelo")} data-testid="celular">
            {CELULARES.filter((c) => c.marca === base.marca).map((c) => <option key={c.id} value={c.id}>{t(c.nombre)}</option>)}
          </select>
        </div>
        <span className="text-[11.5px] text-[#8A97AB]">
          <T>{plano ? "Medidas de los planos del fabricante para accesorios." : "El fabricante publica largo, ancho y grueso. La cámara, los botones y las esquinas van aproximados: confírmalos con tu celular."}</T>
        </span>
      </div>

      {!plano && (
        <Seccion titulo="Que le quede exacta">
          {base.id !== "otro" && <Interruptor etiqueta="Corregir medidas con mi celular" activo={corregir} cambiar={setCorregir} />}
          {corregir && (
            <div className="flex flex-col gap-3" data-testid="medidas-celular">
              <div className="grid grid-cols-3 gap-2">
                {med("largo", "Largo")}
                {med("ancho", "Ancho")}
                {med("grueso", "Grueso")}
              </div>
              {med("esquina", "Radio de las esquinas")}
              <span className="text-[11.5px] text-[#8A97AB]"><T>Compáralo con una moneda en la esquina: la de $1 es de 10.5 mm de radio y la de $5, de 12.8.</T></span>
              <Etiqueta><T>Cámara, viendo la espalda</T></Etiqueta>
              <CalcarCamara
                celular={base.id}
                ancho={tamFoto.ancho}
                largo={tamFoto.largo}
                alCalcar={(k) => setMedidas((m) => ({ ...m, camX: String(k.x0), camY: String(k.y0), camAncho: String(r1(k.x1 - k.x0)), camAlto: String(r1(k.y1 - k.y0)) }))}
              />
              <div className="grid grid-cols-2 gap-2">
                {med("camX", "Desde la izquierda")}
                {med("camY", "Desde arriba")}
                {med("camAncho", "Ancho de la cámara")}
                {med("camAlto", "Alto de la cámara")}
              </div>
              <Etiqueta><T>Botones, viendo la pantalla y midiendo desde arriba</T></Etiqueta>
              <div className="grid grid-cols-2 gap-2">
                {med("derDe", "Derecha: desde")}
                {med("derA", "Derecha: hasta")}
                {med("izqDe", "Izquierda: desde")}
                {med("izqA", "Izquierda: hasta (0 = sin)")}
              </div>
              <button type="button" onClick={() => setMedidas(medidasDe(base))} className="self-start text-[12px] font-semibold text-[#F2A36B] underline"><T>Volver a las medidas de la lista</T></button>
            </div>
          )}
        </Seccion>
      )}

      <Seccion titulo="Tu diseño" nota="En «Diseño 2D» lo mueves con el dedo o el mouse.">
        <textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, MAX_TEXTO))} rows={2} placeholder={t("Nombre, apodo o frase")} aria-label={t("Texto")} className={campo} data-testid="texto-funda" />
        {!!texto.trim() && (
          <>
            <select value={fuenteId} onChange={(e) => setFuenteId(e.target.value)} aria-label={t("Tipografía")} className={campo} style={{ fontFamily: `"hl-${fuenteId}", sans-serif` }}>
              {(["Molde", "Cursiva", "Esténcil"] as const).map((g) => (
                <optgroup key={g} label={t(g)}>
                  {FUENTES.filter((f) => f.grupo === g).map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
                </optgroup>
              ))}
            </select>
            {tam(tamTexto, setTamTexto, 20, 100, "Tamaño", "%")}
            <Interruptor etiqueta="Texto a lo largo del celular" activo={parado} cambiar={setParado} />
          </>
        )}
        <Etiqueta><T>Ícono o imagen</T></Etiqueta>
        <div className="grid grid-cols-5 gap-1.5">
          {[{ id: "" as const, nombre: "Ninguno", simbolo: "—" }, ...ICONOS_TEXTURA].map((i) => (
            <button
              key={i.id || "ninguno"}
              type="button"
              title={t(i.nombre)}
              aria-label={t(i.nombre)}
              aria-pressed={!logo && icono === i.id}
              onClick={() => { carga.current++; setIcono(i.id); setLogo(null) }}
              className={`h-10 rounded-[8px] text-[17px] ${!logo && icono === i.id ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}
            >
              {i.simbolo}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative cursor-pointer rounded-[8px] bg-[#1C2431] px-3 py-2 text-[12.5px] font-semibold text-[#C9D2E0] focus-within:ring-2 focus-within:ring-[#C2560A] hover:bg-[#243045]">
            <T>{logo ? "Cambiar imagen" : "Subir mi imagen"}</T>
            <input type="file" accept={TIPOS_LOGO} className="sr-only" onChange={(e) => { void subirLogo(e.target.files?.[0]); e.target.value = "" }} data-testid="imagen-funda" />
          </label>
          {logo && <button type="button" onClick={() => { carga.current++; setLogo(null) }} className="text-[12px] font-semibold text-[#F2A36B] underline"><T>Quitar</T></button>}
          <span className="text-[11.5px] text-[#8A97AB]"><T>Un dibujo o logo de líneas claras. Una foto sale sólo como silueta.</T></span>
        </div>
        {logoAviso && <Aviso tipo="error"><T>{logoAviso}</T></Aviso>}
        {hayFigura && tam(tamFigura, setTamFigura, 15, 100, "Tamaño", "%")}
        {(lugarTexto || lugarFigura) && <button type="button" onClick={() => { setLugarTexto(null); setLugarFigura(null) }} className="self-start text-[12px] font-semibold text-[#F2A36B] underline"><T>Volver a centrar</T></button>}
        {piezas.length > 0 && (
          <>
            <Etiqueta><T>¿Cómo va el diseño?</T></Etiqueta>
            <Opciones opciones={modos} valor={modoDiseno} cambiar={setModoDiseno} />
            <span className="text-[11.5px] text-[#8A97AB]"><T>{MODOS_DISENO.find((m) => m.id === modoDiseno)!.nota}</T></span>
          </>
        )}
      </Seccion>

      <Seccion titulo="Patrón de la espalda">
        <Opciones opciones={PATRONES} valor={patron} cambiar={setPatron} columnas={3} />
        {patron !== "liso" && (
          <>
            {tam(tamano, setTamano, TOPES_FUNDA.tamano[0], TOPES_FUNDA.tamano[1], "Tamaño", " mm", 0.5)}
            <Opciones opciones={modos} valor={modoPatron} cambiar={setModoPatron} />
          </>
        )}
      </Seccion>
      <PanelColores mc={mc} />

      <Seccion titulo="La funda" nota="Si te queda apretada, sube la holgura de 0.1 en 0.1.">
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Holgura por lado" valor={holgura} cambiar={setHolgura} />
          <CampoNum etiqueta="Orilla" valor={pared} cambiar={setPared} />
          <CampoNum etiqueta="Espalda" valor={espalda} cambiar={setEspalda} />
          <CampoNum etiqueta="Ceja sobre la pantalla" valor={ceja} cambiar={setCeja} />
        </div>
      </Seccion>

      {problema && <Aviso tipo="error"><T>{problema}</T></Aviso>}
      {error && !problema && <Aviso tipo="error"><T>{error}</T></Aviso>}
      {errorFuente && <Aviso tipo="error"><T>No se pudo cargar la tipografía. Revisa tu conexión.</T></Aviso>}
      {!problema && r?.avisos.map((a) => <Aviso key={a}><T>{a}</T></Aviso>)}
    </div>
  )

  const diseno2d = (
    <div className="flex h-full flex-col items-center gap-1 p-2 lg:gap-2 lg:p-4">
      <p className="m-0 text-center text-[12.5px] text-[#8A97AB]"><T>Así se ve por atrás. Toca el texto o la imagen y arrástralo.</T></p>
      {problema ? <Aviso tipo="error"><T>{problema}</T></Aviso> : (
        <EspaldaFunda
          celular={celular}
          borde={(numero(pared) || 1.6) + (numero(holgura) || 0)}
          piezas={piezas}
          patron={patron}
          tamano={tamano}
          mover={(cual, x, y) => (cual === "texto" ? setLugarTexto : setLugarFigura)({ x, y })}
        />
      )}
    </div>
  )

  const exportacion = problema || error ? (
    <Aviso tipo="error"><T>{problema || error}</T></Aviso>
  ) : !r || !alDia ? (
    <p className="m-0 text-[14px] text-[#8A97AB]" role="status"><T>Armando la funda…</T></p>
  ) : (
    <div className="flex max-w-[760px] flex-col gap-4">
      <TarjetaExport titulo="1. Prueba de ajuste" nota="Un aro bajito que gasta poco material: dice si entra el celular y si la cámara y los botones caen en su lugar. Imprímelo antes que la funda. La plantilla es para imprimirla en papel al 100 %.">
        <div className="flex flex-wrap gap-2">
          <Boton tipo="primario" onClick={bajarPrueba}><T>STL de la prueba</T></Boton>
          <Boton onClick={() => descargar(`plantilla-${base.id}.svg`, plantillaSVG(celular), "image/svg+xml")}><T>Plantilla de papel</T></Boton>
        </div>
      </TarjetaExport>
      <TarjetaExport titulo="2. La funda (STL)" nota="En TPU 95A, acostada con la espalda en la cama, sin soportes, capas de 0.2 mm y tres perímetros. En PLA o PETG se rompe al ponerla.">
        <Boton tipo="primario" onClick={() => descargar(`${archivo}.stl`, mallaSTL(r.malla), "model/stl")}><T>STL</T></Boton>
        {dosColores && !mc.activo && <span className="text-[12px] text-[#8A97AB]"><T>En un solo color este diseño no se nota: prende «Varios colores» o elige «Hundido».</T></span>}
        {dosColores && mc.activo && <span className="text-[12px] text-[#8A97AB]"><T>Este STL sale de un solo color y el diseño no se notaría: usa los archivos de varios colores de abajo.</T></span>}
      </TarjetaExport>
      <TarjetaColores mc={mc} archivo={archivo} titulo={nombreFunda} nota="El diseño queda al ras de la espalda." />
      {aviso && <Aviso tipo="error"><T>{aviso}</T></Aviso>}
    </div>
  )

  return (
    <Estudio3D
      llenar
      titulo={nombreFunda}
      subtitulo="Fundas de celular"
      materialInicial="naranja"
      tris={vista}
      colores={mc.vista || tramos}
      panel={panel}
      diseno2d={diseno2d}
      pestanaInicial="vista"
      exportacion={exportacion}
      precio={entrada && r ? <PrecioTrabajo ocupado={!alDia} entradas={[entrada]} detalle={materialDe} fabricar={fabricar} /> : undefined}
      avisos={[]}
      barra={
        r ? (
          <button type="button" onClick={() => setLado(lado === "espalda" ? "dentro" : "espalda")} className="font-semibold text-[#F2A36B] underline" data-testid="voltear-funda">
            <T>{lado === "espalda" ? "Ver por dentro" : "Ver la espalda"}</T>
          </button>
        ) : null
      }
    />
  )
}
