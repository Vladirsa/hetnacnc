// Pantalla "Casos por atender": la bandeja única (packages/api/src/lib/bandeja.ts).
// Todo lo que alguien de HETNA tiene que contestar o resolver, con folio, estado
// y fecha límite. Lo vencido sale primero.
import { useCallback, useEffect, useState } from "react"
import type { CSSProperties } from "react"

type Caso = {
  id: string
  folio: string
  origen: string
  origen_nombre: string
  titulo: string
  detalle: string | null
  contacto_nombre: string | null
  contacto_email: string | null
  contacto_tel: string | null
  url: string | null
  borrador: string | null
  estado: "nuevo" | "en_proceso" | "espera" | "resuelto"
  estado_nombre: string
  veces: number
  historial: { cuando: string; que: string }[]
  vence_en: string
  vencido: boolean
  creado: string
  resuelto_solo: boolean
}

const cabeceras = (): Record<string, string> => {
  try {
    const t = localStorage.getItem("medusa_auth_token")
    return t ? { authorization: `Bearer ${t}` } : {}
  } catch {
    return {}
  }
}
const pedir = async (ruta: string, cuerpo?: unknown) => {
  const r = await fetch(`/admin/hetna-bandeja${ruta}`, {
    credentials: "include",
    headers: { ...cabeceras(), ...(cuerpo ? { "content-type": "application/json" } : {}) },
    ...(cuerpo ? { method: "POST", body: JSON.stringify(cuerpo) } : {}),
  })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.message || "No se pudo. Intenta de nuevo.")
  return d
}
const fecha = (d: string) => new Date(d).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
const numeroWa = (t: string) => {
  const n = t.replace(/\D/g, "")
  return n.length === 10 ? `52${n}` : n
}

const S: Record<string, CSSProperties> = {
  page: { maxWidth: 900, margin: "0 auto", padding: "24px 16px 80px" },
  card: { background: "#fff", color: "#142033", border: "1px solid #E7E4DC", borderRadius: 12, padding: 16, marginBottom: 12 },
  meta: { color: "#6B675C", fontSize: 13, margin: "4px 0 0" },
  caja: { background: "#F7F5F0", borderRadius: 10, padding: 12, marginTop: 10, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontSize: 14 },
  fila: { display: "flex", flexWrap: "wrap", gap: 8, marginTop: 12, alignItems: "center" },
  btn: { background: "#C2560A", color: "#fff", border: 0, borderRadius: 8, padding: "10px 16px", fontWeight: 700, fontSize: 14, cursor: "pointer" },
  btn2: { background: "#fff", color: "#142033", border: "1px solid #C9C5BA", borderRadius: 8, padding: "10px 14px", fontWeight: 600, fontSize: 14, cursor: "pointer", textDecoration: "none" },
  input: { border: "1px solid #C9C5BA", borderRadius: 8, padding: "10px 12px", fontSize: 14, background: "#fff", color: "#142033", width: "100%", boxSizing: "border-box" },
  etiqueta: { borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 },
}
const COLOR: Record<string, CSSProperties> = {
  nuevo: { color: "#1F4E8C", background: "#E8F0FB" },
  en_proceso: { color: "#8A5A00", background: "#FFF6DB" },
  espera: { color: "#6B675C", background: "#EFECE4" },
  resuelto: { color: "#1E7B3A", background: "#E7F5EC" },
}

