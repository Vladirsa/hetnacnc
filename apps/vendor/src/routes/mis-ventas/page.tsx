// Mis ventas: el embudo de ventas del taller (Fase 1 del "mini-CRM").
//
// No crea datos nuevos ni tablas nuevas: junta en un solo lugar lo que ya
// vive en /vendor/hetna-solicitudes (la misma fuente que usan "Solicitudes"
// y el resumen de Inicio) y lo agrupa en 4 columnas según en qué va cada una
// con este taller:
//
//   Por cotizar       → sol.estado === "abierta", sin mi propuesta ni mi "no puedo"
//   Cotizado           → ya mandé propuesta (mi_propuesta.estado === "enviada")
//   Ganado             → el cliente eligió mi propuesta (mi_propuesta.estado === "elegida")
//   Perdido            → el cliente eligió a otro taller, o la solicitud se
//                         cerró/canceló sin elegir (mi propuesta se queda sin resolver)
//
// Así el taller ve de un vistazo a cuántos clientes les falta dar
// seguimiento, sin tener que leer solicitud por solicitud.
import { T } from "../../lib/idioma"
import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Icono = (props: React.SVGProps<SVGSVGElement>) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <path d="M3 4h18l-7 9v6l-4 2v-8z" />
  </svg>
)

export const config: RouteConfig = { label: "Mis ventas", translationNs: "translation", icon: Icono }

type Propuesta = { id: string; precio: number; moneda: string; estado: "enviada" | "elegida" | "descartada" } | null
type Solicitud = {
  id: string
  folio: string
  estado: string
  etapa_nombre: string | null
  creada: string
  cierra_en: string | null
  mi_propuesta: Propuesta
  mi_respuesta: { motivo: string } | null
  trabajo?: { servicio?: string; material?: string; descripcion?: string; ciudad?: string; estado_mx?: string }
}

const VIDRIO: React.CSSProperties = {
  background: "rgba(255,255,255,0.78)",
  WebkitBackdropFilter: "blur(14px) saturate(1.2)",
  backdropFilter: "blur(14px) saturate(1.2)",
  borderRadius: 14,
  boxShadow: "0 0 0 1px rgba(20,32,51,0.06), 0 8px 24px -12px rgba(20,32,51,0.18)",
}
const pesos = (n: number, m = "mxn") =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: (m || "mxn").toUpperCase(), maximumFractionDigits: 0 }).format(n || 0)
const diasDesde = (iso: string) => Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 86_400_000))

function titulo(s: Solicitud) {
  const t = s.trabajo || {}
  const desc = (t.descripcion || "").split("\n")[0].slice(0, 60)
  return desc || [t.servicio, t.material].filter(Boolean).join(" · ") || s.folio
}

type Columna = { clave: string; nombre: string; color: string; ayuda: string }
const COLUMNAS: Columna[] = [
  { clave: "porCotizar", nombre: "Por cotizar", color: "#8A5A00", ayuda: "Todavía no les mandas precio." },
  { clave: "cotizado", nombre: "Cotizado", color: "#C2560A", ayuda: "Esperando a que el cliente decida." },
  { clave: "ganado", nombre: "Ganado", color: "#1E7A3E", ayuda: "Te eligieron a ti." },
  { clave: "perdido", nombre: "Perdido", color: "#6B675C", ayuda: "Eligieron a otro taller, o se cerró sin elegir." },
]

