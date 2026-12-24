// @ts-nocheck
// Panel del taller > Publicar producto: por pasos y con ayuda, como Mercado
// Libre. Fotos → título → categoría → precio y existencias → envío →
// descripción → revisar y publicar. Todo se publica de una vez con
// POST /vendor/hetna-publicar (packages/api/src/lib/publicar-rapido.ts): el
// producto, la oferta con su precio y existencias, y los envíos del taller.
//
// Lo que va escribiendo se guarda en este navegador (localStorage), para que
// no pierda nada si cierra la pestaña a la mitad.
import { T, traducir } from "../../lib/idioma"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"
import { EditorPersonalizacion, PERSONALIZACION_VACIA, aServidor, faltaEnPersonalizacion } from "../../lib/editor-personalizacion"

const Icono = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M12 5v14M5 12h14" />
    <rect x="3" y="3" width="18" height="18" rx="3" />
  </svg>
)

export const config: RouteConfig = {
  label: "Publicar producto",
  // Nombre traducido con src/i18n/{es,en}.json (llave = texto en español)
  translationNs: "translation",
  icon: Icono,
}

const BORRADOR = "hetna-publicar-borrador"
const MAX_FOTOS = 8
const MAX_MB = 8

const VACIO = {
  fotos: [], // { url, blanco: true | false | null }
  titulo: "",
  categoria_id: "",
  precio: "",
  existencias: "1",
  condicion: "nuevo",
  sku: "",
  peso_kg: "",
  largo_cm: "",
  ancho_cm: "",
  alto_cm: "",
  descripcion: "",
  // Fresas y brocas: varias medidas, cada una con su precio y piezas. Con ellas la
  // tienda hace sola el dibujo con medidas (packages/api/src/lib/dibujos-fresas-auto.ts)
  es_broca: false,
  medidas: [],
  // Producto personalizable (lib/editor-personalizacion): lo que se le pide al cliente
  personalizacion: PERSONALIZACION_VACIA,
}

const TIPOS_BROCA = [
  ["plana", "Plana (end mill)"],
  ["bola", "Punta bola (ball nose)"],
  ["conica_bola", "Cónica punta bola"],
  ["v", "En V"],
  ["media_cana", "Media caña"],
  ["redondeo", "Redondeo"],
  ["recta_madera", "Recta para madera"],
  ["espiral", "Espiral 1 filo"],
  ["desbaste", "Desbaste"],
  ["piedra", "Para piedra"],
  ["diamante", "Punta de diamante"],
]
const CON_ANGULO = ["v", "diamante", "conica_bola"]
const CON_RADIO = ["bola", "conica_bola"]
const MEDIDA_VACIA = { tipo: "plana", zanco: "", diametro: "", radio: "", corte: "", total: "", filos: "2", angulo: "", precio: "", existencias: "1" }

/** Qué le falta a una medida para publicarse con dibujo ("" = completa). */
const faltaEnMedida = (m) => {
  if (!(Number(m.precio) > 0)) return "el precio"
  if (!(Number(m.zanco) > 0) || !(Number(m.corte) > 0) || !(Number(m.total) > 0)) return "zanco, largo de corte y largo total"
  if (Number(m.corte) >= Number(m.total)) return "un largo de corte menor que el total"
  if (CON_ANGULO.includes(m.tipo) && m.tipo !== "conica_bola" && !(Number(m.angulo) > 0)) return "el ángulo"
  if (CON_RADIO.includes(m.tipo) && !(Number(m.radio) > 0)) return "el radio de la punta"
  if (!CON_RADIO.includes(m.tipo) && !["v", "diamante"].includes(m.tipo) && !(Number(m.diametro) > 0)) return "el diámetro de corte"
  return ""
}

// Paquetes comunes, para no tener que medir
const PAQUETES = [
  { nombre: "Sobre", nota: "papeles, calcomanías, piezas planas", peso_kg: "0.5", largo_cm: "30", ancho_cm: "25", alto_cm: "3" },
  { nombre: "Caja chica", nota: "fresas, refacciones chicas", peso_kg: "1", largo_cm: "20", ancho_cm: "15", alto_cm: "10" },
  { nombre: "Caja mediana", nota: "como de zapatos", peso_kg: "3", largo_cm: "40", ancho_cm: "30", alto_cm: "20" },
  { nombre: "Caja grande", nota: "spindles, motores, láminas chicas", peso_kg: "10", largo_cm: "60", ancho_cm: "40", alto_cm: "40" },
]

const PLANTILLA = `Material: 
Medidas: 
Qué incluye:
- 
- 
Para qué sirve: `

const PASOS = ["Fotos", "Título", "Categoría", "Precio", "Envío", "Descripción", "Personalizar", "Publicar"]