function Tarjeta({ c, alCambiar }: { c: Caso; alCambiar: () => void }) {
  const [nota, setNota] = useState("")
  const [dias, setDias] = useState("2")
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState("")
  const [copiado, setCopiado] = useState(false)
  const mover = async (accion: string) => {
    setOcupado(true)
    setError("")
    try {
      await pedir(`/${c.id}`, { accion, nota, dias: Number(dias) })
      setNota("")
      alCambiar()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(c.borrador || "")
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    } catch {
      setError("No se pudo copiar. Selecciona el texto y cópialo.")
    }
  }
  return (
    <div style={{ ...S.card, ...(c.vencido ? { borderColor: "#E3A19B" } : {}) }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
        <b style={{ fontSize: 13 }}>{c.folio}</b>
        <span style={{ ...S.etiqueta, ...COLOR[c.estado] }}>{c.estado_nombre}</span>
        <span style={{ ...S.etiqueta, background: "#EFECE4", color: "#142033" }}>{c.origen_nombre}</span>
        {c.vencido && <span style={{ ...S.etiqueta, background: "#FBE9E7", color: "#B3261E" }}>Vencido</span>}
        {c.veces > 1 && <span style={{ ...S.etiqueta, background: "#EFECE4", color: "#142033" }}>{c.veces} mensajes</span>}
      </div>
      <h2 style={{ fontSize: 16, fontWeight: 700, margin: "8px 0 0" }}>{c.titulo}</h2>
      <p style={S.meta}>
        Llegó el {fecha(c.creado)}
        {c.estado === "resuelto" ? "" : ` · ${c.estado === "espera" ? "revisar" : "atender"} antes del ${fecha(c.vence_en)}`}
      </p>
      {(c.contacto_nombre || c.contacto_email || c.contacto_tel) && (
        <p style={{ ...S.meta, color: "#142033" }}>{[c.contacto_nombre, c.contacto_email, c.contacto_tel].filter(Boolean).join(" · ")}</p>
      )}
      {c.detalle && <div style={S.caja}>{c.detalle}</div>}
      {c.borrador && (
        <details style={{ marginTop: 10 }}>
          <summary style={{ cursor: "pointer", fontWeight: 600, fontSize: 14 }}>{c.origen === "venta" ? "Mensaje sugerido" : "Respuesta sugerida"}</summary>
          <div style={S.caja}>{c.borrador}</div>
          <button type="button" style={{ ...S.btn2, marginTop: 8 }} onClick={copiar}>{copiado ? "Copiado" : "Copiar mensaje"}</button>
        </details>
      )}
      <div style={S.fila}>
        {c.contacto_tel && <a style={S.btn2} href={`https://wa.me/${numeroWa(c.contacto_tel)}${c.origen === "venta" && c.borrador ? `?text=${encodeURIComponent(c.borrador)}` : ""}`} target="_blank" rel="noreferrer">Abrir WhatsApp</a>}
        {c.contacto_email && <a style={S.btn2} href={`mailto:${c.contacto_email}`}>Escribir correo</a>}
        {c.url && <a style={S.btn2} href={c.url} target="_blank" rel="noreferrer">Ver en HETNA</a>}
      </div>
      <input style={{ ...S.input, marginTop: 12 }} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={900} placeholder="Nota (opcional): qué le contestaste, en qué quedaron" aria-label={`Nota de ${c.folio}`} />
      <div style={S.fila}>
        {c.estado === "resuelto" ? (
          <button type="button" style={S.btn2} disabled={ocupado} onClick={() => mover("reabrir")}>Reabrir</button>
        ) : (
          <>
            <button type="button" style={S.btn} disabled={ocupado} onClick={() => mover("resolver")}>Resuelto</button>
            {c.estado !== "en_proceso" && <button type="button" style={S.btn2} disabled={ocupado} onClick={() => mover("en_proceso")}>Lo estoy viendo</button>}
            <button type="button" style={S.btn2} disabled={ocupado} onClick={() => mover("espera")}>Ya contesté, recuérdame en</button>
            <select style={{ ...S.input, width: "auto" }} value={dias} onChange={(e) => setDias(e.target.value)} aria-label="Días para volver a revisar">
              {[1, 2, 3, 5, 7, 15].map((d) => <option key={d} value={d}>{d === 1 ? "1 día" : `${d} días`}</option>)}
            </select>
          </>
        )}
        <button type="button" style={S.btn2} disabled={ocupado || !nota.trim()} onClick={() => mover("nota")}>Guardar nota</button>
      </div>
      {error && <p role="alert" style={{ color: "#B3261E", fontSize: 14, margin: "8px 0 0" }}>{error}</p>}
      <details style={{ marginTop: 10 }}>
        <summary style={{ cursor: "pointer", fontSize: 13, color: "#6B675C" }}>Historial</summary>
        <ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 13, color: "#6B675C" }}>
          {c.historial.map((h, i) => <li key={i}>{fecha(h.cuando)}: {h.que}</li>)}
        </ul>
      </details>
    </div>
  )
}

