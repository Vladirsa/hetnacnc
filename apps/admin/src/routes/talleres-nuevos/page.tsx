// Pantalla "Talleres nuevos": los registros del formulario "quiere unirse a
// la red" (/talleres/unete → api/store/talleres-registro). Antes de esta
// pantalla esos registros sólo llegaban por correo y no había dónde verlos
// ni darles seguimiento desde el dashboard.
import { useCallback, useEffect, useState } from "react"
import type { CSSProperties } from "react"

type Prospecto = {
  id: string
  email: string
  estado: "nuevo" | "contactado" | "registrado" | "descartado"
  creado: string
  ya_tiene_cuenta: boolean
  nombre_taller: string
  contacto?: string
  whatsapp?: string
  ciudad?: string
  estado_mx?: string
  servicios?: string[]
  materiales?: string[]
  maquinas?: string
  capacidad?: string
  portafolio?: string
  comentarios?: string
  origen?: string
  perfil?: string
  fotos: { nombre: string; url: string | null }[]
}

const MSG_SESION = "No se pudo verificar tu sesión de administrador. Cierra sesión en el dashboard, vuelve a entrar y recarga esta página."
const tokenLocal = (): string | null => {
  try {
    return localStorage.getItem("medusa_auth_token")
  } catch {
    return null
  }
}
const cabeceras = (): Record<string, string> => {
  const t = tokenLocal()
  return t ? { authorization: `Bearer ${t}` } : {}
}
async function api<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(`/admin/hetna-talleres-prospectos${ruta}`, {
      credentials: "include",
      ...(cuerpo === undefined
        ? { headers: cabeceras() }
        : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
    })
  } catch {
    throw new Error("No se pudo conectar con el servidor.")
  }
  const d = await r.json().catch(() => null)
  if (r.status === 401) throw new Error(MSG_SESION)
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d
}

const fecha = (s: string) => new Date(s).toLocaleString("es-MX")
const soloDigitos = (t?: string) => (t || "").replace(/\D/g, "")
const C = {
  borde: "var(--border-base, #e5e5e5)",
  fondo: "var(--bg-base, #ffffff)",
  suave: "var(--bg-subtle, #f7f7f5)",
  texto: "var(--fg-base, #1b1b18)",
  tenue: "var(--fg-subtle, #6b6a63)",
  naranja: "#C2560A",
  rojo: "#b42318",
  verde: "#1E7B3A",
}
const caja: CSSProperties = { background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 12, padding: 16, marginBottom: 14 }
const boton = (tipo: "primario" | "normal" | "peligro"): CSSProperties => ({
  cursor: "pointer",
  borderRadius: 10,
  padding: "7px 12px",
  fontSize: 13,
  fontWeight: 700,
  border: tipo === "normal" ? `1px solid ${C.borde}` : "none",
  background: tipo === "primario" ? C.verde : tipo === "peligro" ? C.rojo : C.fondo,
  color: tipo === "normal" ? C.texto : "#fff",
})

const PESTANAS: { v: string; t: string }[] = [
  { v: "nuevo", t: "Nuevos" },
  { v: "contactado", t: "Contactados" },
  { v: "registrado", t: "Ya se registraron" },
  { v: "descartado", t: "Descartados" },
  { v: "", t: "Todos" },
]

