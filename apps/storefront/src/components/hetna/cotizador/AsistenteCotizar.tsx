"use client"

// Asistente para cotizar paso a paso (dic 2026). Para quien ve algo que le
// gusta y no sabe de máquinas, materiales, grosores ni medidas: una pregunta
// por pantalla, con dibujos grandes y opción «No sé» en todo. Al final arma lo
// técnico (lib/cotizador/asistente.ts) y publica la solicitud a los talleres,
// que le escriben y cotizan dentro de HETNA.

import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import {
  ESTADOS,
  NOMBRE_MATERIAL,
  OPCIONES_FORMA,
  OPCIONES_LUGAR,
  OPCIONES_QUE,
  OPCIONES_TAMANO,
  type Pregunta,
  RESPUESTAS_INICIALES,
  type Respuestas,
  TEXTO_MATERIAL,
  descripcionSolicitud,
  grososPara,
  grosorRecomendado,
  materialFinal,
  materialTexto,
  materialesPara,
  medidasCm,
  preguntas,
  procesoDe,
  resumen,
} from "@/lib/cotizador/asistente"
import { PLAZOS, type Plazo } from "@/lib/cotizador/rapido"
import { enviarSolicitudTaller } from "@/lib/cotizar/solicitud-taller"
import { subirArchivo } from "@/lib/subir-archivo"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { leerOrigen } from "@/lib/hetna/origen-visita"
import { MAX_MB_ARCHIVO } from "@/lib/fabricacion/opciones"
import { DibujoForma, DibujoQue, DibujoTamano, MuestraMaterial } from "./Dibujos"

const CLAVE = "hetna:asistente:v1"
const TITULOS: Record<Pregunta, string> = {
  que: "¿Qué quieres hacer?",
  forma: "¿Cómo lo imaginas?",
  lugar: "¿Dónde va a estar?",
  material: "¿De qué material?",
  grosor: "¿Qué tan grueso o resistente?",
  tamano: "¿De qué tamaño, más o menos?",
  cantidad: "¿Cuántas piezas necesitas?",
  idea: "Muéstranos tu idea",
  datos: "¿A quién le mandamos las propuestas?",
}
const AYUDA: Partial<Record<Pregunta, string>> = {
  que: "Toca la que más se parezca. Si no está, elige «Otra cosa».",
  forma: "Si no estás segura, elige «No sé» y el taller te recomienda.",
  lugar: "Así sabemos si el material debe aguantar sol y lluvia.",
  material: "Si no sabes, elige «No sé» y te recomendamos uno.",
  grosor: "Elige por el uso; el taller confirma el grosor exacto.",
  tamano: "Compáralo con la persona del dibujo, o escribe las medidas.",
  idea: "Una foto de algo parecido ayuda mucho al taller. Es opcional.",
}

const tarjeta = (activo: boolean) =>
  `flex min-h-[88px] w-full items-center gap-4 rounded-[18px] border-2 bg-white p-4 text-left transition active:scale-[.99] ${
    activo ? "border-[#C2560A] bg-[#FFF4EA] shadow-[0_6px_18px_rgba(194,86,10,.15)]" : "border-[#E2DED4] hover:border-[#C2560A]/60"
  }`
const CAMPO = "min-h-[56px] w-full rounded-[14px] border-2 border-[#D9D4C8] bg-white px-4 text-[17px] text-[#142033] outline-none focus:border-[#C2560A]"
const ETIQUETA = "grid gap-1.5 text-[16px] font-semibold text-[#142033]"

function Opcion({ activo, onClick, dibujo, titulo, texto, testid }: { activo: boolean; onClick: () => void; dibujo: React.ReactNode; titulo: string; texto?: string; testid?: string }) {
  return (
    <button type="button" aria-pressed={activo} onClick={onClick} className={tarjeta(activo)} data-testid={testid}>
      <span className="grid h-16 w-16 shrink-0 place-items-center">{dibujo}</span>
      <span className="min-w-0">
        <span className="block text-[18px] font-bold leading-tight text-[#142033]"><T>{titulo}</T></span>
        {texto ? <span className="mt-1 block text-[15px] leading-snug text-[#5E5A50]"><T>{texto}</T></span> : null}
      </span>
    </button>
  )
}

