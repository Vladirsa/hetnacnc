"use client"

// Asistente para cotizar paso a paso (dic 2026). Para quien ve algo que le
// gusta y no sabe de máquinas, materiales, grosores ni medidas: una pregunta
// por pantalla, con dibujos grandes y opción «No sé» en todo. Al final arma lo
// técnico (lib/cotizador/asistente.ts) y publica la solicitud a los talleres,
// que le escriben y cotizan dentro de HETNA.
// Si ya tiene su archivo (DXF, SVG, STL...), se lee en el navegador: se ve la
// pieza con sus medidas, metros de corte y perforaciones para el taller, sin
// precio (el precio lo pone el taller).

import { AceptaTerminos } from "@/components/hetna/AceptaTerminos"
import { AvisoEnvioFueraMexico } from "@/components/hetna/AvisoEnvioFueraMexico"
import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import dynamic from "next/dynamic"

import { T, useT } from "@/components/hetna/i18n/Idioma"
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
  medidasTexto,
  mmACm,
  preguntas,
  procesoDe,
  queDePagina,
  respuestasEscribirYo,
  resumen,
} from "@/lib/cotizador/asistente"
import { ESTADOS_EUA, estadoDesdeUs } from "@/lib/cotizador/estado-cliente"
import { usePais } from "@/lib/hetna/con-pais"
import { PLAZOS, type Plazo } from "@/lib/cotizador/rapido"
import { enviarSolicitudTaller } from "@/lib/cotizar/solicitud-taller"
import { subirArchivo } from "@/lib/subir-archivo"
import { contarPaso } from "@/lib/cotizador/contar-paso"
import { alPrimerGesto } from "@/lib/hetna/primer-gesto"
import { leerFotoSolicitud, type LecturaFoto } from "@/lib/cotizar/acciones"
import { reducir } from "@/components/hetna/taller/LeerFotoIA"
import { permiteRastreo } from "@/lib/hetna/consentimiento"
import { leerOrigen } from "@/lib/hetna/origen-visita"
import { trackSolicitudFabricacion } from "@/lib/analytics/events"
import { EXTENSIONES_ARCHIVO, MAX_ARCHIVOS, MAX_MB_ARCHIVO } from "@/lib/fabricacion/opciones"
import { agregarArchivos, esCad, esImagen, faltanPorAdjuntar, principalDe, type Adjunto } from "@/lib/cotizador/lista-archivos"
import type { GeoCad } from "@/lib/cotizador/archivo-cad"
import { parametrosTaller, piezaParaTaller, textoParametros } from "@/lib/cotizador/parametros-taller"
import { DibujoForma, DibujoQue, DibujoTamano, MuestraMaterial } from "./Dibujos"
import { VistaMaterial } from "./VistaMaterial"

const VisorCad = dynamic(() => import("@/components/hetna/visor/VisorCad").then((m) => m.VisorCad), { ssr: false })
const num = (n: number, d = 1) => n.toLocaleString("es-MX", { maximumFractionDigits: d })

/** Lo que el taller necesita saber del archivo, en renglones (sin precio) */
export function datosArchivo(g: GeoCad): { etiqueta: string; valor: string }[] {
  const filas = [{ etiqueta: "Medidas", valor: g.tipo === "3d" ? `${num(g.largo)} × ${num(g.ancho)} × ${num(g.alto)} mm` : `${num(g.largo)} × ${num(g.ancho)} mm` }]
  if (g.tipo === "3d" && g.cuerpos && g.cuerpos > 1) filas.push({ etiqueta: "Piezas separadas", valor: String(g.cuerpos) })
  if (g.tipo === "2d") {
    filas.push({ etiqueta: "Corte total", valor: `${num(g.corte_mm / 1000, 2)} m` })
    if (g.grabado_mm) filas.push({ etiqueta: "Grabado", valor: `${num(g.grabado_mm / 1000, 2)} m` })
    filas.push({ etiqueta: "Perforaciones", valor: String(g.perforaciones) })
    filas.push({ etiqueta: "Área de lámina", valor: `${num((g.largo * g.ancho) / 1e6, 2)} m²` })
  } else if (g.volumen_cm3) filas.push({ etiqueta: "Volumen", valor: `${num(g.volumen_cm3)} cm³` })
  if (g.lamina?.esLamina) filas.push({ etiqueta: "Lámina", valor: "Con dobleces (STEP)" })
  return filas
}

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

type Props = {
  servicio?: string
  /** ?necesidad= de /cotizar (p. ej. «Diseño»); sin ella, pieza terminada */
  necesidad?: string
  /** Texto que ya trae (un diseño de la tienda, lo que buscó y no había) */
  ideaInicial?: string
  nombreInicial?: string
  emailInicial?: string
}