function Tarjeta({ p, alCambiar }: { p: Prospecto; alCambiar: () => void }) {
  const [ocupado, setOcupado] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const wa = soloDigitos(p.whatsapp)

  const cambiarEstado = async (estado: string) => {
    setOcupado(true)
    setMsg(null)
    try {
      await api(`/${p.id}`, { estado })
      alCambiar()
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div style={caja}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <strong style={{ fontSize: 15 }}>{p.nombre_taller}</strong>
          {p.ya_tiene_cuenta && (
            <span style={{ background: "#E8F5E9", color: C.verde, borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>
              Ya creó su cuenta
            </span>
          )}
          {p.perfil && (
            <span style={{ background: "#FFF1E6", color: C.naranja, borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>
              Reclama directorio: {p.perfil}
            </span>
          )}
        </div>
        <span style={{ color: C.tenue, fontSize: 12 }}>Registrado {fecha(p.creado)}</span>
      </div>

      <div style={{ marginTop: 8, fontSize: 13, color: C.tenue }}>
        Contacto: <strong style={{ color: C.texto }}>{p.contacto || "—"}</strong> ·{" "}
        <a href={`mailto:${p.email}`} style={{ color: C.naranja }}>{p.email}</a>
        {wa && (
          <>
            {" · "}
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>
              WhatsApp {p.whatsapp}
            </a>
          </>
        )}
        {(p.ciudad || p.estado_mx) && <> · {[p.ciudad, p.estado_mx].filter(Boolean).join(", ")}</>}
      </div>

      <div style={{ marginTop: 10, display: "flex", flexDirection: "column", gap: 4, fontSize: 13 }}>
        {!!p.servicios?.length && <span><span style={{ color: C.tenue }}>Servicios:</span> {p.servicios.join(", ")}</span>}
        {!!p.materiales?.length && <span><span style={{ color: C.tenue }}>Materiales:</span> {p.materiales.join(", ")}</span>}
        {p.maquinas && <span><span style={{ color: C.tenue }}>Máquinas:</span> {p.maquinas}</span>}
        {p.capacidad && <span><span style={{ color: C.tenue }}>Capacidad:</span> {p.capacidad}</span>}
        {p.portafolio && (
          <span>
            <span style={{ color: C.tenue }}>Portafolio:</span>{" "}
            <a href={p.portafolio} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>{p.portafolio}</a>
          </span>
        )}
        {p.comentarios && <span style={{ whiteSpace: "pre-line" }}><span style={{ color: C.tenue }}>Comentarios:</span> {p.comentarios}</span>}
        {p.origen && <span style={{ color: C.tenue }}>Origen: {p.origen}</span>}
      </div>

      {p.fotos.length > 0 && (
        <div style={{ marginTop: 10, fontSize: 13 }}>
          <span style={{ color: C.tenue }}>Fotos </span>
          <span style={{ color: C.tenue }}>(liga de 1 hora):</span>{" "}
          {p.fotos.map((f, i) => (
            <span key={i}>
              {f.url ? <a href={f.url} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>⬇ {f.nombre}</a> : `${f.nombre} (no disponible)`}
              {i < p.fotos.length - 1 ? " · " : ""}
            </span>
          ))}
        </div>
      )}

      <div style={{ marginTop: 12, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {p.estado !== "contactado" && (
          <button type="button" disabled={ocupado} style={boton("normal")} onClick={() => cambiarEstado("contactado")}>Marcar contactado</button>
        )}
        {p.estado !== "registrado" && (
          <button type="button" disabled={ocupado} style={boton("primario")} onClick={() => cambiarEstado("registrado")}>Marcar registrado</button>
        )}
        {p.estado !== "descartado" && (
          <button type="button" disabled={ocupado} style={boton("peligro")} onClick={() => cambiarEstado("descartado")}>Descartar</button>
        )}
        {p.estado !== "nuevo" && (
          <button type="button" disabled={ocupado} style={boton("normal")} onClick={() => cambiarEstado("nuevo")}>Regresar a nuevo</button>
        )}
        {msg && <span style={{ color: C.rojo, fontSize: 13 }}>{msg}</span>}
      </div>
    </div>
  )
}

export default function TalleresNuevosPage() {
  const [estado, setEstado] = useState("nuevo")
  const [lista, setLista] = useState<Prospecto[] | null>(null)
  const [totales, setTotales] = useState<Record<string, number>>({})
  const [error, setError] = useState("")

  const cargar = useCallback(async () => {
    setError("")
    try {
      const d = await api<{ prospectos: Prospecto[]; totales: Record<string, number> }>(estado ? `?estado=${estado}` : "")
      setLista(d.prospectos)
      setTotales(d.totales || {})
    } catch (e) {
      setError((e as Error).message)
    }
  }, [estado])

  useEffect(() => {
    setLista(null)
    void cargar()
  }, [cargar])

  return (
    <div style={{ padding: 16, maxWidth: 1000, color: C.texto }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>Talleres nuevos</h1>
      <p style={{ color: C.tenue, margin: "0 0 14px", fontSize: 14 }}>
        Talleres que llenaron el formulario "Únete a la red" en el sitio. Todavía no tienen cuenta en el panel de taller — contáctalos
        para que la creen, o márcalos como ya registrados en cuanto veas que lo hicieron.
      </p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
        {PESTANAS.map((e) => (
          <button
            key={e.v}
            type="button"
            onClick={() => setEstado(e.v)}
            style={{
              cursor: "pointer", borderRadius: 999, padding: "6px 12px", fontSize: 13, fontWeight: 600, border: "none",
              background: estado === e.v ? "#142033" : C.suave, color: estado === e.v ? "#fff" : C.texto,
            }}
          >
            {e.t}{e.v && totales[e.v] ? ` (${totales[e.v]})` : ""}
          </button>
        ))}
      </div>
      {error ? (
        <p style={{ color: C.rojo }}>{error}</p>
      ) : !lista ? (
        <p style={{ color: C.tenue }}>Cargando…</p>
      ) : lista.length === 0 ? (
        <p style={{ color: C.tenue }}>No hay registros en esta lista.</p>
      ) : (
        lista.map((p) => <Tarjeta key={p.id} p={p} alCambiar={() => void cargar()} />)
      )}
    </div>
  )
}

export const config = {
  label: "Talleres nuevos",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 21h18M5 21V9l7-5 7 5v12M9 21v-6h6v6" />
    </svg>
  ),
}
