"use client"

// Modelos 3D paramétricos (24 nov 2026): eliges un modelo, mueves sus medidas,
// lo ves en 3D y descargas el STL para imprimir; o lo mandas al Cotizador para
// que un taller de HETNA lo imprima. Los modelos y su geometría viven en
// lib/generador/modelos3d.ts (manifold-3d: sólidos cerrados, sin errores de malla).
import { T, useT } from "@/components/hetna/i18n/Idioma"
import dynamic from "next/dynamic"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"

import { Visor3D } from "@/components/hetna/generador/Visor3D"
import { mandarArchivosAFabricar } from "@/lib/generador/aCotizador"
import { CATEGORIAS, LARGO_NOMBRE, MODELOS, consejoImpresion, construirMalla, limpiarValores, materialImpresion, modeloPorId, valorDicho, valoresIniciales, type MallaModelo, type Modelo3D } from "@/lib/generador/modelos3d"
import { DIBUJOS_NOMBRE, parteDelRenglon, type DibujoNombre } from "@/lib/generador/dibujosNombre"
import { FUENTES, cargarFuente, instalarFuentesVista } from "@/lib/generador/fuentes"
import { type P, conPartes, mallaSTL, separarCuerpos, type Malla } from "@/lib/generador/vectores"
import { pasarModelo } from "@/lib/generador/pasarModelo"
import { entradaImpresion } from "@/lib/generador/precioTrabajo"
import { gramosAprox, medidasDe, piezaPrincipal, volumenDe } from "@/lib/generador/medidasPieza"

import { PrecioTrabajo } from "./PrecioTrabajo"
import { PanelColores, TarjetaColores, useMulticolor } from "./Multicolor"

const Malla3D = dynamic(() => import("./Malla3D"), { ssr: false, loading: () => <div className="h-full w-full bg-white" /> })

// como los conoce el precio en vivo, y como se le dice al cliente
const MATERIAL_PRECIO = { PLA: "PLA", PETG: "PETG", TPU: "TPU (flexible)" }
const DETALLE_MATERIAL = { PLA: "impreso en PLA", PETG: "impreso en PETG", TPU: "impreso en TPU (flexible)" }

// Letras gruesas: las delgadas (Great Vibes, Sacramento) no salen impresas al tamaño de estas piezas
const LETRAS = ["lobster", "pacifico", "kaushan-script", "montserrat", "righteous", "anton", "bungee"].flatMap((id) => FUENTES.filter((f) => f.id === id))
const NOMBRE_MINIMO = 6 // mm de alto: más chico, la boquilla de 0.4 se come los trazos
const r1 = (x: number) => Math.round(x * 10) / 10