export function AsistenteCotizar({ servicio, necesidad, ideaInicial, nombreInicial, emailInicial }: Props) {
  const t = useT()
  // En /us el estado se escribe (Texas, TX…) en vez de elegir uno de México
  const enEua = usePais() === "us"
  const [r, setR] = useState<Respuestas>(RESPUESTAS_INICIALES)
  const [paso, setPaso] = useState(0)
  // Hasta MAX_ARCHIVOS diseños y fotos; las medidas salen del primer diseño que se pudo leer
  const [adjuntos, setAdjuntos] = useState<Adjunto[]>([])
  const listaRef = useRef<Adjunto[]>([])
  const [guardados, setGuardados] = useState<string[]>([]) // nombres de antes de recargar
  const [restaurado, setRestaurado] = useState(false)
  const medidasDeArchivo = useRef(false)
  const fotoLeida = useRef("")
  const [lectura, setLectura] = useState<LecturaFoto | null>(null)
  const [leyendoFoto, setLeyendoFoto] = useState(false)
  const [lecturaUsada, setLecturaUsada] = useState(false)
  const vueltaFoto = useRef(0)
  const [leyendo, setLeyendo] = useState(0)
  const [avisoArchivo, setAvisoArchivo] = useState("")
  const selArchivo = useRef<HTMLInputElement>(null)
  const [nombre, setNombre] = useState(nombreInicial || "")
  const [estadoMx, setEstadoMx] = useState("")
  const [ciudad, setCiudad] = useState("")
  const [whatsapp, setWhatsapp] = useState(enEua ? "+1 " : "")
  const [email, setEmail] = useState(emailInicial || "")
  const [plazo, setPlazo] = useState<Plazo>("Este mes")
  const [envio, setEnvio] = useState<"listo" | "enviando" | "ok" | "error">("listo")
  const [mensaje, setMensaje] = useState("")
  const [subiendo, setSubiendo] = useState("")
  const [folio, setFolio] = useState("")
  const arriba = useRef<HTMLDivElement>(null)
  const camara = useRef<HTMLInputElement>(null)
  const galeria = useRef<HTMLInputElement>(null)

  const principal = principalDe(adjuntos)
  const geo = principal?.geo || null
  const perdidos = faltanPorAdjuntar(guardados, adjuntos)
  // La referencia va al día aunque se elijan archivos mientras otro se lee
  const ponerAdjuntos = (xs: Adjunto[]) => {
    listaRef.current = xs
    setAdjuntos(xs)
  }

  // Lo contestado no se pierde si recarga o regresa (2 h)
  useEffect(() => {
    let idea = ""
    let conAvance = false
    try {
      const g = JSON.parse(sessionStorage.getItem(CLAVE) || "null")
      if (g && Date.now() - g.t < 7_200_000) {
        conAvance = !!g.r?.que
        // Los archivos no se guardan al recargar: quedan sus nombres para pedirlos otra vez,
        // y las medidas, pero se vuelve a preguntar el tamaño
        setGuardados(faltanPorAdjuntar(g.archivos, []))
        setR({ ...RESPUESTAS_INICIALES, ...g.r, medidasArchivo: false })
        setPaso(Number(g.paso) || 0)
        idea = String(g.r?.idea || "")
      }
    } catch {}
    if (ideaInicial && !idea.trim()) setR((x) => ({ ...x, idea: ideaInicial.slice(0, 1500) }))
    // La página de entrada ya dice qué quiere (impresión 3D, plasma): se salta la primera pregunta
    const previa = queDePagina(servicio)
    if (previa && !conAvance) {
      setR((x) => (x.que ? x : { ...x, que: previa }))
      setPaso(1)
    }
    setRestaurado(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const nombresArchivos = JSON.stringify([...adjuntos.map((a) => a.file.name), ...perdidos])
  useEffect(() => {
    if (!restaurado || envio === "ok") return
    try {
      sessionStorage.setItem(CLAVE, JSON.stringify({ r, paso, archivos: JSON.parse(nombresArchivos), t: Date.now() }))
    } catch {}
  }, [r, paso, nombresArchivos, restaurado, envio])

  const lista = useMemo(() => preguntas(r), [r])
  const actual = lista[Math.min(paso, lista.length - 1)]
  const total = lista.length
  // Embudo (una vez por sesión y página de entrada). El cotizador va dentro de guías y
  // páginas de ciudad, así que se separa a quien lo tuvo en pantalla («visto») de quien
  // lo tocó («empezo»). Las preguntas cuentan sólo si ya lo tocó: en impresión 3D y
  // plasma se abre en la segunda y antes contaba con sólo cargar la página.
  const tocado = useRef(false)
  const alTocar = () => {
    if (tocado.current) return
    tocado.current = true
    contarPaso("visto", servicio)
    contarPaso("empezo", servicio)
    if (actual !== "que") contarPaso(actual, servicio)
  }
  useEffect(() => {
    if (tocado.current && actual && actual !== "que") contarPaso(actual, servicio)
  }, [actual, servicio])
  // «Visto»: estuvo un segundo en la parte media de la pantalla de una persona
  useEffect(() => {
    const el = arriba.current
    if (!el || typeof IntersectionObserver === "undefined") return
    let hayPersona = false
    let enPantalla = false
    let reloj: ReturnType<typeof setTimeout> | undefined
    const revisar = () => {
      clearTimeout(reloj)
      if (!hayPersona || !enPantalla) return
      reloj = setTimeout(() => {
        contarPaso("visto", servicio)
        io.disconnect()
      }, 1000)
    }
    const io = new IntersectionObserver((es) => {
      enPantalla = es[es.length - 1].isIntersecting
      revisar()
    }, { rootMargin: "-25% 0px -25% 0px" })
    io.observe(el)
    const quitarGesto = alPrimerGesto(() => {
      hayPersona = true
      revisar()
    })
    return () => {
      clearTimeout(reloj)
      io.disconnect()
      quitarGesto()
    }
  }, [servicio])
  const ir = (n: number) => {
    setPaso(Math.max(0, Math.min(n, total - 1)))
    // En el celular, la siguiente pregunta empieza arriba
    requestAnimationFrame(() => {
      const el = arriba.current
      if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: "smooth", block: "start" })
    })
  }
  const siguiente = () => ir(paso + 1)
  // «Mejor lo escribo yo»: salta las preguntas técnicas y va directo a contarlo con sus palabras
  const escribirYo = () => {
    const n = respuestasEscribirYo(r)
    setR(n)
    setPaso(Math.max(0, preguntas(n).indexOf("idea")))
    requestAnimationFrame(() => arriba.current?.scrollIntoView({ behavior: "smooth", block: "start" }))
  }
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
  // La máquina respeta la página por donde entró (p. ej. corte plasma) si sirve para su material
  const rp = useMemo(() => ({ ...r, servicioPagina: servicio }), [r, servicio])
  const proceso = procesoDe(rp)
  const filas = resumen(rp)
  // Lo técnico sale de la Calculadora CNC con lo que ya contestó: no se le pregunta nada más
  const parametros = useMemo(() => (actual === "datos" ? parametrosTaller(rp, geo) : null), [actual, rp, geo])

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!nombre.trim() || !estadoMx.trim() || !ciudad.trim()) {
      setEnvio("error")
      return setMensaje(enEua ? "Escribe tu nombre, tu estado y tu ciudad para que el taller cotice tu envío." : "Escribe tu nombre, tu estado y tu ciudad para que te coticen talleres cercanos.")
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEnvio("error")
      return setMensaje("Escribe un correo válido: ahí te llega la liga para ver las propuestas.")
    }
    if (perdidos.length) {
      setEnvio("error")
      return setMensaje("Falta volver a adjuntar tus archivos. Si ya no los necesitas, toca «Seguir sin ellos».")
    }
    setEnvio("enviando")
    setMensaje("")
    try {
      const subidos = await subirTodos()
      const medidos = adjuntos.filter((a) => a.geo)
      const extra =
        medidos.map((a) => `\nArchivo ${a.file.name}: ${datosArchivo(a.geo!).map((f) => `${f.etiqueta.toLowerCase()} ${f.valor}`).join(", ")}.`).join("") +
        (parametros ? `\n${textoParametros(parametros)}` : "")
      const cm = medidasCm(r)
      const res = await enviarSolicitudTaller({
        rastreo: permiteRastreo(),
        origen: leerOrigen(),
        abierta: true,
        nombre: nombre.trim(),
        email: email.trim(),
        // «+1» solo es lo que ya traía el campo
        whatsapp: whatsapp.replace(/\D/g, "").length > 3 ? whatsapp.trim() : undefined,
        ciudad: ciudad.trim(),
        estado_mx: enEua ? estadoDesdeUs(estadoMx) : estadoMx,
        // Sin máquina clara (dijo «No sé»), sin servicio: le llega a todos los talleres
        servicio: proceso.servicio || servicio || undefined,
        material: materialTexto(r),
        medidas: cm ? `${medidasTexto(r)}${r.tamano !== "medidas" ? " (aprox.)" : ""}` : undefined,
        cantidad: `${r.cantidad} ${r.cantidad === 1 ? "pieza" : "piezas"}`,
        fecha: plazo,
        necesidad: necesidad || "Pieza terminada",
        tiene_archivo: adjuntos.some((a) => !esImagen(a.file)) ? "Tengo archivo profesional" : adjuntos.length ? "Tengo boceto o foto" : "No tengo archivo, necesito diseño",
        archivos: subidos.length ? subidos : undefined,
        medidas_archivo: medidos.length ? medidos.map((a) => `${a.file.name}: ${datosArchivo(a.geo!).map((f) => `${f.etiqueta} ${f.valor}`).join(" · ")}`).join(" | ").slice(0, 400) : undefined,
        // En números, para que el taller cotice con su simulador en la app (sin precio aquí)
        pieza: piezaParaTaller(rp, geo, proceso.maquina),
        descripcion: (descripcionSolicitud(rp) + extra).slice(0, 3000),
      })
      if (res.ok) {
        if (permiteRastreo()) trackSolicitudFabricacion(res.folio || "", proceso.servicio || servicio)
        contarPaso("enviada", servicio)
        setFolio(res.folio || "")
        setEnvio("ok")
        try {
          sessionStorage.removeItem(CLAVE)
        } catch {}
      } else {
        contarPaso("error_envio", servicio)
        // El servidor ya no reconoce lo subido: al reintentar se sube otra vez
        if (/^Vuelve a subir/.test(res.mensaje)) ponerAdjuntos(listaRef.current.map((a) => ({ ...a, subido: undefined })))
        setEnvio("error")
        setMensaje(res.mensaje)
      }
    } catch (err) {
      contarPaso("error_envio", servicio)
      setEnvio("error")
      setMensaje((err as Error)?.message || "No se pudo enviar. Intenta de nuevo.")
    } finally {
      setSubiendo("")
    }
  }

  /** Sube los que falten, uno por uno y con avance. Si uno falla, los que ya subieron no se repiten. */
  async function subirTodos() {
    const total = listaRef.current.length
    for (const [i, a] of [...listaRef.current].entries()) {
      if (a.subido) continue
      const avance = (n: number) => setSubiendo(`${i + 1}/${total} · ${a.file.name} · ${n}%`)
      avance(0)
      let subido: NonNullable<Adjunto["subido"]>
      try {
        subido = await subirArchivo(a.file, avance)
      } catch (e) {
        throw new Error(`«${a.file.name}»: ${(e as Error)?.message || "No se pudo subir."}`)
      }
      ponerAdjuntos(listaRef.current.map((x) => (x.id === a.id ? { ...x, subido } : x)))
    }
    return listaRef.current.flatMap((a) => (a.subido ? [a.subido] : []))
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
    <section ref={arriba} onClickCapture={alTocar} onChangeCapture={alTocar} className="scroll-mt-[120px] rounded-[24px] border border-[#E7E4DC] bg-[#FBFAF7] p-4 sm:p-6" data-testid="asistente-cotizar">
      {/* Avance */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-[15px] font-semibold text-[#6B675C]">
          <T>{`Paso ${paso + 1} de ${total}`}</T>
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

      <input ref={selArchivo} type="file" multiple accept={EXTENSIONES_ARCHIVO.join(",")} className="hidden" onChange={alElegir} data-testid="asistente-archivo-input" />
      {perdidos.length > 0 && (
        <div className="mt-4 rounded-[16px] border-2 border-[#E0A458] bg-[#FFF6E8] p-4 text-[16px] text-[#5A3206]" role="alert" data-testid="asistente-perdidos">
          <p className="font-bold"><T>La página se recargó y hay que volver a adjuntar:</T></p>
          <p className="mt-1 break-all">{perdidos.join(" · ")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => selArchivo.current?.click()} className="min-h-[48px] rounded-full bg-[#C2560A] px-5 font-bold text-white"><T>Volver a adjuntar</T></button>
            <button type="button" onClick={() => { setGuardados([]); setMensaje("") }} className="min-h-[48px] rounded-full border-2 border-[#E0A458] bg-white px-5 font-semibold" data-testid="asistente-sin-ellos"><T>Seguir sin ellos</T></button>
          </div>
        </div>
      )}

      <h2 className="mt-5 text-[26px] font-extrabold leading-tight text-[#142033] sm:text-[30px]" data-testid="asistente-pregunta"><T>{TITULOS[actual]}</T></h2>
      {AYUDA[actual] && <p className="mt-1 text-[16px] text-[#5E5A50]"><T>{AYUDA[actual]!}</T></p>}

      <div className="mt-5">
        {actual === "que" && (
          <>
            <p className="mb-3 text-[16px] font-semibold text-[#17633A]" data-testid="asistente-promesa">✓ <T>Gratis, toma 1 minuto y sin compromiso. Los talleres te mandan su precio.</T></p>
            <button type="button" onClick={escribirYo} className="mb-4 min-h-[56px] w-full rounded-[18px] border-2 border-[#C2560A] bg-[#FFF4EA] px-4 text-[17px] font-bold text-[#8A3D07]" data-testid="asistente-escribir">
              ✍️ <T>Mejor lo escribo con mis palabras</T>
            </button>
            <div className="grid gap-3 sm:grid-cols-2">
              {OPCIONES_QUE.map((o) => (
                <Opcion key={o.clave} activo={r.que === o.clave} onClick={() => elegir({ que: o.clave })} dibujo={<DibujoQue q={o.clave} />} titulo={o.titulo} texto={o.texto} testid={`que-${o.clave}`} />
              ))}
            </div>
            {panelArchivo()}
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
                  <input inputMode="decimal" className={CAMPO} value={r.ancho} onChange={(e) => setR((x) => ({ ...x, ancho: e.target.value }))} placeholder={t("Ej. 60")} data-testid="medida-ancho" />
                </label>
                <label className={ETIQUETA}>
                  <T>Alto (cm)</T>
                  <input inputMode="decimal" className={CAMPO} value={r.alto} onChange={(e) => setR((x) => ({ ...x, alto: e.target.value }))} placeholder={t("Ej. 120")} data-testid="medida-alto" />
                </label>
                <p className="text-[14px] text-[#5E5A50] sm:col-span-2"><T>Mídelo con una cinta: 100 cm = 1 metro. Una hoja carta mide 22 × 28 cm.</T></p>
                <button type="button" disabled={!medidasCm(r)} onClick={siguiente} className="min-h-[56px] rounded-full bg-[#C2560A] px-6 text-[18px] font-bold text-white disabled:opacity-50 sm:col-span-2" data-testid="medidas-seguir">
                  <T>Seguir →</T>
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
              <T>Seguir →</T>
            </button>
          </div>
        )}

        {actual === "idea" && (
          <div className="grid grid-cols-1 gap-4">
            <input ref={camara} type="file" accept="image/*" capture="environment" className="hidden" onChange={alElegir} />
            <input ref={galeria} type="file" multiple accept="image/*" className="hidden" onChange={alElegir} />
            <div className="grid gap-3 sm:grid-cols-3">
              {([["📷", "Tomar foto", camara], ["🖼️", "Elegir de mi galería", galeria], ["📐", "Subir mi diseño", selArchivo]] as const).map(([icono, texto, ref]) => (
                <button key={texto} type="button" onClick={() => ref.current?.click()} className="min-h-[72px] rounded-[18px] border-2 border-dashed border-[#C2560A]/50 bg-white px-3 text-[18px] font-bold text-[#142033]">{icono} <T>{texto}</T></button>
              ))}
            </div>
            {listaAdjuntos()}
            {leyendoFoto && <p className="text-[15px] text-[#5E5A50]" data-testid="foto-leyendo"><T>Estamos viendo tu foto…</T></p>}
            {lectura && !lectura.es_pieza && (
              <p className="rounded-[14px] bg-[#FFF8F1] px-4 py-3 text-[15px] text-[#8A3D06]"><T>No vimos una pieza en esa foto. La mandamos igual al taller; cuéntanos abajo qué quieres.</T></p>
            )}
            {lectura?.es_pieza && (
              <div className="rounded-[14px] border-2 border-[#BFE3CB] bg-[#F3FBF5] px-4 py-3 text-[16px] text-[#1F3B2A]" data-testid="foto-lectura">
                <p className="m-0 font-bold"><T>Esto vemos en tu foto:</T> {lectura.pieza}</p>
                <ul className="m-0 mt-1 list-disc pl-5 text-[15px]">
                  {lectura.material && <li><T>Material:</T> {lectura.material}</li>}
                  {lectura.medidas && <li><T>Medidas</T>{lectura.medidas_aproximadas ? ` (${t("aproximadas")})` : ""}: {lectura.medidas}</li>}
                  {lectura.acabado && <li><T>Acabado:</T> {lectura.acabado}</li>}
                  <li><T>Se hace con:</T> {lectura.proceso}</li>
                </ul>
                {lectura.preguntas.length > 0 && (
                  <p className="m-0 mt-2 text-[15px]"><T>Ayuda al taller si nos dices:</T> {lectura.preguntas.join(" · ")}</p>
                )}
                {lecturaUsada ? (
                  <p className="m-0 mt-2 text-[15px] font-semibold text-[#17633A]">✓ <T>Lo agregamos a tu descripción. Revísalo y corrígelo si algo no es así.</T></p>
                ) : (
                  <button type="button" onClick={usarLectura} className="mt-3 min-h-[48px] rounded-full bg-[#17633A] px-5 text-[16px] font-bold text-white" data-testid="foto-usar">
                    <T>Agregarlo a mi descripción</T>
                  </button>
                )}
                <p className="m-0 mt-2 text-[13px] text-[#5E5A50]"><T>Lo lee una IA: es una guía, no medidas exactas. El taller confirma todo antes de cobrarte.</T></p>
              </div>
            )}
            {mensaje && envio === "listo" && <p className="text-[15px] text-[#B42318]" role="alert"><T>{mensaje}</T></p>}
            <label className={ETIQUETA}>
              <T>Cuéntalo con tus palabras (opcional)</T>
              <textarea rows={4} value={r.idea} onChange={(e) => setR((x) => ({ ...x, idea: e.target.value }))} placeholder={t("Ej. una celosía de flores para dividir la sala, color negro")} className="rounded-[14px] border-2 border-[#D9D4C8] bg-white px-4 py-3 text-[17px] font-normal outline-none focus:border-[#C2560A]" data-testid="idea" />
            </label>
            <button type="button" onClick={siguiente} className="min-h-[56px] rounded-full bg-[#C2560A] px-6 text-[18px] font-bold text-white" data-testid="idea-seguir">
              <T>Seguir →</T>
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
                {geo && datosArchivo(geo).slice(1).map((f) => (
                  <div key={f.etiqueta} className="grid grid-cols-[120px_1fr] gap-3 text-[15.5px] sm:grid-cols-[150px_1fr]">
                    <dt className="font-semibold text-[#6B675C]"><T>{f.etiqueta}</T></dt>
                    <dd className="text-[#142033]"><T>{f.valor}</T></dd>
                  </div>
                ))}
              </dl>
              <VistaMaterial material={materialFinal(r)} geo={geo} cm={medidasCm(r)} />
              <div className="mt-3" data-testid="asistente-archivos-resumen">{listaAdjuntos(true)}</div>
              {parametros && (
                <details className="mt-3 rounded-[12px] bg-[#F4F2EC] px-3 py-2" data-testid="asistente-parametros">
                  <summary className="cursor-pointer text-[14.5px] font-semibold text-[#142033]"><T>Datos técnicos para el taller (Calculadora CNC)</T></summary>
                  <p className="mt-1 text-[13.5px] text-[#5E5A50]"><T>Los calculamos con lo que contestaste. No tienes que hacer nada: el taller los usa para cotizar y los ajusta a su máquina.</T></p>
                  <dl className="mt-2 grid gap-1">
                    <div className="grid grid-cols-[150px_1fr] gap-3 text-[14px]"><dt className="font-semibold text-[#6B675C]"><T>Máquina</T></dt><dd className="text-[#142033]"><T>{parametros.maquina}</T></dd></div>
                    {parametros.filas.map((f) => (
                      <div key={f.etiqueta} className="grid grid-cols-[150px_1fr] gap-3 text-[14px]"><dt className="font-semibold text-[#6B675C]"><T>{f.etiqueta}</T></dt><dd className="text-[#142033]"><T>{f.valor}</T></dd></div>
                    ))}
                  </dl>
                </details>
              )}
              <p className="mt-3 text-[14px] text-[#5E5A50]"><T>{proceso.porque}</T> <button type="button" onClick={() => ir(0)} className="font-semibold text-[#B34D07] underline"><T>Cambiar algo</T></button></p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className={`${ETIQUETA} sm:col-span-2`}>
                <T>Tu nombre</T>
                <input autoComplete="name" required value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} data-testid="dato-nombre" />
              </label>
              <label className={ETIQUETA}>
                <T>Tu estado</T>
                {enEua ? (
                  <>
                    <input required list="estados-eua" autoComplete="address-level1" maxLength={60} value={estadoMx} onChange={(e) => setEstadoMx(e.target.value)} className={CAMPO} data-testid="dato-estado" />
                    <datalist id="estados-eua">{ESTADOS_EUA.map((e) => <option key={e} value={e} />)}</datalist>
                  </>
                ) : (
                  <select required value={estadoMx} onChange={(e) => setEstadoMx(e.target.value)} className={CAMPO} data-testid="dato-estado">
                    <option value="">{t("Elige tu estado")}</option>
                    {ESTADOS.map((e) => <option key={e} value={e}>{e}</option>)}
                  </select>
                )}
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
                <span>WhatsApp <span className="font-normal text-[#6B675C]"><T>{enEua ? "(opcional)" : "(opcional, para avisarte)"}</T></span></span>
                <input type="tel" autoComplete="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className={CAMPO} placeholder={enEua ? "+1 210 555 0123" : t("10 dígitos")} data-testid="dato-whatsapp" />
              </label>
              {enEua && (
                <div className="grid gap-2 sm:col-span-2" data-testid="asistente-eua">
                  <p className="m-0 text-[15px] text-[#5E5A50]"><T>Los talleres están en México; el envío a Estados Unidos se confirma en la propuesta.</T></p>
                  <AvisoEnvioFueraMexico />
                </div>
              )}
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
              {envio === "enviando" ? <T>{subiendo ? "Subiendo tus archivos…" : "Enviando…"}</T> : <T>Recibir propuestas de talleres</T>}
            </button>
            {subiendo && <p className="-mt-2 truncate text-center text-[14px] font-semibold text-[#17633A]" data-testid="asistente-subiendo">{subiendo}</p>}
            <p className="-mt-2 text-center text-[14px] text-[#5E5A50]"><T>Gratis y sin cuenta. Los talleres te escriben y cotizan aquí en HETNA; tú comparas, eliges y pagas protegido.</T></p>
            <AceptaTerminos className="-mt-2 text-center text-[14px]" />
          </form>
        )}
      </div>
    </section>
  )

  /** Lo que ya adjuntó, con su botón para quitarlo, y cuántos más caben */
  function listaAdjuntos(alFinal = false) {
    return (
      <div className="grid grid-cols-1 gap-2" data-testid="asistente-lista">
        {adjuntos.map((a) => (
          <p key={a.id} className="m-0 flex items-center justify-between gap-3 rounded-[14px] bg-[#EEF7F0] px-4 py-1.5 text-[16px] text-[#17633A]">
            <span className="min-w-0 truncate">{esImagen(a.file) ? "🖼️" : "📐"} {a.file.name}{a.geo ? ` · ${datosArchivo(a.geo)[0].valor}` : ""}</span>
            <button type="button" disabled={envio === "enviando"} onClick={() => quitarAdjunto(a.id)} className="min-h-[44px] shrink-0 font-semibold underline" aria-label={`${t("Quitar")} ${a.file.name}`}><T>Quitar</T></button>
          </p>
        ))}
        {leyendo > 0 && <p className="m-0 text-[15px] text-[#5E5A50]"><T>Leyendo tu archivo…</T></p>}
        {avisoArchivo && <p className="m-0 text-[14.5px] text-[#8A3D07]" role="status" data-testid="asistente-aviso-archivo">{avisoArchivo.split(/ (?=«)/).map((x, i) => <span key={i}>{i ? " " : ""}<T>{x}</T></span>)}</p>}
        {(adjuntos.length > 0 || alFinal) && (
          <p className="m-0 flex flex-wrap items-center justify-between gap-x-3 text-[14.5px] text-[#5E5A50]">
            <span>{adjuntos.length ? <T>{`${adjuntos.length} de ${MAX_ARCHIVOS} archivos`}</T> : <b><T>No adjuntaste ningún archivo ni foto</T></b>}</span>
            {adjuntos.length < MAX_ARCHIVOS && (
              <button type="button" disabled={envio === "enviando"} onClick={() => selArchivo.current?.click()} className="min-h-[44px] font-semibold text-[#B34D07] underline" data-testid="asistente-otro-archivo">+ <T>{adjuntos.length ? "Agregar otro archivo" : "Agregar archivo"}</T></button>
            )}
          </p>
        )}
      </div>
    )
  }

  // Ya tiene su archivo: se lee aquí mismo (no se sube hasta que envía)
  function panelArchivo() {
    return (
      <div className="mt-4 rounded-[18px] border-2 border-dashed border-[#142033]/25 bg-white p-4" data-testid="asistente-archivo">
        {!adjuntos.length ? (
          <>
            <button type="button" onClick={() => selArchivo.current?.click()} className="flex min-h-[64px] w-full items-center gap-3 text-left">
              <span className="text-[32px]" aria-hidden="true">📐</span>
              <span>
                <span className="block text-[17px] font-bold text-[#142033]"><T>¿Ya tienes tu archivo? Súbelo aquí</T></span>
                <span className="block text-[14.5px] text-[#5E5A50]"><T>DXF, SVG, STL, STEP, PDF, DWG o fotos. Leemos las medidas, el corte y las perforaciones para el taller.</T> <T>{`Hasta ${MAX_ARCHIVOS} archivos de ${MAX_MB_ARCHIVO} MB.`}</T></span>
              </span>
            </button>
            {listaAdjuntos()}
          </>
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {listaAdjuntos()}
            {geo && (
              <>
                <VisorCad geo={geo} alto={240} />
                <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="asistente-archivo-datos">
                  {datosArchivo(geo).map((f) => (
                    <div key={f.etiqueta} className="rounded-[12px] bg-[#F4F2EC] px-3 py-2">
                      <dt className="text-[12.5px] font-semibold text-[#6B675C]"><T>{f.etiqueta}</T></dt>
                      <dd className="text-[15.5px] font-bold text-[#142033]"><T>{f.valor}</T></dd>
                    </div>
                  ))}
                </dl>
              </>
            )}
            {r.que === null && <p className="text-[15px] font-semibold text-[#142033]"><T>Ahora toca arriba qué es tu pieza y seguimos.</T></p>}
          </div>
        )}
      </div>
    )
  }

  function alElegir(e: React.ChangeEvent<HTMLInputElement>) {
    const elegidos = Array.from(e.target.files || [])
    e.target.value = "" // para poder elegir otra vez el mismo
    if (!elegidos.length) return
    const { lista: juntos, nuevos, aviso } = agregarArchivos(listaRef.current, elegidos, () => `${Date.now()}-${Math.random().toString(36).slice(2)}`)
    ponerAdjuntos(juntos)
    setAvisoArchivo(aviso)
    setMensaje("")
    if (envio === "error") setEnvio("listo")
    const fotos = nuevos.filter((a) => esImagen(a.file))
    if (fotos.length) {
      contarPaso("foto", servicio)
      // Se lee una foto a la vez: la primera; las demás van adjuntas
      if (!fotoLeida.current) void leerFoto(fotos[0])
    }
    for (const a of nuevos) if (!esImagen(a.file)) void medir(a, aviso)
  }

  async function medir(a: Adjunto, avisoPrevio: string) {
    const avisar = (x: string) => setAvisoArchivo([avisoPrevio, `«${a.file.name}»: ${x}`].filter(Boolean).join(" "))
    if (!esCad(a.file.name)) return avisar("no lo podemos medir aquí, pero va adjunto y el taller lo revisa.")
    setLeyendo((n) => n + 1)
    try {
      const { leerArchivoCad } = await import("@/lib/cotizador/archivo-cad")
      const g = await leerArchivoCad(a.file)
      // Lo quitaron mientras se leía
      if (!listaRef.current.some((x) => x.id === a.id)) return
      if (!g || !(g.largo > 0 && g.ancho > 0)) return avisar("no lo podemos medir aquí, pero va adjunto y el taller lo revisa.")
      contarPaso("archivo", servicio)
      ponerAdjuntos(listaRef.current.map((x) => (x.id === a.id ? { ...x, geo: g } : x)))
      if (principalDe(listaRef.current)?.id === a.id) usarMedidas(g)
      if (g.avisos[0]) avisar(g.avisos[0])
    } catch {
      avisar("no lo pudimos leer, pero va adjunto y el taller lo revisa.")
    } finally {
      setLeyendo((n) => n - 1)
    }
  }

  function usarMedidas(g: GeoCad) {
    // Desde el primer paso se salta la pregunta del tamaño; más adelante no se
    // quita un paso de la lista (movería al cliente de pregunta)
    const enPrimerPaso = actual === "que"
    setR((x) => {
      // Las medidas que escribió él mismo mandan sobre las del archivo
      if (!enPrimerPaso && x.tamano === "medidas" && !medidasDeArchivo.current && medidasCm(x)) return x
      medidasDeArchivo.current = true
      const ancho = mmACm(g.largo), alto = mmACm(g.ancho)
      const archivo3d = g.tipo === "3d" ? { ancho, alto, altura: mmACm(g.alto), piezas: g.cuerpos } : undefined
      return { ...x, tamano: "medidas", ancho, alto, archivo3d, medidasArchivo: enPrimerPaso || x.medidasArchivo }
    })
  }

  function quitarAdjunto(id: string) {
    const antes = principalDe(listaRef.current)?.id
    const quitado = listaRef.current.find((a) => a.id === id)?.file.name
    setGuardados((xs) => xs.filter((n) => n !== quitado))
    ponerAdjuntos(listaRef.current.filter((a) => a.id !== id))
    setAvisoArchivo("")
    if (fotoLeida.current === id) {
      vueltaFoto.current++
      fotoLeida.current = ""
      setLectura(null)
      setLeyendoFoto(false)
      const otra = listaRef.current.find((a) => esImagen(a.file))
      if (otra) void leerFoto(otra)
    }
    if (antes !== id) return
    const queda = principalDe(listaRef.current)
    if (queda?.geo) return usarMedidas(queda.geo)
    // Sin archivo, la altura y las piezas del archivo 3D ya no aplican
    setR((x) => (x.archivo3d ? { ...x, archivo3d: undefined } : x))
    // Ya no hay archivo del que salgan las medidas: se vuelve a preguntar el tamaño,
    // sin mover al cliente de la pregunta en la que está
    if (r.medidasArchivo) {
      const n = { ...r, medidasArchivo: false }
      setR(n)
      setPaso(Math.max(0, preguntas(n).indexOf(actual)))
    }
  }

  /** La IA ve la foto o el boceto y propone lo que lee; el cliente decide si lo agrega. */
  async function leerFoto(a: Adjunto) {
    const f = a.file
    fotoLeida.current = a.id
    const vuelta = ++vueltaFoto.current
    setLectura(null)
    setLecturaUsada(false)
    if (!/^image\//.test(f.type) && !/\.(jpe?g|png|webp)$/i.test(f.name)) return
    setLeyendoFoto(true)
    try {
      const { base64, medio } = await reducir(f)
      const lr = await leerFotoSolicitud({ imagen: base64, medio, texto: r.idea })
      if (lr.ok && vuelta === vueltaFoto.current) {
        setLectura(lr.lectura)
        if (lr.lectura.es_pieza) contarPaso("foto_ia", servicio)
      }
    } catch {
      // Sin lectura: la foto va igual al taller.
    } finally {
      if (vuelta === vueltaFoto.current) setLeyendoFoto(false)
    }
  }

  function usarLectura() {
    if (!lectura) return
    const partes = [
      lectura.pieza,
      lectura.material ? `${t("Material")}: ${lectura.material}` : "",
      lectura.medidas ? `${t("Medidas")}${lectura.medidas_aproximadas ? ` (${t("aproximadas")})` : ""}: ${lectura.medidas}` : "",
      lectura.acabado ? `${t("Acabado")}: ${lectura.acabado}` : "",
    ].filter(Boolean)
    const texto = `${t("De mi foto")}: ${partes.join(". ")}.`
    setR((x) => ({ ...x, idea: (x.idea.trim() ? `${x.idea.trim()}\n${texto}` : texto).slice(0, 1500) }))
    setLecturaUsada(true)
    contarPaso("foto_ia_usada", servicio)
  }
}
