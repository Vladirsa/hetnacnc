// Pantalla "Resultados" del dashboard (menú lateral).
// El embudo de licitaciones: de las solicitudes que llegaron en el periodo,
// cuántas reciben propuesta, se eligen, se pagan y se entregan; en qué paso se
// pierden; cuánto tarda cada paso; si los recordatorios y las ampliaciones
// sirven, y la lista de las que están atoradas hoy para actuar.
import { useEffect, useState } from "react"
import type { CSSProperties } from "react"
import { aCsv, aTexto, filasDeResultados } from "./exportar"

type Datos = {
  dias: number
  pasos: { creadas: number; difundidas: number; con_propuesta: number; elegidas: number; pagadas: number; entregadas: number }
  perdidas: Record<string, number>
  tiempos_horas: { primera_propuesta: number | null; elegir: number | null; pagar: number | null }
  propuestas_por_solicitud: number | null
  talleres_avisados_promedio: number | null
  respuesta_talleres_pct: number | null
  ampliadas: { total: number; con_propuesta_despues: number }
  recordatorios: Record<string, { enviados: number; avanzaron: number }>
  motivos_no_cotizar: Record<string, number>
  semanas: { semana: string; creadas: number; pagadas: number }[]
  atoradas: { folio: string; motivo: string; dias: number; cliente: string; liga: string }[]
}

const C = {
  borde: "var(--border-base, #e5e5e5)",
  fondo: "var(--bg-base, #ffffff)",
  suave: "var(--bg-subtle, #f7f7f5)",
  texto: "var(--fg-base, #1b1b18)",
  tenue: "var(--fg-subtle, #6b6a63)",
  azul: "#142033",
  naranja: "#C2560A",
  rojo: "#b42318",
  verde: "#1E7B3A",
}
const caja: CSSProperties = { background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 12, padding: 16, marginBottom: 14 }
const h2: CSSProperties = { margin: "0 0 10px", fontSize: 15, fontWeight: 700, color: C.texto }
const tenue: CSSProperties = { color: C.tenue, fontSize: 12 }

const PASOS: [keyof Datos["pasos"], string][] = [
  ["creadas", "Solicitudes"],
  ["difundidas", "Enviadas a talleres"],
  ["con_propuesta", "Con al menos una propuesta"],
  ["elegidas", "Eligieron taller"],
  ["pagadas", "Pagadas"],
  ["entregadas", "Entregadas"],
]
const PERDIDAS: Record<string, string> = {
  sin_revisar: "Esperan revisión de HETNA",
  sin_propuestas_abiertas: "Abiertas, todavía sin propuestas",
  sin_propuestas_cerradas: "Cerraron sin ninguna propuesta",
  sin_elegir: "Tienen propuestas y no eligen",
  sin_pagar: "Eligieron y no pagan",
  canceladas: "Canceladas",
}
const RECORDATORIO: Record<string, [string, string]> = {
  elegir: ["Cliente: propuestas sin elegir", "eligieron después"],
  pagar: ["Cliente: elegida sin pagar", "pagaron después"],
  contra: ["Taller: contraoferta sin responder", "respondieron"],
  hito: ["Taller: hito atrasado", "lo marcaron listo"],
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "—")
const tiempo = (h: number | null) => (h == null ? "—" : h < 48 ? `${Math.round(h)} h` : `${Math.round((h / 24) * 10) / 10} días`)