export function AsistenteCotizar({ servicio }: { servicio?: string }) {
  const t = useT()
  const [r, setR] = useState<Respuestas>(RESPUESTAS_INICIALES)
  const [paso, setPaso] = useState(0)
  const [foto, setFoto] = useState<File | null>(null)
  const [nombre, setNombre] = useState("")
  const [estadoMx, setEstadoMx] = useState("")
  const [ciudad, setCiudad] = useState("")
  const [whatsapp, setWhatsapp] = useState("")
  const [email, setEmail] = useState("")
  const [plazo, setPlazo] = useState<Plazo>("Este mes")
  const [envio, setEnvio] = useState<"listo" | "enviando" | "ok" | "error">("listo")
  const [mensaje, setMensaje] = useState("")
  const [folio, setFolio] = useState("")
  const arriba = useRef<HTMLDivElement>(null)
  const camara = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)

  // Lo contestado no se pierde si recarga o regresa (2 h)
  useEffect(() => {
    try {
      const g = JSON.parse(sessionStorage.getItem(CLAVE) || "null")
      if (g && Date.now() - g.t < 7_200_000) {
        setR({ ...RESPUESTAS_INICIALES, ...g.r })
        setPaso(Number(g.paso) || 0)
      }
    } catch {}
  }, [])
  useEffect(() => {
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify({ r, paso, t: Date.now() }))
    } catch {}
  }, [r, paso])

  const lista = useMemo(() => preguntas(r), [r])
  const actual = lista[Math.min(paso, lista.length - 1)]
  const total = lista.length
  const ir = (n: number) => {
    setPaso(Math.max(0, Math.min(n, total - 1)))
    // En el celular, la siguiente pregunta empieza arriba
    requestAnimationFrame(() => {
      const el = arriba.current
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }
  const siguiente = () => ir(paso + 1)
  const elegir = (cambio: Partial<Respuestas>) => {
    setR((x) => {
      const n = { ...x, ...cambio }
      // Si cambia lo de antes, lo que dependía de eso se vuelve a preguntar
      if (cambio.que !== undefined && cambio.que !== x.que) Object.assign(n, { forma: null, lugar: null, material: null, grosor: null })
      if (cambio.material !== undefined && cambio.material !== x.material) n.grosor = null
      return n
    })
    setTimeout(siguiente, 160)
  }

  const m = materialFinal(r)
  const proceso = procesoDe(r)
  const filas = resumen(r)

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || !estadoMx || !ciudad.trim()) {
      setEnvio("error")
      return setMensaje("Escribe tu nombre, tu estado y tu ciudad para que te coticen talleres cercanos.")
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEnvio("error")
      return setMensaje("Escribe un correo válido: ahí te llega la liga para ver las propuestas.")
    }
    setEnvio("enviando")
    setMensaje("")
    try {
      const subido = foto ? await subirArchivo(foto, () => {}) : null
      const cm = medidasCm(r)
      const res = await enviarSolicitudTaller({
        rastreo: permiteRastreo(),
        origen: leerOrigen(),
        abierta: true,
        nombre: nombre.trim(),
        email: email.trim(),
        whatsapp: whatsapp.trim() || undefined,
        ciudad: ciudad.trim(),
        estado_mx: estadoMx,
        // Sin máquina clara (dijo «No sé»), sin servicio: le llega a todos los talleres
        servicio: proceso.servicio || servicio || undefined,
        material: materialTexto(r),
        medidas: cm ? `${cm[0]} × ${cm[1]} cm${r.tamano !== "medidas" ? " (aprox.)" : ""}` : undefined,
        cantidad: `${r.cantidad} ${r.cantidad === 1 ? "pieza" : "piezas"}`,
        fecha: plazo,
        necesidad: "Pieza terminada",
        tiene_archivo: foto ? "Tengo boceto o foto" : "No tengo archivo, necesito diseño",
        archivos: subido ? [subido] : undefined,
        descripcion: descripcionSolicitud(r).slice(0, 3000),
      })
      if (res.ok) {
        setFolio(res.folio || "")
        setEnvio("ok")
        try {
          sessionStorage.removeItem(CLAVE)
        } catch {}
      } else {
        setEnvio("error")
        setMensaje(res.mensaje)
      }
    } catch (err) {
      setEnvio("error")
      setMensaje((err as Error)?.message || "No se pudo enviar. Intenta de nuevo.")
    }
  }

  if (envio === "ok")
    return (
      <section className="rounded-[22px] border-2 border-[#1E7B3A]/30 bg-[#EEF7F0] p-6" data-testid="asistente-enviado">
        <p className="text-[24px] font-extrabold text-[#17633A]"><T>✓ Listo, tu trabajo ya está publicado</T></p>
        <p className="mt-2 text-[17px] text-[#2B4A35]">
          <T>Los talleres te van a escribir aquí en HETNA y te mandan su propuesta. Te llega una liga a tu correo para contestar sus preguntas, comparar precios y elegir.</T>
          {folio ? <> <T>Folio</T> <b>{folio}</b>.</> : null}
        </p>
      </section>
    )

  const opcionesMaterial = materialesPara(r.que, r.forma)
  const grosores = m ? grososPara(m) : []
  const recomendado = m ? grosorRecomendado(m, r.que, r.lugar || "no_se") : null

  return (
    <section ref={arriba} className="scroll-mt-[120px] rounded-[24px] border border-[#E7E4DC] bg-[#FBFAF7] p-4 sm:p-6" data-testid="asistente-cotizar">
      {/* Avance */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-[#6B675C]">
          <T>Paso</T> {paso + 1} <T>de</T> {total}
        </p>
        {paso > 0 && (
          <button type="button" onClick={() => ir(paso - 1)} className="min-h-[48px] rounded-full border-2 border-[#E2DED4] bg-white px-5 text-[16px] font-semibold text-[#142033]" data-testid="asistente-atras">
            ← <T>Atrás</T>
          </button>
        )}
      </div>
      <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#ECE8DF]" aria-hidden="true">
        <div className="h-full rounded-full bg-[#C2560A] transition-all" style={{ width: `${((paso + 1) / total) * 100}%` }} />
      </div>

      <h2 className="mt-5 text-[26px] font-extrabold leading-tight text-[#142033] sm:text-[30px]" data-testid="asistente-pregunta"><T>{TITULOS[actual]}</T></h2>
      {AYUDA[actual] && <p className="mt-1 text-[16px] text-[#5E5A50]"><T>{AYUDA[actual]!}</T></p>}

      <div className="mt-5">
        {actual === "que" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {OPCIONES_QUE.map((o) => (
                <Opcion key={o.clave} activo={r.que === o.clave} onClick={() => elegir({ que: o.clave })} dibujo={<DibujoQue q={o.clave} />} titulo={o.titulo} texto={o.texto} testid={`que-${o.clave}`} />
              ))}
            </div>
            <p className="mt-4 text-[15px] text-[#5E5A50]">
              <T>¿Ya tienes tu archivo DXF, SVG o STL?</T>{" "}
              <LocalizedClientLink href="/cotizar?modo=archivo" className="font-semibold text-[#B34D07] underline underline-offset-2"><T>Cotiza con tu archivo →</T></LocalizedClientLink>
            </p>
          </>
        )}

        {actual === "forma" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {OPCIONES_FORMA.map((o) => (
              <Opcion key={o.clave} activo={r.forma === o.clave} onClick={() => elegir({ forma: o.clave })} dibujo={<DibujoForma f={o.clave} />} titulo={o.titulo} texto={o.texto} testid={`forma-${o.clave}`} />
            ))}
          </div>
        )}

        {actual === "lugar" && (
          <div className="grid gap-3 sm:grid-cols-3">
            {OPCIONES_LUGAR.map((o) => (
              <Opcion key={o.clave} activo={r.lugar === o.clave} onClick={() => elegir({ lugar: o.clave })} dibujo={<span className="text-[40px]">{o.clave === "adentro" ? "🏠" : o.clave === "afuera" ? "☀️" : "🤔"}</span>} titulo={o.titulo} texto={o.texto} testid={`lugar-${o.clave}`} />
            ))}
          </div>
        )}

        {actual === "material" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {opcionesMaterial.map((x) => (
                <Opcion key={x} activo={r.material === x} onClick={() => elegir({ material: x })} dibujo={<MuestraMaterial m={x} />} titulo={NOMBRE_MATERIAL[x]} texto={TEXTO_MATERIAL[x]} testid={`material-${x}`} />
              ))}
            </div>
            {r.material === "no_se" && m && (
              <p className="mt-3 rounded-[14px] bg-[#EEF7F0] px-4 py-3 text-[16px] text-[#17633A]">
                <T>Te recomendamos</T> <b><T>{NOMBRE_MATERIAL[m]}</T></b>. <T>El taller lo confirma contigo.</T>
              </p>
            )}
            {r.lugar === "afuera" && r.material === "mdf" && (
              <p className="mt-3 rounded-[14px] bg-[#FFF4EA] px-4 py-3 text-[16px] text-[#8A3D07]"><T>Ojo: el MDF se hincha con la lluvia. Para afuera conviene acrílico, PVC o metal.</T></p>
            )}
          </>
        )}

        {actual === "grosor" && (
          <div className="grid gap-3 sm:grid-cols-2">
            {grosores.map((g) => (
              <Opcion
                key={g.clave}
                activo={r.grosor === g.clave}
                onClick={() => elegir({ grosor: g.clave })}
                dibujo={<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect x="6" y={32 - Math.min(22, 3 + g.mm)} width="52" height={Math.min(44, 6 + g.mm * 2)} rx="2" fill="#FDEEE1" stroke="#C2560A" strokeWidth="2" /></svg>}
                titulo={g.titulo}
                texto={`${g.texto}${recomendado?.clave === g.clave ? " · Lo más común para lo tuyo" : ""}`}
                testid={`grosor-${g.clave}`}
              />
            ))}
            <Opcion activo={r.grosor === "no_se"} onClick={() => elegir({ grosor: "no_se" })} dibujo={<DibujoForma f="no_se" />} titulo="No sé" texto={recomendado ? `Usamos ${recomendado.titulo.toLowerCase()} y el taller lo confirma` : "El taller te recomienda"} testid="grosor-no_se" />
          </div>
        )}

        {actual === "tamano" && (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {OPCIONES_TAMANO.map((o) => (
                <Opcion
                  key={o.clave}
                  activo={r.tamano === o.clave}
                  onClick={() => (o.clave === "medidas" ? setR((x) => ({ ...x, tamano: "medidas" })) : elegir({ tamano: o.clave }))}
                  dibujo={<DibujoTamano t={o.clave} />}
                  titulo={o.titulo}
                  texto={o.cm ? `${o.texto} (${o.cm[0]} × ${o.cm[1]} cm)` : o.texto}
                  testid={`tamano-${o.clave}`}
                />
              ))}
            </div>
            {r.tamano === "medidas" && (
              <div className="mt-4 grid gap-3 rounded-[18px] border-2 border-[#C2560A]/40 bg-white p-4 sm:grid-cols-2">
                <label className={ETIQUETA}>
                  <T>Ancho (cm)</T>
                  <input inputMode="decimal" className={CAMPO} value={r.ancho} onChange={(e) => setR((x) => ({ ...x, ancho: e.target.value }))} placeholder="Ej. 60" data-testid="medida-ancho" />
                </label>
                <label className={ETIQUETA}>
                  <T>Alto (cm)</T>
                  <input inputMode="decimal" className={CAMPO} value={r.alto} onChange={(e) => setR((x) => ({ ...x, alto: e.target.value }))} placeholder="Ej. 120" data-testid="medida-alto" />
                </label>
                <p className="text-[14px] text-[#5E5A50] sm:col-span-2"><T>Mídelo con una cinta: 100 cm = 1 metro. Una hoja carta mide 22 × 28 cm.</T></p>
                <button type="button" disabled={!medidasCm(r)} onClick={siguiente} className="min-h-[56px] rounded-full bg-[#C2560A] px-6 text-[18px] font-bold text-white disabled:opacity-50 sm:col-span-2" data-testid="medidas-seguir">
                  <T>Seguir</T> →
                </button>
              </div>
            )}
          </>
        )}

        {actual === "cantidad" && (
          <div className="grid gap-4">
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {[1, 2, 5, 10, 50, 100].map((n) => (
                <button key={n} type="button" aria-pressed={r.cantidad === n} onClick={() => setR((x) => ({ ...x, cantidad: n }))} className={`min-h-[64px] rounded-[16px] border-2 text-[22px] font-extrabold ${r.cantidad === n ? "border-[#C2560A] bg-[#FFF4EA] text-[#C2560A]" : "border-[#E2DED4] bg-white text-[#142033]"}`}>
                  {n}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-3">
              <button type="button" aria-label={t("Una menos")} onClick={() => setR((x) => ({ ...x, cantidad: Math.max(1, x.cantidad - 1) }))} className="h-14 w-14 rounded-full border-2 border-[#E2DED4] bg-white text-[26px] font-bold">−</button>
              <input inputMode="numeric" aria-label={t("Cantidad")} value={r.cantidad} onChange={(e) => setR((x) => ({ ...x, cantidad: Math.max(1, Math.min(100000, Math.round(Number(e.target.value.replace(/\D/g, "")) || 1))) }))} className={`${CAMPO} max-w-[140px] text-center text-[22px] font-bold`} data-testid="cantidad" />
              <button type="button" aria-label={t("Una más")} onClick={() => setR((x) => ({ ...x, cantidad: x.cantidad + 1 }))} className="h-14 w-14 rounded-full border-2 border-[#E2DED4] bg-white text-[26px] font-bold">+</button>
              <span className="text-[17px] text-[#5E5A50]"><T>{r.cantidad === 1 ? "pieza" : "piezas"}</T></span>
            </div>
            <button type="button" onClick={siguiente} className="min-h-[56px] rounded-full bg-[#C2560A] px-6 text-[18px] font-bold text-white" data-testid="cantidad-seguir">
              <T>Seguir</T> →
            </button>
          </div>
        )}

        {actual === "idea" && (
          <div className="grid gap-4">
            <input ref={camara} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => tomarFoto(e.target.files?.[0])} />
            <input ref={galeria} type="file" accept="image/*,.pdf,.dxf,.svg,.stl" className="hidden" onChange={(e) => tomarFoto(e.target.files?.[0])} />
            <div className="grid gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => camara.current?.click()} className="min-h-[72px] rounded-[18px] border-2 border-dashed border-[#C2560A]/50 bg-white text-[18px] font-bold text-[#142033]">📷 <T>Tomar foto</T></button>
              <button type="button" onClick={() => galeria.current?.click()} className="min-h-[72px] rounded-[18px] border-2 border-dashed border-[#C2560A]/50 bg-white text-[18px] font-bold text-[#142033]">🖼️ <T>Elegir de mi galería</T></button>
            </div>
            {foto && (
              <p className="flex items-center justify-between gap-3 rounded-[14px] bg-[#EEF7F0] px-4 py-3 text-[16px] text-[#17633A]">
                <span className="min-w-0 truncate">✓ {foto.name}</span>
                <button type="button" onClick={() => setFoto(null)} className="min-h-[44px] shrink-0 font-semibold underline"><T>Quitar</T></button>
              </p>
            )}
            {mensaje && envio === "listo" && <p className="text-[15px] text-[#B42318]" role="alert"><T>{mensaje}</T></p>}
            <label className={ETIQUETA}>
              <T>Cuéntalo con tus palabras (opcional)</T>
              <textarea rows={4} value={r.idea} onChange={(e) => setR((x) => ({ ...x, idea: e.target.value }))} placeholder={t("Ej. una celosía de flores para dividir la sala, color negro")} className="rounded-[14px] border-2 border-[#D9D4C8] bg-white px-4 py-3 text-[17px] font-normal outline-none focus:border-[#C2560A]" data-testid="idea" />
            </label>
            <button type="button" onClick={siguiente} className="min-h-[56px] rounded-full bg-[#C2560A] px-6 text-[18px] font-bold text-white" data-testid="idea-seguir">
              <T>Seguir</T> →
            </button>
          </div>
        )}

        {actual === "datos" && (
          <form onSubmit={enviar} className="grid gap-5" noValidate>
            {/* Lo que va a recibir el taller, en limpio */}
            <div className="rounded-[18px] border-2 border-[#E7E4DC] bg-white p-4" data-testid="asistente-resumen">
              <p className="text-[17px] font-bold text-[#142033]"><T>Esto le mandamos al taller</T></p>
              <dl className="mt-3 grid gap-2">
                {filas.map((f) => (
                  <div key={f.etiqueta} className="grid grid-cols-[120px_1fr] gap-3 text-[15.5px] sm:grid-cols-[150px_1fr]">
                    <dt className="font-semibold text-[#6B675C]"><T>{f.etiqueta}</T></dt>
                    <dd className="text-[#142033]"><T>{f.valor}</T></dd>
                  </div>
                ))}
                {foto && (
                  <div className="grid grid-cols-[120px_1fr] gap-3 text-[15.5px] sm:grid-cols-[150px_1fr]">
                    <dt className="font-semibold text-[#6B675C]"><T>Foto</T></dt>
                    <dd className="truncate text-[#142033]">{foto.name}</dd>
                  </div>
                )}
              </dl>
              <p className="mt-3 text-[14px] text-[#5E5A50]"><T>{proceso.porque}</T> <button type="button" onClick={() => ir(0)} className="font-semibold text-[#B34D07] underline"><T>Cambiar algo</T></button></p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${ETIQUETA} sm:col-span-2`}>
                <T>Tu nombre</T>
                <input autoComplete="name" required value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} data-testid="dato-nombre" />
              </label>
              <label className={ETIQUETA}>
                <T>Tu estado</T>
                <select required value={estadoMx} onChange={(e) => setEstadoMx(e.target.value)} className={CAMPO} data-testid="dato-estado">
                  <option value="">{t("Elige tu estado")}</option>
                  {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
                </select>
              </label>
              <label className={ETIQUETA}>
                <T>Tu ciudad o municipio</T>
                <input autoComplete="address-level2" required value={ciudad} onChange={(e) => setCiudad(e.target.value)} className={CAMPO} data-testid="dato-ciudad" />
              </label>
              <label className={ETIQUETA}>
                <T>Tu correo</T>
                <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={CAMPO} data-testid="dato-email" />
              </label>
              <label className={ETIQUETA}>
                <span>WhatsApp <span className="font-normal text-[#6B675C]"><T>(opcional, para avisarte)</T></span></span>
                <input type="tel" autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={CAMPO} placeholder={t("10 dígitos")} />
              </label>
            </div>
            <div>
              <p className="text-[16px] font-semibold text-[#142033]"><T>¿Para cuándo lo necesitas?</T></p>
              <div className="mt-2 flex flex-wrap gap-2">
                {PLAZOS.map((p) => (
                  <button key={p} type="button" aria-pressed={plazo === p} onClick={() => setPlazo(p)} className={`min-h-[52px] rounded-full border-2 px-5 text-[16px] font-semibold ${plazo === p ? "border-[#C2560A] bg-[#FFF4EA] text-[#C2560A]" : "border-[#E2DED4] bg-white text-[#142033]"}`}>
                    <T>{p}</T>
                  </button>
                ))}
              </div>
            </div>
            {mensaje && <p className="text-[15px] text-[#B42318]" role="alert" data-testid="asistente-error"><T>{mensaje}</T></p>}
            <button type="submit" disabled={envio === "enviando"} className="min-h-[60px] w-full rounded-full bg-[#1E7B3A] px-6 text-[19px] font-bold text-white hover:bg-[#17633A] disabled:opacity-60" data-testid="asistente-enviar">
              {envio === "enviando" ? <T>Enviando…</T> : <T>Recibir propuestas de talleres</T>}
            </button>
            <p className="-mt-2 text-center text-[14px] text-[#5E5A50]"><T>Gratis y sin cuenta. Los talleres te escriben y cotizan aquí en HETNA; tú comparas, eliges y pagas protegido.</T></p>
          </form>
        )}
      </div>
    </section>
  )

  function tomarFoto(f: File | undefined) {
    if (!f) return
    if (f.size > MAX_MB_ARCHIVO * 1024 * 1024) return setMensaje(`La foto pasa de ${MAX_MB_ARCHIVO} MB.`)
    setMensaje("")
    setFoto(f)
  }
}
