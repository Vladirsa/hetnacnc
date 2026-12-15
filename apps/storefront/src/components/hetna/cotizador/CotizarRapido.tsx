"use client"

// Cotización rápida ("Trayectoria corta", dic 2026): una sola pantalla en 3 pasos
// para quien no sabe de CNC. 1) foto, archivo o texto · 2) cuántas y para cuándo ·
// 3) talleres con su precio estimado; toca uno y manda con tu correo. Lo técnico
// (material, tolerancia, CFDI, orden de compra…) va detrás de "Tengo datos técnicos",
// con el formulario completo de siempre (FormSolicitudTaller) ya prellenado.

import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type GeoCad, leerArchivoCad } from "@/lib/cotizador/archivo-cad"
import { estimar, piezaDeGeo } from "@/lib/cotizador/estimador"
import { useConfigPrecios } from "@/lib/cotizador/config-precios"
import { LEYENDA_REFERENCIA } from "@/lib/cotizador/referencias-dueno"
import { CANTIDADES, type DisenoTienda, descripcionDiseno, PLAZOS, NOMBRE_MATERIAL, type MaterialRapido, type Plazo, type TallerRapido, materialesRapido, opcionesTalleres, referenciaMaterial, revisarArchivo, textoSolicitud } from "@/lib/cotizador/rapido"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { pesos } from "@/lib/hetna/estimado"
import { enviarSolicitudTaller } from "@/lib/cotizar/solicitud-taller"
import { subirArchivo } from "@/lib/subir-archivo"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { leerOrigen } from "@/lib/hetna/origen-visita"
import { EXTENSIONES_ARCHIVO, MAX_MB_ARCHIVO } from "@/lib/fabricacion/opciones"
import { resumenGeo } from "@/components/hetna/visor/VisorCad"
import FormSolicitudTaller from "@/components/hetna/taller/FormSolicitudTaller"

const VisorCad = dynamic(() => import("@/components/hetna/visor/VisorCad").then((m) => m.VisorCad), { ssr: false })

const CHIP = "min-h-[44px] rounded-full border px-4 text-[15px] font-semibold transition"
const chip = (activo: boolean) => `${CHIP} ${activo ? "border-[#C2560A] bg-[#FFF3EA] text-[#C2560A]" : "border-[#E2DED4] bg-white text-[#142033] hover:border-[#C2560A]/50"}`
const NUM = "font-extrabold leading-none text-[#C2560A] text-[40px] tabular-nums"

const pulgadas = (mm: number) => (mm / 25.4).toLocaleString("es-MX", { maximumFractionDigits: 2 })

