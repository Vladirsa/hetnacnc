// Pantalla para publicar en TikTok con todo lo que exige TikTok para «Direct Post»
// (developers.tiktok.com/doc/content-sharing-guidelines). La usan DOS paneles:
//   - el del taller (src/routes/tiktok/page.tsx), con la cuenta de cada taller, y
//   - el de HETNA (apps/admin/src/routes/social/page.tsx), con la cuenta de HETNA.
// Un solo archivo para que las reglas no se separen. Trae su propio ES/EN porque
// quien revisa la app en TikTok lee inglés y el panel de HETNA está en español.
//
// Lo que NO se debe cambiar sin releer las reglas: privacidad sin opción elegida,
// comentarios/dúos/pegar y contenido comercial apagados, textos de la declaración
// justo antes del botón, y nada se envía sin que la persona lo apriete.
// El servidor valida todo otra vez (packages/api/src/lib/tiktok-directo.ts).
import { useCallback, useEffect, useRef, useState } from "react"
import type { CSSProperties, ReactNode } from "react"
import { svgQR } from "./qr"

type Idioma = "es" | "en"
const LIGA_MUSICA = "https://www.tiktok.com/legal/page/global/music-usage-confirmation/en"
const LIGA_MARCA = "https://www.tiktok.com/legal/page/global/bc-policy/en"
const MAX_TITULO = 2200

