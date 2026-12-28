// Pantalla "Trabajos reales" del dashboard (auditoría de mejoras, tareas 5 y 6).
//
//   - Trabajos reales: foto de la pieza terminada, ciudad, material, tipo de
//     trabajo y tiempo de entrega. Salen en el inicio, en Cotizar y en /trabajos-reales sólo
//     si están publicados Y tienen permiso del cliente. Sin ninguno, la sección
//     no aparece en el sitio.
//   - Por revisar: las fotos que mandó un cliente al recibir su pedido, con su
//     permiso guardado. No salen en el sitio hasta que se publican aquí.
//   - Ejemplo de cotización: un trabajo respondido, sin datos del cliente,
//     para la página Cotizar.
//
// La foto se sube con el mismo subidor del panel de Publicidad (/api/pub/subir).
import { useCallback, useEffect, useState } from "react"
import type { CSSProperties } from "react"

type Caso = {
  id: string
  titulo: string
  foto_url: string
  ciudad: string | null
  material: string | null
  tipo_trabajo: string | null
  tiempo_entrega: string | null
  permiso_cliente: boolean
  publicado: boolean
  orden: number
  /** Los que mandó el cliente desde su pedido */
  solicitud_id?: string | null
  folio?: string | null
  taller?: string | null
  permiso_en?: string | null
  permiso_texto?: string | null
  fotos?: { id: string; vista: string }[]
}
type Ejemplo = { pieza: string; material: string; cantidad: string; precio: string; tiempo: string; propuestas: string }

const VACIO = { titulo: "", foto_url: "", ciudad: "", material: "", tipo_trabajo: "", tiempo_entrega: "", permiso_cliente: false, publicado: false, orden: 0 }
type Form = typeof VACIO & { id?: string; portada?: string; delCliente?: Caso }
const EJ_VACIO: Ejemplo = { pieza: "", material: "", cantidad: "", precio: "", tiempo: "", propuestas: "" }

const token = (): string | null => {
  try {
    return localStorage.getItem("medusa_auth_token")
  } catch {
    return null
  }
}
const cab = (extra: Record<string, string> = {}) => {
  const t = token()
  return { ...(t ? { authorization: `Bearer ${t}` } : {}), ...extra }
}
async function api<T>(ruta: string, metodo = "GET", cuerpo?: unknown): Promise<T> {
  const r = await fetch(ruta, {
    method: metodo,
    credentials: "include",
    headers: cab(cuerpo === undefined ? {} : { "content-type": "application/json" }),
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  })
  const d = (await r.json().catch(() => ({}))) as T & { message?: string }
  if (r.status === 401) throw new Error("Tu sesión venció. Vuelve a entrar al dashboard.")
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d
}

const S: Record<string, CSSProperties> = {
  page: { maxWidth: 980, margin: "0 auto", padding: "24px 16px 60px" },
  h1: { fontSize: 24, fontWeight: 800, margin: 0 },
  h2: { fontSize: 17, fontWeight: 700, margin: "26px 0 8px" },
  sub: { color: "#6B675C", fontSize: 14, margin: "6px 0 14px", lineHeight: 1.5 },
  card: { background: "#fff", border: "1px solid #E7E4DC", borderRadius: 12, padding: 16 },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(200px,1fr))", gap: 10 },
  label: { display: "flex", flexDirection: "column", gap: 4, fontSize: 13, fontWeight: 600 },
  input: { height: 36, border: "1px solid #D9D5C9", borderRadius: 8, padding: "0 8px", fontSize: 14 },
  btn: { background: "#C2560A", color: "#fff", border: 0, borderRadius: 8, padding: "9px 16px", fontWeight: 700, cursor: "pointer" },
  btn2: { background: "transparent", color: "#B34D07", border: "1px solid #E7C3A5", borderRadius: 8, padding: "6px 12px", fontWeight: 600, cursor: "pointer" },
  err: { color: "#B91C1C", fontSize: 14 },
  ok: { color: "#17633A", fontSize: 14 },
}

const fecha = (x?: string | null) => (x ? new Date(x).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }) : "")

