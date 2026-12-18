// @ts-nocheck
// Licitaciones de GOBIERNO (de México) — distinto de "Solicitudes" (Bolsa de
// proyectos, donde los clientes piden cotización). Aquí se muestran contratos
// que publica el gobierno y que le sirven a un taller CNC/metal-mecánica.
// Ver la lista en la página pública del sitio es gratis; aquí, en el panel,
// el taller se anota en una (requiere plan Taller o superior): recibe
// recordatorios de fechas y la lista de documentos (lib/licitaciones-gobierno-avisos.ts).
import { T, traducir } from "../../lib/idioma"
import { useEffect, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Icono = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M3 21h18M5 21V9l7-5 7 5v12M9 9v12M15 9v12" />
  </svg>
)

export const config: RouteConfig = {
  label: "Licitaciones de gobierno",
  translationNs: "translation",
  icon: Icono,
}

const VIDRIO = {
  background: "rgba(255,255,255,0.78)",
  WebkitBackdropFilter: "blur(14px) saturate(1.2)",
  backdropFilter: "blur(14px) saturate(1.2)",
  border: "1px solid rgba(20,32,51,0.06)",
  boxShadow: "0 8px 24px -12px rgba(20,32,51,0.18)",
}
const S = {
  page: { maxWidth: 980, margin: "0 auto", padding: "24px 16px 80px", fontFamily: "inherit" },
  h1: { fontSize: 26, fontWeight: 800, margin: 0, color: "#142033", letterSpacing: "-0.02em" },
  sub: { color: "#6B675C", fontSize: 14, margin: "4px 0 16px" },
  card: { ...VIDRIO, borderRadius: 16, padding: 18, marginBottom: 14 },
  tag: (bg, color) => ({ background: bg, color, borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }),
  input: { width: "100%", height: 40, border: "1px solid #D9D5C9", borderRadius: 10, padding: "0 10px", fontSize: 14, boxSizing: "border-box", background: "#fff" },
  area: { width: "100%", minHeight: 70, border: "1px solid #D9D5C9", borderRadius: 10, padding: 10, fontSize: 14, boxSizing: "border-box", fontFamily: "inherit" },
  btn: { background: "linear-gradient(180deg,#D9600B,#C2560A)", color: "#fff", border: 0, borderRadius: 10, padding: "10px 18px", fontWeight: 700, fontSize: 14, cursor: "pointer", boxShadow: "0 6px 16px -8px rgba(217,96,11,0.7)" },
  btn2: { background: "transparent", color: "#C2560A", border: "1px solid rgba(217,96,11,0.5)", borderRadius: 10, padding: "8px 14px", fontWeight: 700, fontSize: 13, cursor: "pointer" },
}