const TX = {
  es: {
    titulo: "TikTok",
    intro: "Conecta tu cuenta de TikTok y publica tus videos desde HETNA. Tú revisas y apruebas cada video: nada se publica solo.",
    introHetna: "Publica en la cuenta de TikTok de HETNA. Revisas y apruebas cada video: nada se publica solo.",
    cargando: "Cargando…",
    noDisponible: "La conexión con TikTok todavía no está activa en HETNA.",
    conectaPrimero: "Conecta tu cuenta de TikTok",
    conectaTexto: "Te llevamos a TikTok para que entres y aceptes. HETNA nunca ve tu contraseña y puedes desconectarla cuando quieras.",
    conectar: "Conectar TikTok",
    conectarSandbox: "Conectar con Sandbox",
    conectarCelular: "Conectar desde el celular",
    celularTexto: "Escanea el código con tu celular o abre la liga ahí. Dura 15 minutos y sirve una sola vez. Esta pantalla se actualiza sola.",
    copiar: "Copiar liga",
    copiada: "Liga copiada",
    esperando: "Esperando a que aceptes en TikTok…",
    desconectar: "Desconectar",
    confirmarDesconectar: "¿Desconectar esta cuenta de TikTok? Lo que ya publicaste se queda en TikTok.",
    conectada: "Cuenta conectada",
    pestana: "Se abrió TikTok en otra pestaña. Cuando termines, regresa aquí y aprieta «Actualizar».",
    actualizar: "Actualizar",
    sinAuditar: "TikTok todavía está revisando esta app. Mientras tanto sólo se puede publicar en «Sólo yo» y con la cuenta en privado. También puedes mandar el video como borrador y publicarlo desde la app de TikTok.",
    publica: "Esta cuenta parece ser pública. Para publicar directo por ahora, ponla en privado en TikTok: Configuración y privacidad › Privacidad › Cuenta privada.",
    nuevo: "Nueva publicación",
    publicarEn: "Se publicará en",
    preguntando: "Preguntando a TikTok qué permite tu cuenta…",
    noPuede: "Esta cuenta no puede publicar en este momento",
    reintentar: "Intentar de nuevo",
    video: "Video",
    derechos: "Este video es mío o tengo permiso para publicarlo, incluida la música y las personas que aparecen.",
    elegir: "Elegir video",
    formato: (mb: number) => `MP4 o MOV, hasta ${mb} MB.`,
    subiendo: "Subiendo",
    revisandoVideo: "Revisando el video…",
    cambiar: "Cambiar video",
    delHub: "O elige uno del Social Hub",
    eligeUno: "Elige…",
    logo: "Este video lo hizo el sistema y lleva el logo de HETNA. TikTok no permite publicar directo videos con logos o marcas de agua promocionales: usa una versión sin logo o mándalo como borrador.",
    enviadoAntes: "Este mismo video ya se había enviado antes a TikTok.",
    dura: (s: number) => `Dura ${s} s.`,
    largo: (s: number, m: number) => `El video dura ${s} s y esta cuenta puede publicar hasta ${m} s. Elige uno más corto.`,
    texto: "Texto de la publicación",
    textoPista: "Escribe el texto y los hashtags. Lo puedes cambiar hasta que publiques.",
    quien: "Quién puede ver este video",
    eligeQuien: "Elige una opción",
    PUBLIC_TO_EVERYONE: "Todos",
    MUTUAL_FOLLOW_FRIENDS: "Amigos",
    FOLLOWER_OF_CREATOR: "Seguidores",
    SELF_ONLY: "Sólo yo",
    trasAprobar: "disponible cuando TikTok apruebe la app",
    permitir: "Permitir a los usuarios",
    comentar: "Comentar",
    duo: "Dúo",
    pegar: "Pegar",
    apagado: "Apagado en la configuración de tu cuenta de TikTok",
    comercial: "Este video es contenido comercial",
    comercialPista: "Actívalo si promocionas un producto, un servicio, una marca o tu propio negocio.",
    tuMarca: "Tu marca",
    tuMarcaPista: "Te promocionas a ti o a tu negocio.",
    deMarca: "Contenido de marca",
    deMarcaPista: "Promocionas otra marca o a un tercero (colaboración pagada).",
    etiquetaPromo: "Tu video llevará la etiqueta «Contenido promocional».",
    etiquetaPagada: "Tu video llevará la etiqueta «Colaboración pagada».",
    faltaComercial: "Indica si tu contenido te promociona a ti, a un tercero o a ambos.",
    marcaPrivada: "El contenido de marca no se puede publicar en privado.",
    ia: "Contenido generado con IA",
    iaPista: "Márcalo si las imágenes, el audio o el video realistas se hicieron o cambiaron mucho con IA.",
    alPublicar: "Al publicar, aceptas la",
    politicaMarca: "Política de contenido de marca",
    yLa: "y la",
    musica: "Confirmación de uso de música",
    deTikTok: "de TikTok",
    publicar: "Publicar en TikTok",
    publicando: "Enviando…",
    borrador: "Mandar como borrador",
    borradorPista: "El borrador llega a tu bandeja de TikTok: ahí le pones sonido y lo publicas.",
    enviado: "Enviado a TikTok. Puede tardar unos minutos en procesarse y aparecer en tu perfil.",
    enviadoBorrador: "Enviando a tu bandeja de TikTok. Te llegará un aviso en la app de TikTok para terminarlo.",
    ya: "Este video ya se había enviado. No se mandó otra vez.",
    otro: "Publicar otro video",
    falta: "Para publicar falta:",
    faltaVideo: "elegir el video",
    faltaQuien: "elegir quién puede verlo",
    perfilFalta: "Completa tu perfil de HETNA para usar TikTok",
    perfilMotivo: "Tus videos pueden traer gente a tu perfil, así que debe estar listo para recibirla. Te falta:",
    perfilIr: "Completar mi perfil",
    ligaAgregar: "Agregar mi perfil de HETNA",
    ligaPista: "Opcional: agrega la dirección de tu perfil al texto. La puedes cambiar o borrar.",
    bioTitulo: "Trae clientes desde TikTok",
    bioTexto: "En TikTok entra a Editar perfil y pega esta liga en el campo de sitio web, si tu cuenta lo tiene. Esa liga sí se puede tocar; las del texto de un video normalmente no.",
    bioCopiar: "Copiar mi liga",
    visitas: (n: number, dias: number) => `Visitas a tu perfil desde TikTok en los últimos ${dias} días: ${n}`,
    visitasTalleres: "Talleres que traen visitas desde TikTok (30 días)",
    faltaTipo: "indicar el tipo de contenido comercial",
    faltaDuracion: "un video más corto",
    lista: "Tus publicaciones",
    vacia: "Todavía no has enviado videos.",
    directo: "Publicación directa",
    comoBorrador: "Borrador",
    usar: "Usar este video",
    estados: { lista: "Sin enviar", enviando: "Enviando…", procesando: "TikTok lo está procesando", bandeja: "En tu bandeja de TikTok", publicada: "Publicada", error: "No se publicó", dudoso: "Revisa en TikTok" } as Record<string, string>,
  },
  en: {
    titulo: "TikTok",
    intro: "Connect your TikTok account and post your videos from HETNA. You review and approve every video: nothing is posted on its own.",
    introHetna: "Post to HETNA’s TikTok account. You review and approve every video: nothing is posted on its own.",
    cargando: "Loading…",
    noDisponible: "The TikTok connection is not active in HETNA yet.",
    conectaPrimero: "Connect your TikTok account",
    conectaTexto: "We take you to TikTok to sign in and accept. HETNA never sees your password and you can disconnect at any time.",
    conectar: "Connect TikTok",
    conectarSandbox: "Connect with Sandbox",
    conectarCelular: "Connect from your phone",
    celularTexto: "Scan the code with your phone or open the link there. It lasts 15 minutes and works only once. This screen updates by itself.",
    copiar: "Copy link",
    copiada: "Link copied",
    esperando: "Waiting for you to accept in TikTok…",
    desconectar: "Disconnect",
    confirmarDesconectar: "Disconnect this TikTok account? What you already posted stays on TikTok.",
    conectada: "Connected account",
    pestana: "TikTok opened in another tab. When you finish, come back here and press “Refresh”.",
    actualizar: "Refresh",
    sinAuditar: "TikTok is still reviewing this app. Until then, videos can only be posted as “Only me” and the account must be private. You can also send the video as a draft and post it from the TikTok app.",
    publica: "This account seems to be public. To post directly for now, make it private in TikTok: Settings and privacy › Privacy › Private account.",
    nuevo: "New post",
    publicarEn: "Posting to",
    preguntando: "Asking TikTok what your account allows…",
    noPuede: "This account cannot post right now",
    reintentar: "Try again",
    video: "Video",
    derechos: "This video is mine or I have permission to post it, including its music and the people in it.",
    elegir: "Choose video",
    formato: (mb: number) => `MP4 or MOV, up to ${mb} MB.`,
    subiendo: "Uploading",
    revisandoVideo: "Checking the video…",
    cambiar: "Change video",
    delHub: "Or choose one from the Social Hub",
    eligeUno: "Choose…",
    logo: "This video was made by the system and carries the HETNA logo. TikTok does not allow direct posts with promotional logos or watermarks: use a version without the logo or send it as a draft.",
    enviadoAntes: "This same video was already sent to TikTok before.",
    dura: (s: number) => `${s} s long.`,
    largo: (s: number, m: number) => `The video is ${s} s long and this account can post up to ${m} s. Choose a shorter one.`,
    texto: "Caption",
    textoPista: "Write the caption and hashtags. You can edit it until you post.",
    quien: "Who can view this video",
    eligeQuien: "Select an option",
    PUBLIC_TO_EVERYONE: "Everyone",
    MUTUAL_FOLLOW_FRIENDS: "Friends",
    FOLLOWER_OF_CREATOR: "Followers",
    SELF_ONLY: "Only me",
    trasAprobar: "available once TikTok approves the app",
    permitir: "Allow users to",
    comentar: "Comment",
    duo: "Duet",
    pegar: "Stitch",
    apagado: "Turned off in your TikTok account settings",
    comercial: "Disclose video content",
    comercialPista: "Turn this on if the video promotes a product, a service, a brand or your own business.",
    tuMarca: "Your brand",
    tuMarcaPista: "You are promoting yourself or your own business.",
    deMarca: "Branded content",
    deMarcaPista: "You are promoting another brand or a third party (paid partnership).",
    etiquetaPromo: "Your video will be labeled as “Promotional content”.",
    etiquetaPagada: "Your video will be labeled as “Paid partnership”.",
    faltaComercial: "You need to indicate if your content promotes yourself, a third party, or both.",
    marcaPrivada: "Branded content visibility cannot be set to private.",
    ia: "AI-generated content",
    iaPista: "Check this if realistic images, audio or video were made or heavily edited with AI.",
    alPublicar: "By posting, you agree to TikTok’s",
    politicaMarca: "Branded Content Policy",
    yLa: "and",
    musica: "Music Usage Confirmation",
    deTikTok: "",
    publicar: "Post to TikTok",
    publicando: "Sending…",
    borrador: "Send as draft",
    borradorPista: "The draft arrives in your TikTok inbox, where you add sound and post it.",
    enviado: "Sent to TikTok. It may take a few minutes to process and appear on your profile.",
    enviadoBorrador: "Sending it to your TikTok inbox. You will get a notification in the TikTok app to finish it.",
    ya: "This video had already been sent. It was not sent again.",
    otro: "Post another video",
    falta: "To post you still need to:",
    faltaVideo: "choose the video",
    faltaQuien: "choose who can view it",
    perfilFalta: "Complete your HETNA profile to use TikTok",
    perfilMotivo: "Your videos can bring people to your profile, so it should be ready to receive them. Missing:",
    perfilIr: "Complete my profile",
    ligaAgregar: "Add my HETNA profile",
    ligaPista: "Optional: adds your profile address to the caption. You can edit or delete it.",
    bioTitulo: "Bring clients from TikTok",
    bioTexto: "In TikTok, go to Edit profile and paste this link in the website field, if your account has it. That link can be tapped; links in captions usually cannot.",
    bioCopiar: "Copy my link",
    visitas: (n: number, dias: number) => `Visits to your profile from TikTok in the last ${dias} days: ${n}`,
    visitasTalleres: "Shops that bring visits from TikTok (30 days)",
    faltaTipo: "indicate the type of commercial content",
    faltaDuracion: "use a shorter video",
    lista: "Your posts",
    vacia: "You have not sent any videos yet.",
    directo: "Direct post",
    comoBorrador: "Draft",
    usar: "Use this video",
    estados: { lista: "Not sent", enviando: "Sending…", procesando: "TikTok is processing it", bandeja: "In your TikTok inbox", publicada: "Posted", error: "Not posted", dudoso: "Check in TikTok" } as Record<string, string>,
  },
}