export default function TrabajosReales() {
  const [casos, setCasos] = useState<Caso[]>([])
  const [form, setForm] = useState<Form>(VACIO)
  const [ej, setEj] = useState<Ejemplo>(EJ_VACIO)
  const [msg, setMsg] = useState<{ ok?: string; err?: string }>({})
  const [subiendo, setSubiendo] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const [c, e] = await Promise.all([
        api<{ casos: Caso[] }>("/admin/hetna-casos"),
        api<{ valor: Ejemplo | null }>("/admin/hetna-ajustes/ejemplo-cotizacion"),
      ])
      setCasos(c.casos)
      setEj({ ...EJ_VACIO, ...(e.valor || {}) })
    } catch (e) {
      setMsg({ err: (e as Error).message })
    }
  }, [])
  useEffect(() => {
    cargar()
  }, [cargar])

  const subirFoto = async (f: File) => {
    setSubiendo(true)
    setMsg({})
    try {
      const fd = new FormData()
      fd.append("archivo", f)
      const r = await fetch("/api/pub/subir", { method: "POST", headers: cab({ "x-hetna-pub": "1" }), body: fd, credentials: "include" })
      const d = await r.json().catch(() => ({}))
      if (!r.ok || !d.url) throw new Error(d.error || d.message || "No se pudo subir la foto.")
      setForm((x) => ({ ...x, foto_url: d.url }))
    } catch (e) {
      setMsg({ err: (e as Error).message })
    } finally {
      setSubiendo(false)
    }
  }

  const guardar = async () => {
    setMsg({})
    try {
      const { id, delCliente: _c, ...datos } = form
      await api(id ? `/admin/hetna-casos/${id}` : "/admin/hetna-casos", "POST", datos)
      setForm(VACIO)
      setMsg({ ok: "Guardado." })
      cargar()
    } catch (e) {
      setMsg({ err: (e as Error).message })
    }
  }

  const editar = (c: Caso) => {
    setMsg({})
    setForm({
      id: c.id,
      titulo: c.titulo,
      foto_url: c.foto_url,
      ciudad: c.ciudad || "",
      material: c.material || "",
      tipo_trabajo: c.tipo_trabajo || "",
      tiempo_entrega: c.tiempo_entrega || "",
      permiso_cliente: c.permiso_cliente,
      publicado: c.publicado,
      orden: c.orden,
      ...(c.solicitud_id ? { delCliente: c, portada: c.fotos?.[0]?.id } : {}),
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const publicar = async (c: Caso) => {
    setMsg({})
    try {
      const { titulo, foto_url, ciudad, material, tipo_trabajo, tiempo_entrega, permiso_cliente, orden } = c
      await api(`/admin/hetna-casos/${c.id}`, "POST", { titulo, foto_url, ciudad, material, tipo_trabajo, tiempo_entrega, permiso_cliente, orden, publicado: true })
      setMsg({ ok: "Publicado. En unos minutos se ve en el sitio." })
      cargar()
    } catch (e) {
      setMsg({ err: (e as Error).message })
    }
  }

  const borrar = async (id: string, delCliente = false) => {
    if (!confirm(delCliente ? "¿Borrar este trabajo y las fotos que mandó el cliente? No se pueden recuperar." : "¿Borrar este trabajo?")) return
    try {
      await api(`/admin/hetna-casos/${id}`, "DELETE")
      cargar()
    } catch (e) {
      setMsg({ err: (e as Error).message })
    }
  }

  const guardarEjemplo = async (quitar = false) => {
    setMsg({})
    try {
      await api("/admin/hetna-ajustes/ejemplo-cotizacion", "POST", quitar ? {} : ej)
      if (quitar) setEj(EJ_VACIO)
      setMsg({ ok: quitar ? "Ejemplo quitado." : "Ejemplo guardado." })
    } catch (e) {
      setMsg({ err: (e as Error).message })
    }
  }

  const campo = (k: keyof typeof VACIO, etiqueta: string, ph = "") => (
    <label style={S.label}>
      {etiqueta}
      <input style={S.input} value={String(form[k] ?? "")} placeholder={ph} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />
    </label>
  )

  const porRevisar = casos.filter((c) => c.solicitud_id && !c.publicado)
  const cargados = casos.filter((c) => !porRevisar.includes(c))

  return (
    <div style={S.page}>
      <h1 style={S.h1}>Trabajos reales</h1>
      <p style={S.sub}>
        Piezas terminadas para que un cliente nuevo vea que HETNA sí entrega. Salen en el inicio, en Cotizar y en la página Trabajos
        reales sólo si están publicadas y con permiso del cliente. Nunca subas casos inventados. Cuando un cliente recibe su pedido,
        también puede mandar sus fotos con permiso: llegan aquí para que las revises.
      </p>
      {msg.err && <p style={S.err}>{msg.err}</p>}
      {msg.ok && <p style={S.ok}>{msg.ok}</p>}

      {porRevisar.length > 0 && !form.id && (
        <>
          <h2 style={S.h2}>Por revisar ({porRevisar.length})</h2>
          <p style={S.sub}>Fotos que mandó el cliente al recibir su pedido. Revisa que no salgan personas, direcciones ni marcas ajenas antes de publicar.</p>
          <div style={{ display: "grid", gap: 10, marginBottom: 20 }}>
            {porRevisar.map((c) => (
              <div key={c.id} style={{ ...S.card, borderColor: "#E7C3A5" }}>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {(c.fotos || []).map((f) => <img key={f.id} src={f.vista} alt="" style={{ width: 200, height: 150, objectFit: "cover", borderRadius: 8 }} />)}
                </div>
                <p style={{ margin: "10px 0 0", fontWeight: 700 }}>{c.titulo}</p>
                <p style={{ margin: "2px 0 0", fontSize: 14, color: "#6B675C" }}>{[c.folio, c.taller, c.material, c.ciudad, c.tiempo_entrega].filter(Boolean).join(" · ")}</p>
                <p style={{ margin: "2px 0 0", fontSize: 13, color: "#17633A" }} title={c.permiso_texto || ""}>El cliente dio permiso el {fecha(c.permiso_en)}</p>
                <div style={{ marginTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" style={S.btn} onClick={() => publicar(c)}>Publicar</button>
                  <button type="button" style={S.btn2} onClick={() => editar(c)}>Editar antes</button>
                  <button type="button" style={S.btn2} onClick={() => borrar(c.id, true)}>Descartar</button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div style={S.card}>
        <p style={{ margin: "0 0 10px", fontWeight: 700 }}>{form.id ? "Editar trabajo" : "Nuevo trabajo"}</p>
        <div style={S.grid}>
          {campo("titulo", "Qué se fabricó", "Letrero en MDF de 60 cm")}
          {campo("tipo_trabajo", "Tipo de trabajo", "Corte láser")}
          {campo("material", "Material", "MDF 6 mm")}
          {campo("ciudad", "Ciudad", "Puebla")}
          {campo("tiempo_entrega", "Tiempo de entrega", "4 días")}
          {campo("orden", "Orden (0 primero)")}
        </div>
        <div style={{ marginTop: 12, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          {form.delCliente ? (
            <div style={S.label}>
              Fotos del cliente: elige la portada
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {(form.delCliente.fotos || []).map((f) => (
                  <button key={f.id} type="button" aria-pressed={form.portada === f.id} aria-label="Usar como portada" onClick={() => setForm({ ...form, portada: f.id })} style={{ padding: 0, border: `3px solid ${form.portada === f.id ? "#C2560A" : "transparent"}`, borderRadius: 10, background: "none", cursor: "pointer" }}>
                    <img src={f.vista} alt="" style={{ width: 160, height: 120, objectFit: "cover", borderRadius: 7, display: "block" }} />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <label style={S.label}>
                Foto de la pieza terminada
                <input type="file" accept="image/webp,image/jpeg,image/png,image/avif" onChange={(e) => e.target.files?.[0] && subirFoto(e.target.files[0])} />
              </label>
              {subiendo && <span style={S.sub}>Subiendo…</span>}
              {form.foto_url && <img src={form.foto_url} alt="" style={{ width: 120, height: 90, objectFit: "cover", borderRadius: 8 }} />}
            </>
          )}
        </div>
        <div style={{ marginTop: 12, display: "flex", gap: 20, flexWrap: "wrap", fontSize: 14 }}>
          {form.delCliente ? (
            <span style={{ color: "#17633A" }}>El cliente dio permiso el {fecha(form.delCliente.permiso_en)}</span>
          ) : (
            <label>
              <input type="checkbox" checked={form.permiso_cliente} onChange={(e) => setForm({ ...form, permiso_cliente: e.target.checked })} /> Tengo
              permiso del cliente para publicarlo
            </label>
          )}
          <label>
            <input type="checkbox" checked={form.publicado} onChange={(e) => setForm({ ...form, publicado: e.target.checked })} /> Publicado
          </label>
        </div>
        <div style={{ marginTop: 14, display: "flex", gap: 8 }}>
          <button type="button" style={S.btn} onClick={guardar} disabled={subiendo}>
            Guardar
          </button>
          {form.id && (
            <button type="button" style={S.btn2} onClick={() => setForm(VACIO)}>
              Cancelar
            </button>
          )}
        </div>
      </div>

      <h2 style={S.h2}>Cargados ({cargados.length})</h2>
      {!cargados.length && <p style={S.sub}>Todavía ninguno. La sección no aparece en el sitio hasta que publiques el primero.</p>}
      <div style={{ display: "grid", gap: 8 }}>
        {cargados.map((c) => (
          <div key={c.id} style={{ ...S.card, display: "flex", gap: 12, alignItems: "center" }}>
            <img src={c.fotos?.[0]?.vista || c.foto_url} alt="" style={{ width: 80, height: 60, objectFit: "cover", borderRadius: 6 }} />
            <div style={{ flex: 1, fontSize: 14 }}>
              <strong>{c.titulo}</strong>
              <div style={{ color: "#6B675C" }}>{[c.folio, c.tipo_trabajo, c.material, c.ciudad, c.tiempo_entrega].filter(Boolean).join(" · ")}</div>
              <div style={{ color: c.publicado && c.permiso_cliente ? "#17633A" : "#8A887F" }}>
                {c.publicado && c.permiso_cliente ? "Visible en el sitio" : !c.permiso_cliente ? "Sin permiso del cliente" : "No publicado"}
              </div>
            </div>
            <button type="button" style={S.btn2} onClick={() => editar(c)}>
              Editar
            </button>
            <button type="button" style={S.btn2} onClick={() => borrar(c.id, !!c.solicitud_id)}>
              Borrar
            </button>
          </div>
        ))}
      </div>

      <h2 style={S.h2}>Ejemplo de cotización (página Cotizar)</h2>
      <p style={S.sub}>Un trabajo real ya respondido, sin datos del cliente. Si lo dejas vacío, la página no muestra ejemplo.</p>
      <div style={S.card}>
        <div style={S.grid}>
          {(
            [
              ["pieza", "Pieza", "Placa de acero con 4 barrenos"],
              ["material", "Material", "Acero 1/4 in"],
              ["cantidad", "Cantidad", "20 piezas"],
              ["propuestas", "Propuestas recibidas", "3"],
              ["precio", "Rango de precio", "$1,800 a $2,400"],
              ["tiempo", "Tiempo de entrega", "5 días hábiles"],
            ] as [keyof Ejemplo, string, string][]
          ).map(([k, et, ph]) => (
            <label key={k} style={S.label}>
              {et}
              <input style={S.input} value={ej[k]} placeholder={ph} onChange={(e) => setEj({ ...ej, [k]: e.target.value })} />
            </label>
          ))}
        </div>
        <div style={{ marginTop: 12, display: "flex", gap: 8 }}>
          <button type="button" style={S.btn} onClick={() => guardarEjemplo()}>
            Guardar ejemplo
          </button>
          <button type="button" style={S.btn2} onClick={() => guardarEjemplo(true)}>
            Quitar ejemplo
          </button>
        </div>
      </div>
    </div>
  )
}

export const config = {
  label: "Trabajos reales",
  nested: "/social",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <circle cx="9" cy="11" r="2" />
      <path d="M21 17l-5-5-8 7" />
    </svg>
  ),
}