const pesos = (n, moneda) => {
  const v = Number(n)
  if (!v) return null
  try {
    return new Intl.NumberFormat("es-MX", { style: "currency", currency: moneda || "MXN", maximumFractionDigits: 0 }).format(v)
  } catch {
    return `$${v.toLocaleString("es-MX")}`
  }
}
const fechaHora = (v) =>
  v ? new Date(v).toLocaleString("es-MX", { timeZone: "America/Mexico_City", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : null
const diasRestantes = (v) => {
  if (!v) return null
  const ms = new Date(v).getTime() - Date.now()
  return Number.isNaN(ms) ? null : Math.max(0, Math.ceil(ms / 86400000))
}

// Mismos colores que la página pública (/mx/licitaciones-gobierno)
const COLOR = {
  corte: ["#FDEBDD", "#B34D07"],
  maquinado: ["#E6ECF5", "#142033"],
  metal: ["#ECEAE4", "#40403A"],
  senaletica: ["#FFF3D6", "#8A5A00"],
  mobiliario: ["#EFE6DA", "#6B4A22"],
  plasticos: ["#E3F2F4", "#1F6670"],
  industrial: ["#E9E6F2", "#45407A"],
}
const colorDe = (c) => COLOR[c] || COLOR.corte

// Mismo criterio que el resto del panel para linkear al sitio público (solicitudes/page.tsx)
const SITIO = (typeof window !== "undefined" && /localhost|127\.0\.0\.1/.test(window.location.hostname)) ? "http://localhost:8000" : "https://hetnacnc.com"

function AvisoPlan() {
  return (
    <div style={{ ...S.card, background: "#FFF8EE", border: "1px solid #F2C98F" }}>
      <b><T>Para anotarte en una licitación necesitas el plan Taller o superior.</T></b>{" "}
      <T>Con el plan Gratis puedes verlas todas. Con el plan Taller te avisamos el mismo día de las nuevas, te recordamos la junta de aclaraciones y la entrega, y te damos la lista de documentos.</T>{" "}
      <a href={`${SITIO}/servicios/cotizador-cnc#planes`} target="_blank" rel="noopener noreferrer" style={{ color: "#C2560A", fontWeight: 700 }}>
        <T>Ver planes</T>
      </a>
    </div>
  )
}

function Documentos({ documentos, abiertoInicial = false }) {
  const [abierto, setAbierto] = useState(abiertoInicial)
  if (!documentos?.length) return null
  return (
    <div style={{ ...S.card, background: "#F7F9FC" }}>
      <button type="button" onClick={() => setAbierto(!abierto)} style={{ ...S.btn2, border: 0, padding: 0, color: "#142033", fontSize: 15 }}>
        📁 <T>Documentos que normalmente piden</T> {abierto ? "▲" : "▼"}
      </button>
      {abierto && (
        <>
          <p style={{ fontSize: 13, color: "#6B675C", margin: "8px 0" }}>
            <T>Júntalos una vez y te sirven para todas. Cada licitación tiene sus propios formatos: lee siempre las bases en la ficha oficial. La propuesta la firmas y la envías tú en ComprasMX con tu e.firma.</T>
          </p>
          <ol style={{ margin: 0, paddingLeft: 20, fontSize: 13, color: "#40403A", lineHeight: 1.5 }}>
            {documentos.map((d) => (
              <li key={d.doc} style={{ marginBottom: 6 }}>
                <b><T>{d.doc}</T></b>
                <br />
                <span style={{ color: "#6B675C" }}><T>{d.nota}</T></span>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  )
}

// Guía paso a paso + lista de documentos con avance (nivel 2, parte 2).
// Sólo aparece cuando el taller ya se anotó. El avance se guarda en el servidor
// (PUT /vendor/hetna-gobierno/:id/documentos) y no cambia nada fuera de HETNA.
function GuiaParticipacion({ lic, documentos, pasos }) {
  const [abierta, setAbierta] = useState(false)
  const [listos, setListos] = useState(lic.documentos_listos || [])
  const [error, setError] = useState(null)
  const total = documentos.length
  const hechos = documentos.filter((d) => listos.includes(d.clave)).length
  const pct = total ? Math.round((hechos / total) * 100) : 0
  const dias = diasRestantes(lic.fecha_limite)
  const fechas = {
    aclaraciones: fechaHora(lic.fecha_aclaraciones),
    envio: fechaHora(lic.fecha_limite),
  }

  const marcar = async (clave) => {
    const antes = listos
    const nuevos = antes.includes(clave) ? antes.filter((c) => c !== clave) : [...antes, clave]
    setListos(nuevos)
    setError(null)
    try {
      const r = await fetch(`/vendor/hetna-gobierno/${encodeURIComponent(lic.id)}/documentos`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listos: nuevos }),
      })
      if (!r.ok) throw new Error(String(r.status))
    } catch {
      setListos(antes)
      setError("No se pudo guardar. Intenta de nuevo.")
    }
  }

  return (
    <div style={{ marginTop: 10, background: "#F7F9FC", borderRadius: 12, padding: 12 }}>
      <p style={{ margin: 0, fontSize: 13, color: "#1E7B3A", fontWeight: 700 }}>
        <T>✓ Te anotaste. Te recordamos la junta de aclaraciones y la entrega.</T>
      </p>
      <div style={{ marginTop: 8 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#40403A", marginBottom: 4 }}>
          <span><T>Documentos listos</T></span>
          <b>{hechos} / {total}</b>
        </div>
        <div style={{ height: 8, background: "#E3E8F0", borderRadius: 999, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: pct === 100 ? "#1E7B3A" : "#C2560A", transition: "width .2s" }} />
        </div>
        {pct === 100 && dias !== null && dias > 0 && (
          <p style={{ margin: "6px 0 0", fontSize: 12, color: "#1E7B3A" }}>
            <T>Ya tienes todo. Revisa que los documentos del SAT, IMSS e INFONAVIT sigan vigentes el día de la entrega.</T>
          </p>
        )}
      </div>
      <button type="button" onClick={() => setAbierta(!abierta)} style={{ ...S.btn2, marginTop: 10, width: "100%" }}>
        <T>{abierta ? "Ocultar guía y documentos" : "Ver guía paso a paso y documentos"}</T>
      </button>
      {abierta && (
        <div style={{ marginTop: 12 }}>
          <b style={{ fontSize: 13, color: "#142033" }}><T>Guía paso a paso</T></b>
          <ol style={{ margin: "8px 0 14px", paddingLeft: 20, fontSize: 13, color: "#40403A", lineHeight: 1.45 }}>
            {pasos.map((p) => (
              <li key={p.clave} style={{ marginBottom: 8 }}>
                <b><T>{p.titulo}</T></b>
                {fechas[p.clave] && <span style={{ ...S.tag("#FFF1E6", "#C2560A"), marginLeft: 6 }}>{fechas[p.clave]}</span>}
                <br />
                <span style={{ color: "#6B675C" }}><T>{p.detalle}</T></span>
                {p.clave === "precio" && (
                  <>
                    {" "}
                    <a href={`${SITIO}/servicios/cotizador-cnc`} target="_blank" rel="noopener noreferrer" style={{ color: "#C2560A", fontWeight: 700 }}>
                      <T>Abrir el Cotizador</T>
                    </a>
                  </>
                )}
              </li>
            ))}
          </ol>
          <b style={{ fontSize: 13, color: "#142033" }}><T>Marca los documentos que ya tienes</T></b>
          <div style={{ marginTop: 6 }}>
            {documentos.map((d) => (
              <label key={d.clave} style={{ display: "flex", gap: 10, alignItems: "flex-start", padding: "8px 0", borderTop: "1px solid #E3E8F0", cursor: "pointer", fontSize: 13 }}>
                <input type="checkbox" checked={listos.includes(d.clave)} onChange={() => marcar(d.clave)} style={{ width: 20, height: 20, marginTop: 1, flexShrink: 0 }} />
                <span style={{ color: listos.includes(d.clave) ? "#6B675C" : "#142033", textDecoration: listos.includes(d.clave) ? "line-through" : "none" }}>
                  <b><T>{d.doc}</T></b>
                  <br />
                  <span style={{ color: "#6B675C", textDecoration: "none" }}><T>{d.nota}</T></span>
                </span>
              </label>
            ))}
          </div>
          {error && <p style={{ fontSize: 12, color: "#B3261E", margin: "6px 0 0" }}><T>{error}</T></p>}
          <p style={{ fontSize: 11, color: "#8A877C", margin: "10px 0 0" }}>
            <T>Es una guía general: cada licitación tiene sus propios formatos. Las bases oficiales mandan.</T>
          </p>
        </div>
      )}
    </div>
  )
}

function Tarjeta({ lic, cat, puedeParticipar, alParticipar, documentos, pasos }) {
  const [abierto, setAbierto] = useState(false)
  const [mensaje, setMensaje] = useState("")
  const [enviando, setEnviando] = useState(false)
  const [msg, setMsg] = useState(null)
  const monto = pesos(lic.monto, lic.moneda)
  const entrega = fechaHora(lic.fecha_limite)
  const aclaraciones = fechaHora(lic.fecha_aclaraciones)
  const dias = diasRestantes(lic.fecha_limite)
  const [fondo, tinta] = colorDe(lic.categoria)

  const enviar = async () => {
    setEnviando(true)
    setMsg(null)
    try {
      const r = await fetch(`/vendor/hetna-gobierno/${encodeURIComponent(lic.id)}/participar`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensaje }),
      })
      const d = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(d.message || String(r.status))
      setAbierto(false)
      alParticipar()
    } catch (e) {
      setMsg(e.message)
    } finally {
      setEnviando(false)
    }
  }

  const chip = { background: "#F4F2EC", color: "#40403A", borderRadius: 8, padding: "3px 8px", fontSize: 12 }

  return (
    <div style={{ ...S.card, padding: 0, marginBottom: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}>
      <div style={{ background: fondo, padding: "10px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
        <span style={{ color: tinta, fontWeight: 700, fontSize: 13, display: "inline-flex", alignItems: "center", gap: 8 }}>
          <span style={{ fontSize: 22, lineHeight: 1 }}>{cat?.icono || "📋"}</span>
          <T>{cat?.nombre || "Licitación"}</T>
        </span>
        {dias !== null && (
          <span style={S.tag(dias <= 3 ? "#B3261E" : "#fff", dias <= 3 ? "#fff" : "#142033")}>
            {dias === 0 ? <T>Cierra hoy</T> : <>{dias} <T>{dias === 1 ? "día" : "días"}</T></>}
          </span>
        )}
      </div>
      <div style={{ padding: 16, display: "flex", flexDirection: "column", flex: 1 }}>
        <strong style={{ fontSize: 15, color: "#142033", lineHeight: 1.35 }}>{lic.titulo}</strong>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 10 }}>
          {lic.dependencia && <span style={chip}>🏛️ {lic.dependencia}</span>}
          {lic.entidad && <span style={chip}>📍 {lic.entidad}</span>}
          {lic.tipo_procedimiento && <span style={chip}>{lic.tipo_procedimiento}</span>}
          {monto && <span style={{ ...chip, background: "#FFF1E6", color: "#C2560A", fontWeight: 700 }}>{monto}</span>}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 12, fontSize: 12, color: "#6B675C" }}>
          <div>
            <T>Junta de aclaraciones</T>
            <div style={{ color: "#142033", fontWeight: 700, marginTop: 2 }}>{aclaraciones || <T>Sin fecha publicada</T>}</div>
          </div>
          <div>
            <T>Entrega de propuestas</T>
            <div style={{ color: "#142033", fontWeight: 700, marginTop: 2 }}>{entrega || <T>Sin fecha publicada</T>}</div>
          </div>
        </div>
        {lic.numero_procedimiento && <p style={{ margin: "10px 0 0", fontSize: 11, color: "#8A877C" }}>{lic.numero_procedimiento}</p>}

        <div style={{ marginTop: "auto", paddingTop: 12 }}>
          {lic.url_fuente && (
            <a href={lic.url_fuente} target="_blank" rel="noopener noreferrer" style={{ color: "#142033", fontWeight: 600, fontSize: 13 }}>
              <T>Ver ficha oficial y bases</T>
            </a>
          )}
          {lic.ya_interesado ? (
<GuiaParticipacion lic={lic} documentos={documentos} pasos={pasos} />
          ) : !puedeParticipar ? (
            <p style={{ marginTop: 10, fontSize: 13, color: "#8A5A00" }}><T>Sube al plan Taller o superior para anotarte en esta licitación.</T></p>
          ) : !abierto ? (
            <button type="button" style={{ ...S.btn, marginTop: 10, display: "block" }} onClick={() => setAbierto(true)}>
              <T>Quiero participar</T>
            </button>
          ) : (
            <div style={{ marginTop: 10 }}>
              <p style={{ fontSize: 13, color: "#40403A", margin: "0 0 8px" }}>
                <T>Al anotarte te recordamos las fechas y te mandamos la lista de documentos. HETNA también se entera, por si necesitas ayuda.</T>
              </p>
              <textarea
                style={S.area}
                value={mensaje}
                maxLength={600}
                onChange={(e) => setMensaje(e.target.value)}
                placeholder={traducir("¿Algo que quieras que HETNA sepa? (opcional)")}
              />
              <div style={{ display: "flex", gap: 10, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
                <button type="button" style={{ ...S.btn, opacity: enviando ? 0.6 : 1 }} disabled={enviando} onClick={enviar}>
                  <T>{enviando ? "Enviando..." : "Anotarme"}</T>
                </button>
                <button type="button" style={{ ...S.btn2, border: 0 }} onClick={() => setAbierto(false)}><T>Cancelar</T></button>
                {msg && <span style={{ fontSize: 13, color: "#B3261E" }}><T>{msg}</T></span>}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function LicitacionesGobierno() {
  const [datos, setDatos] = useState(null)
  const [error, setError] = useState(null)
  const [buscar, setBuscar] = useState("")
  const [categoria, setCategoria] = useState("")
  const [pais, setPais] = useState("MX")

  const cargar = () =>
    fetch("/vendor/hetna-gobierno", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setDatos(d))
      .catch((e) => setError("No se pudieron cargar las licitaciones (" + e + ")."))

  useEffect(() => {
    cargar()
  }, [])

  if (error) return <div style={S.page}><T>{error}</T></div>
  if (!datos) return <div style={S.page}><T>Cargando...</T></div>

  const categorias = datos.categorias || []
  const catPorClave = Object.fromEntries(categorias.map((c) => [c.clave, c]))
  const sinAcentos = (v) => String(v || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  const q = sinAcentos(buscar).trim()
  const todas = datos.licitaciones || []
  const paises = (datos.paises || []).map((p) => ({ ...p, abiertas: todas.filter((l) => (l.pais || "MX") === p.clave).length }))
  const lista = todas.filter(
    (l) =>
      (l.pais || "MX") === pais &&
      (!categoria || l.categoria === categoria) &&
      (!q || sinAcentos([l.titulo, l.descripcion, l.dependencia, l.entidad].filter(Boolean).join(" ")).includes(q))
  )
  const anotadas = todas.filter((l) => l.ya_interesado).length
  const pildora = (activa) => ({
    border: 0,
    borderRadius: 999,
    padding: "7px 14px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    background: activa ? "#142033" : "#EFEDE6",
    color: activa ? "#fff" : "#40403A",
  })

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Licitaciones de gobierno</T></h1>
      <p style={S.sub}>
        <T>Licitaciones de gobierno abiertas que le sirven a tu taller: México (ComprasMX) y otros países. Se actualiza todos los días.</T>
        {anotadas > 0 && <> · <b>{anotadas}</b> <T>{anotadas === 1 ? "anotada" : "anotadas"}</T></>}
      </p>

      {!datos.mi_plan_alcanza && <AvisoPlan />}

      <input
        style={{ ...S.input, marginBottom: 10 }}
        value={buscar}
        onChange={(e) => setBuscar(e.target.value)}
        placeholder={traducir("Buscar por título, dependencia o estado…")}
      />
      {paises.length > 1 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {paises.map((p) => (
            <button
              key={p.clave}
              type="button"
              onClick={() => setPais(p.clave)}
              style={{ ...pildora(pais === p.clave), borderRadius: 10, background: pais === p.clave ? "#C2560A" : "#EFEDE6" }}
            >
              {p.bandera} <T>{p.nombre}</T> · {p.abiertas}
            </button>
          ))}
        </div>
      )}
      {pais !== "MX" && (
        <p style={{ fontSize: 13, color: "#8A5A00", background: "#FFF8EE", border: "1px solid #F2C98F", borderRadius: 10, padding: "8px 12px", margin: "0 0 10px" }}>
          <T>Licitaciones de otro país: para participar hay que registrarse como proveedor en su portal de compras y seguir sus bases. Si no puedes entregar allá, sirven para ofrecerte como subcontratista de quien gane.</T>
        </p>
      )}
      {categorias.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
          <button type="button" style={pildora(!categoria)} onClick={() => setCategoria("")}><T>Todas</T></button>
          {categorias.map((c) => (
            <button key={c.clave} type="button" style={pildora(categoria === c.clave)} onClick={() => setCategoria(c.clave)}>
              {c.icono} <T>{c.nombre}</T>
            </button>
          ))}
        </div>
      )}

      <Documentos documentos={datos.documentos} />

      {!lista.length && (
        <div style={{ ...S.card, textAlign: "center", color: "#6B675C" }}>
          <T>{q || categoria ? "Ninguna licitación coincide con tu búsqueda." : "Por el momento no hay licitaciones abiertas del giro. Vuelve a revisar pronto."}</T>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 14 }}>
        {lista.map((lic) => (
          <Tarjeta key={lic.id} lic={lic} cat={catPorClave[lic.categoria]} puedeParticipar={datos.mi_plan_alcanza} alParticipar={cargar} documentos={datos.documentos || []} pasos={datos.pasos || []} />
        ))}
      </div>
    </div>
  )
}