const S = {
  page: { maxWidth: 760, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit", color: "#142033" },
  h1: { fontSize: 22, fontWeight: 700, margin: 0 },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 18px" },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 14, padding: 22 },
  h2: { fontSize: 18, fontWeight: 700, margin: "0 0 4px" },
  ayuda: { color: "#6B675C", fontSize: 13, margin: "0 0 16px", lineHeight: 1.5 },
  label: { display: "block", fontSize: 13, fontWeight: 600, marginBottom: 6 },
  input: { width: "100%", height: 42, border: "1px solid #D9D5C9", borderRadius: 10, padding: "0 12px", fontSize: 15, boxSizing: "border-box", background: "#fff" },
  area: { width: "100%", minHeight: 180, border: "1px solid #D9D5C9", borderRadius: 10, padding: 12, fontSize: 14, boxSizing: "border-box", fontFamily: "inherit", lineHeight: 1.5 },
  btn: { background: "#C2560A", color: "#fff", border: 0, borderRadius: 10, padding: "12px 22px", fontWeight: 700, fontSize: 15, cursor: "pointer" },
  btn2: { background: "#fff", color: "#142033", border: "1px solid #D9D5C9", borderRadius: 10, padding: "11px 18px", fontWeight: 600, fontSize: 14, cursor: "pointer" },
  error: { background: "#FDECEA", color: "#9B3225", borderRadius: 10, padding: "10px 12px", fontSize: 13, marginTop: 12, lineHeight: 1.5 },
  ok: { background: "#E6F4EC", color: "#14683F", borderRadius: 10, padding: "10px 12px", fontSize: 13, lineHeight: 1.5 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 12 },
}

const opcion = (activa) => ({
  border: "1.5px solid " + (activa ? "#C2560A" : "#E7E4DC"),
  background: activa ? "#FFF4EC" : "#fff",
  borderRadius: 12,
  padding: "12px 14px",
  textAlign: "left",
  cursor: "pointer",
  fontSize: 14,
  color: "#142033",
})

const normalizar = (s) =>
  String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ")

const pesos = (n) => `$${Number(n || 0).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

const leerBorrador = () => {
  try {
    const b = JSON.parse(localStorage.getItem(BORRADOR) || "null")
    return b && typeof b === "object" ? { ...VACIO, ...b } : VACIO
  } catch {
    return VACIO
  }
}
const guardarBorrador = (d) => {
  try {
    localStorage.setItem(BORRADOR, JSON.stringify(d))
  } catch {
    // sin espacio o bloqueado: no pasa nada
  }
}
const borrarBorrador = () => {
  try {
    localStorage.removeItem(BORRADOR)
  } catch {
    // nada
  }
}

const subirFoto = async (archivo) => {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) throw new Error(`"${archivo.name}": usa fotos JPG, PNG o WEBP.`)
  if (archivo.size > MAX_MB * 1024 * 1024) throw new Error(`"${archivo.name}" pesa más de ${MAX_MB} MB.`)
  const fd = new FormData()
  fd.append("files", archivo)
  const r = await fetch("/vendor/uploads", { method: "POST", credentials: "include", body: fd })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.files?.[0]?.url) throw new Error(d.message || `No se pudo subir "${archivo.name}".`)
  return d.files[0].url
}

const revisarFondo = async (url) => {
  try {
    const r = await fetch("/vendor/hetna-publicar/revisar-foto", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    })
    const d = await r.json()
    return d.blanco ?? null
  } catch {
    return null
  }
}

// ¿Qué le falta a cada paso? (texto para el taller, o "" si está bien)
const faltaEn = (paso, d, fondoBlanco) => {
  if (paso === 0) {
    if (!d.fotos.length) return "Sube al menos una foto."
    if (d.fotos.some((f) => f.subiendo)) return "Espera a que terminen de subir las fotos."
    if (fondoBlanco && d.fotos.some((f) => f.blanco === false)) return "Hay fotos sin fondo blanco: cámbialas o quítalas."
  }
  if (paso === 1) {
    const t = d.titulo.trim()
    if (t.length < 8) return "Escribe un título más completo (mínimo 8 letras)."
    if (t.length > 120) return "El título es muy largo (máximo 120 letras)."
  }
  if (paso === 2 && !d.categoria_id) return "Elige una categoría."
  if (paso === 3 && d.es_broca) {
    if (!d.medidas.length) return "Agrega al menos una medida."
    for (const [i, m] of d.medidas.entries()) {
      if (m.sumada) continue
      const falta = faltaEnMedida(m)
      if (falta) return `Medida ${i + 1}: falta ${falta}.`
    }
    if (!d.medidas.some((m) => !m.sumada && Number(m.existencias) >= 1)) return "Pon piezas disponibles (al menos 1) en alguna medida."
  } else if (paso === 3) {
    if (!(Number(d.precio) > 0)) return "Escribe el precio en pesos."
    if (!(Number(d.existencias) >= 1)) return "Escribe cuántas piezas tienes (al menos 1)."
  }
  if (paso === 4) {
    if (!(Number(d.peso_kg) > 0)) return "Escribe el peso del paquete en kilos o elige un paquete."
    if (!(Number(d.largo_cm) > 0 && Number(d.ancho_cm) > 0 && Number(d.alto_cm) > 0)) return "Escribe las medidas del paquete en centímetros."
  }
  if (paso === 6) return faltaEnPersonalizacion(d.personalizacion)
  return ""
}

const PublicarPage = () => {
  const [d, setD] = useState(VACIO)
  const [paso, setPaso] = useState(0)
  const [categorias, setCategorias] = useState([])
  const [fondoBlanco, setFondoBlanco] = useState(false) // ¿bloquea?
  const [fondoRevisar, setFondoRevisar] = useState(true) // ¿se revisa para avisar?
  const [buscar, setBuscar] = useState("")
  const [error, setError] = useState("")
  const [publicando, setPublicando] = useState(false)
  const [listo, setListo] = useState(null) // { handle }
  // Tienda todavía sin aprobar (lib/alta-taller.ts): puede llenar el borrador,
  // pero se le avisa desde el principio que no podrá publicar todavía.
  const [avisoAlta, setAvisoAlta] = useState("")

  useEffect(() => {
    fetch("/vendor/hetna-alta", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((a) => setAvisoAlta(a && !a.puede_publicar && a.mensaje ? a.mensaje : ""))
      .catch(() => undefined)
  }, [])

  // Publicar desde WhatsApp (packages/api/src/lib/producto-whatsapp.ts)
  const [wa, setWa] = useState(null) // { verificado, numero_hetna, publicar_productos }
  useEffect(() => {
    fetch("/vendor/hetna-whatsapp", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then(setWa)
      .catch(() => undefined)
  }, [])

  useEffect(() => {
    setD(leerBorrador())
    fetch("/vendor/hetna-publicar", { credentials: "include" })
      .then((r) => r.json())
      .then((r) => {
        setCategorias(Array.isArray(r.categorias) ? r.categorias : [])
        setFondoBlanco(r.fondo_blanco === true)
        setFondoRevisar(r.fondo_revisar !== false)
      })
      .catch(() => setError("No se pudieron cargar las categorías. Recarga la página."))
  }, [])

  const cambiar = (cambios) =>
    setD((p) => {
      const n = { ...p, ...cambios }
      guardarBorrador({ ...n, fotos: n.fotos.filter((f) => !f.subiendo) })
      return n
    })

  // ---- ¿Esta broca ya está en la tienda? (medidas iguales a otro producto) ----
  const [iguales, setIguales] = useState([])
  const [sumando, setSumando] = useState("")
  const firmaMedidas = JSON.stringify(d.es_broca ? d.medidas.map((m) => (m.sumada ? {} : [m.tipo, m.zanco, m.diametro, m.radio, m.corte, m.total, m.filos, m.angulo])) : [])
  useEffect(() => {
    if (paso !== 3 || !d.es_broca) return setIguales([])
    const t = setTimeout(() => {
      fetch("/vendor/hetna-publicar/iguales", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ medidas: d.medidas.map((m) => (m.sumada ? {} : m)) }),
      })
        .then((r) => (r.ok ? r.json() : { iguales: [] }))
        .then((j) => setIguales(j.iguales || []))
        .catch(() => setIguales([]))
    }, 700)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, d.es_broca, firmaMedidas])

  const sumarme = async (c) => {
    const m = d.medidas[c.indice]
    if (!m || !(Number(m.precio) > 0)) return setError(`Medida ${c.indice + 1}: escribe tu precio para venderla.`)
    setSumando(c.variant_id)
    setError("")
    try {
      const r = await fetch("/vendor/hetna-publicar/sumarse", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lista: [{ variant_id: c.variant_id, precio: m.precio, existencias: m.existencias || "0" }] }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || "No se pudo agregar tu oferta.")
      const medidas = d.medidas.map((x, j2) => (j2 === c.indice ? { ...x, sumada: c.handle } : x))
      cambiar({ medidas })
      setIguales((l) => l.filter((x) => x.indice !== c.indice))
      // Si ya se sumó a todas, no hay nada más que publicar
      if (medidas.every((x) => x.sumada)) {
        borrarBorrador()
        setListo({ handle: c.handle })
      }
    } catch (e) {
      setError(e.message)
    } finally {
      setSumando("")
    }
  }

  // ---- Fotos ----
  const agregarFotos = async (lista) => {
    setError("")
    const archivos = Array.from(lista || []).slice(0, MAX_FOTOS - d.fotos.length)
    if (!archivos.length) return
    const temporales = archivos.map((a, i) => ({ url: URL.createObjectURL(a), subiendo: true, clave: `${Date.now()}-${i}` }))
    setD((p) => ({ ...p, fotos: [...p.fotos, ...temporales] }))
    for (let i = 0; i < archivos.length; i++) {
      const t = temporales[i]
      try {
        const url = await subirFoto(archivos[i])
        const blanco = fondoRevisar ? await revisarFondo(url) : true
        setD((p) => {
          const n = { ...p, fotos: p.fotos.map((f) => (f.clave === t.clave ? { url, blanco } : f)) }
          guardarBorrador({ ...n, fotos: n.fotos.filter((f) => !f.subiendo) })
          return n
        })
      } catch (e) {
        setError(e.message)
        setD((p) => ({ ...p, fotos: p.fotos.filter((f) => f.clave !== t.clave) }))
      }
    }
  }
  const quitarFoto = (i) => cambiar({ fotos: d.fotos.filter((_, j) => j !== i) })
  const hacerPrincipal = (i) => cambiar({ fotos: [d.fotos[i], ...d.fotos.filter((_, j) => j !== i)] })

  // ---- Categorías sugeridas con las palabras del título ----
  const sugeridas = useMemo(() => {
    const palabras = normalizar(d.titulo)
      .split(" ")
      .map((w) => w.replace(/(es|s)$/, ""))
      .filter((w) => w.length >= 4)
    if (!palabras.length) return []
    return categorias
      .map((c) => {
        const r = normalizar(c.ruta)
        const n = normalizar(c.nombre)
        let puntos = 0
        for (const w of palabras) {
          if (n.includes(w)) puntos += 3
          else if (r.includes(w)) puntos += 1
        }
        if (c.final) puntos += 0.5
        return { c, puntos }
      })
      .filter((x) => x.puntos >= 1)
      .sort((a, b) => b.puntos - a.puntos)
      .slice(0, 5)
      .map((x) => x.c)
  }, [d.titulo, categorias])

  const encontradas = useMemo(() => {
    const q = normalizar(buscar).trim()
    if (!q) return []
    const ws = q.split(" ").filter(Boolean)
    return categorias.filter((c) => ws.every((w) => normalizar(c.ruta).includes(w))).slice(0, 30)
  }, [buscar, categorias])

  const categoria = categorias.find((c) => c.id === d.categoria_id)

  const falta = faltaEn(paso, d, fondoBlanco)
  const siguiente = () => {
    if (falta) return setError(falta)
    setError("")
    setPaso((p) => Math.min(p + 1, PASOS.length - 1))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const atras = () => {
    setError("")
    setPaso((p) => Math.max(p - 1, 0))
  }

  const publicar = async () => {
    for (let i = 0; i < PASOS.length - 1; i++) {
      const f = faltaEn(i, d, fondoBlanco)
      if (f) {
        setPaso(i)
        setError(f)
        return
      }
    }
    setPublicando(true)
    setError("")
    try {
      const r = await fetch("/vendor/hetna-publicar", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: d.titulo,
          fotos: d.fotos.map((f) => f.url),
          categoria_id: d.categoria_id,
          precio: d.precio,
          existencias: d.existencias,
          condicion: d.condicion,
          sku: d.sku,
          peso_kg: d.peso_kg,
          largo_cm: d.largo_cm,
          ancho_cm: d.ancho_cm,
          alto_cm: d.alto_cm,
          descripcion: d.descripcion,
          ...(aServidor(d.personalizacion) ? { personalizacion: aServidor(d.personalizacion) } : {}),
          ...(aServidor(d.personalizacion) && !d.es_broca && Number(d.personalizacion.cargo) > 0 ? { cargo_personalizacion: d.personalizacion.cargo } : {}),
          ...(d.es_broca && d.medidas.length
            ? {
                medidas: d.medidas.filter((m) => !m.sumada).map((m) => ({
                  precio: m.precio,
                  existencias: m.existencias || "0",
                  medidas_fresa: { tipo: m.tipo, zanco: m.zanco, diametro: m.diametro, radio: m.radio, corte: m.corte, total: m.total, filos: m.filos, angulo: m.angulo },
                })),
              }
            : {}),
        }),
      })
      const j = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(j.message || "No se pudo publicar. Intenta de nuevo.")
      borrarBorrador()
      setListo({ handle: j.handle })
    } catch (e) {
      setError(e.message)
    } finally {
      setPublicando(false)
    }
  }

  const otro = () => {
    setD(VACIO)
    setPaso(0)
    setListo(null)
    setBuscar("")
  }

  // ---------------------------------------------------------------------------

  if (listo) {
    return (
      <div style={S.page}>
        <div style={{ ...S.card, textAlign: "center" }}>
          <p style={{ fontSize: 44, margin: 0 }}>🎉</p>
          <h1 style={{ ...S.h1, marginTop: 8 }}><T>¡Listo, tu producto ya está a la venta!</T></h1>
          <p style={{ ...S.sub, marginTop: 8 }}>
            <T>Ya aparece en la tienda. Cuando alguien lo compre te avisamos por correo y lo ves en Pedidos.</T>
          </p>
          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap", marginTop: 8 }}>
            <a href={`/mx/products/${listo.handle}`} target="_blank" rel="noreferrer" style={{ ...S.btn, textDecoration: "none" }}>
              <T>Ver en la tienda</T>
            </a>
            <button type="button" style={S.btn2} onClick={otro}>
              <T>Publicar otro producto</T>
            </button>
          </div>
        </div>
      </div>
    )
  }

  const porcentaje = Math.round(((paso + 1) / PASOS.length) * 100)

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Publicar producto</T></h1>
      <p style={S.sub}>
        <T>Paso</T> {paso + 1} <T>de</T> <T>{PASOS.length}</T>: <b>{PASOS[paso]}</b><T>. Lo que escribas se guarda solo en este navegador.</T>
      </p>
      {paso === 0 && (
        <p style={{ ...S.sub, marginTop: -10 }}>
          <T>¿Tienes muchos productos?</T> <Link to="/publicar-excel" style={{ color: "#C2560A", fontWeight: 700 }}><T>Súbelos de una vez con Excel</T></Link>.
        </p>
      )}
      {paso === 0 && !avisoAlta && wa?.publicar_productos && wa.numero_hetna && (
        <div data-testid="publicar-whatsapp" style={{ ...S.ok, display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginBottom: 16, padding: "12px 14px", fontSize: 14 }}>
          <span style={{ flex: "1 1 260px" }}>
            <b><T>Más fácil: publícalo por WhatsApp.</T></b> <T>Manda las fotos, dinos el precio y nosotros escribimos el título y la descripción. Tú das el visto bueno.</T>
          </span>
          {wa.verificado ? (
            <a href={`https://wa.me/${wa.numero_hetna}?text=Vender`} target="_blank" rel="noreferrer" style={{ ...S.btn, background: "#14683F", textDecoration: "none", fontSize: 14, padding: "10px 16px" }}>
              <T>Publicar por WhatsApp</T>
            </a>
          ) : (
            <Link to="/verificacion" style={{ ...S.btn2, textDecoration: "none" }}><T>Primero verifica tu WhatsApp</T></Link>
          )}
        </div>
      )}
      {avisoAlta && (
        <div role="status" style={{ background: "#FFF6DB", border: "1px solid #F0D58A", borderRadius: 12, padding: "12px 14px", marginBottom: 16, fontSize: 14, lineHeight: 1.5 }}>
          <b><T>Todavía no puedes publicar.</T></b> <T>{avisoAlta}</T> <T>Puedes ir llenando tu producto: se queda guardado en este navegador.</T>
        </div>
      )}

      <div style={{ height: 6, background: "#EFEBE3", borderRadius: 99, marginBottom: 18, overflow: "hidden" }}>
        <div style={{ width: `${porcentaje}%`, height: "100%", background: "#C2560A", transition: "width .2s" }} />
      </div>

      <div style={S.card}>
        {paso === 0 && (
          <>
            <h2 style={S.h2}><T>Fotos del producto</T></h2>
            <p style={S.ayuda}>
              <T>Hasta</T> {MAX_FOTOS} <T>fotos,</T> <b><T>con fondo blanco</T></b> <T>y bien iluminadas. La primera es la principal. Si tu foto no tiene
              fondo blanco, quítaselo gratis en</T><T>{" "}</T>
              <a href="https://www.remove.bg/es" target="_blank" rel="noreferrer">
                <T>remove.bg</T>
              </a><T>{" "}</T>
              <T>(Editar → Fondo → blanco).</T>
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(130px,1fr))", gap: 12 }}>
              {d.fotos.map((f, i) => (
                <div key={f.clave || f.url} style={{ border: "1px solid #E7E4DC", borderRadius: 12, overflow: "hidden", background: "#fff" }}>
                  <div style={{ aspectRatio: "1/1", background: `#F7F5F0 center/contain no-repeat url(${f.url})`, opacity: f.subiendo ? 0.5 : 1 }} />
                  <div style={{ padding: 8, fontSize: 12 }}>
                    {f.subiendo ? (
                      <span style={{ color: "#6B675C" }}><T>Subiendo…</T></span>
                    ) : f.blanco === false ? (
                      <span style={{ color: fondoBlanco ? "#9B3225" : "#9A6A06", fontWeight: 600 }} title={fondoBlanco ? "" : "Puedes publicarla, pero con fondo blanco se vende más"}>
                        <T>⚠ Sin fondo blanco</T><T>{fondoBlanco ? "" : " (recomendado)"}</T>
                      </span>
                    ) : i === 0 ? (
                      <span style={{ color: "#14683F", fontWeight: 600 }}><T>★ Principal</T></span>
                    ) : (
                      <button type="button" onClick={() => hacerPrincipal(i)} style={{ border: 0, background: "none", color: "#C2560A", cursor: "pointer", padding: 0, fontSize: 12, fontWeight: 600 }}>
                        <T>Hacer principal</T>
                      </button>
                    )}
                    {!f.subiendo && (
                      <button type="button" onClick={() => quitarFoto(i)} style={{ float: "right", border: 0, background: "none", color: "#6B675C", cursor: "pointer", padding: 0, fontSize: 12 }}>
                        <T>Quitar</T>
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {d.fotos.length < MAX_FOTOS && (
                <label style={{ border: "2px dashed #D9D5C9", borderRadius: 12, aspectRatio: "1/1", display: "grid", placeItems: "center", cursor: "pointer", color: "#6B675C", fontSize: 13, textAlign: "center", padding: 8 }}>
                  <span>
                    <span style={{ fontSize: 30, display: "block", lineHeight: 1 }}>＋</span>
                    <T>Agregar fotos</T>
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    style={{ display: "none" }}
                    onChange={(e) => {
                      const archivos = e.target.files
                      void agregarFotos(archivos).finally(() => {
                        e.target.value = ""
                      })
                    }}
                  />
                </label>
              )}
            </div>
          </>
        )}

        {paso === 1 && (
          <>
            <h2 style={S.h2}><T>¿Qué vendes?</T></h2>
            <p style={S.ayuda}>
              <T>Escribe como lo buscaría un cliente:</T> <b><T>qué es + marca o material + medida o modelo</T></b><T>. Ejemplo: "Fresa de
              compresión 1/4 2 filos para MDF y triplay".</T>
            </p>
            <label style={S.label}><T>Título</T></label>
            <input
              style={S.input}
              value={d.titulo}
              maxLength={120}
              placeholder={traducir("Ej. Spindle enfriado por aire 2.2 kW 220 V con variador")}
              onChange={(e) => cambiar({ titulo: e.target.value })}
              autoFocus
            />
            <p style={{ ...S.ayuda, margin: "6px 0 0", textAlign: "right" }}><T>{d.titulo.trim().length}</T> / 120</p>
          </>
        )}

        {paso === 2 && (
          <>
            <h2 style={S.h2}><T>Categoría</T></h2>
            <p style={S.ayuda}><T>Así te encuentran en la tienda y en los filtros.</T></p>
            {sugeridas.length > 0 && (
              <>
                <label style={S.label}><T>Te sugerimos</T></label>
                <div style={{ display: "grid", gap: 8, marginBottom: 16 }}>
                  {sugeridas.map((c) => (
                    <button key={c.id} type="button" style={opcion(d.categoria_id === c.id)} onClick={() => cambiar({ categoria_id: c.id })}>
                      <T>{c.ruta}</T>
                    </button>
                  ))}
                </div>
              </>
            )}
            <label style={S.label}><T>{sugeridas.length ? "¿No es ninguna? Búscala" : "Busca la categoría"}</T></label>
            <input style={S.input} value={buscar} placeholder={traducir("Ej. fresas, spindle, láser, madera…")} onChange={(e) => setBuscar(e.target.value)} />
            {buscar.trim() && (
              <div style={{ display: "grid", gap: 6, marginTop: 10, maxHeight: 320, overflowY: "auto" }}>
                {encontradas.length ? (
                  encontradas.map((c) => (
                    <button key={c.id} type="button" style={opcion(d.categoria_id === c.id)} onClick={() => cambiar({ categoria_id: c.id })}>
                      <T>{c.ruta}</T>
                    </button>
                  ))
                ) : (
                  <p style={{ ...S.ayuda, margin: 0 }}><T>No encontramos esa categoría. Prueba con otra palabra.</T></p>
                )}
              </div>
            )}
            {categoria && (
              <p style={{ ...S.ok, marginTop: 14 }}>
                <T>Elegiste:</T> <b><T>{categoria.ruta}</T></b>
              </p>
            )}
          </>
        )}

        {paso === 3 && (
          <>
            <h2 style={S.h2}><T>Precio y existencias</T></h2>
            <p style={S.ayuda}><T>El precio es por pieza, en pesos mexicanos, con IVA incluido.</T></p>
            <label style={{ display: "flex", gap: 8, alignItems: "center", margin: "4px 0 14px", fontSize: 14, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={d.es_broca}
                onChange={(e) => cambiar({ es_broca: e.target.checked, medidas: e.target.checked && !d.medidas.length ? [{ ...MEDIDA_VACIA, precio: d.precio, existencias: d.existencias || "1" }] : d.medidas })}
              />
              <span><T>Es fresa o broca: tengo una o varias medidas (la tienda hace sola el dibujo con medidas)</T></span>
            </label>
            {d.es_broca && (
              <div>
                {d.medidas.map((m, i) => {
                  const poner = (c) => cambiar({ medidas: d.medidas.map((x, j) => (j === i ? { ...x, ...c } : x)) })
                  const campo = (k, titulo, ej) => (
                    <div>
                      <label style={S.label}><T>{titulo}</T></label>
                      <input style={S.input} inputMode="decimal" value={m[k]} placeholder={ej} onChange={(e) => poner({ [k]: e.target.value.replace(/[^0-9.]/g, "") })} />
                    </div>
                  )
                  return (
                    <div key={i} style={{ border: "1px solid #E7E4DC", borderRadius: 12, padding: 12, marginBottom: 10 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                        <strong style={{ fontSize: 14 }}>
                          <T>Medida</T> {i + 1}
                          {m.sumada && <span style={{ color: "#2E9E57", fontWeight: 600 }}> · <T>ya la vendes en la ficha existente</T></span>}
                        </strong>
                        {d.medidas.length > 1 && (
                          <button type="button" style={{ ...opcion(false), padding: "4px 10px" }} onClick={() => cambiar({ medidas: d.medidas.filter((_, j) => j !== i) })}>
                            <T>Quitar</T>
                          </button>
                        )}
                      </div>
                      <label style={S.label}><T>Tipo de broca</T></label>
                      <select style={S.input} value={m.tipo} onChange={(e) => poner({ tipo: e.target.value })}>
                        {TIPOS_BROCA.map(([v, t]) => (
                          <option key={v} value={v}>{traducir(t)}</option>
                        ))}
                      </select>
                      <div style={{ ...S.grid, marginTop: 8 }}>
                        {campo("zanco", "Zanco (mm)", "6")}
                        {CON_RADIO.includes(m.tipo) ? campo("radio", "Radio de punta R (mm)", "0.5") : campo("diametro", ["v", "diamante"].includes(m.tipo) ? "Diámetro mayor (mm, opcional)" : "Diámetro de corte (mm)", "6")}
                        {campo("corte", "Largo de corte (mm)", "22")}
                        {campo("total", "Largo total (mm)", "50")}
                        {campo("filos", "Filos", "2")}
                        {CON_ANGULO.includes(m.tipo) && campo("angulo", m.tipo === "conica_bola" ? "Ángulo (°, opcional)" : "Ángulo de la punta (°)", "30")}
                        {campo("precio", "Precio (MXN)", "349")}
                        <div>
                          <label style={S.label}><T>Piezas disponibles</T></label>
                          <input style={S.input} inputMode="numeric" value={m.existencias} onChange={(e) => poner({ existencias: e.target.value.replace(/\D/g, "") })} />
                        </div>
                      </div>
                    </div>
                  )
                })}
                <button
                  type="button"
                  style={opcion(false)}
                  onClick={() => cambiar({ medidas: [...d.medidas, { ...(d.medidas[d.medidas.length - 1] || MEDIDA_VACIA), precio: "", corte: "", total: "" }] })}
                >
                  <T>+ Agregar otra medida</T>
                </button>
                {iguales.length > 0 && (
                  <div style={{ marginTop: 14, border: "1px solid #F2A25F", background: "#FFF6EC", borderRadius: 12, padding: 12 }}>
                    <strong style={{ fontSize: 14 }}><T>Esta medida ya está en la tienda</T></strong>
                    <p style={{ ...S.ayuda, margin: "4px 0 10px" }}>
                      <T>Puedes venderla tú también en la misma ficha, con tu precio y tus piezas: no se duplica el producto ni sus fotos y el cliente ve tu oferta junto a las demás.</T>
                    </p>
                    {iguales.map((c) => (
                      <div key={c.variant_id} style={{ display: "flex", gap: 10, alignItems: "center", padding: "8px 0", borderTop: "1px solid #F3E2CF" }}>
                        {c.thumbnail ? <img src={c.thumbnail} alt="" style={{ width: 52, height: 52, objectFit: "contain", background: "#fff", borderRadius: 8 }} /> : null}
                        <div style={{ flex: 1, minWidth: 0, fontSize: 13 }}>
                          <div style={{ fontWeight: 600 }}>{c.titulo}</div>
                          <div style={{ color: "#6B675C" }}>
                            <T>Medida</T> {c.indice + 1}: {c.variante} · {c.talleres} <T>{c.talleres === 1 ? "taller la vende" : "talleres la venden"}</T>
                          </div>
                          <a href={`/mx/products/${c.handle}`} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}><T>Ver ficha</T></a>
                        </div>
                        {c.ya_la_vendes ? (
                          <span style={{ fontSize: 12, color: "#2E9E57" }}><T>Ya la vendes</T></span>
                        ) : (
                          <button type="button" style={{ ...S.btn, padding: "8px 12px", fontSize: 13 }} disabled={!!sumando} onClick={() => sumarme(c)}>
                            {sumando === c.variant_id ? <T>Agregando…</T> : <T>Venderla con mi precio</T>}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
            {!d.es_broca && (
            <div style={S.grid}>
              <div>
                <label style={S.label}><T>Precio (MXN)</T></label>
                <input style={S.input} inputMode="decimal" value={d.precio} placeholder={traducir("Ej. 349")} onChange={(e) => cambiar({ precio: e.target.value.replace(/[^0-9.]/g, "") })} />
              </div>
              <div>
                <label style={S.label}><T>Piezas disponibles</T></label>
                <input style={S.input} inputMode="numeric" value={d.existencias} onChange={(e) => cambiar({ existencias: e.target.value.replace(/\D/g, "") })} />
              </div>
            </div>
            )}
            <label style={{ ...S.label, marginTop: 16 }}><T>Condición</T></label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[
                ["nuevo", "Nuevo"],
                ["usado", "Usado"],
                ["reacondicionado", "Reacondicionado"],
              ].map(([v, t]) => (
                <button key={v} type="button" style={opcion(d.condicion === v)} onClick={() => cambiar({ condicion: v })}>
                  <T>{t}</T>
                </button>
              ))}
            </div>
            <details style={{ marginTop: 16 }}>
              <summary style={{ cursor: "pointer", fontSize: 13, color: "#6B675C" }}><T>Más opciones (SKU / código interno)</T></summary>
              <div style={{ marginTop: 10 }}>
                <label style={S.label}><T>SKU (opcional, si no, lo ponemos nosotros)</T></label>
                <input style={S.input} value={d.sku} maxLength={40} onChange={(e) => cambiar({ sku: e.target.value })} />
              </div>
            </details>
          </>
        )}

        {paso === 4 && (
          <>
            <h2 style={S.h2}><T>Envío</T></h2>
            <p style={S.ayuda}>
              <T>El paquete ya empacado. Con esto la paquetería calcula el envío del cliente. Elige uno parecido o escribe tus
              medidas.</T>
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(160px,1fr))", gap: 8, marginBottom: 16 }}>
              {PAQUETES.map((p) => {
                const activo = d.peso_kg === p.peso_kg && d.largo_cm === p.largo_cm && d.ancho_cm === p.ancho_cm && d.alto_cm === p.alto_cm
                return (
                  <button
                    key={p.nombre}
                    type="button"
                    style={opcion(activo)}
                    onClick={() => cambiar({ peso_kg: p.peso_kg, largo_cm: p.largo_cm, ancho_cm: p.ancho_cm, alto_cm: p.alto_cm })}
                  >
                    <b><T>{p.nombre}</T></b>
                    <span style={{ display: "block", fontSize: 12, color: "#6B675C", marginTop: 2 }}>
                      <T>{p.largo_cm}</T>×<T>{p.ancho_cm}</T>×<T>{p.alto_cm}</T> <T>cm ·</T> <T>{p.peso_kg}</T> <T>kg</T>
                    </span>
                    <span style={{ display: "block", fontSize: 12, color: "#6B675C" }}><T>{p.nota}</T></span>
                  </button>
                )
              })}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(120px,1fr))", gap: 10 }}>
              {[
                ["peso_kg", "Peso (kg)"],
                ["largo_cm", "Largo (cm)"],
                ["ancho_cm", "Ancho (cm)"],
                ["alto_cm", "Alto (cm)"],
              ].map(([k, t]) => (
                <div key={k}>
                  <label style={S.label}><T>{t}</T></label>
                  <input style={S.input} inputMode="decimal" value={d[k]} onChange={(e) => cambiar({ [k]: e.target.value.replace(/[^0-9.]/g, "") })} />
                </div>
              ))}
            </div>
          </>
        )}

        {paso === 5 && (
          <>
            <h2 style={S.h2}><T>Descripción</T></h2>
            <p style={S.ayuda}>
              <T>Cuenta lo que el cliente necesita saber: material, medidas, qué incluye y para qué sirve. Los renglones que
              empiezan con "-" salen como lista. Es opcional, pero vende más.</T>
            </p>
            {!d.descripcion.trim() && (
              <button type="button" style={{ ...S.btn2, marginBottom: 10 }} onClick={() => cambiar({ descripcion: PLANTILLA })}>
                <T>Usar plantilla</T>
              </button>
            )}
            <textarea style={S.area} value={d.descripcion} maxLength={8000} onChange={(e) => cambiar({ descripcion: e.target.value })} placeholder={PLANTILLA} />
          </>
        )}

        {paso === 6 && (
          <>
            <h2 style={S.h2}><T>Personalización (opcional)</T></h2>
            <p style={S.ayuda}>
              <T>Para piezas con nombre, logo o foto del cliente: grabados, llaveros, gafetes, letreros. Si tu producto no se personaliza, sigue al siguiente paso.</T>
            </p>
            <EditorPersonalizacion valor={d.personalizacion} cambiar={(v) => cambiar({ personalizacion: v })} subirImagen={subirFoto} conCargo={!d.es_broca} />
          </>
        )}

        {paso === 7 && (
          <>
            <h2 style={S.h2}><T>Revisa y publica</T></h2>
            <p style={S.ayuda}><T>Así se va a ver. Si algo está mal, regresa al paso con "Cambiar".</T></p>
            <div style={{ display: "grid", gridTemplateColumns: "minmax(140px,220px) 1fr", gap: 18, alignItems: "start" }}>
              <div style={{ aspectRatio: "1/1", borderRadius: 12, border: "1px solid #E7E4DC", background: `#fff center/contain no-repeat url(${d.fotos[0]?.url || ""})` }} />
              <div>
                <p style={{ fontSize: 18, fontWeight: 700, margin: "0 0 6px" }}><T>{d.titulo}</T></p>
                <p style={{ fontSize: 24, fontWeight: 800, margin: "0 0 6px" }}>
                  {d.es_broca && d.medidas.length ? <><T>Desde</T> {pesos(Math.min(...d.medidas.map((m) => Number(m.precio) || Infinity)))}</> : pesos(d.precio)}
                </p>
                <p style={{ ...S.ayuda, margin: 0 }}>
                  {({ nuevo: "Nuevo", usado: "Usado", reacondicionado: "Reacondicionado" })[d.condicion]} ·{" "}
                  {d.es_broca && d.medidas.length ? (
                    <><T>{String(d.medidas.length)}</T> <T>medidas · el dibujo con medidas se agrega solo</T></>
                  ) : (
                    <><T>{d.existencias}</T> <T>disponibles</T></>
                  )}
                </p>
                <p style={{ ...S.ayuda, margin: "4px 0 0" }}><T>{categoria?.ruta}</T></p>
                {aServidor(d.personalizacion) && (
                  <p style={{ ...S.ayuda, margin: "4px 0 0" }}>
                    <T>Personalizable:</T> <T>{d.personalizacion.campos.map((c) => c.etiqueta).join(", ")}</T>
                    {Number(d.personalizacion.cargo) > 0 && !d.es_broca ? <> · <T>Personalizado:</T> {pesos(Number(d.precio) + Number(d.personalizacion.cargo))}</> : null}
                  </p>
                )}
                <p style={{ ...S.ayuda, margin: "4px 0 0" }}>
                  <T>Paquete:</T> <T>{d.largo_cm}</T>×<T>{d.ancho_cm}</T>×<T>{d.alto_cm}</T> <T>cm ·</T> <T>{d.peso_kg}</T> <T>kg</T>
                </p>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
              {PASOS.slice(0, 7).map((nombre, i) => (
                <button key={nombre} type="button" style={{ ...S.btn2, padding: "6px 12px", fontSize: 12 }} onClick={() => setPaso(i)}>
                  <T>Cambiar</T> {nombre.toLowerCase()}
                </button>
              ))}
            </div>
          </>
        )}

        {error && <div style={S.error}><T>{error}</T></div>}

        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, marginTop: 22 }}>
          <button type="button" style={{ ...S.btn2, visibility: paso === 0 ? "hidden" : "visible" }} onClick={atras}>
            <T>← Atrás</T>
          </button>
          {paso < PASOS.length - 1 ? (
            <button type="button" style={S.btn} onClick={siguiente}>
              <T>Siguiente →</T>
            </button>
          ) : (
            <button type="button" style={{ ...S.btn, opacity: publicando ? 0.7 : 1 }} disabled={publicando} onClick={publicar}>
              <T>{publicando ? "Publicando…" : "Publicar ahora"}</T>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

export default PublicarPage