function Nuevo({ alCrear }: { alCrear: () => void }) {
  const vacio = { titulo: "", detalle: "", contacto_nombre: "", contacto_tel: "", contacto_email: "" }
  const [d, setD] = useState(vacio)
  const [error, setError] = useState("")
  const campo = (k: keyof typeof vacio, etiqueta: string) => (
    <label style={{ display: "block", fontSize: 13, fontWeight: 600, marginTop: 10 }}>
      {etiqueta}
      <input style={{ ...S.input, marginTop: 4 }} value={d[k]} onChange={(e) => setD({ ...d, [k]: e.target.value })} />
    </label>
  )
  return (
    <details style={S.card}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>Anotar un caso a mano</summary>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setError("")
          try {
            await pedir("", d)
            setD(vacio)
            alCrear()
          } catch (x) {
            setError((x as Error).message)
          }
        }}
      >
        {campo("titulo", "¿De qué se trata?")}
        {campo("detalle", "Detalle")}
        {campo("contacto_nombre", "Nombre")}
        {campo("contacto_tel", "WhatsApp o teléfono")}
        {campo("contacto_email", "Correo")}
        <button style={{ ...S.btn, marginTop: 12 }} disabled={!d.titulo.trim()}>Guardar caso</button>
        {error && <p role="alert" style={{ color: "#B3261E", fontSize: 14 }}>{error}</p>}
      </form>
    </details>
  )
}

export default function Casos() {
  const [ver, setVer] = useState<"abiertos" | "resueltos">("abiertos")
  const [casos, setCasos] = useState<Caso[] | null>(null)
  const [soloVentas, setSoloVentas] = useState(false)
  const [error, setError] = useState("")
  const cargar = useCallback(async () => {
    setError("")
    try {
      setCasos((await pedir(`?ver=${ver}`)).casos)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [ver])
  useEffect(() => {
    setCasos(null)
    cargar()
  }, [cargar])
  const visibles = casos && soloVentas ? casos.filter((c) => c.origen === "venta") : casos
  const vencidos = (visibles || []).filter((c) => c.vencido).length
  return (
    <div style={S.page}>
      <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0 }}>Casos por atender</h1>
      <p style={S.meta}>Correos, WhatsApp, reclamos, pedidos atrasados, solicitudes sin cotizar y ventas por cerrar, en una sola lista. Lo más urgente va primero.</p>
      <div style={{ ...S.fila, marginBottom: 14 }}>
        {(["abiertos", "resueltos"] as const).map((v) => (
          <button key={v} type="button" aria-pressed={ver === v} onClick={() => setVer(v)} style={{ ...S.btn2, borderRadius: 999, ...(ver === v ? { background: "#142033", color: "#fff" } : {}) }}>
            {v === "abiertos" ? "Abiertos" : "Resueltos"}
          </button>
        ))}
        <button type="button" aria-pressed={soloVentas} onClick={() => setSoloVentas(!soloVentas)} style={{ ...S.btn2, borderRadius: 999, ...(soloVentas ? { background: "#142033", color: "#fff" } : {}) }}>Sólo ventas</button>
        {ver === "abiertos" && visibles && <b style={{ fontSize: 14 }}>{visibles.length} abierto(s){vencidos ? ` · ${vencidos} vencido(s)` : ""}</b>}
      </div>
      {ver === "abiertos" && <Nuevo alCrear={cargar} />}
      {error && <p role="alert" style={{ color: "#B3261E" }}>{error}</p>}
      {!casos && !error && <p style={S.meta}>Cargando…</p>}
      {visibles && !visibles.length && <div style={S.card}>{soloVentas ? "No hay ventas en esta lista." : ver === "abiertos" ? "Todo atendido: no hay casos abiertos." : "Todavía no hay casos resueltos."}</div>}
      {(visibles || []).map((c) => <Tarjeta key={c.id} c={c} alCambiar={cargar} />)}
    </div>
  )
}

export const config = {
  label: "Casos por atender",
  rank: 1,
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.5 5h13L22 12v6a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-6z" />
    </svg>
  ),
}
