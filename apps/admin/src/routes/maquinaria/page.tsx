// Pantalla "Maquinaria" del dashboard: revisión de las máquinas que suben los vendedores
// al catálogo (packages/api/src/lib/maquinas/revision.ts). Publicar, rechazar con motivo
// (le llega al vendedor por correo) y marcar «Fabricado en México» cuando se verificó que
// el taller la fabrica.
import { useCallback, useEffect, useState } from "react"
import type { CSSProperties } from "react"

type Maquina = {
  id: string; titulo: string; handle: string; estado: string; categoria: string; thumbnail: string | null
  imagenes: string[]; descripcion: string; ficha: Record<string, unknown>; etiquetas: string[]
  fabricado_mexico_verificado: boolean; motivo_rechazo: string | null; problemas: string[]; creado: string
  ofertas: { id: string; vendedor: string; correo: string; precio: number | null; datos: Record<string, unknown> }[]
}

const C = { azul: "#142033", tenue: "#6B675C", borde: "#E7E4DC", rojo: "#9B3225", verde: "#14683F", naranja: "#C2560A" }
const caja: CSSProperties = { background: "#fff", border: `1px solid ${C.borde}`, borderRadius: 12, padding: 16, marginBottom: 12 }
const btn = (tipo: "primario" | "normal" | "peligro" = "normal"): CSSProperties => ({
  cursor: "pointer", borderRadius: 8, padding: "7px 12px", fontSize: 13, fontWeight: 700,
  border: tipo === "normal" ? `1px solid ${C.borde}` : 0,
  background: tipo === "primario" ? C.verde : tipo === "peligro" ? C.rojo : "#fff",
  color: tipo === "normal" ? C.azul : "#fff",
})

const tokenLocal = () => { try { return localStorage.getItem("medusa_auth_token") } catch { return null } }
const cabeceras = (): Record<string, string> => { const t = tokenLocal(); return t ? { authorization: `Bearer ${t}` } : {} }
async function api<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  const r = await fetch(`/admin/hetna-maquinas${ruta}`, {
    credentials: "include",
    ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
  })
  const d = (await r.json().catch(() => ({}))) as T & { message?: string }
  if (r.status === 401) throw new Error("Tu sesión terminó. Vuelve a entrar.")
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d
}

const ESTADOS = [{ v: "draft", t: "Por revisar" }, { v: "published", t: "Publicadas" }, { v: "rejected", t: "Rechazadas" }, { v: "comunidad", t: "Preguntas y opiniones" }]
const pesos = (n: number | null) => (n == null ? "—" : `$${Math.round(n).toLocaleString("es-MX")}`)

type Moderacion = {
  preguntas: { id: string; product_id: string; nombre: string; pregunta: string; respuesta: string | null; respondio_nombre: string | null; estado: string; created_at: string }[]
  opiniones: { id: string; product_id: string; taller: string; estrellas: number; texto: string; verificado: boolean; estado: string; created_at: string }[]
}

