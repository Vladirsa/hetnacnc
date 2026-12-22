"use client"

// Ventana "Personalizar" (como en AliExpress), con VISTA PREVIA EN VIVO: el
// texto que escribe el cliente aparece sobre la foto del producto con el tipo
// de letra que elige, y el logo que sube, en su lugar (es una guía, no el
// acabado final). Por cada campo que pide el
// taller, su imagen de referencia, su nombre con * si es obligatorio, la
// explicación y el cuadro con contador (0/6), las opciones con miniatura (tipo
// de letra) o la subida de imagen (JPEG o PNG de hasta 10 MB). "Guardar"
// revisa que esté completo; el servidor lo vuelve a revisar al agregarlo.
import dynamic from "next/dynamic"
import { useEffect, useRef, useState } from "react"

import { ADORNOS_CALADO, CALADO_INICIO, MARCOS_CALADO } from "@/lib/generador/adornosApellido"
import { LETRAS_PERSONALIZADO } from "@/lib/impresion/personalizados-laser"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { type ConfigPersonalizacion, MAX_MB_IMAGEN, MAX_NOMBRES, MAX_TEXTO_DEFECTO, type Respuestas, campoDeLista, faltaEn, nombresDeLista, problemaEnLista } from "@/lib/personalizacion"
import { subirArchivo } from "@/lib/subir-archivo"

// el adorno con nombre se dibuja con el generador (tipografías y geometría): sólo se carga si hace falta
const VistaAdorno = dynamic(() => import("./VistaAdorno").then((m) => m.VistaAdorno), { ssr: false })

/** Tipo de letra de la vista previa según el nombre de la opción (Arial, Script, Old English…). */
export function fuenteCss(nombre: string | undefined): string {
  const n = (nombre || "").toLowerCase()
  if (/script|cursiva|manuscrita|brush|caligraf/.test(n)) return "'Brush Script MT', 'Segoe Script', cursive"
  if (/old english|gótica|gotica|fraktur|blackletter/.test(n)) return "'Old English Text MT', 'UnifrakturMaguntia', 'Times New Roman', serif"
  if (/times|serif|romana|georgia|clásica|clasica/.test(n) && !/sans/.test(n)) return "Georgia, 'Times New Roman', serif"
  if (/mono|courier|máquina|maquina/.test(n)) return "'Courier New', monospace"
  if (/impact|bold|negrita|block|stencil/.test(n)) return "Impact, 'Arial Black', sans-serif"
  return "Arial, Helvetica, sans-serif"
}

/** Vista previa: la foto con los textos del cliente encima, su tipo de letra y su logo. */
function VistaPrevia({ foto, config, r, logos }: { foto?: string; config: ConfigPersonalizacion; r: Respuestas; logos: Record<string, string> }) {
  const opcion = config.campos.find((c) => c.tipo === "opcion" && /letra|fuente|tipograf|font/i.test(c.etiqueta))
  const familia = fuenteCss(opcion ? (r[opcion.id] as string | undefined) : undefined)
  const textos = config.campos.filter((c) => c.tipo === "texto").map((c) => (typeof r[c.id] === "string" ? (r[c.id] as string).trim() : "")).filter(Boolean)
  const logo = config.campos.filter((c) => c.tipo === "imagen").map((c) => logos[c.id]).find(Boolean)
  if (!foto && !textos.length && !logo) return null
  return (
    // fija arriba: se sigue viendo mientras el cliente escribe en los campos de abajo
    <div className="sticky -top-4 z-10 -mx-5 -mt-4 mb-4 border-b border-[#E7E4DC] bg-white px-5 pb-3 pt-4">
    <div className="relative overflow-hidden rounded-[12px] border border-[#E7E4DC] bg-[#FFFFFF]" data-testid="vista-previa">
      {foto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={foto} alt="" className="block max-h-[170px] w-full object-contain sm:max-h-[220px]" />
      ) : (
        <div className="h-[150px]" />
      )}
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center">
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="" className="max-h-[38%] max-w-[50%] rounded-[4px] object-contain shadow-sm" />
        )}
        {textos.map((x, i) => (
          <span
            key={i}
            className="max-w-full break-words rounded-[6px] bg-black/55 px-2.5 py-0.5 leading-tight text-white"
            style={{ fontFamily: familia, fontSize: i === 0 ? "clamp(20px, 6vw, 34px)" : "clamp(14px, 4vw, 20px)" }}
          >
            {x}
          </span>
        ))}
      </div>
      <span className="absolute bottom-1.5 right-2 rounded-[6px] bg-white/85 px-1.5 py-0.5 text-[10.5px] font-semibold text-[#6B6A63]">
        <T>Vista previa · el acabado real lo hace el taller</T>
      </span>
    </div>
    </div>
  )
}

