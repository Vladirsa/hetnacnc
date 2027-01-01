// Pantalla "Solicitudes" del dashboard (menú lateral).
// El seguimiento de cada solicitud de fabricación: aquí apruebas las que
// llegan (antes de que las vean los talleres), le pides datos al cliente,
// mueves la etapa a mano si hace falta y ves el historial completo.
//
// Lo que se aprueba aquí sale a los talleres y al tablero público. Si nadie
// la revisa en LICITACION_REVISION_HORAS (24 h), se aprueba sola. "Pedir
// información al cliente" detiene ese reloj: si nadie la aprueba o cancela, se
// aprueba sola LICITACION_INFO_HORAS (72 h) después de la última petición.
import { useCallback, useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"

import { ordenarDescripcion } from "../../lib/descripcion-solicitud"

type Solicitud = {
  id: string
  folio: string
  modo: string
  estado: string
  difundir_redes?: boolean
  se_puede_difundir?: boolean
  etapa: string
  etapa_nombre: string
  etapa_desde: string
  creada: string
  cierra_en: string | null
  info_pedida_en?: string | null
  aprueba_sola_en?: string | null
  trabajo: Record<string, any> & { archivos?: { nombre: string; tamano: number }[] }
  contacto: { nombre?: string; email?: string; telefono?: string; whatsapp?: string }
  propuestas: number
  pago_estado: string | null
  pago_monto: number | null
  paqueteria: string | null
  guia: string | null
  cobro: string | null
  disputa: { tipo: string; nombre: string; desde: string; detalle: string } | null
  liga_cliente: string
}
type Detalle = {
  archivos: { clave: string; nombre: string; tamano: number; url: string | null }[]
  archivos_borrados_en?: string | null
  accesos?: { fecha: string; archivo: string; quien: string; actor: string; accion: string; ip: string | null }[]
  planos?: { id: string; version: number; nombre: string; url: string | null; nota: string | null; estado: string; comentario: string | null; subido_en: string; respondido_en: string | null; sha256?: string | null; ip?: string | null }[]
  eventos: { fecha: string; etapa: string | null; etapa_nombre: string | null; actor: string; nota: string | null; visible_cliente: boolean }[]
  propuestas: { id: string; precio: number; dias: number; incluye_envio: string; condiciones: string; estado: string; taller: string; taller_email: string; adjuntos?: { nombre: string; tamano: number; url: string | null; contacto?: string[] }[] }[]
}

const ETAPAS: { v: string; t: string }[] = [
  { v: "disputa", t: "⚠ Disputas" },
  { v: "en_revision", t: "Por revisar" },
  { v: "enviada_talleres", t: "Con talleres" },
  { v: "cotizada", t: "Cotizadas" },
  { v: "aceptada", t: "Aceptadas" },
  { v: "en_produccion", t: "En producción" },
  { v: "entregada", t: "Entregadas" },
  { v: "cerrada", t: "Cerradas" },
  { v: "cancelada", t: "Canceladas" },
  { v: "", t: "Todas" },
]
const TODAS_ETAPAS = [
  ["nueva", "Nueva"], ["en_revision", "En revisión"], ["enviada_talleres", "Enviada a talleres"], ["cotizada", "Cotizada"],
  ["aceptada", "Aceptada"], ["en_produccion", "En producción"], ["entregada", "Entregada"], ["cerrada", "Cerrada"], ["cancelada", "Cancelada"],
]
const CAMPOS: [string, string][] = [
  ["necesidad", "Necesita"], ["servicio", "Proceso"], ["tiene_archivo", "Archivo"], ["material", "Material"],
  ["cantidad", "Cantidad"], ["medidas", "Medidas"], ["acabado", "Acabado"], ["fecha", "Para"], ["frecuencia", "Frecuencia"],
  ["presupuesto", "Presupuesto"], ["acepta_envio", "Acepta envío"],
]
const ACTOR: Record<string, string> = { hetna: "HETNA", taller: "Taller", cliente: "Cliente", sistema: "Sistema" }

const MSG_SESION =
  "No se pudo verificar tu sesión de administrador. Cierra sesión en el dashboard, vuelve a entrar y recarga esta página."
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
    r = await fetch(`/admin/hetna-solicitudes${ruta}`, {
      credentials: "include",
      ...(cuerpo === undefined
        ? { headers: cabeceras() }
        : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
    })
  } catch {
    throw new Error("No se pudo conectar con el servidor. Revisa tu internet e intenta de nuevo.")
  }
  const d = (await r.json().catch(() => ({}))) as T & { message?: string }
  if (r.status === 401) throw new Error(MSG_SESION)
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d
}

// Mismos topes que el servidor (packages/api/src/lib/licitacion.ts: EXT_ARCHIVO_SOLICITUD y MAX_*)
const ACEPTA = ".dxf,.dwg,.svg,.ai,.eps,.pdf,.cdr,.stl,.step,.stp,.iges,.igs,.3mf,.obj,.f3d,.skp,.png,.jpg,.jpeg,.webp,.heic,.zip,.rar,.7z"
const MAX_ARCHIVOS = 5
const MAX_MB = 100

