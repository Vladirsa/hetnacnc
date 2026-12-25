// Pantalla "Contratos" del dashboard: quién aceptó qué contrato, cuándo y desde
// dónde, con su PDF. Es la prueba si alguien demanda o dice que no aceptó.
// Backend: /admin/hetna-contratos (packages/api/src/lib/contratos).
import { useCallback, useEffect, useState } from "react"
import type { CSSProperties } from "react"

type Contrato = {
  folio: string
  tipo: "taller" | "cliente"
  version: string
  nombre: string | null
  representado: string | null
  correo: string | null
  origen: string
  referencia: string | null
  ip: string | null
  aceptado: string
  reconstruida: boolean
}
type Datos = { vigentes: { tipo: string; version: string; publicado: string; exigible: string | null; sha256: string }[]; total: number; por_pagina: number; contratos: Contrato[] }

const cabeceras = (): Record<string, string> => {
  try {
    const t = localStorage.getItem("medusa_auth_token")
    return t ? { authorization: `Bearer ${t}` } : {}
  } catch {
    return {}
  }
}
const pedir = (q: Record<string, string>) => fetch(`/admin/hetna-contratos?${new URLSearchParams(q)}`, { credentials: "include", headers: cabeceras() })
const fecha = (d: string) => new Date(d).toLocaleString("es-MX", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
const ORIGEN: Record<string, string> = { panel: "Panel del taller", registro_taller: "Registro de taller", app: "App Cotizador", registro: "Al crear cuenta", compra: "Al pagar", solicitud: "Al pedir cotización" }

const S: Record<string, CSSProperties> = {
  page: { maxWidth: 1100, margin: "0 auto", padding: "24px 16px 80px" },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 16, marginBottom: 12 },
  meta: { color: "#6B675C", fontSize: 13, margin: "2px 0 0" },
  btn: { background: "#fff", color: "#142033", border: "1px solid #C9C5BA", borderRadius: 8, padding: "7px 12px", fontWeight: 600, fontSize: 13, cursor: "pointer" },
  input: { border: "1px solid #C9C5BA", borderRadius: 8, padding: "8px 10px", fontSize: 14 },
}

export default function ContratosPage() {
  const [datos, setDatos] = useState<Datos | null>(null)
  const [q, setQ] = useState("")
  const [tipo, setTipo] = useState("")
  const [desde, setDesde] = useState(0)
  const [error, setError] = useState("")

  const cargar = useCallback(async (busca: string, t: string, d: number) => {
    setError("")
    const r = await pedir({ q: busca, tipo: t, desde: String(d) }).catch(() => null)
    if (!r?.ok) return setError("No se pudieron leer los contratos. Recarga la página.")
    setDatos(await r.json())
  }, [])
  useEffect(() => {
    const espera = setTimeout(() => void cargar(q, tipo, desde), 300)
    return () => clearTimeout(espera)
  }, [cargar, q, tipo, desde])

  const bajar = async (folio: string, formato = "") => {
    setError("")
    const r = await pedir({ folio, formato }).catch(() => null)
    if (!r?.ok) return setError(`No se pudo descargar ${folio}.`)
    const url = URL.createObjectURL(await r.blob())
    const a = document.createElement("a")
    a.href = url
    a.download = `contrato-hetna-${folio}.${formato || "pdf"}`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }

  return (
    <div style={S.page}>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: "0 0 4px" }}>Contratos</h1>
      <p style={{ ...S.meta, marginBottom: 14 }}>
        Cada vez que un taller o un cliente acepta el contrato queda aquí con nombre, fecha, IP y el texto exacto. Descarga el PDF si necesitas demostrarlo.
      </p>

      {datos && (
        <div style={{ ...S.card, display: "grid", gap: 6 }}>
          {datos.vigentes.map((v) => (
            <div key={v.tipo} style={{ fontSize: 13, overflowWrap: "anywhere" }}>
              <strong>{v.tipo === "taller" ? "Talleres" : "Clientes"}: versión {v.version}</strong> · publicada {v.publicado}
              {v.exigible ? ` · se exige desde ${v.exigible}` : ""} · huella <code>{v.sha256}</code>
            </div>
          ))}
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
        <input style={{ ...S.input, flex: "1 1 260px" }} value={q} onChange={(e) => { setQ(e.target.value); setDesde(0) }} placeholder="Correo, nombre, taller o folio (CT-000012)" aria-label="Buscar" />
        <select style={S.input} value={tipo} onChange={(e) => { setTipo(e.target.value); setDesde(0) }} aria-label="Tipo">
          <option value="">Todos</option>
          <option value="taller">Talleres</option>
          <option value="cliente">Clientes</option>
        </select>
      </div>

      {error && <p style={{ color: "#B3261E", fontSize: 14 }}>{error}</p>}
      {!datos && !error && <p style={S.meta}>Cargando…</p>}
      {datos && !datos.contratos.length && <p style={S.meta}>No hay contratos con esa búsqueda.</p>}
      {datos?.contratos.map((c) => (
        <div key={c.folio} style={{ ...S.card, display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ minWidth: 0, flex: "1 1 340px" }}>
            <strong>{c.folio}</strong> · {c.representado || c.nombre || c.correo || "Sin nombre"}
            <p style={S.meta}>
              {[c.representado ? c.nombre : null, c.correo, `versión ${c.version}`, ORIGEN[c.origen] || c.origen, c.referencia].filter(Boolean).join(" · ")}
            </p>
            <p style={S.meta}>
              {fecha(c.aceptado)}{c.ip ? ` · IP ${c.ip}` : ""}{c.reconstruida ? " · aceptada antes de guardar la huella; el texto es el que estaba publicado ese día" : ""}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button style={S.btn} onClick={() => bajar(c.folio)}>PDF</button>
            <button style={S.btn} onClick={() => bajar(c.folio, "txt")} title="El texto exacto que cubre la huella">Texto</button>
          </div>
        </div>
      ))}

      {datos && datos.total > datos.por_pagina && (
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button style={S.btn} disabled={!desde} onClick={() => setDesde(Math.max(0, desde - datos.por_pagina))}>Anteriores</button>
          <span style={S.meta}>{desde + 1} a {Math.min(desde + datos.por_pagina, datos.total)} de {datos.total}</span>
          <button style={S.btn} disabled={desde + datos.por_pagina >= datos.total} onClick={() => setDesde(desde + datos.por_pagina)}>Siguientes</button>
        </div>
      )}
    </div>
  )
}

export const config = {
  label: "Contratos",
  icon: () => (
    <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 1.5H4A1.5 1.5 0 0 0 2.5 3v9A1.5 1.5 0 0 0 4 13.5h7a1.5 1.5 0 0 0 1.5-1.5V5L9 1.5ZM9 1.5V5h3.5M5 10.5c1-1.8 1.8-1.8 2 0 .6-.9 1.4-.9 3 0" />
    </svg>
  ),
}