function Comunidad() {
  const [d, setD] = useState<Moderacion | null>(null)
  const [error, setError] = useState("")
  const cargar = () => api<Moderacion>("/comunidad").then(setD).catch((e) => setError(e.message))
  useEffect(() => { cargar() }, [])
  const moderar = async (tipo: "pregunta" | "opinion", id: string, ocultar: boolean) => {
    try { await api("/comunidad", { tipo, id, ocultar }); cargar() } catch (e) { setError((e as Error).message) }
  }
  if (error) return <div style={{ ...caja, background: "#FCEDEB", color: C.rojo }}>{error}</div>
  if (!d) return <p>Cargando…</p>
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))" }}>
      <div style={caja}>
        <p style={{ fontWeight: 700, margin: "0 0 8px" }}>Opiniones de talleres ({d.opiniones.length})</p>
        {d.opiniones.length === 0 && <p style={{ color: C.tenue, fontSize: 13 }}>Todavía no hay.</p>}
        {d.opiniones.map((o) => (
          <div key={o.id} style={{ borderTop: `1px solid ${C.borde}`, padding: "8px 0", opacity: o.estado === "oculta" ? 0.5 : 1 }}>
            <div style={{ fontSize: 13 }}><b>{o.taller}</b> {o.verificado ? "✔" : ""} · {"★".repeat(o.estrellas)} · {new Date(o.created_at).toLocaleDateString("es-MX")}</div>
            <div style={{ fontSize: 13.5, whiteSpace: "pre-wrap" }}>{o.texto}</div>
            <button type="button" style={{ ...btn(o.estado === "oculta" ? "normal" : "peligro"), marginTop: 4 }} onClick={() => moderar("opinion", o.id, o.estado !== "oculta")}>{o.estado === "oculta" ? "Mostrar" : "Ocultar"}</button>
          </div>
        ))}
      </div>
      <div style={caja}>
        <p style={{ fontWeight: 700, margin: "0 0 8px" }}>Preguntas ({d.preguntas.length})</p>
        {d.preguntas.length === 0 && <p style={{ color: C.tenue, fontSize: 13 }}>Todavía no hay.</p>}
        {d.preguntas.map((p) => (
          <div key={p.id} style={{ borderTop: `1px solid ${C.borde}`, padding: "8px 0", opacity: p.estado === "oculta" ? 0.5 : 1 }}>
            <div style={{ fontSize: 12.5, color: C.tenue }}>{p.nombre} · {p.estado} · {new Date(p.created_at).toLocaleDateString("es-MX")}</div>
            <div style={{ fontSize: 13.5 }}>❓ {p.pregunta}</div>
            {p.respuesta && <div style={{ fontSize: 13.5, color: C.verde }}>↳ {p.respuesta} ({p.respondio_nombre})</div>}
            <button type="button" style={{ ...btn(p.estado === "oculta" ? "normal" : "peligro"), marginTop: 4 }} onClick={() => moderar("pregunta", p.id, p.estado !== "oculta")}>{p.estado === "oculta" ? "Mostrar" : "Ocultar"}</button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default function Maquinaria() {
  const [estado, setEstado] = useState("draft")
  const [lista, setLista] = useState<Maquina[] | null>(null)
  const [error, setError] = useState("")
  const [aviso, setAviso] = useState("")
  const [motivo, setMotivo] = useState<Record<string, string>>({})
  const cargar = useCallback(() => {
    if (estado === "comunidad") return
    setLista(null); setError("")
    api<{ maquinas: Maquina[] }>(`?estado=${estado}`).then((d) => setLista(d.maquinas)).catch((e) => setError(e.message))
  }, [estado])
  useEffect(() => { cargar() }, [cargar])

  const accion = async (m: Maquina, accion: string, extra: Record<string, unknown> = {}) => {
    setError(""); setAviso("")
    try {
      await api(`/${m.id}`, { accion, ...extra })
      setAviso(accion === "publicar" ? `Publicada: ${m.titulo}` : accion === "rechazar" ? `Rechazada: ${m.titulo} (el vendedor recibió el motivo)` : "Listo")
      cargar()
    } catch (e) { setError((e as Error).message) }
  }

  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: 24, color: C.azul }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Maquinaria</h1>
      <p style={{ color: C.tenue, fontSize: 14, margin: "4px 0 16px" }}>
        Máquinas que suben los vendedores al catálogo. Revisa ficha y fotos (fondo blanco, mínimo 4) y publica o rechaza con motivo.
        Las ofertas nuevas sobre un modelo ya publicado salen solas.{" "}
        <a href="/mx/maquinas" target="_blank" rel="noreferrer" style={{ color: C.naranja }}>Ver catálogo</a>
      </p>
      <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        {ESTADOS.map((e) => (
          <button key={e.v} type="button" onClick={() => setEstado(e.v)} style={{ ...btn(), background: estado === e.v ? C.azul : "#fff", color: estado === e.v ? "#fff" : C.azul }}>{e.t}</button>
        ))}
      </div>
      {aviso && <div style={{ ...caja, background: "#E9F6EF", color: C.verde }}>{aviso}</div>}
      {error && <div style={{ ...caja, background: "#FCEDEB", color: C.rojo }}>{error}</div>}
      {estado === "comunidad" ? <Comunidad /> : !lista ? <p>Cargando…</p> : lista.length === 0 ? <div style={{ ...caja, color: C.tenue }}>No hay máquinas en esta lista.</div> : lista.map((m) => (
        <div key={m.id} style={caja}>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", maxWidth: 360 }}>
              {m.imagenes.slice(0, 6).map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" style={{ width: 84, height: 84, objectFit: "contain", border: `1px solid ${C.borde}`, borderRadius: 8 }} /></a>)}
            </div>
            <div style={{ flex: 1, minWidth: 280 }}>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{m.titulo}</div>
              <div style={{ fontSize: 13, color: C.tenue }}>{m.categoria} · {new Date(m.creado).toLocaleString("es-MX")} · {m.imagenes.length} fotos</div>
              {m.problemas.length > 0 && <div style={{ fontSize: 13, color: C.rojo, marginTop: 6 }}>Le falta: {m.problemas.join(" · ")}</div>}
              {m.motivo_rechazo && <div style={{ fontSize: 13, color: C.rojo, marginTop: 6 }}>Rechazada: {m.motivo_rechazo}</div>}
              <details style={{ marginTop: 8 }}>
                <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 600 }}>Ficha técnica y descripción</summary>
                <table style={{ fontSize: 13, marginTop: 6, borderCollapse: "collapse" }}>
                  <tbody>{Object.entries(m.ficha).map(([k, v]) => <tr key={k}><td style={{ color: C.tenue, paddingRight: 12 }}>{k}</td><td>{Array.isArray(v) ? v.join(", ") : String(v)}</td></tr>)}</tbody>
                </table>
                {m.etiquetas.length > 0 && <p style={{ fontSize: 13 }}>Etiquetas: {m.etiquetas.join(", ")}</p>}
                {m.descripcion && <p style={{ fontSize: 13, whiteSpace: "pre-wrap" }}>{m.descripcion}</p>}
              </details>
              <div style={{ marginTop: 8, fontSize: 13 }}>
                {m.ofertas.map((o) => <div key={o.id}>🏷️ <b>{o.vendedor}</b> ({o.correo}) · {pesos(o.precio)} MXN · {String(o.datos.disponibilidad || "")} · {String(o.datos.ciudad_envio || "")}</div>)}
              </div>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
                {m.estado !== "published" && <button type="button" style={btn("primario")} onClick={() => accion(m, "publicar")} disabled={m.problemas.length > 0}>Publicar</button>}
                <label style={{ fontSize: 13, display: "inline-flex", gap: 6, alignItems: "center" }}>
                  <input type="checkbox" checked={m.fabricado_mexico_verificado} onChange={(e) => accion(m, "fabricado_mexico", { valor: e.target.checked })} />
                  🇲🇽 Fabricado en México (verificado)
                </label>
                {m.estado !== "rejected" && (
                  <>
                    <input value={motivo[m.id] || ""} onChange={(e) => setMotivo({ ...motivo, [m.id]: e.target.value })} placeholder="Motivo del rechazo (le llega al vendedor)" style={{ flex: 1, minWidth: 220, border: `1px solid ${C.borde}`, borderRadius: 8, padding: "6px 10px", fontSize: 13 }} />
                    <button type="button" style={btn("peligro")} onClick={() => accion(m, "rechazar", { motivo: motivo[m.id] || "" })}>Rechazar</button>
                  </>
                )}
                {m.estado === "published" && <a href={`/mx/maquinas/${m.categoria}/${m.handle}`} target="_blank" rel="noreferrer" style={{ fontSize: 13, color: C.naranja }}>Ver en la tienda</a>}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export const config = {
  label: "Maquinaria",
  nested: "/verificaciones",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="8" width="18" height="10" rx="2" />
      <path d="M7 8V5h10v3M7 18v2M17 18v2" />
    </svg>
  ),
}