/**
 * `adorno`: el producto es un adorno con nombre de corte láser (la vista previa es la pieza real, de `ancho` mm).
 * `varios`: "Varios nombres": el texto de la personalización es una lista, un nombre por renglón, y
 * se agrega una pieza por nombre (lo demás, igual para todas). Sólo si la personalización pide un solo texto.
 */
export function VentanaPersonalizar({ config, inicial, cerrar, guardar, foto, adorno, varios: variosInicial = false }: { config: ConfigPersonalizacion; inicial: Respuestas; cerrar: () => void; guardar: (r: Respuestas, varios: boolean) => void; foto?: string; adorno?: { ancho: number }; varios?: boolean }) {
  const t = useT()
  // Ronda 18 (Ana, Mariana): la vista previa ya dibujaba aro, copos y la
  // primera letra, pero al guardar pedía «Elige Marco/Adorno». Lo que se ve
  // queda elegido desde el inicio (el cliente lo puede cambiar).
  const [r, setR] = useState<Respuestas>(() => {
    if (!adorno) return inicial
    const base: Respuestas = { ...inicial }
    const poner0 = (id: string, valorId: string, lista: { id: string; nombre: string }[]) => {
      if (base[id]) return
      const campo = (config.campos as { id: string; opciones?: { nombre: string }[] }[]).find((c) => c.id === id)
      const nombre = lista.find((x) => x.id === valorId)?.nombre
      if (campo?.opciones?.some((o) => o.nombre === nombre) && nombre) base[id] = nombre
    }
    poner0("marco", CALADO_INICIO.marco, MARCOS_CALADO)
    poner0("adorno", CALADO_INICIO.adorno, ADORNOS_CALADO)
    poner0("letra", LETRAS_PERSONALIZADO[0].id, LETRAS_PERSONALIZADO)
    return base
  })
  const campoLista = campoDeLista(config)
  const [varios, setVarios] = useState(variosInicial && !!campoLista)
  const nombres = varios && campoLista ? nombresDeLista(r[campoLista.id]) : []
  // en la vista previa, uno a la vez (dibujar todos a cada tecla trabaría el teléfono)
  const [verNombre, setVerNombre] = useState(0)
  const enVista = Math.min(verNombre, Math.max(nombres.length - 1, 0))
  const rVista = varios && campoLista ? { ...r, [campoLista.id]: nombres[enVista] || "" } : r
  const cambiarModo = (v: boolean) => {
    if (!campoLista || v === varios) return
    // al volver a un solo nombre se queda el primero de la lista
    if (!v) poner(campoLista.id, nombresDeLista(r[campoLista.id])[0] || "")
    setVarios(v)
    setError("")
  }
  // La imagen que sube el cliente se ve en la vista previa desde su propio navegador
  const [logos, setLogos] = useState<Record<string, string>>({})
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []) // al cerrar la ventana
  const [error, setError] = useState("")
  const [subiendo, setSubiendo] = useState<Record<string, number>>({})
  const caja = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && cerrar()
    window.addEventListener("keydown", esc)
    const antes = document.body.style.overflow
    document.body.style.overflow = "hidden"
    caja.current?.focus()
    return () => {
      window.removeEventListener("keydown", esc)
      document.body.style.overflow = antes
    }
  }, [cerrar])

  const poner = (id: string, v: Respuestas[string]) => {
    setR((x) => ({ ...x, [id]: v }))
    setError("")
  }

  const subir = async (id: string, f?: File | null) => {
    if (!f) return
    if (!/^image\/(jpeg|png)$/.test(f.type)) return setError(t("Sube una imagen JPEG o PNG."))
    if (f.size > MAX_MB_IMAGEN * 1024 * 1024) return setError(`${t("La imagen puede pesar hasta")} ${MAX_MB_IMAGEN} MB.`)
    setSubiendo((s) => ({ ...s, [id]: 0 }))
    const local = URL.createObjectURL(f)
    urls.current.push(local)
    setLogos((l) => ({ ...l, [id]: local }))
    try {
      const g = await subirArchivo(f, (n) => setSubiendo((s) => ({ ...s, [id]: n })), "personalizacion")
      poner(id, { clave: g.clave, nombre: g.nombre })
    } catch (e) {
      setError(e instanceof Error ? e.message : t("No se pudo subir la imagen."))
    } finally {
      setSubiendo((s) => {
        const c = { ...s }
        delete c[id]
        return c
      })
    }
  }

  const irAlCampo = (mensaje: string) => {
    const campo = config.campos.find((c) => mensaje.includes(`"${c.etiqueta}"`))
    if (!campo) return
    const el = caja.current?.querySelector<HTMLElement>(`[data-campo="${campo.id}"]`)
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "start" })
    el.querySelector<HTMLElement>("input, textarea, select, button")?.focus({ preventScroll: true })
  }

  const alGuardar = () => {
    if (Object.keys(subiendo).length) return setError(t("Espera a que termine de subir la imagen."))
    if (varios) {
      const p = problemaEnLista(config, r)
      if (p) return setError(p.nombre ? `«${p.nombre}»: ${t(p.error)}` : t(p.error))
      return guardar(r, true)
    }
    const falta = faltaEn(config, r)
    if (falta) {
      // Ronda 17: el error decía «Elige "Adorno"» sin llevar al campo
      irAlCampo(falta)
      return setError(t(falta))
    }
    guardar(r, false)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true" aria-label={t("Personalizar")} onClick={(e) => e.target === e.currentTarget && cerrar()}>
      <div ref={caja} tabIndex={-1} className="flex max-h-[92dvh] w-full max-w-[640px] flex-col rounded-t-[16px] bg-white outline-none sm:rounded-[16px]">
        <div className="flex items-center justify-between border-b border-[#E7E4DC] px-5 py-4">
          <h2 className="m-0 text-[20px] font-bold text-[#1B1B18]"><T>Personalizar</T></h2>
          <button type="button" onClick={cerrar} aria-label={t("Cerrar")} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFFFFF] text-[18px] text-[#4A4943] hover:bg-[#F3F2EE]">×</button>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {/* Ronda 20 (Ana): el texto obligatorio quedaba escondido bajo la vista
              previa y se pasaba de largo. Arriba de la vista, un acceso directo
              al primer campo de texto que lo enfoca. */}
          {config.campos.some((c) => c.tipo === "texto") && (
            <button
              type="button"
              onClick={() => {
                const campo = document.querySelector<HTMLElement>(`[data-campo="${config.campos.find((x) => x.tipo === "texto")?.id}"] :is(input, textarea)`)
                // Ronda 21 (Ana): con block «center» el campo quedaba bajo la vista
                // previa fija. Se deja debajo de ella, midiendo su alto.
                const fija = caja.current?.querySelector<HTMLElement>(".sticky")
                if (campo) campo.style.scrollMarginTop = `${(fija?.offsetHeight || 0) + 24}px`
                campo?.scrollIntoView({ behavior: "smooth", block: "start" })
                campo?.focus({ preventScroll: true })
              }}
              className="mb-3 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] border border-[#C2560A] bg-[#FFF3EC] px-3 text-[14.5px] font-semibold text-[#9A3F06]"
              data-testid="ir-a-texto"
            >
              ✍️ <T>Escribe tu texto</T>: <T>{config.campos.find((c) => c.tipo === "texto")?.etiqueta || ""}</T> ↓
            </button>
          )}
          {adorno ? <VistaAdorno r={rVista} ancho={adorno.ancho} /> : <VistaPrevia foto={foto} config={config} r={rVista} logos={logos} />}
          {nombres.length > 1 && (
            <div className="-mt-2 mb-4 flex flex-wrap items-center gap-1.5" data-testid="ver-nombre">
              <span className="text-[12px] text-[#6B6A63]"><T>Ver:</T></span>
              {nombres.map((n, i) => (
                <button key={`${i}-${n}`} type="button" onClick={() => setVerNombre(i)} aria-pressed={i === enVista} className={`rounded-full border px-2.5 py-0.5 text-[12.5px] ${i === enVista ? "border-[#C2560A] bg-[#FFF3EC] font-semibold text-[#9A3F06]" : "border-[#E7E4DC] text-[#4A4943]"}`}>
                  {n}
                </button>
              ))}
            </div>
          )}
          {campoLista && (
            <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label={t("¿Cuántos nombres?")} data-testid="modo-nombres">
              {[false, true].map((v) => (
                <button key={String(v)} type="button" onClick={() => cambiarModo(v)} aria-pressed={varios === v} className={`rounded-[10px] border-2 px-3 py-2 text-[14px] font-semibold ${varios === v ? "border-[#C2560A] bg-[#FFF3EC] text-[#9A3F06]" : "border-[#E7E4DC] text-[#4A4943]"}`}>
                  <T>{v ? "Varios nombres" : "Un nombre"}</T>
                  <span className="block text-[11.5px] font-normal text-[#6B6A63]"><T>{v ? "Una pieza por nombre, igual diseño" : "Una pieza"}</T></span>
                </button>
              ))}
            </div>
          )}
          {config.dias ? (
            <p className="mb-4 rounded-[8px] bg-[#FFF7EC] px-3 py-2 text-[13px] text-[#7A4A12]">
              <T>El taller lo elabora en</T> {config.dias} <T>{config.dias === 1 ? "día" : "días"}</T> <T>después de tu pago, antes de enviarlo.</T>
            </p>
          ) : null}
          {config.campos.map((c) => {
            const v = r[c.id]
            const texto = typeof v === "string" ? v : ""
            return (
              <div key={c.id} className="mb-5 scroll-mt-[200px]" data-campo={c.id}>
                {c.imagen && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.imagen} alt="" className="mb-3 max-h-[260px] w-auto max-w-full rounded-[10px] border border-[#E7E4DC] object-contain" loading="lazy" />
                )}
                <p className="m-0 text-[15px] font-bold text-[#1B1B18]">
                  {c.obligatorio && <span className="text-[#C2410C]">*</span>}
                  <T>{c.etiqueta}</T>
                </p>
                {c.ayuda && <p className="mb-2 mt-0.5 text-[13px] text-[#6B6A63]"><T>{c.ayuda}</T></p>}
                {c.tipo === "texto" && varios && c.id === campoLista?.id && (
                  <div className="mt-1.5">
                    <textarea
                      value={texto}
                      onChange={(e) => poner(c.id, e.target.value)}
                      rows={5}
                      placeholder={t("Un nombre por renglón")}
                      className="w-full rounded-[10px] border border-[#D9D5CC] px-3 py-2 text-[15px] outline-none focus:border-[#C2560A]"
                      aria-label={c.etiqueta}
                      data-testid="lista-nombres"
                    />
                    <p className="m-0 mt-1 text-[12px] text-[#6B6A63]">
                      {t(`${nombres.length} / ${MAX_NOMBRES} nombres · hasta ${c.max || MAX_TEXTO_DEFECTO} caracteres cada uno`)}
                    </p>
                  </div>
                )}
                {c.tipo === "texto" && !(varios && c.id === campoLista?.id) && (
                  <div className="mt-1.5 flex items-center rounded-[10px] border border-[#D9D5CC] px-3 focus-within:border-[#C2560A]">
                    <input
                      value={texto}
                      maxLength={c.max || MAX_TEXTO_DEFECTO}
                      onChange={(e) => poner(c.id, e.target.value)}
                      placeholder={t("Escribe aquí tu texto")}
                      className="h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none"
                      aria-label={c.etiqueta}
                    />
                    <span className="shrink-0 pl-2 text-[12px] text-[#6B6A63]">{texto.length} / {c.max || MAX_TEXTO_DEFECTO}</span>
                  </div>
                )}
                {c.tipo === "opcion" && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {(c.opciones || []).map((o) => {
                      const activa = texto === o.nombre
                      return (
                        <button
                          key={o.nombre}
                          type="button"
                          onClick={() => poner(c.id, activa && !c.obligatorio ? "" : o.nombre)}
                          aria-pressed={activa}
                          className={`flex flex-col items-center gap-1 rounded-[10px] border-2 p-1.5 text-[12.5px] font-semibold ${activa ? "border-[#C2560A] bg-[#FFF3EC] text-[#9A3F06]" : "border-[#E7E4DC] text-[#4A4943] hover:border-[#C9C5BA]"}`}
                        >
                          {o.imagen && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={o.imagen} alt="" className="h-[72px] w-[72px] rounded-[6px] object-cover" loading="lazy" />
                          )}
                          <span className="px-1.5 py-0.5"><T como={c.etiqueta}>{o.nombre}</T></span>
                        </button>
                      )
                    })}
                  </div>
                )}
                {c.tipo === "imagen" && (
                  <div className="mt-2">
                    {v && typeof v === "object" ? (
                      <div className="flex items-center gap-3 rounded-[10px] border border-[#CFE6D7] bg-[#EEF7F0] px-3 py-2.5 text-[14px]">
                        <span className="min-w-0 flex-1 truncate font-semibold text-[#17633A]">✓ {v.nombre}</span>
                        <button type="button" onClick={() => { poner(c.id, undefined); setLogos((l) => { const x = { ...l }; delete x[c.id]; return x }) }} className="text-[13px] font-semibold text-[#9B3225]"><T>Quitar</T></button>
                      </div>
                    ) : (
                      <label className="flex h-[120px] w-[160px] cursor-pointer flex-col items-center justify-center gap-1 rounded-[10px] border border-dashed border-[#C9C5BA] bg-[#FFFFFF] text-[13px] text-[#6B6A63] hover:border-[#C2560A]">
                        <span className="text-[26px]">🖼️</span>
                        {c.id in subiendo ? `${subiendo[c.id]} %` : <T>Subir imagen</T>}
                        <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => { void subir(c.id, e.target.files?.[0]); e.target.value = "" }} />
                      </label>
                    )}
                    <p className="mt-1 text-[12px] text-[#6B6A63]"><T>JPEG o PNG de hasta 10 MB. Sólo la ve el taller que lo hace.</T></p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <div className="border-t border-[#E7E4DC] px-5 py-3">
          {error && <p role="alert" className="mb-2 mt-0 rounded-[8px] bg-[#FDECEA] px-3 py-2 text-[13px] text-[#9B3225]">{error}</p>}
          <p className="mb-2 mt-0 text-[11.5px] text-[#6B6A63]"><T>Revisa la ortografía: el taller lo hace tal como lo escribas.</T></p>
          <button type="button" onClick={alGuardar} className="w-full rounded-[10px] bg-[#C2560A] py-3 text-[16px] font-bold text-white hover:bg-[#A84A08]">
            {nombres.length > 1 ? t(`Guardar · ${nombres.length} piezas`) : <T>Guardar</T>}
          </button>
        </div>
      </div>
    </div>
  )
}