/** Por la tienda (mismo dominio): revisa el contenido y el antivirus, y lo guarda en privado. */
async function subirArchivo(f: File): Promise<{ clave: string; nombre: string; tamano: number }> {
  if (f.size > MAX_MB * 1024 * 1024) throw new Error(`«${f.name}» pesa más de ${MAX_MB} MB.`)
  const fd = new FormData()
  fd.append("archivo", f)
  const r = await fetch("/api/solicitud-archivo", { method: "POST", body: fd }).catch(() => null)
  const d = (await r?.json().catch(() => ({}))) as { clave?: string; nombre?: string; tamano?: number; message?: string } | undefined
  if (!r?.ok || !d?.clave) throw new Error(`«${f.name}»: ${d?.message || "no se pudo subir. Intenta de nuevo."}`)
  return { clave: d.clave, nombre: d.nombre || f.name, tamano: d.tamano || f.size }
}

const fecha = (s: string | null) => (s ? new Date(s).toLocaleString("es-MX") : "—")
const pesos = (n: number) => `$${n.toLocaleString("es-MX", { minimumFractionDigits: 2 })}`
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
  padding: "8px 13px",
  fontSize: 13,
  fontWeight: 700,
  border: tipo === "normal" ? `1px solid ${C.borde}` : "none",
  background: tipo === "primario" ? C.verde : tipo === "peligro" ? C.rojo : C.fondo,
  color: tipo === "normal" ? C.texto : "#fff",
})
const area: CSSProperties = {
  width: "100%", minHeight: 60, borderRadius: 8, border: `1px solid ${C.borde}`, padding: 8, fontSize: 13,
  background: C.fondo, color: C.texto, boxSizing: "border-box", fontFamily: "inherit",
}
const casilla: CSSProperties = { background: C.suave, borderRadius: 10, padding: "8px 10px" }
const rotulo: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: 0.4, textTransform: "uppercase", color: C.tenue, marginBottom: 2 }
const soloDigitos = (t?: string) => (t || "").replace(/\D/g, "")