function Tarjeta({ s }: { s: Solicitud }) {
  const dias = diasDesde(s.creada)
  const avisar = s.mi_propuesta?.estado === "enviada" && dias >= 3
  const liga = s.estado === "abierta" && !s.mi_propuesta ? `/solicitudes?cotizar=${s.id}` : "/solicitudes"
  return (
    <Link to={liga} style={{ textDecoration: "none" }}>
      <div style={{ ...VIDRIO, padding: "10px 12px", marginBottom: 8, border: avisar ? "1px solid #F2B705" : undefined }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#142033" }}><T>{titulo(s)}</T></p>
        <p style={{ margin: "3px 0 0", fontSize: 12, color: "#6B675C" }}>
          <T>{s.folio}</T> · <T>hace</T> <T>{String(dias)}</T> <T>{dias === 1 ? "día" : "días"}</T>
          {s.mi_propuesta ? <> · {pesos(s.mi_propuesta.precio, s.mi_propuesta.moneda)}</> : null}
        </p>
        {s.etapa_nombre && <p style={{ margin: "3px 0 0", fontSize: 11, color: "#1E7A3E", fontWeight: 700 }}><T>{s.etapa_nombre}</T></p>}
        {avisar && <p style={{ margin: "3px 0 0", fontSize: 11, color: "#8A5A00", fontWeight: 700 }}>⏱ <T>llevas días sin que el cliente decida, pregúntale si tiene dudas</T></p>}
      </div>
    </Link>
  )
}

export default function MisVentasPage() {
  const [lista, setLista] = useState<Solicitud[] | null>(null)
  const [error, setError] = useState("")

  useEffect(() => {
    fetch("/vendor/hetna-solicitudes?ocultas=1", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => setLista(d.solicitudes || []))
      .catch((e) => setError(`No se pudo cargar tu embudo de ventas (${e}).`))
  }, [])

  const grupos = useMemo(() => {
    const g: Record<string, Solicitud[]> = { porCotizar: [], cotizado: [], ganado: [], perdido: [] }
    for (const s of lista || []) {
      const p = s.mi_propuesta
      if (!p) {
        // Sin propuesta: "por cotizar" sólo si sigue abierta y no dije "no puedo"
        if (s.estado === "abierta" && !(s.mi_respuesta && s.mi_respuesta.motivo !== "mas_info")) g.porCotizar.push(s)
        continue
      }
      if (p.estado === "elegida") g.ganado.push(s)
      else if (p.estado === "descartada") g.perdido.push(s)
      else if (s.estado === "cerrada" || s.estado === "cancelada") g.perdido.push(s) // se cerró sin resolver mi propuesta
      else g.cotizado.push(s)
    }
    for (const k of Object.keys(g)) g[k].sort((a, b) => +new Date(a.creada) - +new Date(b.creada))
    return g
  }, [lista])

  const resueltas = grupos.ganado.length + grupos.perdido.length
  const tasaCierre = resueltas ? Math.round((grupos.ganado.length / resueltas) * 100) : null
  const dineroEnJuego = grupos.cotizado.reduce((a, s) => a + (s.mi_propuesta?.precio || 0), 0)
  const dineroGanado = grupos.ganado.reduce((a, s) => a + (s.mi_propuesta?.precio || 0), 0)

  return (
    <div style={{ maxWidth: 1200, margin: "0 auto", padding: "24px 16px 80px" }}>
      <h1 style={{ fontSize: 26, fontWeight: 800, margin: 0, color: "#142033", letterSpacing: "-0.02em" }}><T>Mis ventas</T></h1>
      <p style={{ color: "#6B675C", fontSize: 14, margin: "4px 0 16px" }}>
        <T>A quién le falta seguimiento y cuánto llevas cerrado, de un vistazo. Cotiza y responde desde</T>{" "}
        <Link to="/solicitudes" style={{ color: "#C2560A", fontWeight: 700 }}><T>Solicitudes</T></Link>.
      </p>

      {error && <p style={{ color: "#B3261E" }}><T>{error}</T></p>}
      {!lista && !error && <p style={{ color: "#6B675C" }}><T>Cargando…</T></p>}

      {lista && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))", gap: 10, marginBottom: 18 }}>
            <div style={{ ...VIDRIO, padding: 14 }}>
              <p style={{ margin: 0, fontSize: 12, color: "#6B675C" }}><T>Dinero en juego</T></p>
              <p style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 800, color: "#142033" }}>{pesos(dineroEnJuego)}</p>
            </div>
            <div style={{ ...VIDRIO, padding: 14 }}>
              <p style={{ margin: 0, fontSize: 12, color: "#6B675C" }}><T>Ganado</T></p>
              <p style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 800, color: "#1E7A3E" }}>{pesos(dineroGanado)}</p>
            </div>
            <div style={{ ...VIDRIO, padding: 14 }}>
              <p style={{ margin: 0, fontSize: 12, color: "#6B675C" }}><T>Tasa de cierre</T></p>
              <p style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 800, color: "#142033" }}>{tasaCierre === null ? "—" : `${tasaCierre}%`}</p>
            </div>
            <div style={{ ...VIDRIO, padding: 14 }}>
              <p style={{ margin: 0, fontSize: 12, color: "#6B675C" }}><T>Cotizaciones enviadas</T></p>
              <p style={{ margin: "2px 0 0", fontSize: 20, fontWeight: 800, color: "#142033" }}>{grupos.cotizado.length + resueltas}</p>
            </div>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(240px,1fr))", gap: 14 }}>
            {COLUMNAS.map((c) => (
              <div key={c.clave}>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 800, color: c.color, textTransform: "uppercase", letterSpacing: "0.04em" }}><T>{c.nombre}</T></span>
                  <span style={{ fontSize: 12, color: "#6B675C" }}>({grupos[c.clave].length})</span>
                </div>
                <p style={{ margin: "0 0 8px", fontSize: 11, color: "#8A867B" }}><T>{c.ayuda}</T></p>
                {grupos[c.clave].length === 0 && (
                  <div style={{ ...VIDRIO, padding: 14, textAlign: "center", color: "#8A867B", fontSize: 12 }}><T>Nada aquí por ahora.</T></div>
                )}
                {grupos[c.clave].map((s: Solicitud) => (
                  <Tarjeta key={s.id} s={s} />
                ))}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