const C = {
  borde: "var(--border-base, #E7E4DC)",
  fondo: "var(--bg-base, #ffffff)",
  suave: "var(--bg-subtle, #f7f7f5)",
  texto: "var(--fg-base, #142033)",
  tenue: "var(--fg-subtle, #6B675C)",
  naranja: "#C2560A",
}
const S: Record<string, CSSProperties> = {
  card: { background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 12, padding: 16, marginBottom: 14, color: C.texto },
  h2: { fontSize: 16, fontWeight: 700, margin: "0 0 8px" },
  pista: { color: C.tenue, fontSize: 13, margin: "2px 0 0", lineHeight: 1.45 },
  etiqueta: { display: "block", fontSize: 14, fontWeight: 600, margin: "16px 0 6px" },
  campo: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.borde}`, borderRadius: 8, padding: "10px", fontSize: 14, fontFamily: "inherit", background: C.fondo, color: C.texto },
  btn: { background: C.naranja, color: "#fff", border: 0, borderRadius: 8, padding: "11px 18px", fontWeight: 700, fontSize: 14, cursor: "pointer", fontFamily: "inherit" },
  btn2: { background: C.fondo, color: C.texto, border: `1px solid ${C.borde}`, borderRadius: 8, padding: "10px 14px", fontWeight: 600, fontSize: 13, cursor: "pointer", fontFamily: "inherit" },
}
const AVISOS = {
  error: { background: "#FDECEA", color: "#8C1D18" },
  ok: { background: "#E7F5EC", color: "#1E6B35" },
  info: { background: "#FFF4E5", color: "#6B3A00" },
}
const Aviso = ({ tipo, children }: { tipo: keyof typeof AVISOS; children: ReactNode }) => (
  <div role={tipo === "error" ? "alert" : "status"} style={{ ...AVISOS[tipo], borderRadius: 8, padding: "10px 12px", fontSize: 14, lineHeight: 1.45, margin: "0 0 12px" }}>{children}</div>
)

function Casilla({ marcada, alCambiar, apagada, motivo, titulo, pista }: { marcada: boolean; alCambiar: (v: boolean) => void; apagada?: boolean; motivo?: string; titulo: string; pista?: string }) {
  return (
    <label title={apagada ? motivo : undefined} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, padding: "6px 0", cursor: apagada ? "not-allowed" : "pointer", opacity: apagada ? 0.5 : 1 }}>
      <input type="checkbox" checked={marcada} disabled={apagada} onChange={(e) => alCambiar(e.target.checked)} style={{ width: 18, height: 18, margin: "1px 0 0", flex: "none", accentColor: C.naranja }} />
      <span>
        {titulo}
        {(apagada && motivo ? motivo : pista) && <span style={{ ...S.pista, display: "block" }}>{apagada && motivo ? motivo : pista}</span>}
      </span>
    </label>
  )
}

type Falla = { es: string; en: string }
const RED: Falla = { es: "No hay conexión con HETNA. Revisa tu internet e intenta otra vez.", en: "Could not reach HETNA. Check your internet connection and try again." }
const aFalla = (e: any): Falla => (e?.es ? { es: e.es, en: e.en || e.es } : RED)

const VACIO = { titulo: "", privacidad: "", comentarios: false, duos: false, pegar: false, comercial: false, tu_marca: false, contenido_de_marca: false, ia: false }

export type PropsTikTok = {
  /** Ruta del API: /vendor/hetna-tiktok o /admin/hetna-social/tiktok/directo */
  ruta: string
  cabeceras?: () => Record<string, string>
  idioma?: Idioma
  /** Cuenta de HETNA: enseña los videos del Social Hub. La conexión buena se maneja en su tarjeta. */
  hetna?: boolean
  /** Cuenta de prueba de HETNA. La de un taller de demostración la avisa el servidor. */
  sandbox?: boolean
  /** Lo que haya pasado al regresar de TikTok */
  regreso?: { ok: boolean; es: string; en: string } | null
}

export function TikTokCompositor({ ruta, cabeceras, idioma = "es", hetna = false, sandbox: pruebaHetna = false, regreso = null }: PropsTikTok) {
  const [lang, setLang] = useState<Idioma>(idioma)
  useEffect(() => setLang(idioma), [idioma])
  const t = TX[lang]
  const [d, setD] = useState<any>(null)
  const [error, setError] = useState<Falla | null>(null)
  const [celular, setCelular] = useState<{ url: string; copiada: boolean } | null>(null)
  const sandbox = pruebaHetna || !!d?.sandbox
  const [ligaCopiada, setLigaCopiada] = useState(false)
  const [aviso, setAviso] = useState<Falla | null>(null)
  const [cre, setCre] = useState<any>(null)
  const [video, setVideo] = useState<any>(null)
  const [f, setF] = useState(VACIO)
  const [derechos, setDerechos] = useState(false)
  const [avance, setAvance] = useState<number | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [resultado, setResultado] = useState<{ tipo: "ok" | "error"; m: Falla } | null>(null)
  const enviando = useRef(false)
  const pon = (x: Partial<typeof VACIO>) => setF((a) => ({ ...a, ...x }))

  const liga = useCallback((q = "") => `${ruta}?${pruebaHetna ? "sandbox=1&" : ""}${q}`.replace(/[?&]$/, ""), [ruta, pruebaHetna])
  const leer = async (r: Response) => {
    const x = await r.json().catch(() => ({}))
    if (!r.ok) throw { es: x.message || `Error ${r.status}`, en: x.message_en || x.message || `Error ${r.status}`, estado: r.status, recibidos: x.recibidos }
    return x
  }
  const pedir = async (cuerpo?: any) =>
    leer(await fetch(liga(), { method: cuerpo ? "POST" : "GET", credentials: "include", headers: { ...(cabeceras?.() || {}), ...(cuerpo ? { "Content-Type": "application/json" } : {}) }, body: cuerpo ? JSON.stringify(cuerpo) : undefined }))

  const cargar = async () => {
    try {
      setD(await pedir())
    } catch (e) {
      setError(aFalla(e))
    }
  }
  useEffect(() => { void cargar() }, [liga])

  // Lo que permite la cuenta se pregunta al abrir y otra vez con cada video
  const preguntar = async () => {
    setCre(null)
    try {
      setCre(await pedir({ accion: "creador" }))
    } catch (e) {
      const m = aFalla(e)
      setCre({ puede: false, message: m.es, message_en: m.en })
    }
  }
  const conectado = !!d?.conectado
  useEffect(() => { if (conectado) void preguntar() }, [conectado, video?.id])

  // Mientras se acepta en el celular, se pregunta cada 4 s (la liga dura 15 minutos)
  useEffect(() => {
    if (!celular || conectado) return
    const r = setInterval(() => { pedir().then(setD).catch(() => {}) }, 4000)
    const fin = setTimeout(() => setCelular(null), 15 * 60_000)
    return () => { clearInterval(r); clearTimeout(fin) }
  }, [celular?.url, conectado, liga])
  useEffect(() => { if (conectado) setCelular(null) }, [conectado])

  const enProceso = (d?.publicaciones || []).some((p: any) => p.estado === "enviando" || p.estado === "procesando")
  useEffect(() => {
    if (!enProceso) return
    const r = setInterval(() => { pedir().then(setD).catch(() => {}) }, 6000)
    return () => clearInterval(r)
  }, [enProceso, liga])

  const conCuidado = async (hacer: () => Promise<void>) => {
    if (enviando.current) return
    enviando.current = true
    setOcupado(true)
    setError(null)
    try {
      await hacer()
    } catch (e) {
      setError(aFalla(e))
    } finally {
      enviando.current = false
      setOcupado(false)
    }
  }

  const conectar = () => conCuidado(async () => {
    const { url } = await pedir({ accion: "conectar" })
    if (hetna) {
      window.open(url, "_blank", "noopener")
      setAviso({ es: TX.es.pestana, en: TX.en.pestana })
    } else window.location.href = url
  })
  const conectarCelular = () => conCuidado(async () => {
    const { url } = await pedir({ accion: "conectar_celular" })
    setCelular({ url, copiada: false })
  })
  const desconectar = () => conCuidado(async () => {
    if (!window.confirm(t.confirmarDesconectar)) return
    await pedir({ accion: "desconectar" })
    setVideo(null)
    setF(VACIO)
    setCre(null)
    await cargar()
  })

  const elegido = (v: any) => {
    setVideo(v)
    setF(VACIO)
    setResultado(null)
  }
  // El video sube en partes de 8 MB; si se corta la red reintenta y sigue donde iba
  const subir = (a: File) => conCuidado(async () => {
    setAvance(0)
    try {
      const s = await pedir({ accion: "subir", nombre: a.name, bytes: a.size, derechos })
      let hecho = 0
      let fallos = 0
      while (hecho < a.size) {
        try {
          const x = await leer(await fetch(liga(`id=${s.id}&desde=${hecho}`), { method: "PUT", credentials: "include", headers: { ...(cabeceras?.() || {}), "Content-Type": "application/octet-stream" }, body: a.slice(hecho, Math.min(a.size, hecho + s.parte_bytes)) }))
          hecho = Number(x.recibidos)
          fallos = 0
        } catch (e: any) {
          if (e?.estado === 409 && Number.isFinite(Number(e.recibidos)) && ++fallos <= 5) hecho = Number(e.recibidos)
          else if ((e?.estado && e.estado < 500) || ++fallos > 5) {
            void pedir({ accion: "subida_cancelar", id: s.id }).catch(() => {})
            throw e
          } else await new Promise((ok) => setTimeout(ok, 1000 * 2 ** fallos))
        }
        setAvance(Math.floor((hecho / a.size) * 100))
      }
      elegido(await pedir({ accion: "subida_lista", id: s.id }))
      void cargar()
    } finally {
      setAvance(null)
    }
  })
  const delHub = (url: string) => conCuidado(async () => {
    const v = (d.videos || []).find((x: any) => x.url === url)
    elegido(await pedir({ accion: "preparar", url, titulo: v?.titulo || "" }))
  })

  const enviar = (modo: "publicar" | "borrador") => conCuidado(async () => {
    const r = await pedir(modo === "publicar" ? { accion: "publicar", id: video.id, ...f, acepta: true } : { accion: "borrador", id: video.id })
    const p = r.publicacion
    if (r.ya) setResultado({ tipo: "ok", m: { es: TX.es.ya, en: TX.en.ya } })
    else if (p.estado === "error" || p.estado === "dudoso") setResultado({ tipo: "error", m: p.motivo })
    else setResultado({ tipo: "ok", m: modo === "publicar" ? { es: TX.es.enviado, en: TX.en.enviado } : { es: TX.es.enviadoBorrador, en: TX.en.enviadoBorrador } })
    setVideo((v: any) => ({ ...v, estado: p.estado }))
    await cargar()
  })

  const Idiomas = (
    <div role="group" aria-label="Idioma / Language" style={{ display: "flex", border: `1px solid ${C.borde}`, borderRadius: 8, overflow: "hidden", flex: "none" }}>
      {(["es", "en"] as const).map((l) => (
        <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)} style={{ border: 0, padding: "7px 12px", fontSize: 13, fontWeight: 700, cursor: "pointer", background: lang === l ? "#142033" : C.fondo, color: lang === l ? "#fff" : C.texto }}>{l.toUpperCase()}</button>
      ))}
    </div>
  )
  const Encabezado = (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", marginBottom: 14 }}>
      <div>
        <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0, display: "flex", gap: 8, alignItems: "center" }}>
          {t.titulo}
          {sandbox && <span style={{ background: "#5B21B6", color: "#fff", fontSize: 12, fontWeight: 700, borderRadius: 999, padding: "3px 10px" }}>Sandbox</span>}
        </h1>
        <p style={{ ...S.pista, fontSize: 14 }}>{hetna ? t.introHetna : t.intro}</p>
      </div>
      {Idiomas}
    </div>
  )

  const c = cre?.creador
  const auditada = !!(cre ?? d)?.auditada
  // Sólo llega con la auditoría aprobada y sólo a talleres (packages/api/src/lib/tiktok-perfil.ts)
  const perfil = d?.perfil
  const sinPerfil = !!perfil?.faltan.length
  const conLiga = perfil ? `${f.titulo.trimEnd()}${f.titulo.trim() ? "\n" : ""}${perfil.ligas.texto}` : ""
  const largo = !!(video && c?.max_segundos && video.duracion > c.max_segundos)
  const enviado = !!video && !["lista", "error"].includes(video.estado)
  const faltan = [
    !video && t.faltaVideo,
    largo && t.faltaDuracion,
    !f.privacidad && t.faltaQuien,
    f.comercial && !f.tu_marca && !f.contenido_de_marca && t.faltaTipo,
  ].filter(Boolean) as string[]
  const listo = !!cre?.puede && faltan.length === 0 && !ocupado
  const enlace = (href: string, texto: string) => <a href={href} target="_blank" rel="noreferrer" style={{ color: C.naranja, textDecoration: "underline", fontWeight: 600 }}>{texto}</a>
  const colorEstado = (e: string) => (e === "publicada" || e === "bandeja" ? "#1E7B3A" : e === "error" || e === "dudoso" ? "#B3261E" : C.tenue)

  return (
    <div style={{ color: C.texto }}>
      {Encabezado}
      {regreso && <Aviso tipo={regreso.ok ? "ok" : "error"}>{regreso[lang]}</Aviso>}
      {error && <Aviso tipo="error">{error[lang]}</Aviso>}
      {!d && !error && <p style={S.pista}>{t.cargando}</p>}
      {d && !d.disponible && <div style={S.card}>{t.noDisponible}</div>}

      {d?.disponible && sinPerfil && (
        <div style={S.card}>
          <h2 style={S.h2}>{t.perfilFalta}</h2>
          <p style={{ ...S.pista, marginBottom: 12 }}>{t.perfilMotivo} {perfil.faltan.map((x: Falla) => x[lang]).join(", ")}.</p>
          <a href="/seller/perfil-taller" style={{ ...S.btn, display: "inline-block", textDecoration: "none" }}>{t.perfilIr}</a>
        </div>
      )}

      {d?.disponible && !conectado && !sinPerfil && (
        <div style={S.card}>
          <h2 style={S.h2}>{t.conectaPrimero}</h2>
          <p style={{ ...S.pista, marginBottom: 12 }}>{t.conectaTexto}</p>
          {aviso && <Aviso tipo="info">{aviso[lang]}</Aviso>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {(!hetna || sandbox) && <button type="button" style={S.btn} disabled={ocupado} onClick={() => void conectar()}>{sandbox ? t.conectarSandbox : t.conectar}</button>}
            {/* Sólo talleres de demostración: el servidor lo rechaza para cualquier otro */}
            {!hetna && sandbox && <button type="button" style={S.btn2} disabled={ocupado} onClick={() => void conectarCelular()}>{t.conectarCelular}</button>}
            {hetna && <button type="button" style={S.btn2} onClick={() => void cargar()}>{t.actualizar}</button>}
          </div>
          {celular && (
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "center", borderTop: `1px solid ${C.borde}`, marginTop: 14, paddingTop: 14 }}>
              <div style={{ background: "#fff", padding: 4, borderRadius: 8, lineHeight: 0 }} dangerouslySetInnerHTML={{ __html: svgQR(celular.url, 240) }} />
              <div style={{ flex: "1 1 220px" }}>
                <p style={{ ...S.pista, marginBottom: 10 }}>{t.celularTexto}</p>
                <button type="button" style={S.btn2} onClick={() => { void navigator.clipboard?.writeText(celular.url).then(() => setCelular({ ...celular, copiada: true })) }}>{celular.copiada ? t.copiada : t.copiar}</button>
                <p role="status" style={{ ...S.pista, marginTop: 10, fontWeight: 600 }}>{t.esperando}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {conectado && (
        <>
          <div style={{ ...S.card, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 160 }}>
              <span style={S.pista}>{t.conectada}</span>
              <div style={{ fontWeight: 700 }}>{d.usuario || c?.apodo || "TikTok"}</div>
            </div>
            {(!hetna || sandbox) && <button type="button" style={S.btn2} disabled={ocupado} onClick={() => void desconectar()}>{t.desconectar}</button>}
          </div>

          {!auditada && <Aviso tipo="info">{t.sinAuditar}</Aviso>}

          <div style={S.card}>
            <h2 style={S.h2}>{t.nuevo}</h2>
            {!cre && <p style={S.pista}>{t.preguntando}</p>}
            {cre && !cre.puede && (
              <Aviso tipo="error">
                <b>{t.noPuede}.</b> {lang === "en" ? cre.message_en : cre.message}
                <div style={{ marginTop: 8 }}><button type="button" style={S.btn2} onClick={() => void preguntar()}>{t.reintentar}</button></div>
              </Aviso>
            )}
            {c && (
              <div style={{ display: "flex", gap: 12, alignItems: "center", background: C.suave, borderRadius: 10, padding: 12, marginBottom: 12 }}>
                {c.avatar ? <img src={c.avatar} alt="" width={44} height={44} referrerPolicy="no-referrer" style={{ borderRadius: "50%", flex: "none", objectFit: "cover" }} /> : <span aria-hidden style={{ width: 44, height: 44, borderRadius: "50%", background: "#142033", color: "#fff", display: "grid", placeItems: "center", fontWeight: 700, flex: "none" }}>{(c.apodo || "T").slice(0, 1).toUpperCase()}</span>}
                <div style={{ minWidth: 0 }}>
                  <span style={S.pista}>{t.publicarEn}</span>
                  <div style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{c.apodo}{c.usuario && <span style={{ color: C.tenue, fontWeight: 400 }}> @{c.usuario}</span>}</div>
                </div>
              </div>
            )}
            {c && !auditada && c.privacidades.includes("PUBLIC_TO_EVERYONE") && <Aviso tipo="info">{t.publica}</Aviso>}

            {/* Video */}
            {!video && cre?.puede && !sinPerfil && (
              <>
                <span style={{ ...S.etiqueta, marginTop: 4 }}>{t.video}</span>
                {avance == null ? (
                  <>
                    <Casilla marcada={derechos} alCambiar={setDerechos} titulo={t.derechos} />
                    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
                      <label style={{ ...S.btn, opacity: derechos && !ocupado ? 1 : 0.5, cursor: derechos && !ocupado ? "pointer" : "not-allowed" }}>
                        {t.elegir}
                        <input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" disabled={!derechos || ocupado} style={{ position: "absolute", width: 1, height: 1, opacity: 0 }} onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ""; if (a) void subir(a) }} />
                      </label>
                      <span style={{ ...S.pista, margin: 0 }}>{t.formato(d.max_mb)}</span>
                    </div>
                    {hetna && d.videos?.length > 0 && (
                      <>
                        <label style={S.etiqueta} htmlFor="tt-hub">{t.delHub}</label>
                        <select id="tt-hub" style={S.campo} value="" disabled={ocupado} onChange={(e) => e.target.value && void delHub(e.target.value)}>
                          <option value="">{t.eligeUno}</option>
                          {d.videos.map((v: any) => <option key={v.url} value={v.url}>{v.titulo}</option>)}
                        </select>
                      </>
                    )}
                  </>
                ) : (
                  <div>
                    <div style={{ height: 8, borderRadius: 8, background: C.suave, overflow: "hidden" }}><div style={{ width: `${avance}%`, height: "100%", background: C.naranja, transition: "width .3s" }} /></div>
                    <p style={S.pista}>{avance < 100 ? `${t.subiendo} ${avance}%` : t.revisandoVideo}</p>
                  </div>
                )}
              </>
            )}

            {video && c && (
              <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
                <div style={{ flex: "0 1 240px", minWidth: 200, margin: "0 auto" }}>
                  {video.video && <video src={video.video} controls playsInline preload="metadata" style={{ width: "100%", maxHeight: 420, borderRadius: 10, background: "#000", display: "block" }} />}
                  <p style={S.pista}>{t.dura(Math.ceil(video.duracion))}</p>
                  {!enviado && <button type="button" style={{ ...S.btn2, marginTop: 6 }} disabled={ocupado} onClick={() => setVideo(null)}>{t.cambiar}</button>}
                </div>
                <div style={{ flex: "1 1 320px", minWidth: 0 }}>
                  {resultado && <Aviso tipo={resultado.tipo}>{resultado.m[lang]}</Aviso>}
                  {enviado ? (
                    <button type="button" style={S.btn} onClick={() => { setVideo(null); setResultado(null); setF(VACIO) }}>{t.otro}</button>
                  ) : (
                    <>
                      {largo && <Aviso tipo="error">{t.largo(Math.ceil(video.duracion), c.max_segundos)}</Aviso>}
                      {video.con_logo && <Aviso tipo="info">{t.logo}</Aviso>}
                      {video.enviado_antes && <Aviso tipo="info">{t.enviadoAntes}</Aviso>}

                      <label style={{ ...S.etiqueta, marginTop: 0 }} htmlFor="tt-texto">{t.texto}</label>
                      <textarea id="tt-texto" style={{ ...S.campo, minHeight: 92, resize: "vertical" }} maxLength={MAX_TITULO} value={f.titulo} onChange={(e) => pon({ titulo: e.target.value })} />
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
                        <p style={S.pista}>{t.textoPista}</p>
                        <span style={{ ...S.pista, whiteSpace: "nowrap" }}>{f.titulo.length} / {MAX_TITULO}</span>
                      </div>

                      {perfil && (
                        <div style={{ marginTop: 8 }}>
                          <button type="button" style={S.btn2} disabled={f.titulo.includes(perfil.ligas.texto) || conLiga.length > MAX_TITULO} onClick={() => pon({ titulo: conLiga })}>{t.ligaAgregar}</button>
                          <p style={S.pista}>{t.ligaPista}</p>
                        </div>
                      )}

                      <label style={S.etiqueta} htmlFor="tt-quien">{t.quien}</label>
                      <select id="tt-quien" style={S.campo} value={f.privacidad} onChange={(e) => pon({ privacidad: e.target.value })}>
                        <option value="" disabled>{t.eligeQuien}</option>
                        {c.privacidades.map((p: string) => {
                          const marca = p === "SELF_ONLY" && f.comercial && f.contenido_de_marca
                          const espera = !auditada && p !== "SELF_ONLY"
                          return <option key={p} value={p} disabled={marca || espera} title={marca ? t.marcaPrivada : undefined}>{(t as any)[p] || p}{marca ? ` — ${t.marcaPrivada}` : espera ? ` — ${t.trasAprobar}` : ""}</option>
                        })}
                      </select>

                      <span style={S.etiqueta}>{t.permitir}</span>
                      <div style={{ display: "flex", flexWrap: "wrap", columnGap: 22 }}>
                        <Casilla marcada={f.comentarios} alCambiar={(v) => pon({ comentarios: v })} apagada={c.sin_comentarios} motivo={t.apagado} titulo={t.comentar} />
                        <Casilla marcada={f.duos} alCambiar={(v) => pon({ duos: v })} apagada={c.sin_duos} motivo={t.apagado} titulo={t.duo} />
                        <Casilla marcada={f.pegar} alCambiar={(v) => pon({ pegar: v })} apagada={c.sin_pegar} motivo={t.apagado} titulo={t.pegar} />
                      </div>

                      <div style={{ borderTop: `1px solid ${C.borde}`, marginTop: 14, paddingTop: 12 }}>
                        <div style={{ display: "flex", gap: 12, justifyContent: "space-between", alignItems: "flex-start" }}>
                          <span id="tt-comercial" style={{ fontSize: 14, fontWeight: 600 }}>{t.comercial}<span style={{ ...S.pista, display: "block", fontWeight: 400 }}>{t.comercialPista}</span></span>
                          <button type="button" role="switch" aria-checked={f.comercial} aria-labelledby="tt-comercial" onClick={() => pon({ comercial: !f.comercial, tu_marca: false, contenido_de_marca: false })} style={{ flex: "none", width: 46, height: 26, borderRadius: 26, border: 0, padding: 3, cursor: "pointer", background: f.comercial ? C.naranja : "#A8A49A", display: "flex", justifyContent: f.comercial ? "flex-end" : "flex-start" }}>
                            <span style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff" }} />
                          </button>
                        </div>
                        {f.comercial && (
                          <div style={{ background: C.suave, borderRadius: 10, padding: "8px 12px", marginTop: 10 }}>
                            <Casilla marcada={f.tu_marca} alCambiar={(v) => pon({ tu_marca: v })} titulo={t.tuMarca} pista={t.tuMarcaPista} />
                            <Casilla marcada={f.contenido_de_marca} alCambiar={(v) => pon({ contenido_de_marca: v })} apagada={f.privacidad === "SELF_ONLY"} motivo={t.marcaPrivada} titulo={t.deMarca} pista={t.deMarcaPista} />
                            <p style={{ ...S.pista, margin: "6px 0 4px", color: f.tu_marca || f.contenido_de_marca ? C.texto : "#B3261E", fontWeight: 600 }}>
                              {f.contenido_de_marca ? t.etiquetaPagada : f.tu_marca ? t.etiquetaPromo : t.faltaComercial}
                            </p>
                          </div>
                        )}
                      </div>

                      <div style={{ borderTop: `1px solid ${C.borde}`, marginTop: 12, paddingTop: 8 }}>
                        <Casilla marcada={f.ia} alCambiar={(v) => pon({ ia: v })} titulo={t.ia} pista={t.iaPista} />
                      </div>

                      <p style={{ fontSize: 13, lineHeight: 1.5, margin: "14px 0 10px" }}>
                        {t.alPublicar} {f.comercial && f.contenido_de_marca && <>{enlace(LIGA_MARCA, t.politicaMarca)} {t.yLa} </>}{enlace(LIGA_MUSICA, t.musica)}
                        {t.deTikTok && ` ${t.deTikTok}`}.
                      </p>
                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <span title={f.comercial && !f.tu_marca && !f.contenido_de_marca ? t.faltaComercial : undefined}>
                          <button type="button" style={{ ...S.btn, opacity: listo ? 1 : 0.45, cursor: listo ? "pointer" : "not-allowed" }} disabled={!listo} onClick={() => void enviar("publicar")}>{ocupado ? t.publicando : t.publicar}</button>
                        </span>
                        <button type="button" style={S.btn2} disabled={ocupado} onClick={() => void enviar("borrador")}>{t.borrador}</button>
                      </div>
                      {faltan.length > 0 && <p style={{ ...S.pista, marginTop: 8 }}>{t.falta} {faltan.join(", ")}.</p>}
                      <p style={{ ...S.pista, marginTop: 8 }}>{t.borradorPista}</p>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {conectado && perfil && !sinPerfil && (
        <div style={S.card}>
          <h2 style={S.h2}>{t.bioTitulo}</h2>
          <p style={{ ...S.pista, marginBottom: 10 }}>{t.bioTexto}</p>
          <button type="button" style={S.btn2} onClick={() => { void navigator.clipboard?.writeText(perfil.ligas.perfil).then(() => setLigaCopiada(true)) }}>{ligaCopiada ? t.copiada : t.bioCopiar}</button>
          <p style={{ ...S.pista, marginTop: 10, fontWeight: 600 }}>{t.visitas(perfil.visitas, perfil.dias)}</p>
        </div>
      )}

      {d?.visitas_talleres?.length > 0 && (
        <div style={S.card}>
          <h2 style={S.h2}>{t.visitasTalleres}</h2>
          {d.visitas_talleres.map((x: any) => (
            <div key={x.handle} style={{ display: "flex", justifyContent: "space-between", gap: 12, borderTop: `1px solid ${C.borde}`, padding: "8px 0", fontSize: 14 }}>
              <span style={{ overflowWrap: "anywhere" }}>{x.nombre}</span>
              <b>{x.n}</b>
            </div>
          ))}
        </div>
      )}

      {d?.disponible && (conectado || d.publicaciones.length > 0) && (
        <div style={S.card}>
          <h2 style={S.h2}>{t.lista}</h2>
          {!d.publicaciones.length && <p style={S.pista}>{t.vacia}</p>}
          {d.publicaciones.map((p: any) => (
            <div key={p.id} style={{ borderTop: `1px solid ${C.borde}`, padding: "10px 0", display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
              <div style={{ flex: "1 1 200px", minWidth: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 600, overflowWrap: "anywhere" }}>{(p.titulo || p.nombre || "").slice(0, 90)}</div>
                <div style={S.pista}>
                  {new Date(p.fecha).toLocaleString(lang === "en" ? "en-US" : "es-MX", { dateStyle: "medium", timeStyle: "short" })}
                  {p.modo && ` · ${p.modo === "directo" ? t.directo : t.comoBorrador}`}
                  {p.privacidad && ` · ${(t as any)[p.privacidad] || p.privacidad}`}
                </div>
                {p.motivo && <div style={{ ...S.pista, color: "#B3261E" }}>{p.motivo[lang]}</div>}
              </div>
              <span style={{ fontSize: 13, fontWeight: 700, color: colorEstado(p.estado) }}>{t.estados[p.estado] || p.estado}</span>
              {["lista", "error"].includes(p.estado) && p.video && conectado && video?.id !== p.id && <button type="button" style={S.btn2} disabled={ocupado} onClick={() => elegido(p)}>{t.usar}</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