function Tarjeta({ s, alCambiar, abrir = false }: { s: Solicitud; alCambiar: () => void; abrir?: boolean }) {
  const [abierta, setAbierta] = useState(abrir)
  const [det, setDet] = useState<Detalle | null>(null)
  // Cada caja con su propio texto: escribir en una no llena las otras
  const [notaRevision, setNotaRevision] = useState("")
  const [notaDisputa, setNotaDisputa] = useState("")
  const [nota, setNota] = useState("")
  const [etapa, setEtapa] = useState(s.etapa)
  const [interna, setInterna] = useState(false)
  const [decision, setDecision] = useState("")
  const [ocupado, setOcupado] = useState(false)
  // arriba: junto al botón «Agregar archivo»; los demás avisos van al final de la tarjeta
  const [msg, setMsg] = useState<{ ok: boolean; t: string; arriba?: boolean } | null>(null)
  const t = s.trabajo || {}
  const wa = soloDigitos(s.contacto?.whatsapp || s.contacto?.telefono)
  // Datos de la solicitud y lo que el asistente puso en la descripción, sin repetir
  const campos = CAMPOS.filter(([k]) => t[k]).map(([k, l]) => ({ clave: l, valor: String(t[k]) }))
  const desc = ordenarDescripcion(t.descripcion, Object.fromEntries(campos.map((c) => [c.clave, c.valor])))
  const datos = [...campos, ...desc.datos]
  const ligaCliente = /^https?:\/\//i.test(String(t.archivo || ""))

  const cargarDetalle = useCallback(() => {
    api<Detalle>(`/${s.id}`).then(setDet).catch((e) => setMsg({ ok: false, t: e.message }))
  }, [s.id])

  useEffect(() => {
    if (abierta && !det) cargarDetalle()
  }, [abierta, det, cargarDetalle])

  const accion = async (cuerpo: Record<string, unknown>, listo: string, limpiar: (v: string) => void) => {
    setOcupado(true)
    setMsg(null)
    try {
      await api(`/${s.id}/accion`, cuerpo)
      setMsg({ ok: true, t: listo })
      limpiar("")
      setDet(null)
      alCambiar()
    } catch (e) {
      setMsg({ ok: false, t: (e as Error).message })
    } finally {
      setOcupado(false)
    }
  }

  const selArchivo = useRef<HTMLInputElement>(null)
  const nArchivos = (t.archivos || []).length
  const terminada = ["cerrada", "cancelada"].includes(s.etapa) || !!t.archivos_borrados_en
  const agregarArchivos = async (elegidos: File[]) => {
    if (!elegidos.length) return
    const libres = MAX_ARCHIVOS - nArchivos
    if (elegidos.length > libres) return setMsg({ arriba: true, ok: false, t: `Caben ${libres} más (máximo ${MAX_ARCHIVOS} por solicitud). Si son más, júntalos en un ZIP.` })
    if (!window.confirm(`¿Agregar ${elegidos.map((f) => `«${f.name}»`).join(", ")} a ${s.folio}? Lo verán el cliente y los talleres que pueden cotizar, y se les avisa por notificación, WhatsApp y correo a los talleres que recibieron la solicitud (si ya hay taller elegido, sólo a él).`)) return
    setOcupado(true)
    try {
      const subidos: Awaited<ReturnType<typeof subirArchivo>>[] = []
      for (const f of elegidos) {
        setMsg({ arriba: true, ok: true, t: `Subiendo «${f.name}»…` })
        subidos.push(await subirArchivo(f))
      }
      const r = await api<{ agregados: string[]; avisados: number }>(`/${s.id}/accion`, { accion: "agregar_archivos", archivos: subidos })
      setMsg({ arriba: true, ok: true, t: `Listo, se agregó: ${r.agregados.join(", ")}. ${r.avisados ? `Se mandó aviso a ${r.avisados} ${r.avisados === 1 ? "taller" : "talleres"}.` : "Aún no hay talleres a quienes avisar."}` })
      setDet(null)
      alCambiar()
    } catch (e) {
      setMsg({ arriba: true, ok: false, t: (e as Error).message })
    } finally {
      setOcupado(false)
    }
  }

  return (
    <div style={caja}>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <strong style={{ fontSize: 15 }}>{s.folio}</strong>
          <span style={{ background: "#FFF1E6", color: C.naranja, borderRadius: 999, padding: "2px 10px", fontSize: 12, fontWeight: 700 }}>
            {s.etapa_nombre}
          </span>
          <span style={{ color: C.tenue, fontSize: 12 }}>
            {s.modo === "directa" ? "Para un taller" : "Abierta"} · {s.propuestas} {s.propuestas === 1 ? "propuesta" : "propuestas"} · creada {fecha(s.creada)}
          </span>
        </div>
        <a
          href={s.liga_cliente}
          target="_blank"
          rel="noreferrer"
          style={{ color: C.naranja, fontSize: 13, fontWeight: 600 }}
          onClick={(e) => {
            // Fase 3: la página del cliente es su llave (elegir, pagar, confirmar la entrega)
            if (!window.confirm("Es la página del cliente: desde ahí se puede elegir una propuesta, pagar y confirmar la entrega como si fueras él. Para revisar, usa «Historial, propuestas y archivos». ¿Abrirla de todos modos?")) e.preventDefault()
          }}
        >
          Ver como el cliente ↗
        </a>
      </div>

      {desc.titulo && <p style={{ margin: "10px 0 0", fontSize: 17, fontWeight: 800, color: C.texto }}>{desc.titulo}</p>}

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginTop: 10, alignItems: "start" }}>
        {/* Qué piden: un dato por casilla, no renglones corridos */}
        <div style={{ gridColumn: "span 2", minWidth: 0 }} data-testid="sol-datos">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8 }}>
            {datos.map((d) => (
              <div key={d.clave} style={casilla}>
                <div style={rotulo}>{d.clave}</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: C.texto, overflowWrap: "anywhere" }}>{d.valor}</div>
              </div>
            ))}
          </div>
          {desc.libre.length > 0 && (
            <div style={{ ...casilla, marginTop: 8 }}>
              <div style={rotulo}>Lo que escribió el cliente</div>
              <p style={{ whiteSpace: "pre-line", margin: 0, fontSize: 14, color: C.texto }}>{desc.libre.join("\n")}</p>
            </div>
          )}
          {((t.archivos || []).length > 0 || ligaCliente) && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8, fontSize: 13 }}>
              {(t.archivos || []).length > 0 && <span>📎 {(t.archivos || []).length} archivo(s)</span>}
              {ligaCliente && <a href={t.archivo} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>Liga del cliente ↗</a>}
            </div>
          )}
          {desc.notas.length > 0 && (
            <details style={{ marginTop: 8 }} data-testid="sol-notas">
              <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 600, color: C.tenue }}>
                Notas técnicas del asistente ({desc.notas.length})
              </summary>
              <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                {desc.notas.map((n, i) => (
                  <div key={i} style={{ ...casilla, fontSize: 13 }}>
                    <div style={rotulo}>{n.titulo}</div>
                    <span style={{ color: C.texto }}>{n.texto}</span>
                    {n.liga && <> <a href={n.liga} target="_blank" rel="noreferrer" style={{ color: C.naranja, fontWeight: 600, whiteSpace: "nowrap" }}>Abrir liga ↗</a></>}
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>

        {/* Quién lo pide y cómo va el dinero */}
        <div style={{ ...casilla, minWidth: 0 }} data-testid="sol-cliente">
          <div style={rotulo}>Cliente</div>
          <div style={{ fontSize: 14, fontWeight: 700, color: C.texto }}>{s.contacto?.nombre || "—"}</div>
          {s.contacto?.email && <div style={{ fontSize: 13, color: C.tenue, overflowWrap: "anywhere" }}>{s.contacto.email}</div>}
          {wa && (
            <a href={`https://wa.me/${wa.length === 10 ? `52${wa}` : wa}`} target="_blank" rel="noreferrer"
              style={{ display: "block", marginTop: 2, fontSize: 13, color: C.verde, fontWeight: 600 }}>
              WhatsApp {s.contacto?.whatsapp || s.contacto?.telefono}
            </a>
          )}
          {(t.ciudad || t.estado_mx) && (
            <>
              <div style={{ ...rotulo, marginTop: 8 }}>Entrega</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.texto }}>{[t.ciudad, t.estado_mx].filter(Boolean).join(", ")}</div>
            </>
          )}
          {s.pago_monto ? (
            <>
              <div style={{ ...rotulo, marginTop: 8 }}>Pago</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.texto }}>{s.pago_estado || "—"} · {pesos(s.pago_monto)}</div>
            </>
          ) : null}
          {s.guia ? (
            <>
              <div style={{ ...rotulo, marginTop: 8 }}>Guía</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.texto, overflowWrap: "anywhere" }}>{s.paqueteria || ""} {s.guia}</div>
            </>
          ) : null}
        </div>
      </div>

      {s.se_puede_difundir && (
        <div style={{ marginTop: 10, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
          {s.difundir_redes ? (
            <span style={{ color: C.verde, fontWeight: 600 }}>📣 Anunciada en redes y Telegram</span>
          ) : (
            <>
              <button type="button" style={boton("normal")} disabled={ocupado}
                onClick={() =>
                  window.confirm("¿Publicar el anuncio? Sale sólo el resumen (sin nombre, contacto ni archivos) en redes y Telegram, para que más talleres se registren y coticen.") &&
                  accion({ accion: "difundir_redes" }, "Listo: el anuncio quedó programado en el Social Hub (sale en minutos, en horario).", () => {})
                }>
                📣 Publicar en redes y Telegram
              </button>
              <span style={{ color: C.tenue }}>Esta no salió sola (entró antes del cambio o el cliente desmarcó la casilla).</span>
            </>
          )}
        </div>
      )}

      {s.estado === "revision" && (
        <div style={{ marginTop: 12, background: C.suave, borderRadius: 10, padding: 12 }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700 }}>Revisión: ¿tiene lo necesario para cotizar?</p>
          {s.info_pedida_en && (
            <p style={{ margin: "0 0 8px", fontSize: 12, color: C.tenue }}>
              Esperando respuesta del cliente desde {fecha(s.info_pedida_en)} (contesta por correo o WhatsApp).
              {s.aprueba_sola_en ? ` Si nadie la aprueba o cancela, se aprueba sola el ${fecha(s.aprueba_sola_en)}.` : ""}
            </p>
          )}
          <textarea style={area} value={notaRevision} onChange={(e) => setNotaRevision(e.target.value)}
            placeholder="Para pedir información o cancelar, escribe aquí lo que le dices al cliente. Para aprobar es opcional." />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <button type="button" style={boton("primario")} disabled={ocupado}
              onClick={() => accion({ accion: "aprobar", nota: notaRevision }, "Aprobada: se está enviando a los talleres.", setNotaRevision)}>
              Aprobar y enviar a talleres
            </button>
            <button type="button" style={boton("normal")} disabled={ocupado}
              onClick={() => accion({ accion: "pedir_info", nota: notaRevision }, "Le mandamos tu pregunta al cliente. La aprobación automática queda en pausa.", setNotaRevision)}>
              Pedir información al cliente
            </button>
            <button type="button" style={boton("peligro")} disabled={ocupado}
              onClick={() => window.confirm("¿Cancelar esta solicitud? El cliente recibe tu motivo por correo.") && accion({ accion: "cancelar", nota: notaRevision }, "Cancelada.", setNotaRevision)}>
              Cancelar
            </button>
          </div>
        </div>
      )}

      {s.disputa && (
        <div style={{ marginTop: 12, background: "#FDECEA", borderRadius: 10, padding: 12 }}>
          <p style={{ margin: "0 0 6px", fontSize: 13, fontWeight: 700, color: C.rojo }}>
            ⚠ {s.disputa.nombre} · reportado {fecha(s.disputa.desde)} · cobro {s.cobro === "taller" ? "directo al taller" : "por HETNA"}
          </p>
          <p style={{ whiteSpace: "pre-line", margin: "0 0 8px", fontSize: 13, color: C.texto }}>{s.disputa.detalle}</p>
          <p style={{ margin: "0 0 8px", fontSize: 12, color: C.tenue }}>
            {s.cobro === "taller"
              ? "Cobro directo: el dinero está con el taller; si hay reembolso, lo hace él (si no, se suspende). "
              : "No liberes nada al taller hasta decidir. "}
            Pide evidencia a los dos (fotos, guía, mensajes, SafeDeal) y decide en máximo 5 días hábiles. Si el taller no ha reportado avance
            en el historial, una cancelación es reembolso total. El reembolso y la transferencia se hacen a mano.
          </p>
          <textarea style={area} value={notaDisputa} onChange={(e) => setNotaDisputa(e.target.value)}
            placeholder="Decisión y motivo (con montos si es parcial). El cliente y el taller la leen." />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
            <select value={decision} onChange={(e) => setDecision(e.target.value)}
              style={{ borderRadius: 8, border: `1px solid ${C.borde}`, padding: "7px 8px", fontSize: 13, background: C.fondo, color: C.texto }}>
              <option value="">¿Cómo se resuelve?</option>
              <option value="liberar">Liberar el pago al taller</option>
              <option value="reembolso_parcial">Reembolso parcial y cerrar</option>
              <option value="reembolso_total">Reembolso total y cancelar</option>
            </select>
            <button type="button" style={boton("primario")} disabled={ocupado || !decision || notaDisputa.trim().length < 10}
              onClick={() => window.confirm("¿Guardar la resolución? Se avisa al cliente y al taller.") &&
                accion({ accion: "resolver_disputa", decision, nota: notaDisputa }, "Disputa resuelta. Recuerda hacer el reembolso o la transferencia.", setNotaDisputa)}>
              Resolver
            </button>
          </div>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <button type="button" style={boton("normal")} onClick={() => setAbierta(!abierta)}>
          {abierta ? "Ocultar detalle" : "Historial, propuestas y archivos"}
        </button>
        {!terminada && nArchivos < MAX_ARCHIVOS && (
          <>
            <input
              ref={selArchivo}
              type="file"
              multiple
              accept={ACEPTA}
              style={{ display: "none" }}
              onChange={(e) => {
                const xs = Array.from(e.target.files || [])
                e.target.value = ""
                void agregarArchivos(xs)
              }}
            />
            <button type="button" disabled={ocupado} style={{ ...boton("normal"), opacity: ocupado ? 0.6 : 1 }} onClick={() => selArchivo.current?.click()}>
              📎 Agregar archivo
            </button>
          </>
        )}
      </div>
      {msg?.arriba && <p role="status" style={{ margin: "10px 0 0", fontSize: 13, color: msg.ok ? C.verde : C.rojo }}>{msg.t}</p>}

      {abierta && (
        <div style={{ marginTop: 12, borderTop: `1px solid ${C.borde}`, paddingTop: 12 }}>
          {!det ? (
            <p style={{ color: C.tenue, fontSize: 13 }}>Cargando…</p>
          ) : (
            <>
              {det.archivos.length > 0 && (
                <div style={{ marginBottom: 12, fontSize: 13 }}>
                  <strong>Archivos</strong> <span style={{ color: C.tenue }}>(ligas de 1 hora; tu descarga queda registrada y el cliente la ve)</span>
                  {det.archivos.map((a, i) => (
                    <div key={i} style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {a.url ? <a href={a.url} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>⬇ {a.nombre}</a> : <span>{a.nombre} (no disponible)</span>}
                      <button
                        type="button"
                        disabled={ocupado}
                        style={{ background: "none", border: "none", color: C.tenue, fontSize: 12, cursor: "pointer", textDecoration: "underline", padding: 0 }}
                        onClick={() => {
                          if (!window.confirm(`¿Quitar «${a.nombre}» de esta solicitud? No se borra el archivo, sólo se desvincula de aquí (por ejemplo, si se pegó por error).`)) return
                          accion({ accion: "quitar_archivo", clave: a.clave }, "Archivo quitado.", () => {})
                        }}
                      >
                        Quitar
                      </button>
                    </div>
                  ))}
                </div>
              )}
              {det.archivos_borrados_en && (
                <p style={{ margin: "0 0 12px", fontSize: 13, color: C.tenue }}>Archivos borrados el {fecha(det.archivos_borrados_en)}.</p>
              )}
              {(det.accesos || []).length > 0 && (
                <div style={{ marginBottom: 12, fontSize: 13 }}>
                  <strong>Quién bajó los archivos</strong>
                  {(det.accesos || []).slice(0, 30).map((x, i) => (
                    <div key={i} style={{ color: x.accion === "negada" ? C.rojo : C.texto }}>
                      {fecha(x.fecha)} · {x.quien} · {x.accion === "vista" ? "vio" : x.accion === "negada" ? "intentó bajar (sin permiso)" : "descargó"} {x.archivo}
                      {x.ip ? <span style={{ color: C.tenue }}> · IP {x.ip}</span> : null}
                    </div>
                  ))}
                </div>
              )}
              {det.propuestas.length > 0 && (
                <div style={{ marginBottom: 12, fontSize: 13 }}>
                  <strong>Propuestas</strong>
                  {det.propuestas.map((p) => (
                    <div key={p.id} style={{ color: p.estado === "elegida" ? C.verde : C.texto }}>
                      {p.estado === "elegida" ? "★ " : ""}{p.taller}: {pesos(p.precio)} · {p.dias} días{p.incluye_envio === "si" ? " · con envío" : ""} · {p.taller_email}
                      {(p.adjuntos || []).length > 0 && (
                        <div style={{ marginLeft: 12, color: C.tenue }}>
                          Archivos del taller:{" "}
                          {(p.adjuntos || []).map((a, i) => (
                            <span key={a.nombre + i}>
                              {i > 0 ? " · " : ""}
                              {a.url ? <a href={a.url} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>{a.nombre}</a> : a.nombre}
                              {(a.contacto || []).length > 0 && (
                                <span style={{ color: C.rojo, fontWeight: 600 }}> ⚠ parece traer {(a.contacto || []).join(", ")}</span>
                              )}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
              {(det.planos || []).length > 0 && (
                <div style={{ marginBottom: 12, fontSize: 13 }}>
                  <strong>Plano que aprobó el cliente (prueba para reclamos)</strong>
                  {(det.planos || []).map((p) => (
                    <div key={p.id} style={{ color: p.estado === "aprobado" ? C.verde : C.texto }}>
                      Versión {p.version} · {p.estado === "aprobado" ? "aprobado" : p.estado === "cambios" ? "pidió cambios" : p.estado === "pendiente" ? "sin respuesta" : "reemplazado"}
                      {p.respondido_en ? ` el ${fecha(p.respondido_en)}` : ""} · subido {fecha(p.subido_en)}
                      {p.url && <> · <a href={p.url} target="_blank" rel="noreferrer" style={{ color: C.naranja }}>{p.nombre}</a></>}
                      {p.comentario && <em style={{ color: C.tenue }}> “{p.comentario}”</em>}
                      {(p.ip || p.sha256) && <span style={{ color: C.tenue }}>{p.ip ? ` · IP ${p.ip}` : ""}{p.sha256 ? ` · huella ${p.sha256.slice(0, 12)}…` : ""}</span>}
                    </div>
                  ))}
                </div>
              )}
              <strong style={{ fontSize: 13 }}>Historial</strong>
              <ul style={{ margin: "6px 0 12px", paddingLeft: 18, fontSize: 13 }}>
                {det.eventos.map((e, i) => (
                  <li key={i} style={{ marginBottom: 4 }}>
                    <span style={{ color: C.tenue }}>{fecha(e.fecha)} · {ACTOR[e.actor] || e.actor}</span>{" "}
                    {e.etapa_nombre && <strong>→ {e.etapa_nombre}</strong>}{" "}
                    {e.nota}
                    {!e.visible_cliente && <em style={{ color: C.tenue }}> (interna)</em>}
                  </li>
                ))}
              </ul>

              <div style={{ background: C.suave, borderRadius: 10, padding: 12 }}>
                <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 700 }}>Mover etapa o anotar</p>
                <textarea style={area} value={nota} onChange={(e) => setNota(e.target.value)}
                  placeholder={interna ? "Nota interna: sólo la ve HETNA (no sale en la liga del cliente ni en su correo)" : "Mensaje para el cliente: lo ve en su liga y, al mover de etapa, le llega en el correo"} />
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
                  <select value={etapa} onChange={(e) => setEtapa(e.target.value)}
                    style={{ borderRadius: 8, border: `1px solid ${C.borde}`, padding: "7px 8px", fontSize: 13, background: C.fondo, color: C.texto }}>
                    {TODAS_ETAPAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select>
                  <button type="button" style={boton("normal")} disabled={ocupado || etapa === s.etapa}
                    onClick={() => accion({ accion: "etapa", etapa, nota, interna }, "Etapa actualizada; el cliente fue avisado si aplica.", setNota)}>
                    Mover a esta etapa
                  </button>
                  <label style={{ fontSize: 13, display: "flex", gap: 4, alignItems: "center" }}>
                    <input type="checkbox" checked={interna} onChange={(e) => setInterna(e.target.checked)} /> Nota interna (el cliente no la ve)
                  </label>
                  <button type="button" style={boton("normal")} disabled={ocupado || !nota.trim()}
                    onClick={() => accion({ accion: "nota", nota, interna }, interna ? "Nota interna guardada." : "Mensaje guardado: el cliente lo ve en su liga.", setNota)}>
                    Sólo anotar
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      )}
      {msg && !msg.arriba && <p style={{ margin: "10px 0 0", fontSize: 13, color: msg.ok ? C.verde : C.rojo }}>{msg.t}</p>}
    </div>
  )
}

// Pedido levantado por HETNA (dic 2026): el cliente escribió por WhatsApp,
// llamó o llegó en persona. Sale directo a los talleres (sin revisión) y el
// cliente recibe su folio y su liga por correo y/o WhatsApp.
const SERVICIOS = ["", "Corte CNC", "Corte láser", "Corte plasma", "Grabado", "Fresado de madera", "Fresado de metal", "Maquinado", "Impresión 3D", "Diseño CAD/CAM"]
const ESTADOS_MX = [
  "Aguascalientes", "Baja California", "Baja California Sur", "Campeche", "Chiapas", "Chihuahua",
  "Ciudad de México", "Coahuila", "Colima", "Durango", "Estado de México", "Guanajuato", "Guerrero",
  "Hidalgo", "Jalisco", "Michoacán", "Morelos", "Nayarit", "Nuevo León", "Oaxaca", "Puebla", "Querétaro",
  "Quintana Roo", "San Luis Potosí", "Sinaloa", "Sonora", "Tabasco", "Tamaulipas", "Tlaxcala", "Veracruz",
  "Yucatán", "Zacatecas",
]
const VACIA = {
  nombre: "", whatsapp: "", email: "", estado_mx: "", ciudad: "", servicio: "", material: "", medidas: "", cantidad: "", fecha: "", descripcion: "",
  tipo: "fabricacion", avisar_whatsapp: true, avisar_correo: true,
}
type Creada = { folio: string; liga: string; avisados: number; correo: boolean; whatsapp: boolean; whatsapp_numero: string }
const campo: CSSProperties = {
  width: "100%", height: 38, borderRadius: 8, border: `1px solid ${C.borde}`, padding: "0 10px", fontSize: 14,
  background: C.fondo, color: C.texto, boxSizing: "border-box",
}
const etiqueta: CSSProperties = { display: "grid", gap: 4, fontSize: 13, fontWeight: 600 }

function NuevaSolicitud({ alCrear }: { alCrear: () => void }) {
  const [abierta, setAbierta] = useState(false)
  const [d, setD] = useState({ ...VACIA })
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState("")
  const [creada, setCreada] = useState<Creada | null>(null)
  const [copiada, setCopiada] = useState(false)
  const pon = (k: keyof typeof VACIA) => (e: { target: { value: string } }) => setD((x) => ({ ...x, [k]: e.target.value }))

  const guardar = async (e: { preventDefault: () => void }) => {
    e.preventDefault()
    setOcupado(true)
    setError("")
    try {
      const r = await api<Creada>("", d)
      setCreada(r)
      setD({ ...VACIA })
      alCrear()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setOcupado(false)
    }
  }

  if (!abierta)
    return (
      <button type="button" data-testid="nueva-solicitud" onClick={() => { setAbierta(true); setCreada(null) }}
        style={{ ...boton("primario"), padding: "10px 16px", fontSize: 14, marginBottom: 14, background: C.naranja }}>
        + Nueva solicitud de un cliente
      </button>
    )

  if (creada) {
    const texto = `Hola, ya registramos su pedido con el folio ${creada.folio}. Los talleres le van a mandar sus propuestas aquí, donde también puede contestar sus preguntas, elegir y pagar protegido: ${creada.liga}`
    return (
      <div style={{ ...caja, borderColor: C.verde }} data-testid="solicitud-creada">
        <p style={{ margin: 0, fontSize: 16, fontWeight: 800, color: C.verde }}>✓ Solicitud {creada.folio} registrada</p>
        <p style={{ margin: "6px 0 10px", fontSize: 13, color: C.texto }}>
          Ya salió a {creada.avisados} {creada.avisados === 1 ? "taller" : "talleres"}.
          {" "}{creada.correo ? "Le mandamos su liga por correo." : "Sin correo."}
          {" "}{creada.whatsapp ? "Le mandamos su liga por WhatsApp." : ""}
        </p>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <code style={{ background: C.suave, borderRadius: 8, padding: "6px 10px", fontSize: 12, wordBreak: "break-all" }}>{creada.liga}</code>
          <button type="button" style={boton("normal")} onClick={() => { void navigator.clipboard?.writeText(creada.liga); setCopiada(true) }}>
            {copiada ? "Copiada ✓" : "Copiar liga"}
          </button>
          {creada.whatsapp_numero && !creada.whatsapp && (
            <a href={`https://wa.me/${creada.whatsapp_numero}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noreferrer"
              style={{ ...boton("primario"), textDecoration: "none" }}>
              Mandarle la liga desde mi WhatsApp
            </a>
          )}
          <button type="button" style={boton("normal")} onClick={() => { setCreada(null); setCopiada(false) }}>Capturar otra</button>
          <button type="button" style={boton("normal")} onClick={() => setAbierta(false)}>Cerrar</button>
        </div>
      </div>
    )
  }

  return (
    <form onSubmit={guardar} style={caja} data-testid="form-nueva-solicitud">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
        <p style={{ margin: 0, fontSize: 16, fontWeight: 800 }}>Nueva solicitud de un cliente</p>
        <button type="button" style={boton("normal")} onClick={() => setAbierta(false)}>Cancelar</button>
      </div>
      <p style={{ margin: "4px 0 12px", fontSize: 13, color: C.tenue }}>
        Para quien te escribió por WhatsApp, te llamó o llegó en persona. Sale directo a los talleres (sin revisión); ellos cotizan
        y le preguntan dentro de HETNA, y el cliente elige y paga desde su liga.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 10 }}>
        <label style={etiqueta}>Nombre del cliente *<input style={campo} value={d.nombre} onChange={pon("nombre")} data-testid="ns-nombre" /></label>
        <label style={etiqueta}>WhatsApp (10 dígitos)<input style={campo} inputMode="tel" value={d.whatsapp} onChange={pon("whatsapp")} data-testid="ns-whatsapp" /></label>
        <label style={etiqueta}>Correo<input style={campo} type="email" value={d.email} onChange={pon("email")} data-testid="ns-email" /></label>
        <label style={etiqueta}>Estado
          <select style={campo} value={d.estado_mx} onChange={pon("estado_mx")} data-testid="ns-estado">
            <option value="">—</option>
            {ESTADOS_MX.map((e) => <option key={e} value={e}>{e}</option>)}
          </select>
        </label>
        <label style={etiqueta}>Ciudad o municipio<input style={campo} value={d.ciudad} onChange={pon("ciudad")} data-testid="ns-ciudad" /></label>
        <label style={etiqueta}>Tipo
          <select style={campo} value={d.tipo} onChange={pon("tipo")}>
            <option value="fabricacion">Fabricación (talleres)</option>
            <option value="suministro">Material o insumos (proveedores)</option>
          </select>
        </label>
        {d.tipo === "fabricacion" && (
          <label style={etiqueta}>Proceso
            <select style={campo} value={d.servicio} onChange={pon("servicio")} data-testid="ns-servicio">
              {SERVICIOS.map((x) => <option key={x} value={x}>{x || "No sé / a todos los talleres"}</option>)}
            </select>
          </label>
        )}
        <label style={etiqueta}>Material<input style={campo} value={d.material} onChange={pon("material")} placeholder="MDF 6 mm, acero cal. 14…" /></label>
        <label style={etiqueta}>Medidas<input style={campo} value={d.medidas} onChange={pon("medidas")} placeholder="60 × 120 cm" /></label>
        <label style={etiqueta}>Cantidad<input style={campo} value={d.cantidad} onChange={pon("cantidad")} placeholder="2 piezas" /></label>
        <label style={etiqueta}>Para cuándo<input style={campo} value={d.fecha} onChange={pon("fecha")} placeholder="Esta semana" /></label>
      </div>
      <label style={{ ...etiqueta, marginTop: 10 }}>Qué necesita *
        <textarea style={{ ...area, minHeight: 90 }} value={d.descripcion} onChange={pon("descripcion")} data-testid="ns-descripcion"
          placeholder="Pega aquí lo que te escribió por WhatsApp o describe el trabajo." />
      </label>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", margin: "10px 0", fontSize: 13 }}>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={d.avisar_whatsapp} onChange={(e) => setD((x) => ({ ...x, avisar_whatsapp: e.target.checked }))} />
          Mandarle su liga por WhatsApp (si dio su número)
        </label>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={d.avisar_correo} onChange={(e) => setD((x) => ({ ...x, avisar_correo: e.target.checked }))} />
          Mandarle su liga por correo (si dio su correo)
        </label>
      </div>
      {error && <p style={{ margin: "0 0 10px", color: C.rojo, fontSize: 13 }} data-testid="ns-error">{error}</p>}
      <button type="submit" disabled={ocupado} style={{ ...boton("primario"), padding: "10px 16px", fontSize: 14, opacity: ocupado ? 0.6 : 1 }} data-testid="ns-guardar">
        {ocupado ? "Registrando…" : "Registrar y mandar a talleres"}
      </button>
    </form>
  )
}

export default function SolicitudesPage() {
  const [etapa, setEtapa] = useState("en_revision")
  // Los avisos para HETNA (correo, Telegram, celular) traen ?folio=HET-00014
  const [folio, setFolio] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get("folio") || ""
    } catch {
      return ""
    }
  })
  const [lista, setLista] = useState<Solicitud[] | null>(null)
  const [totales, setTotales] = useState<Record<string, number>>({})
  const [error, setError] = useState("")

  const cargar = useCallback(async () => {
    setError("")
    try {
      const filtro = folio ? `?folio=${encodeURIComponent(folio)}` : etapa ? `?etapa=${etapa}` : ""
      const d = await api<{ solicitudes: Solicitud[]; totales: Record<string, number> }>(filtro)
      setLista(d.solicitudes)
      setTotales(d.totales || {})
    } catch (e) {
      setError((e as Error).message)
    }
  }, [etapa, folio])

  useEffect(() => {
    setLista(null)
    void cargar()
  }, [cargar])

  return (
    <div style={{ padding: 16, maxWidth: 1000, color: C.texto }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>Solicitudes de fabricación</h1>
      <p style={{ color: C.tenue, margin: "0 0 14px", fontSize: 14 }}>
        Aprueba las nuevas antes de que lleguen a los talleres y sigue cada pedido hasta que se entrega.
        Las que nadie revise en 24 horas se aprueban solas (si le pediste información al cliente, 72 horas después de pedirla).
      </p>
      <NuevaSolicitud alCrear={() => { setEtapa("enviada_talleres"); void cargar() }} />
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 14 }}>
        {ETAPAS.map((e) => (
          <button key={e.v} type="button" onClick={() => { setFolio(""); setEtapa(e.v) }}
            style={{
              cursor: "pointer", borderRadius: 999, padding: "6px 12px", fontSize: 13, fontWeight: 600, border: "none",
              background: etapa === e.v ? "#142033" : C.suave, color: etapa === e.v ? "#fff" : C.texto,
            }}>
            {e.t}{e.v && totales[e.v] ? ` (${totales[e.v]})` : ""}
          </button>
        ))}
      </div>
      {folio && (
        <p style={{ margin: "0 0 12px", fontSize: 14 }}>
          Mostrando sólo <strong>{folio}</strong>.{" "}
          <button
            type="button"
            onClick={() => {
              setFolio("")
              try {
                window.history.replaceState(null, "", window.location.pathname)
              } catch {}
            }}
            style={{ ...boton("normal"), padding: "4px 10px", fontSize: 13 }}
          >
            Ver todas
          </button>
        </p>
      )}
      {error ? (
        <p style={{ color: C.rojo }}>{error}</p>
      ) : !lista ? (
        <p style={{ color: C.tenue }}>Cargando…</p>
      ) : lista.length === 0 ? (
        <p style={{ color: C.tenue }}>No hay solicitudes en esta lista.</p>
      ) : (
        lista.map((s) => <Tarjeta key={s.id} s={s} alCambiar={() => void cargar()} abrir={Boolean(folio) && lista.length === 1} />)
      )}
    </div>
  )
}

export const config = {
  label: "Solicitudes",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6M9 15l2 2 4-4" />
    </svg>
  ),
}