export function CotizarRapido({ talleres, necesidad, servicio, diseno }: { talleres: TallerRapido[]; necesidad?: string; servicio?: string; diseno?: DisenoTienda | null }) {
  const t = useT()
  const cfg = useConfigPrecios()
  const entrada = useRef<HTMLInputElement>(null)
  const camara = useRef<HTMLInputElement>(null)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [geo, setGeo] = useState<GeoCad | null>(null)
  const [leyendo, setLeyendo] = useState(false)
  const [descripcion, setDescripcion] = useState(diseno ? descripcionDiseno(diseno) : necesidad ? `${necesidad}: ` : "")
  const [cantidad, setCantidad] = useState<number>(1)
  const [plazo, setPlazo] = useState<Plazo>("Este mes")
  const [material, setMaterial] = useState<MaterialRapido>("no_se")
  const [elegido, setElegido] = useState<string | null>(null)
  const [email, setEmail] = useState("")
  const [whatsapp, setWhatsapp] = useState("")
  const [nombre, setNombre] = useState("")
  const [estado, setEstado] = useState<"listo" | "enviando" | "ok" | "error">("listo")
  const [mensaje, setMensaje] = useState("")
  const [folio, setFolio] = useState("")
  const [tecnico, setTecnico] = useState(false)

  const elegir = async (f: File | null | undefined) => {
    if (!f) return
    if (f.size > MAX_MB_ARCHIVO * 1024 * 1024) {
      setMensaje(`El archivo pasa de ${MAX_MB_ARCHIVO} MB.`)
      return
    }
    setMensaje("")
    setArchivo(f)
    setGeo(null)
    setLeyendo(true)
    try {
      setGeo(await leerArchivoCad(f))
    } catch {
      setGeo(null)
    } finally {
      setLeyendo(false)
    }
  }

  // Estimado de referencia de HETNA (sólo con pieza medida): mismo estimador del cotizador
  const referencia = useMemo(() => {
    if (!geo) return null
    const ref = referenciaMaterial(material, geo.tipo === "3d")
    if (!ref) return null
    const e = estimar({ servicio: ref.servicio, pieza: piezaDeGeo(geo, archivo?.name || "Pieza"), material: ref.material, cantidad, cfg })
    return e.ok ? e.total : null
  }, [geo, cantidad, cfg, archivo, material])

  const es3D = geo?.tipo === "3d"
  const opcionesMaterial = materialesRapido(es3D)
  useEffect(() => {
    if (!opcionesMaterial.includes(material)) setMaterial("no_se")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [es3D])
  const refMaterial = material !== "no_se" && geo ? referenciaMaterial(material, es3D) : null

  const opciones = useMemo(() => opcionesTalleres(talleres, geo, cantidad, referencia, undefined, material), [talleres, geo, cantidad, referencia, material])
  const revision = useMemo(() => (geo ? revisarArchivo(geo) : []), [geo])
  const medidas = geo ? resumenGeo(geo) : ""
  const listo = Boolean(archivo || descripcion.trim().length >= 8)
  const texto = textoSolicitud({ descripcion, cantidad, plazo, medidas, archivo: archivo?.name, material })

  useEffect(() => {
    if (estado === "error") setEstado("listo")
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [email, whatsapp])

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEstado("error")
      setMensaje("Escribe un correo válido: ahí te llegan las propuestas.")
      return
    }
    setEstado("enviando")
    setMensaje("")
    try {
      const subido = archivo ? await subirArchivo(archivo, () => {}) : null
      const r = await enviarSolicitudTaller({
        rastreo: permiteRastreo(),
        origen: leerOrigen(),
        taller: elegido || undefined,
        abierta: true,
        necesidad,
        servicio,
        nombre: nombre.trim() || undefined,
        email: email.trim(),
        whatsapp: whatsapp.trim() || undefined,
        cantidad: String(cantidad),
        fecha: plazo,
        material: material !== "no_se" ? NOMBRE_MATERIAL[material] : undefined,
        tiene_archivo: archivo ? "si" : "no",
        archivos: subido ? [subido] : undefined,
        medidas_archivo: archivo && medidas ? `${archivo.name}: ${medidas}`.slice(0, 400) : undefined,
        descripcion: texto.slice(0, 3000),
      })
      if (r.ok) {
        setFolio(r.folio || "")
        setEstado("ok")
      } else {
        setEstado("error")
        setMensaje(r.mensaje)
      }
    } catch (err) {
      setEstado("error")
      setMensaje((err as Error)?.message || "No se pudo enviar. Intenta de nuevo.")
    }
  }

  if (estado === "ok")
    return (
      <section className="rounded-[22px] border border-[#1E7B3A]/30 bg-[#EEF7F0] p-6" data-testid="rapido-enviado">
        <p className="text-[22px] font-extrabold text-[#17633A]"><T>✓ Listo, tu trabajo ya está publicado</T></p>
        <p className="mt-2 text-[15px] text-[#2B4A35]">
          <T>Te llega una liga por correo para ver las propuestas, comparar y pagar dentro de HETNA.</T>
          {folio ? <> <T>Folio</T> <b>{folio}</b>.</> : null}
        </p>
      </section>
    )

  return (
    <section className="grid gap-5" data-testid="cotizar-rapido">
      {/* Paso 1 */}
      <div className="rounded-[22px] border border-[#E7E4DC] bg-white p-5">
        <div className="flex items-baseline gap-3">
          <span className={NUM}>01</span>
          <h2 className="text-[19px] font-bold text-[#142033]"><T>Foto, archivo o descríbelo</T></h2>
        </div>
        {diseno && !archivo && (
          <p className="mt-4 rounded-[14px] bg-[#FFF4EC] px-4 py-3 text-[14.5px] text-[#142033]" data-testid="aviso-diseno">
            ✂️ <T>Diseño de la tienda:</T>{" "}
            <LocalizedClientLink href={`/products/${diseno.handle}`} className="font-semibold text-[#B34D07] underline">{diseno.titulo}</LocalizedClientLink>
            <span className="block text-[13.5px] text-[#6B675C]"><T>No necesitas subir archivo: el taller recibe la liga al diseño. Si ya lo compraste, puedes subirlo para que lo vea al instante.</T></span>
          </p>
        )}
        <button
          type="button"
          onClick={() => entrada.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            elegir(e.dataTransfer.files?.[0])
          }}
          className="mt-4 grid w-full place-items-center gap-1 rounded-[16px] border-2 border-dashed border-[#C2560A]/40 bg-[#FFFAF5] px-4 py-6 text-center hover:border-[#C2560A]"
        >
          <span className="text-[28px] leading-none text-[#C2560A]">＋</span>
          <span className="text-[15px] font-semibold text-[#142033]">{archivo ? archivo.name : t("Suelta o elige tu archivo")}</span>
          <span className="text-[12.5px] text-[#6B675C]"><T>DXF, SVG, STL, OBJ, STEP, PDF o foto · hasta</T> {MAX_MB_ARCHIVO} MB</span>
        </button>
        <input ref={entrada} type="file" className="hidden" accept={EXTENSIONES_ARCHIVO.join(",")} onChange={(e) => elegir(e.target.files?.[0])} />
        <input ref={camara} type="file" className="hidden" accept="image/*" capture="environment" onChange={(e) => elegir(e.target.files?.[0])} />
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={chip(false)} onClick={() => camara.current?.click()}>📷 <T>Tomar foto</T></button>
          {archivo && (
            <button type="button" className={chip(false)} onClick={() => { setArchivo(null); setGeo(null) }}>✕ <T>Quitar archivo</T></button>
          )}
        </div>
        {leyendo && <p className="mt-3 text-[14px] text-[#6B675C]"><T>Leyendo tu archivo…</T></p>}
        {geo && (
          <div className="mt-4 grid gap-3">
            <VisorCad geo={geo} alto={300} />
            <p className="text-[13px] text-[#6B675C]">
              {Math.round(geo.largo)} × {Math.round(geo.ancho)}{geo.tipo === "3d" ? ` × ${Math.round(geo.alto)}` : ""} mm · {pulgadas(geo.largo)} × {pulgadas(geo.ancho)}{geo.tipo === "3d" ? ` × ${pulgadas(geo.alto)}` : ""} in
            </p>
            <ul className="grid gap-1 text-[14px]" data-testid="revision-archivo" aria-label={t("Revisión automática del archivo")}>
              {revision.map((r, i) => (
                <li key={i} className={r.ok ? "text-[#17633A]" : "text-[#A2470B]"}>
                  {r.ok ? "✓" : "⚠"} <T>{r.texto}</T>
                </li>
              ))}
            </ul>
          </div>
        )}
        {archivo && !geo && !leyendo && (
          <p className="mt-3 text-[14px] text-[#6B675C]"><T>Este formato no se puede ver aquí; se envía tal cual al taller.</T></p>
        )}
        <label className="mt-4 block text-[14px] font-semibold text-[#142033]" htmlFor="rapido-descripcion">
          {archivo ? <T>¿Algo que el taller deba saber? (opcional)</T> : <T>O descríbelo con tus palabras</T>}
        </label>
        <textarea
          id="rapido-descripcion"
          rows={3}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          placeholder={t("Ej. un letrero de MDF de 60 × 40 cm con mi logo")}
          className="mt-2 w-full rounded-[12px] border border-[#E2DED4] px-3 py-3 text-[16px] outline-none focus:border-[#C2560A]"
        />
      </div>

      {/* Paso 2 */}
      <div className="rounded-[22px] border border-[#E7E4DC] bg-white p-5">
        <div className="flex items-baseline gap-3">
          <span className={NUM}>02</span>
          <h2 className="text-[19px] font-bold text-[#142033]"><T>¿Cuántas, de qué y para cuándo?</T></h2>
        </div>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label={t("Cantidad")}>
          {CANTIDADES.map((n) => (
            <button key={n} type="button" aria-pressed={cantidad === n} className={chip(cantidad === n)} onClick={() => setCantidad(n)}>
              {n === 1000 ? "1,000+" : n.toLocaleString("es-MX")}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("Material")}>
          {opcionesMaterial.map((m) => (
            <button key={m} type="button" aria-pressed={material === m} className={chip(material === m)} onClick={() => setMaterial(m)}>
              <T>{NOMBRE_MATERIAL[m]}</T>
            </button>
          ))}
        </div>
        {refMaterial && refMaterial.material.espesor > 0 && (
          <p className="mt-2 text-[13px] text-[#6B675C]">
            <T>Calculamos con</T> {refMaterial.material.nombre} <T>(el más común); el taller confirma el espesor.</T>
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t("Plazo")}>
          {PLAZOS.map((p) => (
            <button key={p} type="button" aria-pressed={plazo === p} className={chip(plazo === p)} onClick={() => setPlazo(p)}>
              <T>{p}</T>
            </button>
          ))}
        </div>
      </div>

      {/* Paso 3 */}
      <form onSubmit={enviar} className="rounded-[22px] border border-[#E7E4DC] bg-white p-5">
        <div className="flex items-baseline gap-3">
          <span className={NUM}>03</span>
          <h2 className="text-[19px] font-bold text-[#142033]"><T>Elige taller y recibe tu propuesta</T></h2>
        </div>
        {!listo ? (
          <p className="mt-3 text-[14px] text-[#6B675C]"><T>Sube un archivo o describe tu pieza para ver los talleres.</T></p>
        ) : (
          <>
            <ul className="mt-4 grid gap-2" data-testid="opciones-talleres">
              <li>
                <button type="button" onClick={() => setElegido(null)} aria-pressed={elegido === null} className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left ${elegido === null ? "border-[#C2560A] bg-[#FFF3EA]" : "border-[#E2DED4]"}`}>
                  <span className="font-semibold text-[#142033]"><T>Que me coticen todos los talleres</T></span>
                  <span className="text-[13px] text-[#6B675C]"><T>comparas y eliges</T></span>
                </button>
              </li>
              {opciones.slice(0, 8).map((o) => (
                <li key={o.taller.handle}>
                  <button type="button" onClick={() => setElegido(o.taller.handle)} aria-pressed={elegido === o.taller.handle} className={`flex min-h-[56px] w-full items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left ${elegido === o.taller.handle ? "border-[#C2560A] bg-[#FFF3EA]" : "border-[#E2DED4]"}`}>
                    <span className="min-w-0">
                      <span className="block font-semibold text-[#142033]">{o.taller.nombre}{o.taller.verificado ? " ✓" : ""}</span>
                      <span className="block text-[12.5px] text-[#6B675C]">
                        {[o.taller.ciudad, o.proceso, o.taller.calificacion && o.taller.resenas ? `★ ${o.taller.calificacion.toFixed(1)} (${o.taller.resenas})` : ""].filter(Boolean).join(" · ")}
                      </span>
                      {o.etiquetas.length > 0 && (
                        <span className="mt-1 flex flex-wrap gap-1">
                          {o.etiquetas.map((e) => (
                            <span key={e} className="rounded-full bg-[#142033] px-2 py-0.5 text-[11px] font-bold text-white"><T>{e}</T></span>
                          ))}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 text-right">
                      {o.precio ? (
                        <>
                          <span className="block text-[18px] font-extrabold text-[#142033]">{pesos(o.precio)}</span>
                          <span className="block text-[11px] text-[#6B675C]">{o.fuente === "taller" ? <T>tarifa del taller</T> : <T>referencia</T>}</span>
                          {o.descuento ? <span className="block text-[11px] font-semibold text-[#1F7A3E]">-{o.descuento}% <T>por volumen</T></span> : null}
                        </>
                      ) : (
                        <span className="text-[13px] font-semibold text-[#6B675C]"><T>Te cotiza</T></span>
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {opciones.some((o) => o.precio) && <p className="mt-2 text-[12.5px] text-[#6B675C]"><T>{LEYENDA_REFERENCIA}</T> <T>Precios sin envío.</T></p>}
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <label className="grid gap-1 text-[14px] font-semibold text-[#142033]">
                <T>Tu correo</T>
                <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[48px] rounded-[12px] border border-[#E2DED4] px-3 text-[16px] font-normal outline-none focus:border-[#C2560A]" />
              </label>
              <label className="grid gap-1 text-[14px] font-semibold text-[#142033]">
                <span>WhatsApp <span className="font-normal text-[#6B675C]"><T>(opcional)</T></span></span>
                <input type="tel" autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="min-h-[48px] rounded-[12px] border border-[#E2DED4] px-3 text-[16px] font-normal outline-none focus:border-[#C2560A]" />
              </label>
              <label className="grid gap-1 text-[14px] font-semibold text-[#142033] sm:col-span-2">
                <span><T>Tu nombre</T> <span className="font-normal text-[#6B675C]"><T>(opcional)</T></span></span>
                <input autoComplete="name" value={nombre} onChange={(e) => setNombre(e.target.value)} className="min-h-[48px] rounded-[12px] border border-[#E2DED4] px-3 text-[16px] font-normal outline-none focus:border-[#C2560A]" />
              </label>
            </div>
            {mensaje && <p className="mt-3 text-[14px] text-[#B42318]" role="alert"><T>{mensaje}</T></p>}
            <button type="submit" disabled={estado === "enviando"} className="mt-4 min-h-[52px] w-full rounded-full bg-[#1E7B3A] px-6 text-[17px] font-bold text-white hover:bg-[#17633A] disabled:opacity-60">
              {estado === "enviando" ? <T>Enviando…</T> : elegido ? <T>Pedir propuesta a este taller</T> : <T>Recibir propuestas</T>}
            </button>
            <p className="mt-2 text-center text-[12.5px] text-[#6B675C]"><T>Sin cuenta. Gratis. Tú eliges y pagas dentro de HETNA.</T></p>
          </>
        )}
      </form>

      {/* Modo técnico */}
      <div className="rounded-[22px] border border-[#E7E4DC] bg-white p-5">
        <label className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3">
          <span>
            <span className="block text-[16px] font-bold text-[#142033]"><T>Tengo datos técnicos</T></span>
            <span className="block text-[13px] text-[#6B675C]"><T>Material, tolerancia, acabado, lotes, factura (CFDI) u orden de compra</T></span>
          </span>
          <input type="checkbox" role="switch" checked={tecnico} onChange={(e) => setTecnico(e.target.checked)} className="h-6 w-11 accent-[#C2560A]" />
        </label>
        {tecnico && (
          <div className="mt-4">
            <FormSolicitudTaller servicioInicial={servicio} necesidadInicial={necesidad} descripcionInicial={texto} materialInicial={material !== "no_se" ? NOMBRE_MATERIAL[material] : undefined} />
          </div>
        )}
      </div>
    </section>
  )
}