function descargar(nombre: string, datos: ArrayBuffer) {
  const url = URL.createObjectURL(new Blob([datos], { type: "model/stl" }))
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  document.body.appendChild(a) // que el clic llegue al documento (lo cuenta el tablero)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

// `inicial`: la página de un modelo (/disenar/modelos-3d/<id>) abre ya en ese modelo
// `titulo` y `descripcion`: la pestaña Navidad del 3D Studio usa el mismo catálogo con su propio encabezado
export function GeneradorModelos3D({ inicial, titulo, descripcion }: { inicial?: string; titulo?: string; descripcion?: string } = {}) {
  const t = useT()
  const { locale } = useParams<{ locale: string }>()
  const router = useRouter()
  const [modelo, setModelo] = useState<Modelo3D>(() => (inicial && modeloPorId(inicial)) || MODELOS[0])
  const [valores, setValores] = useState<Record<string, number>>(() => valoresIniciales(modelo))
  const [error, setError] = useState("")
  // El nombre se queda al cambiar de pieza: el mismo para el plato, la pala y el perchero
  const [nombre, setNombre] = useState("")
  const [fuenteElegida, setFuenteId] = useState(LETRAS[0].id)
  const [figura, setFigura] = useState<DibujoNombre | "">("")
  const largo = modelo.largoNombre ?? LARGO_NOMBRE
  // un nombre largo escrito en la placa se recorta al pasar a una pieza donde no cabe
  const texto = modelo.conNombre ? nombre.slice(0, largo).trim() : ""
  // «dos nombres en uno» se arma letra por letra: ahí no caben dibujos
  const dibujo = modelo.conNombre && !modelo.porLetra ? figura : ""
  // y sólo con letra de molde: las cursivas se parten en pedazos al cruzar una letra con otra
  const letrasDe = modelo.porLetra ? LETRAS.filter((f) => f.grupo === "Molde") : LETRAS
  const fuenteId = letrasDe.some((f) => f.id === fuenteElegida) ? fuenteElegida : (letrasDe.find((f) => f.id === "anton") ?? letrasDe[0]).id
  // La tipografía y su motor se bajan hasta que alguien escribe un nombre o elige un dibujo: los demás modelos no los usan
  const [tipografia, setTipografia] = useState<{ id: string; contornos: (nombre: string, dibujo: DibujoNombre | "") => P[][]; dos: (nombres: string) => P[][] } | null>(null)
  const [sinFuente, setSinFuente] = useState("") // la letra que no se pudo bajar
  const [intento, setIntento] = useState(0)
  const relieve = !!texto || !!dibujo
  const letra = texto ? fuenteId : "" // el puro dibujo no necesita tipografía
  useEffect(() => {
    if (!relieve || tipografia?.id === letra) return
    let vivo = true
    setSinFuente("")
    Promise.all([import("@/lib/generador/contornosTexto"), letra ? cargarFuente(FUENTES.find((f) => f.id === letra)!) : null])
      .then(([m, fuente]) => vivo && setTipografia({ id: letra, contornos: (n, d) => m.contornosNombre(fuente, n, d), dos: (n) => m.contornosDosNombres(fuente, n) }))
      .catch(() => vivo && setSinFuente(letra || "dibujo"))
    return () => {
      vivo = false
    }
  }, [relieve, letra, tipografia, intento])
  // undefined = sin nombre o todavía cargando; vacío = trae símbolos que no se pueden imprimir
  const letras = useMemo(() => (relieve && tipografia?.id === letra ? (modelo.porLetra ? tipografia.dos(texto) : tipografia.contornos(texto, dibujo)) : undefined), [relieve, texto, dibujo, tipografia, letra, modelo.porLetra])
  useEffect(() => { if (modelo.conNombre) instalarFuentesVista() }, [modelo])
  // Lo que se ve y con qué se armó: mientras no sea lo que está escrito, no se descarga ni se manda
  const [hecho, setHecho] = useState<{ malla: MallaModelo; valores: Record<string, number>; letras?: P[][] } | null>(null)
  const malla = hecho?.malla ?? null
  const alDia = hecho?.valores === valores && hecho.letras === letras && (!relieve || !!letras?.length)
  const [cat, setCat] = useState<string>(() => modelo.categoria)
  const [busca, setBusca] = useState("")
  const sinAcentos = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase()
  const lista = useMemo(() => {
    const q = sinAcentos(busca.trim())
    return MODELOS.filter((m) => (q ? sinAcentos(`${m.nombre} ${m.texto} ${m.claves || ""}`).includes(q) : cat === "todas" || m.categoria === cat))
  }, [busca, cat])
  const [aviso, setAviso] = useState("")

  // /disenar/modelos-3d?modelo=maceta abre ese modelo (sin useSearchParams: la página es estática).
  // Con medidas en la liga (?modelo=maceta&alto=140…) abre con ésas: las piezas de
  // Impresión 3D bajo pedido mandan aquí para "modificar las medidas".
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const m = modeloPorId(q.get("modelo") || "") || (inicial ? modeloPorId(inicial) : undefined)
    if (!m) return
    if (q.get("nombre")) setNombre(q.get("nombre")!.slice(0, m.largoNombre ?? LARGO_NOMBRE))
    setFigura(DIBUJOS_NOMBRE.find((d) => d.id === q.get("dibujo"))?.id || "")
    const v = valoresIniciales(m)
    let cambia = !!q.get("modelo")
    for (const p of m.params) {
      const t = q.get(p.k)?.trim()
      const n = Number(t)
      if (t && Number.isFinite(n)) {
        v[p.k] = n
        cambia = true
      }
    }
    if (!cambia) return
    setModelo(m)
    setCat(m.categoria)
    setValores(limpiarValores(m, v))
  }, [inicial])

  // El modelo se arma en un Web Worker (lib/generador/modelos3d.worker.ts) para
  // que la página no se trabe; sin Worker, aquí mismo.
  const trabajador = useRef<Worker | null>(null)
  const sinTrabajador = useRef(false)
  const ultimo = useRef(0)
  useEffect(() => () => trabajador.current?.terminate(), [])

  // Se arma de nuevo cada vez que cambia una medida (con un respiro para no trabar los deslizadores)
  useEffect(() => {
    const id = ++ultimo.current
    const listo = (m: MallaModelo) => id === ultimo.current && (setHecho({ malla: m, valores, letras }), setError(""))
    const fallo = () => id === ultimo.current && setError("No se pudo armar el modelo con esas medidas. Prueba con otras.")
    const aqui = () => construirMalla(modelo, valores, undefined, letras).then(listo).catch(fallo)
    const t = setTimeout(() => {
      if (!trabajador.current && !sinTrabajador.current && typeof Worker !== "undefined") {
        try {
          trabajador.current = new Worker(new URL("../../../lib/generador/modelos3d.worker.ts", import.meta.url))
        } catch {
          sinTrabajador.current = true
        }
      }
      const w = trabajador.current
      if (!w) return void aqui()
      w.onmessage = (e: MessageEvent<{ id: number; malla?: MallaModelo; error?: string }>) => {
        if (e.data.id !== ultimo.current) return
        if (e.data.malla) return void listo(e.data.malla)
        // Si en el Worker no se pudo (p. ej. el navegador no deja WASM ahí), se arma aquí;
        // si son las medidas, aquí también falla y sale el aviso.
        w.terminate()
        trabajador.current = null
        sinTrabajador.current = true
        void aqui()
      }
      w.onerror = () => {
        w.terminate()
        trabajador.current = null
        sinTrabajador.current = true
        if (id === ultimo.current) void aqui()
      }
      w.postMessage({ id, modelo: modelo.id, valores, nombre: letras })
    }, 120)
    return () => clearTimeout(t)
  }, [modelo, valores, letras])

  const elegir = (m: Modelo3D) => {
    setModelo(m)
    setCat(m.categoria)
    setValores(valoresIniciales(m))
    setHecho(null)
    setAviso("")
    // Cada modelo tiene su página: la dirección cambia sin recargar (se puede compartir)
    window.history.replaceState(null, "", `/${locale}/disenar/modelos-3d/${m.id}`)
  }

  const nombreArchivo = useMemo(() => {
    const medidas = malla ? `-${malla.medidas.map((x) => Math.round(x)).join("x")}mm` : ""
    const de = sinAcentos(texto || dibujo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    return `${modelo.id}${de && `-${de}`}${medidas}.stl`
  }, [modelo, malla, texto, dibujo])

  const stl = () => (malla && alDia ? mallaSTL({ tris: malla.tris } as never) : null)

  // Varios colores: cada cuerpo suelto (la maceta y su plato, la caja y su
  // tapa) es una parte; con más de 8 no tiene caso (p. ej. un juego de separadores)
  const enPiezas = useMemo(() => {
    if (!malla) return null
    const piezas = separarCuerpos(malla.tris)
    return piezas.length >= 2 && piezas.length <= 8 ? conPartes(...piezas.map((t, i) => [`Pieza ${i + 1}`, t] as [string, number[]])) : null
  }, [malla])
  const mc = useMulticolor(enPiezas)

  // El nombre se ve más claro para poder leerlo; en el archivo es parte de la pieza
  const conNombre = useMemo(() => (malla?.deNombre ? [{ triangulos: malla.tris.length / 9 - malla.deNombre, hex: "#0ea5e9" }, { triangulos: malla.deNombre, hex: "#ffffff" }] : undefined), [malla])

  // La pieza principal, sin la tapa (o las varillas, o el par) acomodada al lado (ronda 13): 126 × 70 × 61 mm por una esfera de 70 confundía
  const pieza = useMemo(() => {
    if (!malla) return null
    const cuerpos = separarCuerpos(malla.tris)
    const t = cuerpos.length > 1 ? piezaPrincipal(cuerpos) : malla.tris
    const m = medidasDe(t)
    return {
      tris: t,
      medidas: `${m.map(r1).join(" × ")} mm`,
      piezas: cuerpos.length,
      conMas: cuerpos.length > 1 && m.some((x, i) => Math.abs(x - malla.medidas[i]) > 0.5),
      gramos: gramosAprox(malla.tris, !!modelo.modoEspiral),
      volumen: volumenDe(malla.tris) / 1000,
    }
  }, [malla, modelo])
  const [descargado, setDescargado] = useState("")

  const entrada = useMemo(() => {
    const e = malla ? entradaImpresion(malla.tris, modelo.modoEspiral ? pieza?.gramos : undefined) : null
    return e && { ...e, material: MATERIAL_PRECIO[materialImpresion(modelo)] }
  }, [malla, modelo, pieza])
  const fabricar = (cantidad: number, notaPrecio: string) => {
    const datos = stl()
    if (!datos || !malla) return false
    const limpios = limpiarValores(modelo, valores)
    return mandarArchivosAFabricar([{ nombre: nombreArchivo, contenido: datos }], locale, {
      pieza: modelo.nombre,
      medidas: pieza?.medidas || `${malla.medidas.map(r1).join(" × ")} mm`,
      medidasPieza: pieza?.medidas,
      gramos: modelo.modoEspiral ? pieza?.gramos : undefined,
      volumenCm3: pieza?.volumen,
      proceso: "Impresión 3D",
      material: materialImpresion(modelo) === "PLA" ? undefined : materialImpresion(modelo),
      cantidad: String(cantidad),
      nota: [`Modelo paramétrico de HETNA «${modelo.nombre}» con: ${modelo.params.map((p) => `${p.nombre.toLowerCase()} ${valorDicho(p, limpios[p.k]).toLowerCase()}`).join(", ")}.${texto ? ` Con el nombre «${texto}» en relieve, letra ${LETRAS.find((f) => f.id === fuenteId)!.nombre}.` : ""}${dibujo ? ` Con el dibujo «${DIBUJOS_NOMBRE.find((d) => d.id === dibujo)!.nombre.toLowerCase()}» en relieve.` : ""}${modelo.modoEspiral ? " Se imprime en modo espiral (vase mode); si trae tapa, la tapa va aparte en modo normal y se pega." : ""}`, pieza?.conMas && `El archivo trae ${pieza.piezas} piezas acomodadas en ${malla.medidas.map(r1).join(" × ")} mm.`, notaPrecio].filter(Boolean).join(" "),
    })
  }

  return (
    <main className="flex-1 bg-[#FFFFFF]">
      <div className="mx-auto max-w-[1280px] px-4 py-6 lg:px-8">
        <p className="m-0 text-[12px] font-bold uppercase tracking-[.18em] text-[#0EA5E9]"><T>Impresión 3D · paramétrico</T></p>
        <h1 className="font-display m-0 mt-1 text-[26px] font-bold text-[#1B1B18] lg:text-[34px]"><T>{titulo ?? (inicial ? `${modelo.nombre}: modelo 3D a tu medida` : "Modelos 3D a tu medida")}</T></h1>
        <p className="m-0 mt-1 max-w-3xl text-[15px] text-[#4A4943]">
          <T>{descripcion ?? "Elige un modelo, ajusta sus medidas y descarga el STL listo para imprimir, sin saber CAD. O pide que un taller de HETNA te lo imprima."}</T>
        </p>

        {/* Modelos: buscador + categorías (28 nov 2026, Vlado: la lista de botones llenaba el celular).
            En el celular la fila se desliza de lado; en computadora se acomoda en renglones. */}
        <div className="mt-5 flex flex-col gap-2.5">
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={t("Buscar modelo: polea, caja, gancho…")}
            aria-label={t("Buscar modelo")}
            className="min-h-[42px] w-full max-w-[480px] rounded-[10px] border border-[#E7E4DC] bg-white px-3 text-[14px] outline-none focus:border-[#0EA5E9]"
          />
          <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0" role="tablist" aria-label="Categorías">
            {[{ id: "todas", nombre: "Todos" }, ...CATEGORIAS].map((c) => {
              const n = c.id === "todas" ? MODELOS.length : MODELOS.filter((m) => m.categoria === c.id).length
              return (
                <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)} className={`shrink-0 rounded-[8px] px-3 py-1.5 text-[13px] font-semibold ${cat === c.id ? "bg-[#142033] text-white" : "border border-[#E7E4DC] bg-white text-[#1B1B18] hover:border-[#0EA5E9]"}`}>
                  <T>{c.nombre}</T> <span className="opacity-60">{n}</span>
                </button>
              )
            })}
          </div>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:overflow-visible lg:px-0">
            {lista.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => elegir(m)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[13px] ${m.id === modelo.id ? "border-[#0EA5E9] bg-[#0EA5E9] text-white" : "border-[#E7E4DC] bg-white text-[#1B1B18] hover:border-[#0EA5E9]"}`}
              >
                <T>{m.nombre}</T>
              </button>
            ))}
            {!lista.length && <span className="text-[13px] text-[#6B675C]"><T>No hay modelos con esa palabra. Prueba con otra o elige «Todos».</T></span>}
          </div>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-3">
          <div className="overflow-hidden rounded-[14px] border border-[#E7E4DC]">
            <Visor3D>{malla ? <Malla3D tris={mc.vista && enPiezas ? enPiezas.tris : malla.tris} color={0x0ea5e9} colores={mc.vista ?? conNombre} /> : <div className="grid h-full place-items-center text-[#6B675C]"><T>{error || "Armando el modelo…"}</T></div>}</Visor3D>
          </div>
          {/* Cuánto cuesta que te lo impriman, pegado al modelo: el botón estaba hasta abajo y sin precio (dic 2026) */}
          {entrada && <PrecioTrabajo claro ocupado={!alDia} entradas={[entrada]} detalle={DETALLE_MATERIAL[materialImpresion(modelo)]} fabricar={fabricar} />}
          </div>

          <div className="flex flex-col gap-4 rounded-[14px] border border-[#E7E4DC] bg-white p-4">
            <div>
              <h2 className="m-0 text-[18px] font-bold text-[#142033]"><T>{modelo.nombre}</T></h2>
              <p className="m-0 mt-1 text-[13.5px] text-[#4A4943]"><T>{modelo.texto}</T></p>
            </div>

            {modelo.conNombre && (
              <div className="flex flex-col gap-1.5">
                <div className="flex gap-2">
                  <label className="flex min-w-0 flex-1 flex-col gap-1 text-[13px] text-[#1B1B18]">
                    <T>{modelo.porLetra ? "Los dos nombres" : modelo.categoria === "mascotas" ? "Nombre de tu mascota" : "Nombre o texto"}</T>
                    <input
                      value={nombre.slice(0, largo)}
                      onChange={(e) => setNombre(e.target.value)}
                      maxLength={largo}
                      placeholder={modelo.porLetra ? "Ana / Luis" : t(modelo.categoria === "mascotas" ? "Escribe su nombre" : "Escríbelo aquí")}
                      autoComplete="off"
                      className="min-h-[40px] w-full rounded-[8px] border border-[#2B3648] bg-[#1C2431] px-3 text-[15px] text-[#E6EBF2]"
                    />
                  </label>
                  <label className="flex w-[130px] flex-col gap-1 text-[13px] text-[#1B1B18]">
                    <T>Letra</T>
                    <select value={fuenteId} onChange={(e) => setFuenteId(e.target.value)} aria-label={t("Letra")} className="min-h-[40px] w-full rounded-[8px] border border-[#2B3648] bg-[#1C2431] px-2 text-[15px] text-[#E6EBF2]" style={{ fontFamily: `"hl-${fuenteId}", sans-serif` }}>
                      {letrasDe.map((f) => <option key={f.id} value={f.id} style={{ fontFamily: `"hl-${f.id}", sans-serif` }}>{f.nombre}</option>)}
                    </select>
                  </label>
                </div>
                {!modelo.porLetra && <div className="grid max-w-[330px] grid-cols-7 gap-1.5" role="group" aria-label={t("Dibujo")}>
                  <span className="col-span-7 text-[13px] text-[#1B1B18]"><T>Dibujo</T></span>
                  {DIBUJOS_NOMBRE.map((d) => (
                    <button key={d.id} type="button" aria-pressed={figura === d.id} aria-label={t(d.nombre)} title={t(d.nombre)} onClick={() => setFigura(figura === d.id ? "" : d.id)} className={`h-10 rounded-[8px] border text-[18px] ${figura === d.id ? "border-[#0EA5E9] bg-[#E0F2FE]" : "border-[#E7E4DC] bg-white hover:border-[#0EA5E9]"}`}>
                      {d.simbolo}
                    </button>
                  ))}
                </div>}
                <span className="text-[12px] text-[#6B675C]"><T>{modelo.porLetra ? "Escribe los dos nombres con una diagonal en medio: «Ana / Luis», de hasta 10 letras cada uno. Si uno es más corto, se completa con corazones." : "Con una diagonal pasas al segundo renglón: «Ana Rivera / Gerente»."}</T></span>
                <span className="text-[12px] text-[#6B675C]"><T>{relieve && !mc.vista ? "Se ve blanco para que se note; se imprime del mismo color que la pieza." : modelo.porLetra ? "Si no escribes nada, sale sólo la base." : "Sale en relieve sobre la pieza. Si no pones nombre ni dibujo, sale lisa."}</T></span>
                {relieve && !letras && sinFuente === (letra || "dibujo") && (
                  <span role="alert" className="text-[13px] text-[#8A1C1C]">
                    <T>No se pudo cargar la tipografía. Revisa tu conexión.</T> <button type="button" onClick={() => setIntento(intento + 1)} className="font-semibold underline"><T>Reintentar</T></button>
                  </span>
                )}
                {texto && alDia && !!malla?.altoNombre && malla.altoNombre * parteDelRenglon(texto) < NOMBRE_MINIMO && <span role="status" className="text-[13px] text-[#8A4B00]"><T>El nombre sale muy chico y se puede perder al imprimir. Usa uno más corto, otra letra o una pieza más grande.</T></span>}
                {texto && letras && !letras.length && <span role="alert" className="text-[13px] text-[#8A1C1C]"><T>Ese nombre trae símbolos que no se pueden imprimir. Usa letras y números.</T></span>}
              </div>
            )}

            {modelo.params.map((p) => {
              const v = valores[p.k]
              if (p.opciones)
                return (
                  <label key={p.k} className="flex flex-col gap-1 text-[13px] text-[#1B1B18]">
                    <T>{p.nombre}</T>
                    <select value={v} onChange={(e) => setValores({ ...valores, [p.k]: Number(e.target.value) })} className="min-h-[40px] w-full rounded-[8px] border border-[#2B3648] bg-[#1C2431] px-2 text-[15px] text-[#E6EBF2]">
                      {p.opciones.map((o, i) => <option key={o} value={i}>{t(o)}</option>)}
                    </select>
                  </label>
                )
              const paso = p.paso ?? (p.max - p.min > 50 ? 1 : 0.5)
              return (
                <label key={p.k} className="flex flex-col gap-1">
                  <span className="flex items-center justify-between text-[13px] text-[#1B1B18]">
                    <T>{p.nombre}</T>
                    <span className="flex items-center gap-1">
                      <input
                        type="number"
                        value={v}
                        min={p.min}
                        max={p.max}
                        step={paso}
                        onChange={(e) => setValores({ ...valores, [p.k]: Number(e.target.value) })}
                        // fuera de rango la pieza sale con el tope: que el campo diga lo mismo
                        onBlur={() => {
                          const limpio = limpiarValores(modelo, valores)
                          if (limpio[p.k] !== v) setValores(limpio)
                        }}
                        // Fondo y letra del estudio oscuro (dentro de .tema-estudio el texto salía blanco sobre blanco);
                        // con el fondo blanco elegido, tema-claro-estudio.css los aclara
                        className="w-[76px] rounded-[6px] border border-[#2B3648] bg-[#1C2431] px-2 py-0.5 text-right text-[13px] text-[#E6EBF2]"
                      />
                      <span className="w-6 text-[12px] text-[#6B675C]"><T>{p.unidad ?? "mm"}</T></span>
                    </span>
                  </span>
                  <input type="range" min={p.min} max={p.max} step={paso} value={v} onChange={(e) => setValores({ ...valores, [p.k]: Number(e.target.value) })} className="accent-[#0EA5E9]" />
                </label>
              )
            })}

            {malla && (
              <p className="m-0 rounded-[8px] bg-[#FFFFFF] px-3 py-2 text-[13px] text-[#40403A]">
                <T>Medidas de la pieza:</T> <b><T>{pieza?.medidas || `${malla.medidas.map(r1).join(" × ")} mm`}</T></b>
                {pieza?.conMas && <span className="block text-[12px] text-[#6B675C]"><T>{`Con todas las piezas acomodadas, el archivo mide ${malla.medidas.map(r1).join(" × ")} mm.`}</T></span>}
                {modelo.modoEspiral && pieza && <span className="block text-[12px] text-[#6B675C]"><T>{`≈ ${Math.max(1, Math.round(pieza.gramos))} g de PLA en modo espiral.`}</T></span>}
              </p>
            )}

            <button
              type="button"
              disabled={!malla || !alDia}
              onClick={() => {
                const d = stl()
                if (d) {
                  descargar(nombreArchivo, d)
                  setDescargado(nombreArchivo)
                }
              }}
              className="rounded-[10px] bg-[#142033] py-3 text-[15px] font-semibold text-white hover:bg-[#0F1826] disabled:opacity-50"
            >
              <T>Descargar STL</T>
            </button>
            {descargado && (
              <p role="status" className="m-0 rounded-[8px] bg-[#E8F5EC] px-3 py-1.5 text-[13px] text-[#1A5B33]">
                ✓ <T>{`Listo: ${descargado} descargado`}</T>
              </p>
            )}
            {error && malla && <p role="alert" className="m-0 text-[13px] text-[#8A1C1C]"><T>{error}</T></p>}
            <button type="button" disabled={!malla || !alDia} onClick={() => !fabricar(1, "") && setAviso("No se pudo mandar. Descarga el STL y súbelo en la solicitud.")} className="rounded-[10px] bg-[#FF6A1A] py-3 text-[15px] font-extrabold text-white hover:bg-[#E65C12] disabled:opacity-50">
              <T>Fabrícamelo: que un taller lo imprima</T>
            </button>
            <button
              type="button"
              disabled={!malla || !alDia}
              onClick={() => {
                if (!pieza) return
                // sólo la pieza principal: la tapa o el plato acomodados al lado no van en el mismo armado
                pasarModelo("stl-a-bloques", new File([mallaSTL({ tris: pieza.tris } as Malla)], nombreArchivo))
                router.push(`/${locale}/disenar/stl-a-bloques`)
              }}
              className="rounded-[10px] border border-[#D8D4C9] bg-white py-2.5 text-[14px] font-semibold text-[#1B1B18] hover:border-[#C2560A] disabled:opacity-50"
            >
              <T>Convertir en bloques para armar</T>
            </button>
            {mc.disponible && (
              <div className="tema-estudio flex flex-col gap-3 rounded-[10px] bg-[#121925] p-3 text-white">
                <PanelColores mc={mc} />
                <TarjetaColores mc={mc} archivo={nombreArchivo.replace(/\.stl$/, "")} titulo={modelo.nombre} ocupado={!alDia} />
              </div>
            )}
            {aviso && <p className="m-0 text-[13px] text-[#8A1C1C]"><T>{aviso}</T></p>}
            <button type="button" onClick={() => setValores(valoresIniciales(modelo))} className="text-[13px] font-semibold text-[#0284C7] underline">
              <T>Volver a las medidas de fábrica</T>
            </button>
            <p className="m-0 text-[12px] text-[#6B675C]">
              <T>El STL sale cerrado y apoyado en la cama.</T> <T>{consejoImpresion(modelo)}</T>
            </p>
          </div>
        </div>
      </div>
    </main>
  )
}