async function cargar<T = Datos>(dias: number, ruta = "/admin/hetna-licitaciones/embudo"): Promise<T> {
  let token: string | null = null
  try {
    token = localStorage.getItem("medusa_auth_token")
  } catch {
    /* sin almacenamiento */
  }
  const r = await fetch(`${ruta}?dias=${dias}`, {
    credentials: "include",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  const d = await r.json().catch(() => ({}))
  if (r.status === 401) throw new Error("No se pudo verificar tu sesión. Cierra sesión, vuelve a entrar y recarga.")
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d as T
}

// --- Embudo de compra: herramientas del Estudio y tienda ---
type Paso = { id: string; nombre: string; n: number }
type Tienda = Embudo & { carritos?: number; pedidos_pagados?: number; de_whatsapp?: number; de_casa?: number }
type Embudo = { pasos: Paso[]; perdida: { de: string; a: string; pct: number } | null }
type FilaHerramienta = {
  herramienta: string; nombre: string; vista: number; diseno: number; precio: number
  descarga: number; cotizar: number; fabricar: number; correo: number; solicitudes: number
}
type PasoAsistente = { paso: string; nombre: string; n: number }
type Asistente = { total: Embudo; pasos: PasoAsistente[]; por_origen: { origen: string; vieron: number; empezaron: number; datos: number; enviadas: number }[]; desde?: string }
type Talleres = {
  pasos: { id: string; nombre: string; n: number }[]
  atorados: { id: string; nombre: string; n: number }[]
  perdida: { de: string; a: string; pct: number } | null
  periodo: { solicitudes: number; sin_propuesta: number; propuestas: number; talleres_app_avisados: number; avisos: number }
  suspendidos: number
  app?: { talleres: number; con_estado: number; problema: string | null }
}
type DatosCompra = {
  dias: number
  asistente?: Asistente | null
  talleres?: Talleres | null
  herramientas: { total: Embudo; por_herramienta: FilaHerramienta[]; desde?: string } | null
  tienda: Tienda | null
}

/** Talleres: en qué paso del alta se quedan antes de poder cotizar. */
export function EmbudoTalleres({ t }: { t: Talleres }) {
  const celda: CSSProperties = { padding: "5px 6px", textAlign: "right" }
  const e: Embudo = { pasos: t.pasos, perdida: t.perdida }
  const p = t.periodo
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 14, alignItems: "start" }}>
      <div style={caja}>
        <p style={h2}>Talleres: del registro a la primera propuesta</p>
        <Barras e={e} nota="Foto de hoy. Cada paso cuenta sólo a quienes pasaron los anteriores; no cuenta las cuentas de la casa ni las suspendidas." />
      </div>
      <div style={caja}>
        <p style={h2}>Dónde está parado cada taller</p>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <tbody>
            {t.atorados.map((a) => (
              <tr key={a.id} style={{ borderTop: `1px solid ${C.borde}` }}>
                <td style={{ ...celda, textAlign: "left" }}>{a.nombre}</td>
                <td style={{ ...celda, fontWeight: 700, color: a.n ? C.rojo : C.tenue }}>{a.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ ...h2, marginTop: 14 }}>En el periodo</p>
        <p style={{ margin: 0, fontSize: 13 }}>
          <strong>{p.solicitudes}</strong> solicitudes llegaron; <strong style={{ color: p.sin_propuesta ? C.rojo : C.verde }}>{p.sin_propuesta}</strong> siguen sin ninguna propuesta.
          Se mandaron <strong>{p.propuestas}</strong> propuestas. A <strong>{p.talleres_app_avisados}</strong> talleres de la app se les avisó ({p.avisos} avisos).
        </p>
        {t.app && (
          <p style={{ margin: "8px 0 0", fontSize: 13, color: t.app.problema ? C.rojo : C.texto }}>
            {t.app.problema
              ? `No se puede avisar a los talleres de la app: ${t.app.problema}`
              : `En la app hay ${t.app.talleres} talleres a los que se les puede avisar; de ${t.app.con_estado} se sabe el estado (a los demás se les avisa sólo si faltan talleres cerca).`}
          </p>
        )}
      </div>
    </div>
  )
}

function Barras({ e, nota }: { e: Embudo; nota?: string }) {
  const primero = e.pasos[0]?.n || 0
  return (
    <>
      {e.pasos.map((p, i) => {
        const ancho = primero ? Math.max(2, (Math.min(p.n, primero) / primero) * 100) : 0
        const previo = i ? e.pasos[i - 1].n : 0
        return (
          <div key={p.id} style={{ display: "grid", gridTemplateColumns: "minmax(150px, 230px) 1fr 140px", gap: 10, alignItems: "center", margin: "6px 0" }}>
            <span style={{ fontSize: 13 }}>{p.nombre}</span>
            <div style={{ background: C.suave, borderRadius: 6, height: 20, overflow: "hidden" }}>
              <div style={{ width: `${ancho}%`, height: "100%", background: i === e.pasos.length - 1 ? C.verde : C.azul, borderRadius: 6 }} />
            </div>
            <span style={{ fontSize: 13, fontWeight: 700 }}>
              {p.n} <span style={{ ...tenue, fontWeight: 400 }}>{i ? `(${pct(p.n, previo)} del anterior)` : ""}</span>
            </span>
          </div>
        )
      })}
      {e.perdida && e.perdida.pct > 0 && (
        <p style={{ margin: "10px 0 0", fontSize: 13, background: "#FFF8EE", padding: "8px 10px", borderRadius: 8 }}>
          Donde más se pierde: de <strong>{e.perdida.de.toLowerCase()}</strong> a <strong>{e.perdida.a.toLowerCase()}</strong> (se va el {e.perdida.pct}%).
        </p>
      )}
      {nota && <p style={{ ...tenue, margin: "8px 0 0" }}>{nota}</p>}
    </>
  )
}

/** Aviso si el conteo nuevo (sólo personas) empezó a la mitad del periodo. */
const desdeNota = (desde?: string) => (desde ? ` Cuenta desde el ${desde.split("-").reverse().join("/")}: a finales de dic 2026 cambió para no contar robots ni a quien sólo pasa por la página, y lo de antes no se suma.` : "")

const PREGUNTAS = new Set(["visto", "empezo", "forma", "lugar", "material", "grosor", "tamano", "cantidad", "idea", "datos", "enviada"])

const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`
/** Los números en piezas y lo que se dejó fuera, para que cuadre con la lista de pedidos. */
function notaTienda(t: Tienda): string {
  const partes = [cuantos(t.carritos ?? 0, "carrito con productos", "carritos con productos")]
  if (t.de_whatsapp) partes.push(`${t.de_whatsapp} de WhatsApp`)
  partes.push(cuantos(t.pedidos_pagados ?? 0, "pedido pagado", "pedidos pagados"))
  return `${partes.join(", ")}.${t.de_casa ? ` No se ${t.de_casa === 1 ? "cuenta 1 carrito" : `cuentan ${t.de_casa} carritos`} de la casa (quien entra al panel o usa un aparato marcado).` : ""}`
}

/** Cotizador de /cotizar: a qué pregunta llega la gente y cuántos mandan la solicitud. */
export function EmbudoAsistente({ a }: { a: Asistente }) {
  const celda: CSSProperties = { padding: "5px 6px", textAlign: "right" }
  const empezaron = a.pasos.find((p) => p.paso === "empezo")?.n || 0
  const preguntas = a.pasos.filter((p) => PREGUNTAS.has(p.paso) && (p.n > 0 || p.paso === "enviada"))
  const extras = a.pasos.filter((p) => !PREGUNTAS.has(p.paso))
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 14, alignItems: "start" }}>
      <div style={caja}>
        <p style={h2}>Cotizador (personas)</p>
        <Barras e={a.total}
          nota={`Se cuenta una vez por persona, paso y página de entrada en cada visita. «Vieron» = lo tuvieron en pantalla; «empezaron» = lo tocaron. Lo que pasa después de mandar la solicitud está en Licitaciones, abajo.${desdeNota(a.desde)}`} />
      </div>
      <div style={caja}>
        <p style={h2}>Paso por paso</p>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <tbody>
            {preguntas.map((p) => (
              <tr key={p.paso} style={{ borderTop: `1px solid ${C.borde}` }}>
                <td style={{ ...celda, textAlign: "left" }}>{p.nombre}</td>
                <td style={{ ...celda, fontWeight: 700 }}>{p.n}</td>
                <td style={{ ...celda, ...tenue }}>{p.paso === "visto" || p.paso === "empezo" ? "" : pct(p.n, empezaron)}</td>
              </tr>
            ))}
            {extras.map((p) => (
              <tr key={p.paso} style={{ borderTop: `1px solid ${C.borde}`, color: C.tenue }}>
                <td style={{ ...celda, textAlign: "left" }}>{p.nombre}</td>
                <td style={celda}>{p.n}</td>
                <td style={celda} />
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ ...tenue, margin: "8px 0 0" }}>Forma, lugar, material, grosor y tamaño sólo salen según lo que elige la persona; el % es sobre quienes empezaron.</p>
      </div>
      {a.por_origen.length > 0 && (
        <div style={{ ...caja, overflowX: "auto", gridColumn: "1 / -1" }}>
          <p style={h2}>Por página de entrada</p>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ color: C.tenue }}>
                <th style={{ ...celda, textAlign: "left" }}>Página</th><th style={celda}>Lo ven</th><th style={celda}>Empiezan</th><th style={celda}>Llegan a datos</th><th style={celda}>Mandan</th>
              </tr>
            </thead>
            <tbody>
              {a.por_origen.map((o) => (
                <tr key={o.origen} style={{ borderTop: `1px solid ${C.borde}` }}>
                  <td style={{ ...celda, textAlign: "left", fontWeight: 600 }}>{o.origen === "general" ? "/cotizar (general)" : o.origen}</td>
                  <td style={celda}>{o.vieron}</td>
                  <td style={celda}>{o.empezaron}</td>
                  <td style={celda}>{o.datos}</td>
                  <td style={{ ...celda, fontWeight: 700, color: o.enviadas ? C.verde : C.texto }}>{o.enviadas} <span style={tenue}>{pct(o.enviadas, o.empezaron)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

export function EmbudoCompra({ d }: { d: DatosCompra }) {
  const filas = d.herramientas?.por_herramienta || []
  const celda: CSSProperties = { padding: "5px 6px", textAlign: "right" }
  return (
    <>
      {d.talleres && <EmbudoTalleres t={d.talleres} />}
      {d.asistente ? <EmbudoAsistente a={d.asistente} /> : <p style={tenue}>No se pudo leer el embudo del cotizador.</p>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(420px, 1fr))", gap: 14 }}>
        <div style={caja}>
          <p style={h2}>Herramientas del Estudio (personas)</p>
          {d.herramientas ? (
            <Barras e={d.herramientas.total}
              nota={`Se cuenta una vez por persona y herramienta en cada visita. «Vieron el precio» sólo existe en las herramientas que muestran precio.${desdeNota(d.herramientas.desde)}`} />
          ) : <p style={tenue}>No se pudo leer el uso de herramientas.</p>}
        </div>
        <div style={caja}>
          <p style={h2}>Tienda (personas)</p>
          {d.tienda ? (
            <Barras e={d.tienda}
              nota={`Personas distintas, no carritos: ${notaTienda(d.tienda)} «Escribieron sus datos» = guardaron correo y dirección (o correo y nombre, si es digital). Hasta el 25 dic 2026 esto contaba carritos, también los de prueba.`} />
          ) : <p style={tenue}>No se pudo leer la tienda.</p>}
        </div>
      </div>
      {filas.length > 0 && (
        <div style={{ ...caja, overflowX: "auto" }}>
          <p style={h2}>Por herramienta</p>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
            <thead>
              <tr style={{ color: C.tenue }}>
                <th style={{ ...celda, textAlign: "left" }}>Herramienta</th>
                <th style={celda}>Abren</th><th style={celda}>Diseñan</th><th style={celda}>Ven precio</th>
                <th style={celda}>Descargan</th><th style={celda}>Cotizan o fabrican</th><th style={celda}>Correo</th><th style={celda}>Solicitudes</th>
              </tr>
            </thead>
            <tbody>
              {filas.map((f) => (
                <tr key={f.herramienta} style={{ borderTop: `1px solid ${C.borde}` }}>
                  <td style={{ ...celda, textAlign: "left", fontWeight: 600 }}>{f.nombre || f.herramienta}</td>
                  <td style={celda}>{f.vista}</td>
                  <td style={celda}>{f.diseno} <span style={tenue}>{pct(f.diseno, f.vista)}</span></td>
                  <td style={celda}>{f.precio || "—"}</td>
                  <td style={celda}>{f.descarga}</td>
                  <td style={celda}>{f.cotizar + f.fabricar}</td>
                  <td style={celda}>{f.correo}</td>
                  <td style={{ ...celda, fontWeight: 700, color: f.solicitudes ? C.verde : C.texto }}>{f.solicitudes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function Tile({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div style={{ ...caja, marginBottom: 0, flex: "1 1 170px" }}>
      <p style={{ ...tenue, margin: 0 }}>{titulo}</p>
      <p style={{ margin: "4px 0 0", fontSize: 24, fontWeight: 700, color: C.azul }}>{valor}</p>
      {nota && <p style={{ ...tenue, margin: "2px 0 0" }}>{nota}</p>}
    </div>
  )
}

export default function Resultados() {
  const [dias, setDias] = useState(30)
  const [d, setD] = useState<Datos | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [compra, setCompra] = useState<DatosCompra | null>(null)
  const [errorCompra, setErrorCompra] = useState<string | null>(null)

  useEffect(() => {
    setD(null)
    setError(null)
    setCompra(null)
    setErrorCompra(null)
    cargar(dias).then(setD).catch((e) => setError(e.message))
    cargar<DatosCompra>(dias, "/admin/hetna-embudo").then(setCompra).catch((e) => setErrorCompra(e.message))
  }, [dias])

  const [aviso, setAviso] = useState<string | null>(null)
  const filas = () => filasDeResultados(dias, compra, d)
  const bajar = () => {
    const blob = new Blob(["\ufeff" + aCsv(filas())], { type: "text/csv;charset=utf-8" })
    const a = document.createElement("a")
    a.href = URL.createObjectURL(blob)
    a.download = `resultados-hetna-${dias}d-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  }
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(aTexto(filas()))
      setAviso("Copiado. Pégalo en la conversación.")
    } catch {
      setAviso("No se pudo copiar; usa «Exportar CSV».")
    }
    setTimeout(() => setAviso(null), 4000)
  }

  return (
    <div style={{ padding: 24, maxWidth: 1000, color: C.texto }}>
      <h1 style={{ margin: "0 0 4px", fontSize: 22 }}>Resultados</h1>
      <p style={{ ...tenue, margin: "0 0 14px", fontSize: 13 }}>
        Hasta dónde llega la gente, dónde se pierde y qué hacer hoy.
      </p>
      <div style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {[7, 30, 90].map((n) => (
          <button key={n} type="button" onClick={() => setDias(n)}
            style={{ cursor: "pointer", borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 600, border: "none",
              background: dias === n ? C.azul : C.suave, color: dias === n ? "#fff" : C.texto }}>
            {n} días
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" onClick={bajar} disabled={!compra && !d}
          style={{ cursor: "pointer", borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 600, border: `1px solid ${C.borde}`, background: C.fondo, color: C.texto }}>
          Exportar CSV
        </button>
        <button type="button" onClick={copiar} disabled={!compra && !d}
          style={{ cursor: "pointer", borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 600, border: `1px solid ${C.borde}`, background: C.fondo, color: C.texto }}>
          Copiar como texto
        </button>
      </div>
      {aviso && <p style={{ ...tenue, margin: "-6px 0 10px" }}>{aviso}</p>}
      <h2 style={{ margin: "4px 0 4px", fontSize: 18 }}>Embudo de compra</h2>
      <p style={{ ...tenue, margin: "0 0 10px", fontSize: 13 }}>De quien abre una herramienta o arma un carrito hasta quien paga, en los últimos {dias} días.</p>
      <p style={{ ...tenue, margin: "0 0 10px", fontSize: 13 }}>
        Para que tus propias visitas no cuenten, abre{" "}
        <a href="https://hetnacnc.com/mx/no-contar" target="_blank" rel="noreferrer">hetnacnc.com/mx/no-contar</a>{" "}
        en cada computadora y celular del equipo y toca «No contar este aparato».
      </p>
      {errorCompra ? <p style={{ color: C.rojo }}>{errorCompra}</p> : !compra ? <p style={tenue}>Cargando…</p> : <EmbudoCompra d={compra} />}
      <h2 style={{ margin: "18px 0 10px", fontSize: 18 }}>Licitaciones</h2>
      {error ? <p style={{ color: C.rojo }}>{error}</p> : !d ? <p style={tenue}>Cargando…</p> : <Panel d={d} />}
    </div>
  )
}

/** Lo que se dibuja con los datos ya cargados. */
export function Panel({ d }: { d: Datos }) {
  const maxSemana = Math.max(1, ...d.semanas.map((s) => s.creadas))
  // El paso con la peor conversión es donde más se pierde
  let peor: { de: string; a: string; tasa: number } | null = null
  {
    for (let i = 1; i < PASOS.length; i++) {
      const a = d.pasos[PASOS[i - 1][0]], b = d.pasos[PASOS[i][0]]
      if (a >= 3 && (!peor || b / a < peor.tasa)) peor = { de: PASOS[i - 1][1], a: PASOS[i][1], tasa: b / a }
    }
  }

  return (
    <>
          <div style={caja}>
            <p style={h2}>Embudo</p>
            {PASOS.map(([k, nombre], i) => {
              const n = d.pasos[k]
              const ancho = d.pasos.creadas ? Math.max(2, (n / d.pasos.creadas) * 100) : 0
              const previo = i ? d.pasos[PASOS[i - 1][0]] : 0
              return (
                <div key={k} style={{ display: "grid", gridTemplateColumns: "190px 1fr 150px", gap: 10, alignItems: "center", margin: "6px 0" }}>
                  <span style={{ fontSize: 13 }}>{nombre}</span>
                  <div style={{ background: C.suave, borderRadius: 6, height: 22, overflow: "hidden" }}>
                    <div style={{ width: `${ancho}%`, height: "100%", background: i === PASOS.length - 1 ? C.verde : C.azul, borderRadius: 6 }} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>
                    {n} <span style={{ ...tenue, fontWeight: 400 }}>{i ? `(${pct(n, previo)} del anterior)` : ""}</span>
                  </span>
                </div>
              )
            })}
            {peor && peor.tasa < 1 && (
              <p style={{ margin: "10px 0 0", fontSize: 13, background: "#FFF8EE", padding: "8px 10px", borderRadius: 8 }}>
                Donde más se pierde: de <strong>{peor.de.toLowerCase()}</strong> a <strong>{peor.a.toLowerCase()}</strong> (sólo pasa el {Math.round(peor.tasa * 100)}%).
              </p>
            )}
          </div>

          <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 14 }}>
            <Tile titulo="Hasta la primera propuesta" valor={tiempo(d.tiempos_horas.primera_propuesta)} nota="mediana, desde que se envía a talleres" />
            <Tile titulo="De la primera propuesta a elegir" valor={tiempo(d.tiempos_horas.elegir)} nota="mediana" />
            <Tile titulo="De elegir a pagar" valor={tiempo(d.tiempos_horas.pagar)} nota="mediana" />
            <Tile titulo="Propuestas por solicitud" valor={d.propuestas_por_solicitud == null ? "—" : String(d.propuestas_por_solicitud)} nota="de las que recibieron alguna" />
            <Tile titulo="Talleres avisados" valor={d.talleres_avisados_promedio == null ? "—" : String(d.talleres_avisados_promedio)}
              nota={d.respuesta_talleres_pct == null ? "promedio por solicitud" : `promedio; cotiza el ${d.respuesta_talleres_pct}%`} />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14 }}>
            <div style={caja}>
              <p style={h2}>Dónde se quedaron</p>
              {Object.entries(PERDIDAS).map(([k, t]) => (
                <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0", borderBottom: `1px dashed ${C.borde}` }}>
                  <span>{t}</span><strong style={{ color: d.perdidas[k] ? C.naranja : C.tenue }}>{d.perdidas[k] || 0}</strong>
                </div>
              ))}
            </div>

            <div style={caja}>
              <p style={h2}>¿Sirven los recordatorios?</p>
              {Object.keys(d.recordatorios).length === 0 ? <p style={tenue}>Todavía no sale ningún recordatorio en este periodo.</p> :
                Object.entries(d.recordatorios).map(([k, r]) => (
                  <div key={k} style={{ fontSize: 13, padding: "4px 0", borderBottom: `1px dashed ${C.borde}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span>{RECORDATORIO[k]?.[0] || k}</span><strong>{r.enviados}</strong>
                    </div>
                    <span style={tenue}>{r.avanzaron} {RECORDATORIO[k]?.[1] || "avanzaron"} ({pct(r.avanzaron, r.enviados)})</span>
                  </div>
                ))}
              <p style={{ ...h2, margin: "14px 0 6px", fontSize: 14 }}>Ampliadas por falta de propuestas</p>
              <p style={{ margin: 0, fontSize: 13 }}>
                {d.ampliadas.total} ampliadas · <strong>{d.ampliadas.con_propuesta_despues}</strong> recibieron propuesta después ({pct(d.ampliadas.con_propuesta_despues, d.ampliadas.total)})
              </p>
            </div>

            <div style={caja}>
              <p style={h2}>Por qué los talleres no cotizan</p>
              {Object.keys(d.motivos_no_cotizar).length === 0 ? <p style={tenue}>Ningún taller ha rechazado en este periodo.</p> :
                Object.entries(d.motivos_no_cotizar).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "4px 0", borderBottom: `1px dashed ${C.borde}` }}>
                    <span>{k}</span><strong>{n}</strong>
                  </div>
                ))}
            </div>

            <div style={caja}>
              <p style={h2}>Por semana</p>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 8, height: 120 }}>
                {d.semanas.map((s) => (
                  <div key={s.semana} title={`Semana del ${s.semana}: ${s.creadas} solicitudes, ${s.pagadas} pagadas`}
                    style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 2, height: "100%", justifyContent: "flex-end" }}>
                    <span style={{ fontSize: 11, fontWeight: 700 }}>{s.creadas || ""}</span>
                    <div style={{ width: "100%", height: `${(s.creadas / maxSemana) * 90}%`, minHeight: s.creadas ? 3 : 0, background: C.suave, borderRadius: 4, position: "relative", overflow: "hidden" }}>
                      <div style={{ position: "absolute", bottom: 0, left: 0, right: 0, height: s.creadas ? `${(s.pagadas / s.creadas) * 100}%` : 0, background: C.verde }} />
                    </div>
                    <span style={{ fontSize: 10, color: C.tenue }}>{s.semana.slice(5)}</span>
                  </div>
                ))}
              </div>
              <p style={{ ...tenue, margin: "6px 0 0" }}>Gris: solicitudes de la semana. Verde: las que se pagaron.</p>
            </div>
          </div>

          <div style={caja}>
            <p style={h2}>Atoradas hoy ({d.atoradas.length})</p>
            {d.atoradas.length === 0 ? <p style={tenue}>Nada atorado. 🎉</p> : (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: "left", color: C.tenue }}>
                    <th style={{ padding: "4px 6px" }}>Folio</th><th style={{ padding: "4px 6px" }}>Qué pasa</th>
                    <th style={{ padding: "4px 6px" }}>Días</th><th style={{ padding: "4px 6px" }}>Cliente</th><th />
                  </tr>
                </thead>
                <tbody>
                  {d.atoradas.map((a) => (
                    <tr key={a.folio + a.motivo} style={{ borderTop: `1px solid ${C.borde}` }}>
                      <td style={{ padding: "6px", fontWeight: 700 }}>{a.folio}</td>
                      <td style={{ padding: "6px" }}>{a.motivo}</td>
                      <td style={{ padding: "6px", color: a.dias >= 5 ? C.rojo : C.texto, fontWeight: 700 }}>{a.dias}</td>
                      <td style={{ padding: "6px" }}>{a.cliente}</td>
                      <td style={{ padding: "6px" }}><a href={a.liga} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>Ver lo que ve el cliente</a></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p style={{ ...tenue, margin: "8px 0 0" }}>Para escribirle al cliente o mover la etapa, búscala por folio en Solicitudes.</p>
          </div>
    </>
  )
}

export const config = {
  label: "Resultados",
  nested: "/solicitudes",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="M7 15l4-4 3 3 5-6" />
    </svg>
  ),
}
