// @ts-nocheck
// Panel del vendedor › Mis máquinas: catálogo de maquinaria CNC de HETNA.
//   - Lista de sus máquinas (en revisión / publicadas) con precio y datos de venta, que se
//     pueden cambiar ahí mismo.
//   - "Agregar máquina": elige el tipo, busca si el modelo ya existe (entonces sólo pone su
//     oferta) y llena la ficha técnica de ese tipo: los campos con * son obligatorios.
//   - "Subir con Excel": plantilla por tipo, revisar y subir.
// Backend: packages/api/src/lib/maquinas (/vendor/hetna-maquinas).
import { T } from "../../lib/idioma"
import { useEffect, useMemo, useRef, useState } from "react"
import type { RouteConfig } from "@mercurjs/dashboard-sdk"

const Icono = (props) => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
    <rect x="3" y="8" width="18" height="10" rx="2" />
    <path d="M7 8V5h10v3M7 18v2M17 18v2M8 13h3" />
  </svg>
)

export const config: RouteConfig = {
  label: "Mis máquinas",
  translationNs: "translation",
  icon: Icono,
}

const C = { azul: "#142033", tenue: "#6B675C", borde: "#E7E4DC", rojo: "#9B3225", verde: "#14683F", naranja: "#C2560A", fondo: "#FAF9F6" }
const S = {
  page: { maxWidth: 980, margin: "0 auto", padding: "24px 16px 80px", color: C.azul },
  h1: { fontSize: 22, fontWeight: 700, margin: 0 },
  sub: { color: C.tenue, fontSize: 14, margin: "4px 0 18px" },
  caja: { background: "#fff", border: `1px solid ${C.borde}`, borderRadius: 12, padding: 16, marginBottom: 14 },
  btn: { cursor: "pointer", border: 0, borderRadius: 10, padding: "10px 16px", fontSize: 14, fontWeight: 700, background: C.naranja, color: "#fff" },
  btn2: { cursor: "pointer", border: `1px solid ${C.borde}`, borderRadius: 10, padding: "9px 14px", fontSize: 14, fontWeight: 600, background: "#fff", color: C.azul },
  input: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.borde}`, borderRadius: 8, padding: "8px 10px", fontSize: 14, background: "#fff" },
  label: { display: "block", fontSize: 12.5, fontWeight: 600, color: "#40403A", marginBottom: 4 },
  error: { background: "#FCEDEB", color: C.rojo, borderRadius: 10, padding: "10px 12px", fontSize: 13.5, margin: "10px 0" },
  ok: { background: "#E9F6EF", color: C.verde, borderRadius: 10, padding: "10px 12px", fontSize: 13.5, margin: "10px 0" },
}
const pesos = (n) => (n == null ? "—" : `$${Math.round(n).toLocaleString("es-MX")}`)

async function api(ruta, opciones = {}) {
  const r = await fetch(ruta, { credentials: "include", ...opciones, headers: { ...(opciones.body && !(opciones.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...(opciones.headers || {}) } })
  const d = await r.json().catch(() => ({}))
  if (r.status === 401) throw Object.assign(new Error("Tu sesión terminó. Vuelve a entrar."), { problemas: [] })
  if (!r.ok) throw Object.assign(new Error(d.message || "No se pudo completar."), { problemas: d.problemas || [] })
  return d
}

async function subirFoto(archivo) {
  if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) throw new Error(`"${archivo.name}": usa fotos JPG, PNG o WEBP.`)
  if (archivo.size > 8 * 1024 * 1024) throw new Error(`"${archivo.name}" pesa más de 8 MB.`)
  const fd = new FormData()
  fd.append("files", archivo)
  const r = await fetch("/vendor/uploads", { method: "POST", credentials: "include", body: fd })
  const d = await r.json().catch(() => ({}))
  if (!r.ok || !d.files?.[0]?.url) throw new Error(d.message || `No se pudo subir "${archivo.name}".`)
  return d.files[0].url
}

async function bajar(ruta, nombre) {
  const r = await fetch(ruta, { credentials: "include" })
  if (!r.ok) throw new Error("No se pudo bajar la plantilla.")
  const url = URL.createObjectURL(await r.blob())
  const a = document.createElement("a")
  a.href = url; a.download = nombre; a.click()
  URL.revokeObjectURL(url)
}

// ── Un campo de la ficha según su tipo ───────────────────────────────────────
function CampoFicha({ c, valor, cambiar }) {
  const etiqueta = <label style={S.label}><T>{c.nombre}</T>{c.unidad ? ` (${c.unidad})` : ""}{c.obligatorio ? <span style={{ color: C.rojo }}> *</span> : null}</label>
  const ayuda = c.ayuda ? <div style={{ fontSize: 11.5, color: C.tenue, marginTop: 3 }}><T>{c.ayuda}</T></div> : null
  if (c.tipo === "si_no") {
    return (
      <div>{etiqueta}
        <select style={S.input} value={valor === true ? "si" : valor === false ? "no" : ""} onChange={(e) => cambiar(e.target.value === "" ? null : e.target.value === "si")}>
          <option value="">—</option><option value="si">Sí</option><option value="no">No</option>
        </select>{ayuda}
      </div>
    )
  }
  if (c.tipo === "opcion") {
    return (
      <div>{etiqueta}
        <select style={S.input} value={valor ?? ""} onChange={(e) => cambiar(e.target.value || null)}>
          <option value="">— Elige —</option>
          {(c.opciones || []).map((o) => <option key={o} value={o}>{o}</option>)}
        </select>{ayuda}
      </div>
    )
  }
  if (c.tipo === "multi") {
    const sel = new Set(Array.isArray(valor) ? valor : [])
    return (
      <div>{etiqueta}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {(c.opciones || []).map((o) => (
            <label key={o} style={{ display: "inline-flex", alignItems: "center", gap: 4, fontSize: 13, border: `1px solid ${sel.has(o) ? C.naranja : C.borde}`, borderRadius: 999, padding: "3px 9px", cursor: "pointer", background: sel.has(o) ? "#FFF4EB" : "#fff" }}>
              <input type="checkbox" checked={sel.has(o)} onChange={() => { const n = new Set(sel); n.has(o) ? n.delete(o) : n.add(o); cambiar([...n]) }} style={{ display: "none" }} />{o}
            </label>
          ))}
        </div>{ayuda}
      </div>
    )
  }
  return (
    <div>{etiqueta}
      <input style={S.input} inputMode={c.tipo === "numero" ? "decimal" : undefined} value={valor ?? ""} onChange={(e) => cambiar(e.target.value)} />{ayuda}
    </div>
  )
}

const rejilla = { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 12 }

// ── Formulario guiado ─────────────────────────────────────────────────────────
function FormMaquina({ esquema, alTerminar, cancelar }) {
  const [categoria, setCategoria] = useState("")
  const [ficha, setFicha] = useState({})
  const [oferta, setOferta] = useState({ disponibilidad: "Sobre pedido", iva_incluido: true, instalacion: "Incluida", financiamiento: false })
  const [precio, setPrecio] = useState("")
  const [etiquetas, setEtiquetas] = useState([])
  const [fotos, setFotos] = useState([])
  const [descripcion, setDescripcion] = useState("")
  const [subiendo, setSubiendo] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null)
  const [busqueda, setBusqueda] = useState("")
  const [modelos, setModelos] = useState([])
  const [existente, setExistente] = useState(null)
  const cat = esquema.categorias.find((c) => c.slug === categoria)

  useEffect(() => {
    if (!categoria || busqueda.trim().length < 2) { setModelos([]); return }
    const t = setTimeout(() => api(`/vendor/hetna-maquinas/buscar?categoria=${categoria}&q=${encodeURIComponent(busqueda)}`).then((d) => setModelos(d.modelos || [])).catch(() => {}), 350)
    return () => clearTimeout(t)
  }, [categoria, busqueda])

  const usarExistente = (m) => {
    setExistente(m)
    setFicha({ ...m.ficha })
    setModelos([])
  }

  const agregarFotos = async (archivos) => {
    setSubiendo(true); setError(null)
    try {
      const nuevas = []
      for (const a of Array.from(archivos).slice(0, 12 - fotos.length)) nuevas.push(await subirFoto(a))
      setFotos((f) => [...f, ...nuevas])
    } catch (e) { setError({ message: e.message, problemas: [] }) }
    setSubiendo(false)
  }

  const enviar = async () => {
    setEnviando(true); setError(null)
    try {
      const d = await api("/vendor/hetna-maquinas", { method: "POST", body: JSON.stringify({ categoria, ficha, etiquetas, imagenes: existente ? (fotos.length ? fotos : [existente.thumbnail, existente.thumbnail, existente.thumbnail, existente.thumbnail].filter(Boolean)) : fotos, descripcion, oferta: { ...oferta, precio_mxn: precio } }) })
      alTerminar(d.mensaje)
    } catch (e) { setError({ message: e.message, problemas: e.problemas || [] }) }
    setEnviando(false)
  }

  if (!cat) {
    return (
      <div style={S.caja}>
        <p style={{ fontWeight: 700, margin: "0 0 10px" }}><T>¿Qué tipo de máquina vas a publicar?</T></p>
        <div style={rejilla}>
          {esquema.categorias.map((c) => (
            <button key={c.slug} type="button" onClick={() => setCategoria(c.slug)} style={{ ...S.btn2, textAlign: "left", padding: 12 }}>
              <div style={{ fontWeight: 700 }}><T>{c.nombre}</T></div>
              <div style={{ fontSize: 12.5, color: C.tenue, fontWeight: 400, marginTop: 3 }}><T>{c.descripcion}</T></div>
            </button>
          ))}
        </div>
        <div style={{ marginTop: 12 }}><button type="button" style={S.btn2} onClick={cancelar}><T>Cancelar</T></button></div>
      </div>
    )
  }

  const camposModelo = cat.campos
  const todas = Object.entries(esquema.etiquetas)
  return (
    <div>
      <div style={S.caja}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <p style={{ fontWeight: 700, margin: 0 }}><T>{cat.nombre}</T></p>
          <button type="button" style={S.btn2} onClick={() => { setCategoria(""); setFicha({}); setExistente(null) }}><T>Cambiar tipo</T></button>
        </div>
        <p style={{ fontSize: 13.5, color: C.tenue, margin: "8px 0" }}><T>Primero busca tu modelo: si ya está en HETNA sólo pones tu precio, entrega y garantía.</T></p>
        <input style={S.input} placeholder="Marca o modelo (ej. 1325, Hypertherm 45)" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        {modelos.length > 0 && (
          <div style={{ marginTop: 8, border: `1px solid ${C.borde}`, borderRadius: 10 }}>
            {modelos.map((m) => (
              <button key={m.product_id} type="button" onClick={() => usarExistente(m)} style={{ display: "flex", gap: 10, alignItems: "center", width: "100%", background: "#fff", border: 0, borderBottom: `1px solid ${C.borde}`, padding: 8, cursor: "pointer", textAlign: "left" }}>
                {m.thumbnail && <img src={m.thumbnail} alt="" style={{ width: 44, height: 44, objectFit: "contain" }} />}
                <span style={{ fontWeight: 600 }}>{m.titulo}</span>
                <span style={{ marginLeft: "auto", fontSize: 12.5, color: C.naranja, fontWeight: 700 }}><T>Es esta: sólo poner mi oferta</T></span>
              </button>
            ))}
          </div>
        )}
        {existente && <div style={S.ok}><T>Vas a agregar tu oferta a</T> <b>{existente.titulo}</b>. <T>La ficha técnica ya está; revisa tus datos de venta abajo.</T></div>}
      </div>

      {!existente && (
        <div style={S.caja}>
          <p style={{ fontWeight: 700, margin: "0 0 10px" }}><T>Ficha técnica</T> <span style={{ fontWeight: 400, fontSize: 12.5, color: C.tenue }}>(<T>los campos con * son obligatorios</T>)</span></p>
          <div style={rejilla}>
            {camposModelo.map((c) => <CampoFicha key={c.clave} c={c} valor={ficha[c.clave]} cambiar={(v) => setFicha((f) => ({ ...f, [c.clave]: v }))} />)}
          </div>
          <div style={{ marginTop: 12 }}>
            <label style={S.label}><T>Descripción</T></label>
            <textarea style={{ ...S.input, minHeight: 90 }} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Qué incluye, para qué negocio sirve, ventajas…" />
          </div>
          <div style={{ marginTop: 12 }}>
            <label style={S.label}><T>Fotos</T> <span style={{ color: C.rojo }}>*</span> <span style={{ fontWeight: 400, color: C.tenue }}>(<T>mínimo</T> {esquema.min_fotos}, <T>fondo blanco</T>)</span></label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {fotos.map((f, i) => (
                <div key={f} style={{ position: "relative" }}>
                  <img src={f} alt="" style={{ width: 86, height: 86, objectFit: "contain", border: `1px solid ${C.borde}`, borderRadius: 8, background: "#fff" }} />
                  <button type="button" onClick={() => setFotos(fotos.filter((_, k) => k !== i))} style={{ position: "absolute", top: -6, right: -6, borderRadius: 999, border: 0, background: C.rojo, color: "#fff", width: 20, height: 20, cursor: "pointer" }}>×</button>
                </div>
              ))}
              <label style={{ ...S.btn2, width: 86, height: 86, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box" }}>
                {subiendo ? "…" : "+"}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple style={{ display: "none" }} onChange={(e) => agregarFotos(e.target.files)} />
              </label>
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label style={S.label}><T>Etiquetas</T> <span style={{ fontWeight: 400, color: C.tenue }}>(<T>máximo</T> {esquema.max_etiquetas})</span></label>
            {todas.map(([grupo, lista]) => (
              <div key={grupo} style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 6 }}>
                {lista.map((e) => {
                  const on = etiquetas.includes(e)
                  return <button key={e} type="button" onClick={() => setEtiquetas(on ? etiquetas.filter((x) => x !== e) : etiquetas.length < esquema.max_etiquetas ? [...etiquetas, e] : etiquetas)} style={{ fontSize: 12.5, borderRadius: 999, padding: "3px 10px", cursor: "pointer", border: `1px solid ${on ? C.naranja : C.borde}`, background: on ? "#FFF4EB" : "#fff", color: C.azul }}>{e}</button>
                })}
              </div>
            ))}
            <div style={{ fontSize: 11.5, color: C.tenue }}><T>«Fabricado en México» lo pone HETNA cuando verifica que tú la fabricas.</T></div>
          </div>
        </div>
      )}

      <div style={S.caja}>
        <p style={{ fontWeight: 700, margin: "0 0 10px" }}><T>Tu oferta</T></p>
        <div style={rejilla}>
          <div>
            <label style={S.label}><T>Precio (MXN)</T> <span style={{ color: C.rojo }}>*</span></label>
            <input style={S.input} inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="125000" />
          </div>
          {esquema.campos_oferta.map((c) => <CampoFicha key={c.clave} c={c} valor={oferta[c.clave]} cambiar={(v) => setOferta((o) => ({ ...o, [c.clave]: v }))} />)}
        </div>
        <p style={{ fontSize: 12.5, color: C.tenue, margin: "10px 0 0" }}><T>Cuando vendes en línea dentro de HETNA se cobra la comisión de tu plan (1 % tus primeros meses, después 5 %). Los contactos de «Cotizar» te llegan por correo sin costo.</T></p>
      </div>

      {error && (
        <div style={S.error}>
          <b>{error.message}</b>
          {error.problemas?.length > 0 && <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>{error.problemas.map((p) => <li key={p}>{p}</li>)}</ul>}
        </div>
      )}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button type="button" style={S.btn2} onClick={cancelar}><T>Cancelar</T></button>
        <button type="button" style={{ ...S.btn, opacity: enviando || subiendo ? 0.6 : 1 }} disabled={enviando || subiendo} onClick={enviar}><T>{enviando ? "Enviando…" : existente ? "Agregar mi oferta" : "Mandar a revisión"}</T></button>
      </div>
    </div>
  )
}

// ── Excel ─────────────────────────────────────────────────────────────────────
function CargaExcel({ alTerminar }) {
  const [archivo, setArchivo] = useState(null)
  const [fotos, setFotos] = useState({})
  const [resultado, setResultado] = useState(null)
  const [trabajando, setTrabajando] = useState(false)
  const [error, setError] = useState("")
  const enviar = async (modo) => {
    setTrabajando(true); setError("")
    try {
      const fd = new FormData()
      fd.append("archivo", archivo); fd.append("modo", modo); fd.append("fotos", JSON.stringify(fotos))
      const d = await api("/vendor/hetna-maquinas/excel", { method: "POST", body: fd })
      setResultado(d)
      if (modo === "importar") alTerminar(`${d.bien} de ${d.total} máquinas subidas.`)
    } catch (e) { setError(e.message) }
    setTrabajando(false)
  }
  const subirFotos = async (lista) => {
    setTrabajando(true); setError("")
    try {
      const m = { ...fotos }
      for (const a of Array.from(lista)) m[a.name] = await subirFoto(a)
      setFotos(m)
    } catch (e) { setError(e.message) }
    setTrabajando(false)
  }
  return (
    <div style={S.caja}>
      <p style={{ fontWeight: 700, margin: "0 0 4px" }}><T>Subir varias máquinas con Excel</T></p>
      <p style={{ fontSize: 13, color: C.tenue, margin: "0 0 10px" }}><T>1. Baja la plantilla (una hoja por tipo). 2. Sube las fotos y escribe en la columna Fotos el nombre de cada archivo (o una liga https), separados con |. 3. Revisa y sube.</T></p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <button type="button" style={S.btn2} onClick={() => bajar("/vendor/hetna-maquinas/plantilla", "plantilla-maquinas-hetna.xlsx").catch((e) => setError(e.message))}><T>Bajar plantilla</T></button>
        <label style={S.btn2}><T>Subir fotos</T> ({Object.keys(fotos).length})<input type="file" multiple accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={(e) => subirFotos(e.target.files)} /></label>
        <label style={S.btn2}>{archivo ? archivo.name : <T>Elegir Excel lleno</T>}<input type="file" accept=".xlsx" style={{ display: "none" }} onChange={(e) => { setArchivo(e.target.files?.[0] || null); setResultado(null) }} /></label>
        <button type="button" style={S.btn2} disabled={!archivo || trabajando} onClick={() => enviar("revisar")}><T>Revisar</T></button>
        <button type="button" style={{ ...S.btn, opacity: !resultado || resultado.modo !== "revisar" || !resultado.bien ? 0.5 : 1 }} disabled={!resultado || resultado.modo !== "revisar" || !resultado.bien || trabajando} onClick={() => enviar("importar")}><T>Subir las que están bien</T></button>
      </div>
      {error && <div style={S.error}>{error}</div>}
      {resultado && (
        <div style={{ marginTop: 10, fontSize: 13.5 }}>
          <b>{resultado.bien} / {resultado.total}</b> <T>{resultado.modo === "revisar" ? "listas para subir" : "subidas"}</T>
          <ul style={{ margin: "6px 0 0 18px", padding: 0 }}>
            {resultado.resultados.map((r) => (
              <li key={`${r.hoja}-${r.fila}`} style={{ color: r.ok ? C.verde : C.rojo }}>
                {r.ok ? "✔" : "✘"} {r.hoja} · <T>fila</T> {r.fila} · {r.titulo}{r.estado ? ` (${r.estado === "publicada" ? "publicada" : "en revisión"})` : ""}
                {!r.ok && <div style={{ color: C.rojo, fontSize: 12.5 }}>{r.problemas.join(" · ")}</div>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

// ── Cambiar precio y datos de venta ───────────────────────────────────────────
function EditarOferta({ m, campos, alGuardar }) {
  const [precio, setPrecio] = useState(m.precio ?? "")
  const [datos, setDatos] = useState(m.datos || {})
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const guardar = async () => {
    setGuardando(true); setError(null)
    try { await api(`/vendor/hetna-maquinas/oferta/${m.offer_id}`, { method: "POST", body: JSON.stringify({ precio_mxn: precio, datos }) }); alGuardar() }
    catch (e) { setError({ message: e.message, problemas: e.problemas }) }
    setGuardando(false)
  }
  return (
    <div style={{ borderTop: `1px solid ${C.borde}`, marginTop: 10, paddingTop: 10 }}>
      <div style={rejilla}>
        <div><label style={S.label}><T>Precio (MXN)</T></label><input style={S.input} value={precio} onChange={(e) => setPrecio(e.target.value)} inputMode="decimal" /></div>
        {campos.map((c) => <CampoFicha key={c.clave} c={c} valor={datos[c.clave]} cambiar={(v) => setDatos((d) => ({ ...d, [c.clave]: v }))} />)}
      </div>
      {error && <div style={S.error}><b>{error.message}</b> {error.problemas?.join(" · ")}</div>}
      <div style={{ marginTop: 8, textAlign: "right" }}><button type="button" style={S.btn} disabled={guardando} onClick={guardar}><T>{guardando ? "Guardando…" : "Guardar cambios"}</T></button></div>
    </div>
  )
}


// ── Preguntas de clientes ─────────────────────────────────────────────────────
function Preguntas() {
  const [lista, setLista] = useState(null)
  const [texto, setTexto] = useState({})
  const [error, setError] = useState("")
  const cargar = () => api("/vendor/hetna-maquinas/preguntas").then((d) => setLista(d.preguntas)).catch((e) => setError(e.message))
  useEffect(() => { cargar() }, [])
  if (!lista || lista.length === 0) return null
  const pendientes = lista.filter((p) => p.estado === "pendiente")
  const responder = async (p) => {
    setError("")
    try { await api(`/vendor/hetna-maquinas/preguntas/${p.id}`, { method: "POST", body: JSON.stringify({ respuesta: texto[p.id] || "" }) }); cargar() }
    catch (e) { setError(e.message) }
  }
  return (
    <div style={S.caja}>
      <p style={{ fontWeight: 700, margin: "0 0 6px" }}><T>Preguntas de clientes</T> {pendientes.length > 0 && <span style={{ background: C.naranja, color: "#fff", borderRadius: 999, padding: "1px 8px", fontSize: 12 }}>{pendientes.length}</span>}</p>
      <p style={{ fontSize: 12.5, color: C.tenue, margin: "0 0 10px" }}><T>La respuesta queda pública en la ficha de la máquina y le avisamos al cliente. Responder rápido ayuda a vender.</T></p>
      {error && <div style={S.error}>{error}</div>}
      {lista.map((p) => (
        <div key={p.id} style={{ borderTop: `1px solid ${C.borde}`, padding: "10px 0" }}>
          <div style={{ fontSize: 12.5, color: C.tenue }}>{p.titulo} · {p.nombre}</div>
          <div style={{ fontWeight: 600, margin: "2px 0" }}>❓ {p.pregunta}</div>
          {p.estado === "respondida" ? (
            <div style={{ fontSize: 13.5, color: C.verde }}>↳ {p.respuesta} <span style={{ color: C.tenue }}>({p.respondio_nombre})</span></div>
          ) : (
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <input style={S.input} value={texto[p.id] || ""} onChange={(e) => setTexto({ ...texto, [p.id]: e.target.value })} placeholder="Tu respuesta" />
              <button type="button" style={S.btn} onClick={() => responder(p)}><T>Responder</T></button>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

// ── Opinión del taller sobre una máquina que usa (?opinar=<product_id>) ──────────
function Opinar({ productId, cerrar }) {
  const [maq, setMaq] = useState(null)
  const [estrellas, setEstrellas] = useState(5)
  const [texto, setTexto] = useState("")
  const [estado, setEstado] = useState({ error: "", listo: false, enviando: false })
  useEffect(() => { api(`/vendor/hetna-maquinas/opinion?product_id=${encodeURIComponent(productId)}`).then(setMaq).catch((e) => setEstado((s) => ({ ...s, error: e.message }))) }, [productId])
  const enviar = async () => {
    setEstado({ error: "", listo: false, enviando: true })
    try { await api("/vendor/hetna-maquinas/opinion", { method: "POST", body: JSON.stringify({ product_id: productId, estrellas, texto }) }); setEstado({ error: "", listo: true, enviando: false }) }
    catch (e) { setEstado({ error: e.message, listo: false, enviando: false }) }
  }
  return (
    <div style={{ ...S.caja, borderColor: C.naranja }}>
      <p style={{ fontWeight: 700, margin: "0 0 6px" }}><T>Tu opinión como taller</T>{maq ? `: ${maq.titulo}` : ""}</p>
      {estado.listo ? <div style={S.ok}><T>Gracias, tu opinión ya está publicada en la ficha de la máquina.</T> <button type="button" style={S.btn2} onClick={cerrar}><T>Cerrar</T></button></div> : (
        <>
          <div style={{ fontSize: 26, cursor: "pointer", userSelect: "none" }}>
            {[1, 2, 3, 4, 5].map((n) => <span key={n} onClick={() => setEstrellas(n)} style={{ color: n <= estrellas ? "#E8A317" : "#D9D5CB" }}>★</span>)}
          </div>
          <textarea style={{ ...S.input, minHeight: 90, marginTop: 6 }} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="¿Cuánto tiempo la usas, qué trabajos haces con ella, qué tal el soporte?" />
          {estado.error && <div style={S.error}>{estado.error}</div>}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 8 }}>
            <button type="button" style={S.btn2} onClick={cerrar}><T>Cancelar</T></button>
            <button type="button" style={S.btn} disabled={estado.enviando} onClick={enviar}><T>Publicar opinión</T></button>
          </div>
        </>
      )}
    </div>
  )
}

export default function MisMaquinas() {
  const [datos, setDatos] = useState(null)
  const [vista, setVista] = useState("lista")
  const [aviso, setAviso] = useState("")
  const [error, setError] = useState("")
  const [abierta, setAbierta] = useState(null)
  const [opinar, setOpinar] = useState(() => { try { return new URLSearchParams(window.location.search).get("opinar") } catch { return null } })
  const cargar = () => api("/vendor/hetna-maquinas").then(setDatos).catch((e) => setError(e.message))
  useEffect(() => { cargar() }, [])
  const terminar = (msg) => { setAviso(msg); setVista("lista"); setAbierta(null); cargar() }
  const nombreTipo = useMemo(() => Object.fromEntries((datos?.esquema.categorias || []).map((c) => [c.slug, c.nombre])), [datos])

  return (
    <div style={S.page}>
      <h1 style={S.h1}><T>Mis máquinas</T></h1>
      <p style={S.sub}><T>Publica tus máquinas en el catálogo de maquinaria CNC de HETNA: ficha técnica igual para todas las del mismo tipo, filtros y comparador. Los clientes compran en línea o te piden cotización.</T></p>
      {opinar && <Opinar productId={opinar} cerrar={() => setOpinar(null)} />}
      {aviso && <div style={S.ok}>{aviso}</div>}
      {error && <div style={S.error}>{error}</div>}
      {!datos ? <p><T>Cargando…</T></p> : vista === "nueva" ? (
        <FormMaquina esquema={datos.esquema} alTerminar={terminar} cancelar={() => setVista("lista")} />
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
            <button type="button" style={S.btn} onClick={() => { setAviso(""); setVista("nueva") }}>+ <T>Agregar máquina</T></button>
            <button type="button" style={S.btn2} onClick={() => setVista(vista === "excel" ? "lista" : "excel")}><T>Subir con Excel</T></button>
            <a href="/mx/maquinas" target="_blank" rel="noopener" style={{ ...S.btn2, textDecoration: "none" }}><T>Ver el catálogo</T></a>
          </div>
          {vista === "excel" && <CargaExcel alTerminar={terminar} />}
          <Preguntas />
          {datos.maquinas.length === 0 ? (
            <div style={{ ...S.caja, textAlign: "center", color: C.tenue }}><T>Todavía no tienes máquinas. Agrega la primera: tarda unos 5 minutos.</T></div>
          ) : datos.maquinas.map((m) => (
            <div key={m.offer_id} style={S.caja}>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                {m.thumbnail ? <img src={m.thumbnail} alt="" style={{ width: 64, height: 64, objectFit: "contain", borderRadius: 8, border: `1px solid ${C.borde}` }} /> : <div style={{ width: 64, height: 64 }} />}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700 }}>{m.titulo}</div>
                  <div style={{ fontSize: 13, color: C.tenue }}><T>{nombreTipo[m.categoria] || m.categoria}</T> · {pesos(m.precio)} MXN · {m.datos?.dias_entrega ? `${m.datos.dias_entrega} días` : ""}</div>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, borderRadius: 999, padding: "3px 10px", background: m.estado === "publicada" ? "#E9F6EF" : m.estado === "rechazada" ? "#FCEDEB" : "#FFF6E0", color: m.estado === "publicada" ? C.verde : m.estado === "rechazada" ? C.rojo : "#8A5A00" }}>
                  <T>{m.estado === "publicada" ? "Publicada" : m.estado === "rechazada" ? "Rechazada" : "En revisión"}</T>
                </span>
                {m.liga && <a href={m.liga} target="_blank" rel="noopener" style={{ fontSize: 13, color: C.naranja, fontWeight: 600 }}><T>Ver</T></a>}
                <button type="button" style={S.btn2} onClick={() => setAbierta(abierta === m.offer_id ? null : m.offer_id)}><T>{abierta === m.offer_id ? "Cerrar" : "Cambiar precio y datos"}</T></button>
              </div>
              {abierta === m.offer_id && <EditarOferta m={m} campos={datos.esquema.campos_oferta} alGuardar={() => terminar("Cambios guardados.")} />}
            </div>
          ))}
        </>
      )}
    </div>
  )
}
