// Social Hub: Plan, Estrategia, Radar, Fábrica de contenido, Estudio diario,
// fechas especiales y campañas. Separado de routes/social/page.tsx (24 nov 2026).
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import type { CSSProperties } from "react"
import { C, api, boton, caja, campo, copiar, fecha, cabeceras, MSG_SESION, subirImagen } from "./comun"

export function Puntaje({ p }: { p: { puntaje: number; revisiones: { ok: boolean; texto: string; consejo?: string }[] } }) {
  const [abierto, setAbierto] = useState(false)
  const col = p.puntaje >= 80 ? C.verde : p.puntaje >= 55 ? "#8A5A00" : C.rojo
  const fallas = p.revisiones.filter((x) => !x.ok)
  return (
    <span style={{ position: "relative" }}>
      <button type="button" onClick={() => setAbierto(!abierto)} title="Puntaje de algoritmo" style={{ border: `1px solid ${col}`, color: col, background: "transparent", borderRadius: 999, padding: "0 8px", fontSize: 11, fontWeight: 700, cursor: "pointer" }}>
        Algoritmo {p.puntaje}
      </button>
      {abierto && (
        <span style={{ position: "absolute", zIndex: 5, top: 22, left: 0, width: 300, background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 10, padding: 10, fontSize: 12, boxShadow: "0 6px 20px rgba(0,0,0,.12)" }}>
          {p.revisiones.map((x, i) => (
            <span key={i} style={{ display: "block", margin: "2px 0", color: x.ok ? C.verde : C.texto }}>
              {x.ok ? "✓" : "✗"} {x.texto}
              {!x.ok && x.consejo && <span style={{ display: "block", color: C.tenue, marginLeft: 14 }}>{x.consejo}</span>}
            </span>
          ))}
          {!fallas.length && <span style={{ color: C.verde }}>Cumple la guía de esta red.</span>}
        </span>
      )}
    </span>
  )
}

export type Hueco = { id: string; fecha: string; red: string; mercado: string; publico: string; pilar: string; formato: string; estado: string; post_id: string | null; titulo?: string }
export type GuiaVista = { red: string; nombre: string; auto: boolean; formatos: string[]; frecuencia: number; horas: number[]; dias: number[]; publicos: string[]; liga: string; hashtags: [number, number]; media: string; claves: string }
export type Estrat = {
  config: { mercados: Record<string, number> }
  guias: GuiaVista[]
  publicos: { clave: string; nombre: string; objetivo: string; destino: string; pilares: string[] }[]
  mercados: { clave: string; nombre: string; zona: string; nota: string; pct: number; redes: string[] }[]
}
export const NOMBRE_PUBLICO: Record<string, string> = { clientes_empresa: "Empresas", clientes_particulares: "Particulares", talleres: "Talleres", proveedores: "Proveedores" }
export const ESTADO_HUECO: Record<string, [string, string]> = {
  vacio: ["Sin contenido", C.tenue],
  borrador: ["Borrador por revisar", "#8A5A00"],
  falta_material: ["Falta video", C.rojo],
  programada: ["Programada", "#1a3a5c"],
  publicada: ["Publicada", C.verde],
  parcial: ["Parcial", "#8A5A00"],
  descartada: ["Descartada", C.tenue],
}
export const DIAS = ["", "lun", "mar", "mié", "jue", "vie", "sáb", "dom"]
export const lunes = (d = new Date()) => {
  const x = new Date(d)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7))
  return x.toISOString().slice(0, 10)
}

export function Plan({ alCambiar, irA }: { alCambiar: () => void; irA: (v: string) => void }) {
  const [semana, setSemana] = useState(() => {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    return lunes(d)
  })
  const [huecos, setHuecos] = useState<Hueco[] | null>(null)
  const [nota, setNota] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const cargar = useCallback(async () => {
    try {
      const d = await api<{ semana: string; huecos: Hueco[] }>(`/plan?semana=${semana}`)
      setHuecos(d.huecos)
    } catch (e) {
      setNota((e as Error).message)
      setHuecos([])
    }
  }, [semana])
  useEffect(() => {
    void cargar()
  }, [cargar])
  const hacer = async (accion: "generar" | "llenar") => {
    setOcupado(true)
    setNota(accion === "llenar" ? "El agente está escribiendo los borradores… puede tardar un par de minutos." : "")
    try {
      const d = await api<any>("/plan", { accion, semana })
      setNota(accion === "generar" ? (d.ya ? "Esa semana ya tenía plan." : `Plan armado: ${d.creados} publicaciones.`) : `Listo: ${d.llenados} borradores para revisar en Pendientes.`)
      void cargar()
      alCambiar()
    } catch (e) {
      setNota((e as Error).message)
    } finally {
      setOcupado(false)
    }
  }
  const mover = (dias: number) => {
    const d = new Date(`${semana}T12:00:00`)
    d.setDate(d.getDate() + dias)
    setSemana(lunes(d))
  }
  const porDia = useMemo(() => {
    const m: Record<string, Hueco[]> = {}
    for (const h of huecos || []) {
      const k = new Date(h.fecha).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "short" })
      ;(m[k] ||= []).push(h)
    }
    return Object.entries(m)
  }, [huecos])
  const conteo = (est: string) => (huecos || []).filter((h) => h.estado === est).length
  return (
    <section style={caja}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <h3 style={{ margin: 0, fontSize: 15 }}>Plan de la semana del {new Date(`${semana}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long" })}</h3>
        <button type="button" style={{ ...boton("normal"), padding: "4px 10px" }} onClick={() => mover(-7)}>◀</button>
        <button type="button" style={{ ...boton("normal"), padding: "4px 10px" }} onClick={() => mover(7)}>▶</button>
        <span style={{ flex: 1 }} />
        <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => void hacer("generar")}>1. Armar plan</button>
        <button type="button" style={boton("primario")} disabled={ocupado || !conteo("vacio")} onClick={() => void hacer("llenar")}>2. Escribir borradores ({conteo("vacio")})</button>
      </div>
      <Temario alCambiar={alCambiar} />
      <p style={{ color: C.tenue, fontSize: 12, margin: "6px 0" }}>
        Cada domingo se arma solo el plan de la semana siguiente y el agente escribe los borradores. Los que piden video quedan en "Falta video": usa un video de taller o súbelo.
      </p>
      {nota && <p style={{ fontSize: 13 }}>{nota}</p>}
      {huecos && huecos.length > 0 && (
        <p style={{ fontSize: 12, color: C.tenue }}>
          {huecos.length} publicaciones · {conteo("publicada")} publicadas · {conteo("programada")} programadas · {conteo("borrador")} por revisar · {conteo("falta_material")} sin video
        </p>
      )}
      {huecos === null ? (
        <p>Cargando…</p>
      ) : huecos.length === 0 ? (
        <p style={{ color: C.tenue }}>Esta semana todavía no tiene plan. Dale "Armar plan".</p>
      ) : (
        porDia.map(([dia, hs]) => (
          <div key={dia} style={{ marginTop: 10 }}>
            <b style={{ fontSize: 13, textTransform: "capitalize" }}>{dia}</b>
            <table style={{ width: "100%", fontSize: 12, borderCollapse: "collapse", marginTop: 4 }}>
              <tbody>
                {hs.map((h) => {
                  const [txt, col] = ESTADO_HUECO[h.estado] || [h.estado, C.tenue]
                  return (
                    <tr key={h.id} style={{ borderTop: `1px solid ${C.borde}` }}>
                      <td style={{ padding: 4, width: 50 }}>{new Date(h.fecha).toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" })}</td>
                      <td style={{ padding: 4, width: 110 }}><b>{h.red}</b>{h.mercado !== "mx" ? ` · ${h.mercado.toUpperCase()}` : ""}</td>
                      <td style={{ padding: 4, width: 70 }}>{h.formato}</td>
                      <td style={{ padding: 4, width: 90, color: C.tenue }}>{NOMBRE_PUBLICO[h.publico] || h.publico}</td>
                      <td style={{ padding: 4 }}>{h.pilar}</td>
                      <td style={{ padding: 4, width: 140, color: col, fontWeight: 700 }}>
                        {h.post_id ? (
                          <button type="button" onClick={() => irA(h.estado === "programada" ? "calendario" : "pendientes")} style={{ background: "none", border: 0, color: col, fontWeight: 700, cursor: "pointer", padding: 0, fontSize: 12 }}>{txt} →</button>
                        ) : txt}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))
      )}
    </section>
  )
}

export function Estrategia({ alCambiar, irA }: { alCambiar: () => void; irA: (v: string) => void }) {
  const [e, setE] = useState<Estrat | null>(null)
  const [mercados, setMercados] = useState<Record<string, number>>({})
  const [guias, setGuias] = useState<Record<string, { frecuencia: number; horas: string }>>({})
  const [pilares, setPilares] = useState<Record<string, string>>({})
  const [nota, setNota] = useState("")
  const aplicar = (d: Estrat) => {
    setE(d)
    setMercados(Object.fromEntries(d.mercados.map((m) => [m.clave, m.pct])))
    setGuias(Object.fromEntries(d.guias.map((g) => [g.red, { frecuencia: g.frecuencia, horas: g.horas.join(", ") }])))
    setPilares(Object.fromEntries(d.publicos.map((p) => [p.clave, p.pilares.join("\n")])))
  }
  useEffect(() => {
    api<Estrat>("/estrategia").then(aplicar).catch((er) => setNota((er as Error).message))
  }, [])
  const guardar = async () => {
    try {
      const d = await api<Estrat>("/estrategia", {
        mercados,
        guias: Object.fromEntries(Object.entries(guias).map(([red, g]) => [red, { frecuencia: g.frecuencia, horas: g.horas.split(/[,\s]+/).filter(Boolean).map(Number) }])),
        pilares: Object.fromEntries(Object.entries(pilares).map(([k, v]) => [k, v.split("\n")])),
      })
      aplicar(d)
      setNota("Guardado. Se aplica al próximo plan.")
    } catch (er) {
      setNota((er as Error).message)
    }
  }
  if (!e) return <p>{nota || "Cargando…"}</p>
  const th: CSSProperties = { textAlign: "left", padding: 6, fontSize: 12, color: C.tenue }
  const td: CSSProperties = { padding: 6, borderTop: `1px solid ${C.borde}`, fontSize: 12, verticalAlign: "top" }
  return (
    <div>
      <Plan alCambiar={alCambiar} irA={irA} />

      <section style={caja}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Mercados</h3>
        <p style={{ color: C.tenue, fontSize: 12, margin: "0 0 8px" }}>
          Reparto del esfuerzo (0 = apagado). Todos los mercados salen en las mismas cuentas de HETNA, cada publicación en su idioma y a la hora local del país. Empezamos con Colombia en Sudamérica.
        </p>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <tbody>
            {e.mercados.map((m) => (
              <tr key={m.clave}>
                <td style={td}><b>{m.nombre}</b><div style={{ color: C.tenue }}>{m.nota}</div></td>
                <td style={{ ...td, width: 90 }}>
                  <input type="number" min={0} max={100} style={{ ...campo, width: 70, padding: 4 }} value={mercados[m.clave] ?? 0} onChange={(ev) => setMercados({ ...mercados, [m.clave]: Number(ev.target.value) })} /> %
                </td>
                <td style={{ ...td, color: C.tenue }}>{m.redes.join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={caja}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Guía por red (lo que premia cada algoritmo)</h3>
        <p style={{ color: C.tenue, fontSize: 12, margin: "0 0 8px" }}>Punto de partida basado en estudios; ajusta la frecuencia y las horas con tus resultados. Las redes cambian sus algoritmos: esta guía se revisa cada mes.</p>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", minWidth: 760 }}>
            <thead>
              <tr>
                <th style={th}>Red</th>
                <th style={th}>Qué premia</th>
                <th style={th}>Formatos</th>
                <th style={th}>Liga / hashtags</th>
                <th style={th}>Por semana</th>
                <th style={th}>Horas (local)</th>
              </tr>
            </thead>
            <tbody>
              {e.guias.map((g) => (
                <tr key={g.red}>
                  <td style={td}><b>{g.nombre}</b>{!g.auto && <div style={{ color: C.tenue }}>✋ a mano</div>}</td>
                  <td style={{ ...td, maxWidth: 280 }}>{g.claves}</td>
                  <td style={td}>{[...new Set(g.formatos)].join(", ")}<div style={{ color: C.tenue }}>{g.dias.map((d) => DIAS[d]).join(" ")}</div></td>
                  <td style={td}>{g.liga === "perfil" ? "Liga en el perfil" : g.liga === "primer_comentario" ? "Liga en 1er comentario" : "Liga en el texto"}<div style={{ color: C.tenue }}>#{g.hashtags[0]}–{g.hashtags[1]}</div></td>
                  <td style={td}>
                    <input type="number" min={0} max={21} style={{ ...campo, width: 60, padding: 4 }} value={guias[g.red]?.frecuencia ?? 0} onChange={(ev) => setGuias({ ...guias, [g.red]: { ...guias[g.red], frecuencia: Number(ev.target.value) } })} />
                  </td>
                  <td style={td}>
                    <input style={{ ...campo, width: 90, padding: 4 }} value={guias[g.red]?.horas ?? ""} onChange={(ev) => setGuias({ ...guias, [g.red]: { ...guias[g.red], horas: ev.target.value } })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section style={caja}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Públicos y temas</h3>
        <p style={{ color: C.tenue, fontSize: 12, margin: "0 0 8px" }}>Un tema por línea. El plan los rota en cada red según a quién le habla.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10 }}>
          {e.publicos.map((p) => (
            <label key={p.clave} style={{ fontSize: 13 }}>
              <b>{p.nombre}</b>
              <span style={{ display: "block", color: C.tenue, fontSize: 12 }}>Meta: {p.objetivo} · {p.destino}</span>
              <textarea style={{ ...campo, minHeight: 120, fontSize: 12, marginTop: 4 }} value={pilares[p.clave] || ""} onChange={(ev) => setPilares({ ...pilares, [p.clave]: ev.target.value })} />
            </label>
          ))}
        </div>
      </section>

      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <button type="button" style={boton("primario")} onClick={() => void guardar()}>Guardar estrategia</button>
        {nota && <span style={{ fontSize: 13 }}>{nota}</span>}
      </div>
    </div>
  )
}

export type Hallazgo = { id: string; tipo: string; mercado: string; titulo: string; resumen: string | null; url: string; lugar: string | null; relevancia: number; accion: string | null; datos: Record<string, string> | null; estado: string; mensaje: string; created_at: string }
export type BusquedaR = { id: string; tipo: string; mercado: string; consulta: string; activa: boolean }
export const TIPO_RADAR: Record<string, string> = { cliente: "🎯 Clientes", taller: "🏭 Talleres", contenido: "💡 Contenido", competencia: "👀 Competencia", evento: "📅 Eventos", mencion: "🔔 Menciones" }

export function Radar({ alCambiar }: { alCambiar: () => void }) {
  const [d, setD] = useState<{ hallazgos: Hallazgo[]; conteo: Record<string, number>; busquedas: BusquedaR[]; tipos: string[]; mercados: { clave: string; nombre: string }[]; tope_dia: number } | null>(null)
  const [estado, setEstado] = useState("nuevo")
  const [tipo, setTipo] = useState("")
  const [nota, setNota] = useState("")
  const [verBusq, setVerBusq] = useState(false)
  const [busq, setBusq] = useState<BusquedaR[]>([])
  const [ocupado, setOcupado] = useState("")
  const cargar = useCallback(async () => {
    try {
      const x = await fetch(`/admin/hetna-radar?estado=${estado}${tipo ? `&tipo=${tipo}` : ""}`, { credentials: "include", headers: cabeceras() }).then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.message || `Error ${r.status}`)
        return j
      })
      setD(x)
      setBusq(x.busquedas)
    } catch (e) {
      setNota((e as Error).message)
    }
  }, [estado, tipo])
  useEffect(() => {
    void cargar()
  }, [cargar])
  const post = async (cuerpo: Record<string, unknown>) => {
    const r = await fetch("/admin/hetna-radar", { method: "POST", credentials: "include", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) })
    const j = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(j.message || `Error ${r.status}`)
    return j
  }
  const marcar = async (id: string, est: string) => {
    try {
      await post({ accion: "estado", id, estado: est })
      void cargar()
    } catch (e) {
      setNota((e as Error).message)
    }
  }
  const publicar = async (id: string) => {
    try {
      await post({ accion: "publicar", id })
      setNota("Borrador creado: revísalo en Pendientes.")
      alCambiar()
      void cargar()
    } catch (e) {
      setNota((e as Error).message)
    }
  }
  const buscarYa = async (id: string) => {
    setOcupado(id)
    setNota("Buscando en la web… tarda alrededor de un minuto.")
    try {
      const x = await post({ accion: "buscar", id })
      setNota(`Listo: ${x.encontrados} encontrados, ${x.nuevos} nuevos.`)
      void cargar()
    } catch (e) {
      setNota((e as Error).message)
    } finally {
      setOcupado("")
    }
  }
  const guardarBusq = async () => {
    try {
      const x = await post({ accion: "busquedas", lista: busq })
      setBusq(x.busquedas)
      setNota("Búsquedas guardadas.")
    } catch (e) {
      setNota((e as Error).message)
    }
  }
  if (!d) return <p>{nota || "Cargando…"}</p>
  return (
    <div>
      <p style={{ color: C.tenue, fontSize: 13, margin: "0 0 10px" }}>
        Cada mañana el Radar busca en la web (hasta {d.tope_dia} búsquedas al día, rotando) clientes que necesitan fabricar, talleres para invitar, temas para contenido, competencia, ferias y menciones de HETNA.
        Sólo información pública. Las invitaciones las mandas tú, una por una.
      </p>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
        {[["", "Todos"], ...d.tipos.map((t) => [t, TIPO_RADAR[t] || t])].map(([k, t]) => (
          <button key={k} type="button" onClick={() => setTipo(k)} style={{ ...boton("normal"), padding: "4px 10px", background: tipo === k ? "#142033" : C.fondo, color: tipo === k ? "#fff" : C.texto }}>
            {t}
            {k && d.conteo[k] ? ` (${d.conteo[k]})` : ""}
          </button>
        ))}
        <span style={{ flex: 1 }} />
        <select style={{ ...campo, width: "auto", padding: 5 }} value={estado} onChange={(e) => setEstado(e.target.value)}>
          <option value="nuevo">Nuevos</option>
          <option value="util">Guardados</option>
          <option value="convertido">Convertidos en publicación</option>
          <option value="descartado">Descartados</option>
        </select>
        <button type="button" style={boton("normal")} onClick={() => setVerBusq(!verBusq)}>{verBusq ? "Cerrar búsquedas" : "⚙ Búsquedas"}</button>
      </div>
      {nota && <p style={{ fontSize: 13 }}>{nota}</p>}

      {verBusq && (
        <section style={caja}>
          <h3 style={{ margin: "0 0 6px", fontSize: 15 }}>Qué busca el Radar</h3>
          {busq.map((b, i) => (
            <div key={b.id} style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", marginBottom: 6 }}>
              <input type="checkbox" checked={b.activa} onChange={(e) => setBusq(busq.map((x, j) => (j === i ? { ...x, activa: e.target.checked } : x)))} title="Activa" />
              <select style={{ ...campo, width: "auto", padding: 4, fontSize: 12 }} value={b.tipo} onChange={(e) => setBusq(busq.map((x, j) => (j === i ? { ...x, tipo: e.target.value } : x)))}>
                {d.tipos.map((t) => <option key={t} value={t}>{TIPO_RADAR[t] || t}</option>)}
              </select>
              <select style={{ ...campo, width: "auto", padding: 4, fontSize: 12 }} value={b.mercado} onChange={(e) => setBusq(busq.map((x, j) => (j === i ? { ...x, mercado: e.target.value } : x)))}>
                {d.mercados.map((m) => <option key={m.clave} value={m.clave}>{m.nombre}</option>)}
              </select>
              <input style={{ ...campo, flex: 1, minWidth: 260, padding: 5, fontSize: 12 }} value={b.consulta} onChange={(e) => setBusq(busq.map((x, j) => (j === i ? { ...x, consulta: e.target.value } : x)))} />
              <button type="button" style={{ ...boton("normal"), padding: "3px 8px", fontSize: 12 }} disabled={!!ocupado} onClick={() => void buscarYa(b.id)}>{ocupado === b.id ? "Buscando…" : "Buscar ahora"}</button>
              <button type="button" style={{ ...boton("normal"), padding: "3px 8px", fontSize: 12 }} onClick={() => setBusq(busq.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={boton("normal")} onClick={() => setBusq([...busq, { id: `rb_${Date.now()}`, tipo: "contenido", mercado: "mx", consulta: "", activa: true }])}>+ Agregar búsqueda</button>
            <button type="button" style={boton("primario")} onClick={() => void guardarBusq()}>Guardar búsquedas</button>
          </div>
          <p style={{ color: C.tenue, fontSize: 12, marginBottom: 0 }}>"Buscar ahora" usa la búsqueda web de Claude: cada búsqueda tiene un costo pequeño en tu cuenta de Claude.</p>
        </section>
      )}

      {d.hallazgos.length === 0 ? (
        <p style={{ color: C.tenue }}>Nada por aquí todavía. El Radar busca cada mañana; también puedes abrir "⚙ Búsquedas" y darle "Buscar ahora".</p>
      ) : (
        d.hallazgos.map((h) => (
          <article key={h.id} style={caja}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ fontSize: 12 }}>{TIPO_RADAR[h.tipo] || h.tipo}</span>
              <span style={{ fontSize: 12, color: C.naranja }}>{"★".repeat(h.relevancia)}</span>
              {h.mercado !== "mx" && <span style={{ fontSize: 12, color: C.tenue }}>{h.mercado.toUpperCase()}</span>}
              <b style={{ flex: 1, minWidth: 200 }}>{h.titulo}</b>
              <a href={h.url} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: C.naranja }}>Fuente ↗</a>
            </div>
            {h.resumen && <p style={{ fontSize: 13, margin: "6px 0" }}>{h.resumen}</p>}
            <p style={{ fontSize: 12, color: C.tenue, margin: "2px 0" }}>
              {[h.lugar, h.datos?.empresa, h.datos?.sitio, h.datos?.fecha].filter(Boolean).join(" · ")}
            </p>
            {h.accion && <p style={{ fontSize: 13, margin: "6px 0" }}>👉 {h.accion}</p>}
            {h.mensaje && (
              <details style={{ fontSize: 12, margin: "4px 0" }}>
                <summary style={{ cursor: "pointer" }}>Mensaje sugerido para escribirles</summary>
                <p style={{ whiteSpace: "pre-wrap", background: C.suave, borderRadius: 8, padding: 8 }}>{h.mensaje}</p>
                <button type="button" style={{ ...boton("normal"), padding: "3px 8px", fontSize: 12 }} onClick={() => copiar(h.mensaje)}>Copiar mensaje</button>
              </details>
            )}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
              {["contenido", "evento", "competencia", "mencion"].includes(h.tipo) && h.estado !== "convertido" && (
                <button type="button" style={boton("primario")} onClick={() => void publicar(h.id)}>Crear publicación</button>
              )}
              {h.estado !== "util" && <button type="button" style={boton("normal")} onClick={() => void marcar(h.id, "util")}>Guardar</button>}
              {h.estado !== "descartado" && <button type="button" style={boton("normal")} onClick={() => void marcar(h.id, "descartado")}>Descartar</button>}
            </div>
          </article>
        ))
      )}
    </div>
  )
}

export type Trabajo = { id: string; entrada: any; estado: string; error: string | null; piezas: any; created_at: string; titulo: string | null }
export type FondoB = { id: string; tema: string; url: string; fuente: string | null; licencia: string | null }
export type MusicaB = { id: string; titulo: string; url: string; estilo: string | null; licencia: string | null }
export const NOMBRE_TEMA: Record<string, string> = { laser: "Corte láser", plasma: "Plasma", router: "Router", torno: "Torno y fresado", taller: "Taller", lamina: "Láminas y materiales", impresion3d: "Impresión 3D", general: "General" }
export const ESTADO_TRABAJO: Record<string, [string, string]> = { pendiente: ["En cola", "#8A5A00"], produciendo: ["Produciendo…", "#1a3a5c"], listo: ["Listo", C.verde], error: ["Error", C.rojo] }

export async function apiFab<T>(cuerpo?: unknown): Promise<T> {
  const r = await fetch("/admin/hetna-fabrica", {
    credentials: "include",
    ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
  })
  const d = (await r.json().catch(() => ({}))) as T & { message?: string }
  if (!r.ok) throw new Error((d as any)?.message || `Error ${r.status}`)
  return d
}

export type FechaE = { clave: string; nombre: string; fecha: string; faltan: number; anticipacion: number; en_temporada: boolean; tema: string; activa: boolean; etiquetas: string[]; sugeridas: string[]; productos: { id: string; titulo: string; foto: string | null }[]; ultima: string | null }

/** Agente de anuncios de Meta: impulsa con dinero lo que ya funcionó solo. Nada sale sin aprobar. */
export function Anuncios() {
  const [d, setD] = useState<any>(null)
  const [c, setC] = useState<any>(null)
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const cargar = async () => {
    const x = await api<any>("/anuncios").catch(() => null)
    setD(x)
    if (x) setC(x.config)
  }
  useEffect(() => { void cargar() }, [])
  const hacer = async (cuerpo: any, msj: string) => {
    setOcupado(cuerpo.accion + (cuerpo.id || ""))
    try {
      const x = await api<any>("/anuncios", cuerpo)
      setD(x)
      setC(x.config)
      setNota({ ok: true, t: msj })
    } catch (e) {
      setNota({ ok: false, t: `✗ ${(e as Error).message}` })
    } finally {
      setOcupado(null)
    }
  }
  if (!d || !c) return null
  const pesos = (n: number) => "$" + Math.round(Number(n) || 0).toLocaleString("es-MX")
  const ESTADO: Record<string, [string, string]> = { propuesta: ["Propuesta: falta tu aprobación", "#8A5A00"], lanzando: ["Lanzando…", "#1a3a5c"], activo: ["Activo", C.verde], terminado: ["Terminado", C.tenue], rechazado: ["Rechazado", C.tenue], error: ["Error (quedó en pausa, no gasta)", C.rojo] }
  return (
    <section style={caja}>
      <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>📣 Anuncios en Meta (impulsar lo que ya funcionó)</h3>
      <p style={{ margin: "0 0 10px", color: C.tenue, fontSize: 13 }}>
        Cada martes el agente busca la publicación de Facebook de las últimas 2 semanas que más pagos, pruebas o registros trajo sin anuncio y te la <b>propone</b>.
        Sólo se lanza si apruebas. Cada anuncio tiene fecha de fin y un tope por semana; si gastara más de lo aprobado, se pausa solo. Esto sí cuesta dinero.
      </p>
      {!d.listo && <p style={{ fontSize: 13, color: C.rojo, fontWeight: 600 }}>Falta el token de anuncios en el servidor (META_ADS_TOKEN). Mientras no esté, no se propone ni se lanza nada.</p>}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
        <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={!!c.activo} onChange={(e) => setC({ ...c, activo: e.target.checked })} /> Prendido
        </label>
        <label>Cuenta publicitaria <input value={c.cuenta} onChange={(e) => setC({ ...c, cuenta: e.target.value })} placeholder="734227081734669" style={{ width: 170, padding: "4px 6px", border: `1px solid ${C.borde}`, borderRadius: 6 }} /></label>
        <label>Presupuesto por semana (MXN) <input type="number" min={0} max={d.tope_semanal} value={c.presupuesto_semanal} onChange={(e) => setC({ ...c, presupuesto_semanal: Number(e.target.value) })} style={{ width: 90, padding: "4px 6px", border: `1px solid ${C.borde}`, borderRadius: 6 }} /></label>
        <label>Días por anuncio <input type="number" min={3} max={14} value={c.dias} onChange={(e) => setC({ ...c, dias: Number(e.target.value) })} style={{ width: 60, padding: "4px 6px", border: `1px solid ${C.borde}`, borderRadius: 6 }} /></label>
        <button type="button" style={boton("primario")} disabled={!!ocupado} onClick={() => void hacer({ accion: "config", ...c }, "✓ Guardado")}>Guardar</button>
        <button type="button" style={boton("normal")} disabled={!!ocupado || !d.config.activo} onClick={() => void hacer({ accion: "proponer" }, "✓ Hay una propuesta nueva abajo")}>Buscar propuesta ahora</button>
      </div>
      <div style={{ fontSize: 12, color: C.tenue, marginTop: 4 }}>
        Mínimo de Meta: {pesos(d.minimo_diario)} al día ({pesos(d.minimo_diario * 7)} por semana). Tope del sistema: {pesos(d.tope_semanal)} por semana.
        {c.presupuesto_semanal > 0 && c.presupuesto_semanal < d.minimo_diario * 7 && <b style={{ color: C.rojo }}> Con menos de {pesos(d.minimo_diario * 7)} por semana no se puede prender.</b>}
      </div>
      {nota && <div style={{ fontSize: 12, fontWeight: 600, color: nota.ok ? C.verde : C.rojo, marginTop: 6 }}>{nota.t}</div>}
      {(d.anuncios || []).map((a: any) => {
        const [txt, col] = ESTADO[a.estado] || [a.estado, C.tenue]
        const r = a.resultados || {}
        return (
          <div key={a.id} style={{ borderTop: `1px solid ${C.borde}`, padding: "10px 0", display: "grid", gap: 4, fontSize: 13 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <b style={{ color: col, fontSize: 12 }}>{txt}</b>
              <b style={{ flex: 1 }}>{a.titulo || a.post_id}</b>
              <span style={{ color: C.tenue }}>{pesos(a.diario)} al día · {a.dias} días · máx. {pesos(Number(a.diario) * Number(a.dias))}</span>
            </div>
            <div style={{ color: C.tenue }}>{a.motivo}{a.fin ? ` · termina ${new Date(a.fin).toLocaleDateString("es-MX")}` : ""}{a.error ? ` · ${a.error}` : ""}</div>
            {a.resultados && <div>Gastado {pesos(r.gasto)} · alcance {Number(r.alcance || 0).toLocaleString("es-MX")} · clics {r.clics || 0}</div>}
            {a.estado === "propuesta" && (
              <div style={{ display: "flex", gap: 8 }}>
                <button type="button" style={boton("primario")} disabled={!!ocupado} onClick={() => { if (confirm(`¿Lanzar este anuncio por hasta ${pesos(Number(a.diario) * Number(a.dias))}?`)) void hacer({ accion: "aprobar", id: a.id }, "✓ Anuncio lanzado en Meta") }}>{ocupado === "aprobar" + a.id ? "Lanzando…" : "Aprobar y lanzar"}</button>
                <button type="button" style={boton("normal")} disabled={!!ocupado} onClick={() => void hacer({ accion: "rechazar", id: a.id }, "Propuesta rechazada")}>Rechazar</button>
              </div>
            )}
            {a.estado === "activo" && (
              <div><button type="button" style={boton("peligro")} disabled={!!ocupado} onClick={() => void hacer({ accion: "pausar", id: a.id }, "Anuncio pausado")}>Pausar ya</button></div>
            )}
          </div>
        )
      })}
    </section>
  )
}

/** Botón "Generar todo el temario ahora": un borrador con imagen por cada tema pendiente. */
export function Temario({ alCambiar }: { alCambiar: () => void }) {
  const [pub, setPub] = useState<{ clave: string; nombre: string; total: number; pendientes: number }[] | null>(null)
  const [elegidos, setElegidos] = useState<string[]>([])
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    api<any>("/plan", { accion: "temas" }).then((d) => { setPub(d.publicos); setElegidos(d.publicos.filter((p: any) => p.pendientes).map((p: any) => p.clave)) }).catch(() => setPub([]))
  }, [])
  if (!pub?.length) return null
  const total = pub.filter((p) => elegidos.includes(p.clave)).reduce((s, p) => s + p.pendientes, 0)
  return (
    <div style={{ border: `1px dashed ${C.borde}`, borderRadius: 10, padding: 10, margin: "8px 0" }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", fontSize: 13 }}>
        <b>📚 Todo el temario</b>
        {pub.map((p) => (
          <label key={p.clave} style={{ display: "flex", gap: 4, alignItems: "center", opacity: p.pendientes ? 1 : 0.5 }}>
            <input type="checkbox" disabled={!p.pendientes} checked={elegidos.includes(p.clave)} onChange={(e) => setElegidos(e.target.checked ? [...elegidos, p.clave] : elegidos.filter((x) => x !== p.clave))} />
            {p.nombre.split(" (")[0]} ({p.pendientes} de {p.total})
          </label>
        ))}
        <span style={{ flex: 1 }} />
        <button type="button" style={{ ...boton("primario"), opacity: ocupado || !total ? 0.6 : 1 }} disabled={ocupado || !total}
          onClick={async () => {
            setOcupado(true)
            try {
              const d = await api<any>("/plan", { accion: "temario", publicos: elegidos })
              setNota({ ok: true, t: `✓ Escribiendo ${d.temas} borradores (uno por día desde mañana, 7 pm). Tarda unos minutos; aparecen en Pendientes con su imagen.` })
              alCambiar()
            } catch (e) {
              setNota({ ok: false, t: `✗ ${(e as Error).message}` })
            } finally {
              setOcupado(false)
            }
          }}>{ocupado ? "Generando…" : `Generar todo el temario ahora (${total})`}</button>
      </div>
      <div style={{ fontSize: 12, color: C.tenue, marginTop: 4 }}>Un borrador por cada tema que no ha salido en 30 días. No se aprueban solos: los revisas tú en Pendientes.</div>
      {nota && <div style={{ fontSize: 12, fontWeight: 600, color: nota.ok ? C.verde : C.rojo, marginTop: 4 }}>{nota.t}</div>}
    </div>
  )
}

/** Fechas especiales: videos de productos con la etiqueta de cada fecha (Día de las Madres, Muertos, Navidad…). */
/** Estudio diario: un video al día hecho por la cadena de agentes (guion, voz, escenas con IA de video, publicación). */
/** Texto para pegar en TikTok: título y descripción sin ligas (ahí no se pueden tocar) ni #shorts, que es de YouTube. */
export function textoTikTok(titulo: string, descripcion: string) {
  const cuerpo = String(descripcion || "")
    .split("\n")
    .filter((l) => !/^\s*Video completo:/i.test(l))
    .map((l) => l.replace(/\{\{liga\}\}|https?:\/\/\S+/g, "").replace(/#shorts?(?![\p{L}\p{N}_])/giu, "").replace(/[ \t]{2,}/g, " ").trim())
    .join("\n")
  return `${String(titulo || "").trim()}\n\n${cuerpo}`.replace(/\n{3,}/g, "\n\n").trim().slice(0, 2200)
}
const ESTADO_TIKTOK: Record<string, [string, string]> = { lista: ["sin enviar", C.tenue], enviando: ["enviando…", "#8A5A00"], procesando: ["TikTok lo está recibiendo…", "#8A5A00"], bandeja: ["en tu bandeja de TikTok: ábrelo ahí y publícalo", C.verde], publicada: ["publicado", C.verde], error: ["no se pudo enviar", C.rojo], dudoso: ["no sabemos si llegó: revisa tu bandeja de TikTok", "#8A5A00"] }
const REDES_CORTO: [string, string][] = [["youtube", "YouTube"], ["instagram", "Instagram"], ["facebook", "Facebook"], ["threads", "Threads"], ["telegram", "Telegram"], ["tiktok", "TikTok (borrador)"]]
const NOMBRE_RED: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", threads: "Threads", telegram: "Telegram", linkedin: "LinkedIn", tiktok: "TikTok (borrador)" }
const ESTADO_POST: Record<string, string> = { borrador: "borrador en Pendientes", programada: "programado", publicando: "saliendo", publicada: "publicado", parcial: "en proceso", error: "con error" }

/** El video completo en las otras redes: con el archivo o, donde no cabe, con la liga de YouTube. */
function LargoRedes({ f, ocupado, hacer }: { f: any; ocupado: boolean; hacer: (cuerpo: any, bien?: (x: any) => string) => Promise<any> }) {
  const [abierto, setAbierto] = useState(false)
  const [marcadas, setMarcadas] = useState<string[] | null>(null)
  const [t, setT] = useState<{ titulo: string; descripcion: string } | null>(null)
  const chico: CSSProperties = { padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6, fontSize: 12, width: "100%", boxSizing: "border-box" }
  const opciones: any[] = f.otras?.opciones || []
  const hechas = opciones.filter((o) => o.estado)
  const libres = opciones.filter((o) => !o.estado)
  const posibles = libres.filter((o) => o.modo)
  // TikTok no va marcado de entrada: cada video lo decide el dueño
  const elegidas = (marcadas || posibles.map((o) => o.red).filter((r) => r !== "tiktok")).filter((r) => posibles.some((o) => o.red === r))
  const texto = t || { titulo: f.otras?.titulo || "", descripcion: f.otras?.descripcion || "" }
  return (
    <div style={{ marginTop: 4 }}>
      {hechas.length > 0 && <div style={{ color: C.tenue }}>Video completo: {hechas.map((o, i) => (
        <span key={o.red}>{i ? " · " : ""}{o.url ? <a href={o.url} target="_blank" rel="noreferrer">{NOMBRE_RED[o.red]}</a> : NOMBRE_RED[o.red]} {ESTADO_POST[o.estado] || o.estado}{o.estado === "programada" && o.fecha ? ` para ${fecha(o.fecha)}` : ""}{o.error ? <span style={{ color: C.rojo }}> ({o.error})</span> : null}</span>
      ))}</div>}
      {libres.length > 0 && <button type="button" style={boton("normal")} onClick={() => setAbierto(!abierto)}>{abierto ? "Cerrar" : "📣 Video completo a más redes"}</button>}
      {abierto && libres.length > 0 && (
        <div style={{ border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginTop: 6, display: "grid", gap: 6 }}>
          <input value={texto.titulo} maxLength={100} placeholder="Título del video" onChange={(e) => setT({ ...texto, titulo: e.target.value })} style={chico} />
          <textarea value={texto.descripcion} maxLength={1500} rows={2} placeholder="Descripción (la liga se agrega sola)" onChange={(e) => setT({ ...texto, descripcion: e.target.value })} style={{ ...chico, resize: "vertical", fontFamily: "inherit" }} />
          {libres.map((o) => (
            <label key={o.red} style={{ display: "flex", gap: 6, alignItems: "center", color: o.modo ? C.texto : C.tenue }}>
              <input type="checkbox" disabled={!o.modo} checked={elegidas.includes(o.red)} onChange={(e) => setMarcadas(e.target.checked ? [...elegidas, o.red] : elegidas.filter((x) => x !== o.red))} />
              {NOMBRE_RED[o.red]} <span style={{ color: C.tenue }}>{o.modo === "video" ? "— el video" : o.modo === "liga" ? "— el texto con la liga de YouTube" : `— ${o.motivo}`}</span>
            </label>
          ))}
          <div><button type="button" style={boton("primario")} disabled={ocupado || !elegidas.length || !texto.titulo.trim()} title={!texto.titulo.trim() ? "Escribe el título primero" : !elegidas.length ? "Marca al menos una red" : ""} onClick={() => void hacer({ accion: "corto_largo_redes", fuente: f.id, redes: elegidas, ...texto }, (x) => x.estado === "programada" ? `✓ Video completo programado para ${fecha(x.fecha)}.` : `✓ Quedó como borrador en Pendientes para ${fecha(x.fecha)}: dale el visto bueno ahí.`).then((x) => { if (x) { setAbierto(false); setMarcadas(null) } })}>Programar video completo</button></div>
        </div>
      )}
    </div>
  )
}
const ESTADO_CORTO: Record<string, [string, string]> = { en_cola: ["En cola", "#8A5A00"], procesando: ["Procesando", "#8A5A00"], listo: ["Listo", C.verde], error: ["Error", C.rojo], programado: ["Programado", C.verde] }
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`

const ESTADO_LARGO: Record<string, [string, string]> = { pendiente: ["Sin subir a YouTube", "#8A5A00"], subiendo: ["Subiendo a YouTube…", "#8A5A00"], publicado: ["En YouTube", C.verde], error: ["YouTube: error", C.rojo] }
const VISIBILIDAD: Record<string, string> = { unlisted: "No listado", public: "Público", private: "Privado" }
const TIPOS_VIDEO = /\.(mp4|mov|m4v|webm)$/i
const pesoMb = (n: number) => (n >= 1024 * 1048576 ? `${(n / 1073741824).toFixed(2)} GB` : `${Math.round(n / 1048576)} MB`)

/**
 * Sube un video grande en partes de 8 MB (cada una cabe en el límite por petición del servidor).
 * Si se corta la red reintenta sola; si no puede, lanza y con el mismo `id` sigue donde se quedó.
 */
async function subirPorPartes(a: File, o: { id?: string; alEmpezar: (id: string) => void; avance: (hecho: number) => void }): Promise<string> {
  const ruta = "/admin/hetna-fabrica/subida"
  const json = async (r: Response) => {
    const x = await r.json().catch(() => ({}))
    if (r.status === 401) throw new Error(MSG_SESION)
    return x
  }
  const mandar = async (cuerpo: unknown) => {
    const r = await fetch(ruta, { method: "POST", credentials: "include", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) })
    const x = await json(r)
    if (!r.ok) throw new Error(x?.message || `Error ${r.status}`)
    return x
  }
  const estado = async (id: string) => {
    const r = await fetch(`${ruta}?id=${id}`, { credentials: "include", headers: cabeceras() })
    const x = await json(r)
    // 404: la subida a medias ya se borró (pasó un día): hay que empezar de nuevo
    if (!r.ok) throw Object.assign(new Error(x?.message || `Error ${r.status}`), { perdida: r.status === 404 })
    return x
  }
  let s: any = o.id ? await estado(o.id) : await mandar({ accion: "iniciar", nombre: a.name, bytes: a.size })
  if (Number(s.bytes) !== a.size) throw Object.assign(new Error("Ese no es el mismo archivo que se estaba subiendo."), { perdida: true })
  o.alEmpezar(s.id)
  let hecho = Number(s.recibidos) || 0
  const parte = Number(s.parte_bytes) || 8 * 1048576
  let fallos = 0
  o.avance(hecho)
  while (hecho < a.size) {
    try {
      const r = await fetch(`${ruta}?id=${s.id}&desde=${hecho}`, { method: "PUT", credentials: "include", headers: { ...cabeceras(), "content-type": "application/octet-stream" }, body: a.slice(hecho, Math.min(a.size, hecho + parte)) })
      const x = await json(r)
      // 409: el servidor ya tenía otra cantidad (parte repetida o reanudación): se sigue desde lo que diga
      if (r.status === 409 && Number.isFinite(Number(x?.recibidos))) hecho = Number(x.recibidos)
      else if (!r.ok) throw Object.assign(new Error(x?.message || `Error ${r.status}`), { fijo: r.status === 404 || r.status === 413 || r.status === 415 })
      else { hecho = Number(x.recibidos); fallos = 0 }
      o.avance(hecho)
    } catch (e) {
      if ((e as any).fijo || (e as Error).message === MSG_SESION || ++fallos > 5) throw e
      // Red cortada: espera un poco (2, 4, 8… s) y pregunta al servidor dónde se quedó
      await new Promise((ok) => setTimeout(ok, Math.min(30_000, 1000 * 2 ** fallos)))
      try { hecho = Number((await estado(s.id)).recibidos) || 0; o.avance(hecho) } catch (e2) { if ((e2 as any).perdida) throw e2 }
    }
  }
  return String((await mandar({ accion: "terminar", id: s.id })).url)
}

/** Cortos desde un video largo del dueño: se sube, el servidor lo corta y arma con FFmpeg, y aquí se revisan y programan. */
function CortosVideo({ inicial }: { inicial: any }) {
  const [c, setC] = useState<any>(inicial || null)
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  // Videos ya subidos, listos para entrar a la cola; `porSubir`: los que esperan a que acabe la subida en curso
  const [videos, setVideos] = useState<{ url: string; nombre: string }[]>([])
  const porSubir = useRef<File[]>([])
  const [liga, setLiga] = useState("")
  const [fotos, setFotos] = useState<string[]>([])
  const [permiso, setPermiso] = useState(false)
  const [transcribir, setTranscribir] = useState(false)
  const [textos, setTextos] = useState<Record<string, { titulo: string; descripcion: string }>>({})
  // Subida por partes en curso (o detenida, lista para continuar)
  const [subida, setSubida] = useState<{ archivo: File; id?: string; hecho: number; error?: string } | null>(null)
  // «Subes una vez»: el video completo a YouTube y, aparte, los cortos
  const [pubLargo, setPubLargo] = useState(true)
  const [sacar, setSacar] = useState(true)
  const [yt, setYt] = useState({ titulo: "", descripcion: "", etiquetas: "", visibilidad: "unlisted" })
  // Dónde deja los cortos el botón «Programar»
  const [redes, setRedes] = useState<string[]>(REDES_CORTO.map(([r]) => r).filter((r) => r !== "tiktok"))
  const [ligasYt, setLigasYt] = useState<Record<string, string>>({})
  const pedir = async (cuerpo?: unknown) => {
    const r = await fetch(`/admin/hetna-fabrica/estudio${cuerpo === undefined ? "?cortos=1" : ""}`, { credentials: "include", ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }) })
    const x = await r.json().catch(() => ({}))
    if (r.status === 401) throw new Error(MSG_SESION)
    if (!r.ok) throw new Error(x?.message || `Error ${r.status}`)
    return x
  }
  const trabajando = !!c?.ocupado
  const enCurso = trabajando || !!c?.subiendo_largo || !!c?.tiktok_en_curso
  // Mientras se arman (o se sube el video completo a YouTube), se pregunta cada 8 s para mostrar el avance
  useEffect(() => {
    if (!enCurso) return
    const t = setInterval(() => { pedir().then((x) => setC(x.cortos)).catch(() => {}) }, 8000)
    return () => clearInterval(t)
  }, [enCurso])
  // Al pedir los cortos de una historia desde la lista de videos, aquí aparecen en la cola
  useEffect(() => { if (inicial) setC(inicial) }, [inicial])
  if (!c) return null
  const conectada = (r: string) => c.conectadas?.[r] !== false
  const redesOk = redes.filter(conectada)
  const listos = (c.fuentes || []).flatMap((f: any) => (f.cortos || []).map((k: any) => ({ f, k }))).filter((x: any) => x.k.estado === "listo")
  const hacer = async (cuerpo: any, bien?: (x: any) => string) => {
    setOcupado(true)
    try {
      const x = await pedir(cuerpo)
      setC(x.cortos)
      setNota(bien ? { ok: true, t: bien(x) } : null)
      return x
    } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }); return null } finally { setOcupado(false) }
  }
  const maxBytes = Number(c.subida_max_bytes) || 2048 * 1048576
  // Videos de más de 95 MB: por partes, con avance y reanudación
  const subirGrande = async (a: File, id?: string) => {
    setOcupado(true)
    setNota({ ok: true, t: "Subiendo el video por partes… no cierres esta página. Si se corta la red, sigue donde se quedó." })
    setSubida({ archivo: a, id, hecho: 0 })
    try {
      const url = await subirPorPartes(a, { id, alEmpezar: (nuevo) => setSubida((x) => (x ? { ...x, id: nuevo } : x)), avance: (hecho) => setSubida((x) => (x ? { ...x, hecho, error: undefined } : x)) })
      setSubida(null)
      setVideos((x) => [...x, { url, nombre: a.name }])
      if (!yt.titulo) setYt((x) => ({ ...x, titulo: a.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").slice(0, 100) }))
      setNota({ ok: true, t: "✓ Video subido. Revisa el título y aprieta el botón." })
    } catch (e) {
      // Si la subida a medias ya no existe en el servidor, se empieza de cero en el siguiente intento
      setSubida((x) => (x ? { ...x, id: (e as any).perdida ? undefined : x.id, error: (e as Error).message } : x))
      setNota({ ok: false, t: `✗ ${(e as Error).message} Aprieta «Continuar subida» para seguir donde se quedó.` })
      return false
    } finally { setOcupado(false) }
    return true
  }
  const cancelarSubida = () => {
    const id = subida?.id
    porSubir.current = []
    setSubida(null)
    setNota(null)
    if (id) void fetch("/admin/hetna-fabrica/subida", { method: "POST", credentials: "include", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify({ accion: "cancelar", id }) }).catch(() => {})
  }
  const subirVideo = async (a: File) => {
    if (a.size > 95 * 1024 * 1024) return subirGrande(a)
    setOcupado(true)
    setNota({ ok: true, t: `Subiendo ${a.name}… no cierres esta página.` })
    try { const url = await subirImagen(a); setVideos((x) => [...x, { url, nombre: a.name }]); setNota({ ok: true, t: "✓ Video subido. Agrega fotos si quieres y aprieta el botón." }); return true } catch (e) { setNota({ ok: false, t: `✗ ${a.name}: ${(e as Error).message}` }); return false } finally { setOcupado(false) }
  }
  // Uno tras otro: si uno se corta, los demás esperan a que se continúe
  const seguirSubiendo = async () => {
    while (porSubir.current.length) if (!(await subirVideo(porSubir.current.shift()!))) return
  }
  const libres = Math.max(0, (c.cola_libre ?? 10) - videos.length)
  const elegirVideos = async (lista: File[]) => {
    const malo = lista.find((a) => !TIPOS_VIDEO.test(a.name))
    if (malo) return setNota({ ok: false, t: `✗ ${malo.name}: sólo se aceptan videos MP4, MOV, M4V o WebM.` })
    const a = lista.find((x) => x.size > maxBytes)
    if (a) return setNota({ ok: false, t: `✗ ${a.name} pesa ${pesoMb(a.size)} y el máximo es ${pesoMb(maxBytes)}. Expórtalo más ligero (1080p alcanza).` })
    if (lista.length > libres) return setNota({ ok: false, t: `✗ Elegiste ${lista.length} videos y en la cola caben ${libres} más.` })
    porSubir.current = lista
    await seguirSubiendo()
  }
  const subirFotos = async (lista: File[]) => {
    setOcupado(true)
    try {
      const nuevas: string[] = []
      for (const a of lista.slice(0, 12 - fotos.length)) nuevas.push(await subirImagen(a))
      setFotos([...fotos, ...nuevas])
    } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
  }
  const lote = videos.length ? videos : liga.trim() ? [{ url: liga.trim(), nombre: liga.trim().split("/").pop() || "video" }] : []
  // Con varios a la vez sólo se sacan cortos: el video completo necesita su propio título
  const varios = lote.length > 1
  const conLargo = pubLargo && !!c.youtube && !varios
  const conCortos = sacar || varios
  const empezar = async () => {
    // Nada sale a YouTube sin que el dueño lo confirme con título y visibilidad a la vista
    if (conLargo && !confirm(`Se va a subir el video completo a YouTube:\n\nTítulo: ${yt.titulo.trim()}\nVisibilidad: ${VISIBILIDAD[yt.visibilidad]}\n\n${conCortos ? "Además se arman los cortos (esos no se publican solos)." : "No se sacan cortos."}\n\n¿Continuar?`)) return
    if (varios && transcribir && !confirm(`Se van a transcribir ${lote.length} videos en RunPod (tiene costo por cada uno).\n\n¿Continuar?`)) return
    const van = lote.length
    for (const v of lote) {
      const x = await hacer({ accion: "corto_nuevo", url: v.url, nombre: v.nombre, fotos, permiso, transcribir, cortos: conCortos, largo: conLargo ? yt : null })
      // Si uno falla se queda en la lista, junto con los que faltaban
      if (!x) return
      setVideos((y) => y.filter((z) => z.url !== v.url))
    }
    setLiga(""); setFotos([]); setPermiso(false); setYt({ titulo: "", descripcion: "", etiquetas: "", visibilidad: "unlisted" })
    setNota({ ok: true, t: `✓ ${conLargo ? "Subiendo el video completo a YouTube (tarda varios minutos). " : ""}${varios ? `${van} videos en la cola: se arman de uno en uno, en orden. ` : conCortos ? "Video en la cola: busca los mejores momentos y arma los cortos uno por uno. " : ""}Puedes cerrar esta página o agregar más videos.` })
  }
  const falta = !lote.length ? "Sube el video primero" : subida ? "Espera a que termine la subida" : !permiso ? "Marca que el video es tuyo o tienes permiso" : !conLargo && !conCortos ? "Marca al menos una: publicar el video completo o sacar cortos" : conLargo && !yt.titulo.trim() ? "Escribe el título para YouTube" : conCortos && !c.listo ? "Falta FFmpeg en el servidor" : conCortos && lote.length > (c.cola_libre ?? 10) ? "La cola está llena: espera a que avance" : ""
  const txt = (k: any) => textos[k.id] || { titulo: k.titulo || "", descripcion: k.descripcion || "" }
  const cambiado = (k: any) => !!textos[k.id] && (textos[k.id].titulo !== (k.titulo || "") || textos[k.id].descripcion !== (k.descripcion || ""))
  const guardar = async (f: any, k: any) => !cambiado(k) || !!(await hacer({ accion: "corto_texto", fuente: f.id, corto: k.id, ...txt(k) }))
  const nombres = (x: string[]) => REDES_CORTO.filter(([r]) => x.includes(r)).map(([, n]) => n).join(", ").replace(/, ([^,]*)$/, " y $1")
  const programarTodos = async () => {
    const van = listos.filter((x: any) => txt(x.k).titulo.trim())
    if (!confirm(`¿Programar ${van.length} ${van.length === 1 ? "corto" : "cortos"} en ${nombres(redesOk)}, ${c.cortos_dia || 1} por día?`)) return
    // Primero se guardan los títulos escritos que aún no se guardaban
    for (const x of van) if (!(await guardar(x.f, x.k))) return
    void hacer({ accion: "corto_programar_todos", redes: redesOk }, (x) => `✓ ${x.programados} ${x.programados === 1 ? "corto" : "cortos"} del ${fecha(x.primera)} al ${fecha(x.ultima)}${x.estado === "programada" ? "" : ", como borrador en Pendientes: dales el visto bueno ahí"}.${x.sin_titulo ? ` ${x.sin_titulo} sin título se quedaron en la lista.` : ""}${x.errores ? ` ${x.errores} no se pudieron programar.` : ""}`)
  }
  const chico: CSSProperties = { padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6, fontSize: 12, width: "100%", boxSizing: "border-box" }
  return (
    <div style={{ fontSize: 13, border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginTop: 8 }}>
      <b>✂️ Cortos desde un video</b>
      <p style={{ margin: "2px 0 6px", color: C.tenue }}>
        Sube <b>uno o varios videos largos tuyos</b> (cada uno hasta {c.max_minutos} min y {pesoMb(maxBytes)}): si quieres, se publica <b>completo en YouTube</b>, y además salen hasta {c.max_cortos} cortos verticales de 20 a 55 s para YouTube: encuadre vertical, acercamientos en los cortes, cuadros del mismo video y tus fotos como tomas de apoyo, gancho, barra de avance y cierre con el logo. Se arman en el servidor, sin gasto en IA de video ni de imagen. Nada se publica solo: el video completo sale cuando aprietas el botón y lo confirmas; los cortos los revisas y programas tú (cuando el completo ya está en YouTube, cada corto lo enlaza en su descripción).
      </p>
      {!c.listo && <div style={{ color: C.rojo, fontWeight: 600 }}>Falta FFmpeg en el servidor: sin él no se pueden armar los cortos.</div>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <label style={{ ...boton("normal"), display: "inline-block", cursor: ocupado ? "wait" : "pointer" }}>
          ⬆️ {videos.length ? "Agregar más videos" : `Subir videos (MP4, MOV, M4V o WebM, hasta ${pesoMb(maxBytes)} cada uno)`}
          <input type="file" accept="video/mp4,video/quicktime,video/x-m4v,video/webm,.mp4,.mov,.m4v,.webm" multiple style={{ display: "none" }} disabled={ocupado || !!subida} onChange={(e) => { const l = Array.from(e.target.files || []); e.target.value = ""; if (l.length) void elegirVideos(l) }} />
        </label>
        {!videos.length && <input value={liga} onChange={(e) => setLiga(e.target.value)} placeholder="…o la liga de un video que ya está en el almacenamiento del sitio" style={{ ...chico, flex: 1, minWidth: 240, width: "auto" }} />}
        <label style={{ ...boton("normal"), display: "inline-block", cursor: ocupado ? "wait" : "pointer" }}>
          🖼️ Agregar fotos ({fotos.length})
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple style={{ display: "none" }} disabled={ocupado || fotos.length >= 12} onChange={(e) => { const l = Array.from(e.target.files || []); e.target.value = ""; if (l.length) void subirFotos(l) }} />
        </label>
        {fotos.length > 0 && <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => setFotos([])}>Quitar fotos</button>}
      </div>
      {videos.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          {videos.map((v, i) => (
            <span key={v.url} style={{ border: `1px solid ${C.borde}`, borderRadius: 6, padding: "2px 8px" }}>
              {i + 1}. 🎞️ {v.nombre.slice(0, 40)} <button type="button" title="Quitar de esta tanda" disabled={ocupado} style={{ border: 0, background: "none", cursor: "pointer", color: C.rojo }} onClick={() => setVideos(videos.filter((x) => x.url !== v.url))}>✕</button>
            </span>
          ))}
        </div>
      )}
      {varios && <div style={{ color: C.tenue, marginTop: 4 }}>Con varios videos a la vez sólo se sacan cortos. Para publicar también el video completo en YouTube, agrégalos de uno en uno: cada uno lleva su título.</div>}
      {subida && (
        <div style={{ marginTop: 6 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <span>⬆️ {subida.archivo.name.slice(0, 40)} · {pesoMb(subida.hecho)} de {pesoMb(subida.archivo.size)} ({Math.floor((subida.hecho / subida.archivo.size) * 100)}%){porSubir.current.length ? ` · faltan ${porSubir.current.length} más` : ""}</span>
            {subida.error && <button type="button" style={boton("primario")} disabled={ocupado} onClick={() => void subirGrande(subida.archivo, subida.id).then((ok) => { if (ok) void seguirSubiendo() })}>Continuar subida</button>}
            {(subida.error || !ocupado) && <button type="button" style={boton("normal")} onClick={cancelarSubida}>Cancelar</button>}
          </div>
          <div style={{ height: 6, background: C.borde, borderRadius: 3, marginTop: 4, overflow: "hidden" }}>
            <div style={{ width: `${(subida.hecho / subida.archivo.size) * 100}%`, height: "100%", background: subida.error ? C.rojo : "#FFD21F", transition: "width .4s" }} />
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
        <label style={{ display: "flex", gap: 4, alignItems: "center", fontWeight: 600 }} title={c.youtube ? "Sube el video tal cual a tu canal, como video normal (no Short)" : "Falta conectar la publicación por n8n en el servidor (N8N_REDES_URL)"}>
          <input type="checkbox" checked={conLargo} disabled={!c.youtube || varios} onChange={(e) => setPubLargo(e.target.checked)} /> Publicar el video completo en YouTube{c.youtube ? "" : " (no configurado)"}
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center", fontWeight: 600 }}>
          <input type="checkbox" checked={conCortos} disabled={varios} onChange={(e) => setSacar(e.target.checked)} /> Sacar cortos
        </label>
      </div>
      {conLargo && (
        <div style={{ display: "grid", gap: 4, marginTop: 6, maxWidth: 640 }}>
          <input value={yt.titulo} maxLength={100} placeholder="Título del video en YouTube (obligatorio, hasta 100 caracteres)" onChange={(e) => setYt({ ...yt, titulo: e.target.value })} style={chico} />
          <textarea value={yt.descripcion} maxLength={4800} rows={3} placeholder="Descripción (opcional)" onChange={(e) => setYt({ ...yt, descripcion: e.target.value })} style={{ ...chico, resize: "vertical", fontFamily: "inherit" }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input value={yt.etiquetas} maxLength={450} placeholder="Etiquetas separadas por coma (opcional)" onChange={(e) => setYt({ ...yt, etiquetas: e.target.value })} style={{ ...chico, flex: 1, minWidth: 220, width: "auto" }} />
            <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
              Visibilidad
              <select value={yt.visibilidad} onChange={(e) => setYt({ ...yt, visibilidad: e.target.value })} style={{ ...chico, width: "auto" }}>
                {Object.entries(VISIBILIDAD).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
          </div>
        </div>
      )}
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
        <label style={{ display: "flex", gap: 4, alignItems: "center", fontWeight: 600 }}>
          <input type="checkbox" checked={permiso} onChange={(e) => setPermiso(e.target.checked)} /> Este video es mío o tengo permiso de usarlo
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center", color: c.transcripcion ? C.texto : C.tenue }} title={c.transcripcion ? "Transcribe el video en RunPod (tiene costo por minuto de GPU) y la IA elige los momentos por lo que se dice. Sin esto, se corta por pausas y tú escribes los títulos." : "Para subtítulos y elegir por contenido falta configurar la transcripción en el servidor (RUNPOD_API_KEY y RUNPOD_FABRICA_ENDPOINT_ID). Sin eso se corta por pausas y tú escribes los títulos."}>
          <input type="checkbox" checked={transcribir && !!c.transcripcion} disabled={!c.transcripcion} onChange={(e) => { if (!e.target.checked || confirm("La transcripción usa RunPod (GPU de paga, se cobra por minuto de video) y una llamada a la IA. ¿Usarla en este video?")) setTranscribir(e.target.checked) }} /> Transcribir (subtítulos y títulos automáticos{c.transcripcion ? ", con costo" : ": no configurado"})
        </label>
        <button type="button" style={boton("primario")} disabled={ocupado || !!falta} title={falta} onClick={() => void empezar()}>{varios ? `✂️ Hacer cortos de ${lote.length} videos` : conLargo && conCortos ? "📺 Publicar en YouTube y sacar cortos" : conLargo ? "📺 Publicar en YouTube" : "✂️ Hacer cortos"}</button>
        <button type="button" style={boton("normal")} onClick={() => { pedir().then((x) => setC(x.cortos)).catch((e) => setNota({ ok: false, t: (e as Error).message })) }}>Actualizar</button>
      </div>
      {nota && <div style={{ color: nota.ok ? C.verde : C.rojo, marginTop: 6 }}>{nota.t}</div>}
      {(c.fuentes || []).some((f: any) => (f.cortos || []).length) && (
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 8 }}>
          <b>«Programar» los deja en:</b>
          {REDES_CORTO.map(([r, n]) => (
            <label key={r} style={{ display: "flex", gap: 4, alignItems: "center", color: conectada(r) ? C.texto : C.tenue }} title={!conectada(r) ? "Falta conectarla en Configuración" : r === "tiktok" ? "Cuando le toca salir, llega a tu bandeja de TikTok sin la tarjeta final. Tú lo publicas desde la app." : undefined}>
              <input type="checkbox" checked={redesOk.includes(r)} disabled={!conectada(r)} onChange={(e) => setRedes(e.target.checked ? [...redes, r] : redes.filter((x) => x !== r))} /> {n}{conectada(r) ? "" : " (sin conectar)"}
            </label>
          ))}
          <label style={{ display: "flex", gap: 6, alignItems: "center" }} title="Vale para los que programes desde ahora; los ya programados conservan su día">
            <b>Cortos al día:</b>
            <select value={c.cortos_dia || 1} disabled={ocupado} style={{ ...chico, width: "auto" }} onChange={(e) => { const n = Number(e.target.value); void hacer({ accion: "corto_al_dia", n }, () => `✓ Los cortos que programes salen ${n === 1 ? "uno por día" : `${n} por día, a distintas horas`}.`) }}>
              {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          {listos.length > 0 && <button type="button" style={boton("primario")} disabled={ocupado || !redesOk.length || !listos.some((x: any) => txt(x.k).titulo.trim())} title={!redesOk.length ? "Marca al menos una red" : "Programa todos los cortos listos que ya tienen título"} onClick={() => void programarTodos()}>Programar todos ({listos.filter((x: any) => txt(x.k).titulo.trim()).length})</button>}
        </div>
      )}
      {(c.fuentes || []).map((f: any) => (
        <div key={f.id} style={{ borderTop: `1px solid ${C.borde}`, marginTop: 8, paddingTop: 8 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <a href={f.url} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>🎞️ {f.nombre}</a>
            <span style={{ color: C.tenue }}>{f.duracion ? `${mmss(f.duracion)} min · ` : ""}{f.fotos} fotos · {fecha(f.created_at)}</span>
            <span style={{ color: f.sin_cortos ? C.tenue : (ESTADO_CORTO[f.estado] || ESTADO_CORTO.error)[1], fontWeight: 600 }}>{f.sin_cortos ? "Sin cortos" : f.estado === "en_cola" ? `En cola · turno ${f.turno}` : f.estado === "procesando" ? `${f.paso || "Procesando"}…` : `Cortos: ${(ESTADO_CORTO[f.estado] || ["Error"])[0]}`}</span>
            {f.estado !== "procesando" && f.largo?.estado !== "subiendo" && <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => { if (confirm("¿Quitar este video y sus cortos de la lista? Los cortos ya programados siguen en Pendientes. El archivo del video largo se borra del servidor (lo que ya está en YouTube no se toca).")) void hacer({ accion: "corto_quitar", fuente: f.id }) }}>Quitar</button>}
          </div>
          {f.estado === "procesando" && (
            <div style={{ height: 6, background: C.borde, borderRadius: 3, marginTop: 6, overflow: "hidden" }}>
              <div style={{ width: `${Math.round((f.avance || 0) * 100)}%`, height: "100%", background: "#FFD21F", transition: "width .6s" }} />
            </div>
          )}
          {f.largo && (
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 4 }}>
              <span style={{ color: (ESTADO_LARGO[f.largo.estado] || ESTADO_LARGO.error)[1], fontWeight: 600 }}>📺 {(ESTADO_LARGO[f.largo.estado] || ESTADO_LARGO.error)[0]}</span>
              <span style={{ color: C.tenue }}>«{f.largo.titulo}» · {VISIBILIDAD[f.largo.visibilidad] || f.largo.visibilidad}</span>
              {f.largo.url && <a href={f.largo.url} target="_blank" rel="noreferrer">{f.largo.url}</a>}
              {(f.largo.estado === "error" || f.largo.estado === "pendiente") && (
                <>
                  <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => { if (confirm(f.largo.dudoso ? `No se supo si la subida anterior llegó a YouTube. Revisa YouTube Studio antes: si el video ya está ahí, cancela y pega su liga.\n\n¿Subir de nuevo «${f.largo.titulo}» (${VISIBILIDAD[f.largo.visibilidad]})?` : `¿Subir a YouTube «${f.largo.titulo}» (${VISIBILIDAD[f.largo.visibilidad]})?`)) void hacer({ accion: "corto_largo_publicar", fuente: f.id, confirmado: true }, () => "✓ Subiendo el video completo a YouTube (tarda varios minutos).") }}>{f.largo.estado === "error" ? "Reintentar" : "Subir a YouTube"}</button>
                  <input value={ligasYt[f.id] || ""} onChange={(e) => setLigasYt({ ...ligasYt, [f.id]: e.target.value })} placeholder="…o pega la liga si ya está en YouTube" style={{ ...chico, width: 240 }} />
                  {(ligasYt[f.id] || "").trim() && <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => void hacer({ accion: "corto_largo_liga", fuente: f.id, liga: ligasYt[f.id] }, () => "✓ Liga guardada: los cortos la enlazan en su descripción.")}>Guardar liga</button>}
                </>
              )}
            </div>
          )}
          {f.estado !== "procesando" && f.estado !== "en_cola" && f.otras && <LargoRedes f={f} ocupado={ocupado} hacer={hacer} />}
          {f.largo?.error && <div style={{ color: C.rojo, marginTop: 4 }}>{f.largo.error}</div>}
          {f.error && <div style={{ color: C.rojo, marginTop: 4 }}>{f.error}</div>}
          {f.nota && <div style={{ color: "#8A5A00", marginTop: 4 }}>{f.nota}</div>}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 8, marginTop: 6 }}>
            {(f.cortos || []).map((k: any) => {
              const [nombre, color] = ESTADO_CORTO[k.estado] || ESTADO_CORTO.error
              const editable = k.estado === "listo" || k.estado === "error"
              return (
                <div key={k.id} style={{ border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, display: "grid", gap: 4, alignContent: "start" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 6 }}>
                    <span style={{ color: C.tenue }}>{mmss(k.desde)}–{mmss(k.hasta)}{k.segundos ? ` · ${Math.round(k.segundos)} s` : ""}</span>
                    <span style={{ color, fontWeight: 700 }}>{nombre}</span>
                  </div>
                  {k.video ? <video src={k.video} controls preload="none" style={{ width: "100%", aspectRatio: "9 / 16", maxHeight: 320, background: "#000", borderRadius: 6 }} /> : <div style={{ aspectRatio: "9 / 16", maxHeight: 320, background: C.borde, borderRadius: 6, display: "grid", placeItems: "center", color: C.tenue }}>{k.estado === "procesando" ? "Armando…" : "Sin video"}</div>}
                  {k.error && <div style={{ color: C.rojo, fontSize: 12 }}>{k.error}</div>}
                  {k.falta_texto && k.estado !== "procesando" && <div style={{ color: "#8A5A00", fontSize: 12, fontWeight: 600 }}>Falta texto: escribe el título{k.subtitulos ? "" : " (este corto salió sin subtítulos ni gancho)"}.</div>}
                  <input value={txt(k).titulo} maxLength={100} disabled={!editable || ocupado} placeholder="Título (con él sale en cada red)" onChange={(e) => setTextos({ ...textos, [k.id]: { ...txt(k), titulo: e.target.value } })} style={chico} />
                  <textarea value={txt(k).descripcion} maxLength={1500} rows={2} disabled={!editable || ocupado} placeholder="Descripción (la liga medida a hetnacnc.com se agrega sola)" onChange={(e) => setTextos({ ...textos, [k.id]: { ...txt(k), descripcion: e.target.value } })} style={{ ...chico, resize: "vertical", fontFamily: "inherit" }} />
                  {k.estado === "programado" && <div style={{ fontSize: 12, color: C.tenue }}>En Pendientes para {fecha(k.programada_para)}{k.medicion?.vistas != null ? ` · ${Number(k.medicion.vistas).toLocaleString("es-MX")} vistas` : ""}{k.medicion?.visitas != null ? ` · ${k.medicion.visitas} visitas a tu página` : ""}{k.medicion?.cotizaciones ? ` · ${k.medicion.cotizaciones} cotizaciones` : ""}</div>}
                  {k.salida && <div style={{ fontSize: 12, color: C.tenue }}>Redes: {REDES_CORTO.filter(([r]) => k.salida.redes.includes(r)).map(([, n]) => n).join(", ")}{k.salida.puede_sumar && redesOk.some((r) => !k.salida.redes.includes(r)) && <> · <button type="button" style={{ ...boton("normal"), padding: "2px 8px", fontSize: 12 }} disabled={ocupado} title="Suma las redes marcadas arriba a la misma publicación, a la misma hora" onClick={() => { const faltan = redesOk.filter((r) => !k.salida.redes.includes(r)); void hacer({ accion: "corto_sumar_redes", fuente: f.id, corto: k.id, redes: faltan }, () => `✓ También sale en ${nombres(faltan)}.`) }}>+ {nombres(redesOk.filter((r) => !k.salida.redes.includes(r)))}</button></>}</div>}
                  {k.tiktok && <div style={{ fontSize: 12, color: (ESTADO_TIKTOK[k.tiktok.estado] || ESTADO_TIKTOK.error)[1] }}>TikTok: {(ESTADO_TIKTOK[k.tiktok.estado] || ESTADO_TIKTOK.error)[0]}{k.tiktok.motivo?.es ? ` — ${k.tiktok.motivo.es}` : ""}</div>}
                  {k.video && (k.estado === "listo" || k.estado === "programado") && !!textoTikTok(txt(k).titulo, txt(k).descripcion) && (
                    <div><button type="button" style={boton("normal")} title="Copia título, descripción y hashtags, sin ligas, para pegarlos en la app de TikTok" onClick={() => {
                      const t = textoTikTok(txt(k).titulo, txt(k).descripcion)
                      Promise.resolve().then(() => navigator.clipboard.writeText(t)).then(() => setNota({ ok: true, t: "✓ Texto copiado: pégalo en la app de TikTok." })).catch(() => { window.prompt("Copia este texto:", t) })
                    }}>Copiar texto para TikTok</button></div>
                  )}
                  {k.video && (k.estado === "listo" || k.estado === "programado") && !["enviando", "procesando"].includes(k.tiktok?.estado) && (
                    <div><button type="button" style={boton("normal")} disabled={ocupado} title="Lo deja en tu bandeja de TikTok, sin la tarjeta final con el logo. Tú lo publicas desde la app." onClick={() => {
                      const repetir = ["bandeja", "publicada", "dudoso"].includes(k.tiktok?.estado)
                      if (confirm(`${repetir ? "Este corto ya se mandó a TikTok. ¿Mandarlo otra vez?\n\n" : ""}Se manda a la bandeja de TikTok de HETNA, sin la tarjeta final con el logo. No se publica solo: abre el aviso en tu app de TikTok, pega el texto y publícalo.\n\n¿Continuar?`)) void hacer({ accion: "corto_tiktok", fuente: f.id, corto: k.id, confirmado: true, repetir }, () => "✓ Enviando a TikTok. En unos minutos te llega el aviso a tu bandeja.")
                    }}>{["bandeja", "publicada", "dudoso"].includes(k.tiktok?.estado) ? "Mandar otra vez a TikTok" : "Mandar a TikTok"}</button></div>
                  )}
                  {editable && (
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {cambiado(k) && <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => void guardar(f, k).then((ok) => ok && setNota({ ok: true, t: "✓ Texto guardado." }))}>Guardar</button>}
                      {k.estado === "listo" && <button type="button" style={boton("primario")} disabled={ocupado || !redesOk.length || !txt(k).titulo.trim()} title={!txt(k).titulo.trim() ? "Escribe el título primero" : !redesOk.length ? "Marca al menos una red" : "Lo deja en Pendientes para las redes marcadas, en el siguiente lugar libre, con su liga medida"} onClick={async () => { if (await guardar(f, k)) void hacer({ accion: "corto_programar", fuente: f.id, corto: k.id, redes: redesOk }, (x) => x.estado === "programada" ? `✓ Programado para ${fecha(x.fecha)}.` : `✓ Quedó como borrador en Pendientes para ${fecha(x.fecha)}: dale el visto bueno ahí.`) }}>Programar</button>}
                      <button type="button" style={boton("normal")} disabled={ocupado || k.por_rehacer} title="Lo vuelve a armar con el título actual como gancho (tarda unos minutos). Si hay un video armándose, espera a que termine y pasa antes que los demás." onClick={async () => { if (await guardar(f, k)) void hacer({ accion: "corto_rehacer", fuente: f.id, corto: k.id }, () => "✓ El corto se vuelve a armar con el título actual.") }}>{k.por_rehacer ? "Por rehacer…" : "Rehacer"}</button>
                      <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => { if (confirm("¿Descartar este corto?")) void hacer({ accion: "corto_descartar", fuente: f.id, corto: k.id }) }}>Descartar</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

const GANCHOS: Record<string, string> = { error: "Error que cuesta dinero", pregunta: "Pregunta directa", resultado: "Resultado primero", contradiccion: "Contradicción", numero: "Número concreto", suspenso: "Suspenso", error_caro: "Error caro", peligro: "Peligro", dinero: "Dinero", rescate: "Rescate", reto: "Reto", polemica: "Polémica" }
const TEMAS: [string, string][] = [["falla", "Falla"], ["principiante", "Principiante"], ["negocio", "Negocio"], ["consejo", "Consejo"], ["antes-despues", "Antes y después"], ["taller", "Taller"]]

/** Las 10 ideas de la semana: qué grabar, con qué gancho y de dónde salió cada una. */
function IdeasSemana({ inicial, google, api, avisar }: { inicial: any; google: any; api: (c?: unknown, consulta?: string) => Promise<any>; avisar: (n: { ok: boolean; t: string }) => void }) {
  const [x, setX] = useState<any>(inicial || null)
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => { if (inicial) setX(inicial) }, [inicial])
  const generando = !!x?.generando
  useEffect(() => {
    if (!generando) return
    const t = setInterval(() => { api(undefined, "?ideas=1").then((r) => setX(r.ideas)).catch(() => {}) }, 4000)
    return () => clearInterval(t)
  }, [generando])
  if (!x) return null
  const correr = async (cuerpo: any, ok: string) => {
    setOcupado(true)
    try {
      const r = await api(cuerpo)
      if (cuerpo.accion === "google") { if (r.url) window.open(r.url, "_blank", "noopener") } else setX(r.ideas)
      avisar({ ok: true, t: ok })
    } catch (e) { avisar({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
  }
  const chico = { ...boton("normal"), padding: "2px 8px", fontSize: 12 }
  return (
    <div style={{ fontSize: 13, border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginTop: 8 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <b>💡 Ideas de la semana</b>
        <span style={{ color: C.tenue }}>{x.generada ? `Semana del ${x.generada}` : "Todavía no hay ideas"}. Cada semana llegan 10 nuevas.</span>
        <span style={{ flex: 1 }} />
        <button type="button" style={boton(x.ideas.length ? "normal" : "primario")} disabled={ocupado || generando || !x.quedan || !x.lista_ia} title={!x.lista_ia ? "Falta la IA en el servidor" : `Cada vez hace una llamada de IA. Te quedan ${x.quedan} esta semana.`} onClick={() => void correr({ accion: "ideas_generar" }, "Generando ideas: tarda hasta un minuto…")}>{generando ? "Generando…" : `Generar ideas (quedan ${x.quedan})`}</button>
      </div>
      {!google?.conectado && (
        <div style={{ color: C.tenue, fontSize: 12, marginTop: 4 }}>
          YouTube no está conectado: sin tendencias nuevas, las ideas son propias.{" "}
          {google?.configurado
            ? <button type="button" style={chico} disabled={ocupado} onClick={() => void correr({ accion: "google" }, "Se abrió Google: entra con la cuenta del canal de YouTube y acepta. Luego aprieta Actualizar.")}>Conectar Google (YouTube)</button>
            : "Falta configurar Google en el servidor (abajo, en Datos)."}
        </div>
      )}
      {x.error && <div style={{ color: C.rojo, fontSize: 12, marginTop: 4 }}>No se pudieron generar: {x.error}</div>}
      <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
        {x.ideas.map((i: any) => (
          <div key={i.id} style={{ borderTop: `1px solid ${C.borde}`, paddingTop: 6, fontSize: 12 }}>
            <div><b style={{ fontSize: 13 }}>{i.titulo}</b>{" "}
              {i.estado === "elegida" && <span style={{ color: C.verde, fontWeight: 600 }}>· Va en el próximo video</span>}
              {i.estado === "en_uso" && <span style={{ color: C.verde, fontWeight: 600 }}>· Haciendo el video…</span>}
              {i.estado === "grabada" && <span style={{ color: C.verde, fontWeight: 600 }}>· Grabada</span>}
            </div>
            <div>🪝 <b>{GANCHOS[i.tipo_gancho] || i.tipo_gancho}</b> · «{i.gancho}»</div>
            <div>📱 Qué grabar: {i.que_grabar.map((q: string, k: number) => `${k + 1}) ${q}`).join(" ")}</div>
            <div style={{ color: C.tenue }}>{i.por_que} · {i.origen === "tendencia" && i.tendencia ? <>📈 Tendencia: <a href={i.tendencia.url} target="_blank" rel="noreferrer">{i.tendencia.titulo}</a></> : "Idea propia"}</div>
            {i.nota && <div style={{ color: C.rojo }}>{i.nota}</div>}
            {i.estado !== "en_uso" && (
              <div style={{ display: "flex", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                {i.estado === "elegida"
                  ? <button type="button" style={chico} disabled={ocupado} onClick={() => void correr({ accion: "idea_soltar", id: i.id }, "La idea volvió a la lista.")}>Ya no usarla</button>
                  : <button type="button" style={chico} disabled={ocupado} title="El siguiente video con clips reales sale con esta idea, una sola vez" onClick={() => void correr({ accion: "idea_usar", id: i.id }, "✓ El próximo video sale con esta idea. Sube antes tus tomas al banco de clips.")}>Usar en el próximo video</button>}
                {i.estado !== "grabada" && <button type="button" style={chico} disabled={ocupado} onClick={() => void correr({ accion: "idea_grabada", id: i.id }, `✓ Marcada como grabada. Sube las tomas al banco con el tema «${TEMAS.find(([k]) => k === i.tema)?.[1] || i.tema}».`)}>Ya la grabé</button>}
                <button type="button" style={chico} disabled={ocupado} onClick={() => void correr({ accion: "idea_descartar", id: i.id }, "Idea descartada.")}>Descartar</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

const RESULTADO_OPCION: Record<string, string> = {
  cambiada: "El título ya cambió en la publicación.",
  a_mano: "La publicación conserva el título que escribiste a mano: cámbialo en Pendientes si quieres éste.",
  ya_salio: "Ese video ya salió: cambia el título en YouTube Studio.",
  sin_publicacion: "Se usará cuando mandes la historia a Pendientes.",
}
/** Tres títulos con su miniatura para una historia larga. */
function OpcionesHistoria({ v, ocupado, hacer }: { v: any; ocupado: boolean; hacer: (cuerpo: any, bien: (x: any) => string) => Promise<void> }) {
  if (v.haciendo_opciones) return <span style={{ color: C.tenue, width: "100%" }}>🖼️ Haciendo los 3 títulos y miniaturas. Tarda uno o dos minutos: aprieta «Actualizar» para verlos.</span>
  if (!v.opciones?.length) return (
    <>
      <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => { if (confirm("Se van a hacer 3 títulos con su miniatura para esta historia.\n\nCosto aproximado: 0.05 USD.\n\n¿Continuar?")) void hacer({ accion: "historia_opciones", id: v.id }, () => "✓ Haciendo los 3 títulos y miniaturas. Tarda uno o dos minutos: aprieta «Actualizar» para verlos.") }}>🖼️ 3 títulos y miniaturas</button>
      {v.opciones_error && <span style={{ color: C.rojo, width: "100%" }}>🖼️ {v.opciones_error}</span>}
    </>
  )
  return (
    <div style={{ width: "100%" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))", gap: 8, marginTop: 4 }}>
        {v.opciones.map((o: any, n: number) => (
          <div key={o.miniatura} style={{ border: `2px solid ${v.opcion === n ? C.verde : C.borde}`, borderRadius: 8, padding: 6, display: "grid", gap: 6, alignContent: "start" }}>
            <a href={o.miniatura} target="_blank" rel="noreferrer"><img src={o.miniatura} alt={`Miniatura: ${o.texto}`} loading="lazy" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 6, display: "block" }} /></a>
            <b>{o.titulo}</b>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
              {v.opcion === n ? <span style={{ color: C.verde, fontWeight: 600 }}>✓ Elegida</span> : <button type="button" style={boton("primario")} disabled={ocupado} onClick={() => void hacer({ accion: "historia_elegir", id: v.id, n }, (x) => `✓ Elegiste «${x.titulo}». ${v.ninos ? "Úsalo cuando lo subas a tu canal para niños." : RESULTADO_OPCION[x.publicacion] || ""}`)}>Usar ésta</button>}
              <a href={o.miniatura} download={`miniatura-${n + 1}.jpg`}>Descargar</a>
              <button type="button" style={boton("normal")} onClick={() => copiar(o.titulo)}>Copiar título</button>
            </div>
          </div>
        ))}
      </div>
      <div style={{ color: C.tenue, marginTop: 4 }}>{v.ninos ? "Usa el título y la miniatura elegidos al subir el video. En videos para niños YouTube no permite la prueba A/B." : <>El título elegido va en la publicación. La miniatura se sube a mano en YouTube Studio. Ahí también puedes comparar las 3 con la prueba A/B de títulos y miniaturas (sólo en computadora y con el video público).</>}</div>
    </div>
  )
}

/** Voz, personaje, lugar y temas de los videos para niños. */
function OpcionesNinos({ inicial, ocupado, api, elegir }: { inicial: any; ocupado: boolean; api: (c: unknown) => Promise<any>; elegir: (t: string) => void }) {
  const [n, setN] = useState<any>(inicial)
  const [nuevo, setNuevo] = useState("")
  const [quitando, setQuitando] = useState(false)
  const [voz, setVoz] = useState("")
  const [tope, setTope] = useState(String(inicial?.tope ?? ""))
  const [aviso, setAviso] = useState("")
  const [guardando, setGuardando] = useState(false)
  if (!n) return null
  const quieto = ocupado || guardando
  const correr = async (f: () => Promise<void>) => { setGuardando(true); setAviso(""); try { await f() } catch (e) { setAviso(`✗ ${(e as Error).message}`) } finally { setGuardando(false) } }
  const guardar = (c: any) => correr(async () => { const r = (await api({ ninos: c })).ninos; setN((x: any) => ({ ...x, ...r })); if (c.voz || c.personaje) setVoz("") })
  const agregar = () => { const t = nuevo.trim(); if (t) void guardar({ temas: [t, ...n.temas] }).then(() => setNuevo("")) }
  const clave = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
  const hechos = new Set((n.hechos || []).map(clave))
  const lista = (clave: string, nombre: string, ops: any[]) => (
    <label style={{ display: "flex", gap: 4, alignItems: "center" }}>{nombre}
      <select value={n[clave]} disabled={quieto} onChange={(e) => void guardar({ [clave]: e.target.value })} style={{ padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }}>
        {ops.map((o) => <option key={o.id} value={o.id}>{o.nombre}</option>)}
      </select>
    </label>
  )
  const chico = { ...boton("normal"), fontSize: 12, padding: "3px 8px" }
  return (
    <div style={{ width: "100%", display: "grid", gap: 6 }}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <label style={{ display: "flex", gap: 6, alignItems: "center", fontWeight: 600 }}>
          <input type="checkbox" checked={n.diario} disabled={quieto} onChange={(e) => { const diario = e.target.checked; if (diario && !confirm("Cada noche se va a hacer un video para niños con sus 3 cortos, con el siguiente tema de tu lista.\n\nCosto aproximado: 0.70 USD por video (unos 21 USD al mes).\n\nNo se publica solo. ¿Prenderlo?")) return; void guardar({ diario }) }} />
          Hacer uno cada noche con 3 cortos
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>Tope al mes (USD)
          <input type="number" min={1} max={500} value={tope} disabled={quieto} onChange={(e) => setTope(e.target.value)} onBlur={() => { if (Number(tope) >= 1 && Number(tope) !== n.tope) void guardar({ tope: Number(tope) }); else setTope(String(n.tope)) }} style={{ width: 70, padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }} />
        </label>
        {n.gasto != null && <span style={{ color: C.tenue }}>Este mes: cerca de {Number(n.gasto).toFixed(2)} USD</span>}
      </div>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        {lista("personaje", "Personaje", n.opciones.personajes)}
        {lista("color", "Color", n.opciones.colores)}
        {lista("accesorio", "Lleva puesto", n.opciones.accesorios)}
        {lista("lugar", "Lugar principal", n.opciones.lugares)}
        {lista("voz", "Voz", n.opciones.voces)}
        <button type="button" style={chico} disabled={quieto || n.voz === "estudio"} title="Dice una frase corta. Cuesta menos de 0.01 USD." onClick={() => void correr(async () => setVoz((await api({ accion: "ninos_voz" })).url))}>🔊 Probar voz (menos de 0.01 USD)</button>
        {voz && <audio src={voz} controls autoPlay style={{ height: 32 }} />}
      </div>
      <span style={{ color: C.tenue }}>{quitando ? "Toca un tema para quitarlo:" : "Tus temas (toca uno y se pone en el campo de tema; ✓ = ya tiene video). El de cada noche toma el primero sin ✓; si ya no hay, la IA elige:"}</span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {n.temas.map((t: string) => <button key={t} type="button" style={chico} disabled={quieto} onClick={() => (quitando ? void guardar({ temas: n.temas.filter((x: string) => x !== t) }) : elegir(t))}>{quitando ? "✕ " : hechos.has(clave(t)) ? "✓ " : ""}{t}</button>)}
      </div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        <input value={nuevo} onChange={(e) => setNuevo(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !quieto) agregar() }} placeholder="Tema nuevo: ej. ¿Por qué ronronean los gatos?" aria-label="Tema nuevo" maxLength={120} style={{ flex: 1, minWidth: 200, padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }} />
        <button type="button" style={chico} disabled={quieto || !nuevo.trim()} onClick={agregar}>Agregar tema</button>
        <button type="button" style={chico} disabled={quieto} onClick={() => setQuitando(!quitando)}>{quitando ? "Terminar" : "Quitar temas"}</button>
        <button type="button" style={chico} disabled={quieto} onClick={() => { if (confirm("Se borra tu lista y vuelven los temas del principio. ¿Continuar?")) void guardar({ temas: null }) }}>Volver a los del principio</button>
      </div>
      {aviso && <span style={{ color: C.rojo }}>{aviso}</span>}
    </div>
  )
}

export function EstudioDiario() {
  const [d, setD] = useState<any>(null)
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const [vista, setVista] = useState<{ url: string; nombre: string; segundos: number } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [temaExp, setTemaExp] = useState("")
  const [temaClip, setTemaClip] = useState("consejo")
  const [subiendoClip, setSubiendoClip] = useState(false)
  const api = async (cuerpo?: unknown, consulta = "") => {
    const r = await fetch(`/admin/hetna-fabrica/estudio${consulta}`, { credentials: "include", ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }) })
    const x = await r.json().catch(() => ({}))
    if (r.status === 401) throw new Error(MSG_SESION)
    if (!r.ok) throw new Error(x?.message || `Error ${r.status}`)
    return x
  }
  const cargar = () => api().then(setD).catch((e) => setNota({ ok: false, t: (e as Error).message }))
  useEffect(() => { void cargar() }, [])
  if (!d) return nota ? <section style={caja}><b>🎬 Estudio diario</b> <span style={{ color: C.rojo, fontSize: 13 }}>{nota.t}</span></section> : null
  const hacer = async (tipo?: string, especial = false) => {
    setOcupado(true)
    try {
      await api({ hacer: true, tipo, especial })
      setNota({ ok: true, t: especial ? "✓ Haciendo el especial con IA (si se pasa del tope del mes, se hace con tus clips). Tarda de 5 a 15 minutos y aparece en Pendientes." : "✓ Haciendo el video con tus clips reales: guion, voz y subtítulos. Tarda de 2 a 5 minutos y aparece en Pendientes. Recarga esta tarjeta para ver el avance." })
    } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
  }
  const verPlantilla = async () => {
    setOcupado(true)
    setNota({ ok: true, t: "Armando la vista previa de la plantilla (tarda menos de un minuto)…" })
    try {
      const r = await api({ accion: "vista_plantilla" })
      setVista(r.vista || null)
      setNota({ ok: true, t: "✓ Vista previa lista (abajo). Es una muestra: no se publica." })
    } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
  }
  const banco = d.banco || { total: 0, minimo: 3, listo: false, aviso: null, por_tema: {}, clips: [] }
  const subirClip = async (a: File) => {
    if (a.size > 95 * 1024 * 1024) return setNota({ ok: false, t: "✗ El clip pesa más de 95 MB: recórtalo o bájale la calidad." })
    setSubiendoClip(true)
    setNota({ ok: true, t: "Subiendo el clip…" })
    try {
      const url = await subirImagen(a)
      const r = await api({ accion: "clip_agregar", url, tema: temaClip, nombre: a.name })
      setD({ ...d, banco: r.banco })
      setNota({ ok: true, t: "✓ Clip agregado al banco." })
    } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setSubiendoClip(false) }
  }
  return (
    <section style={caja}>
      <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>🎬 Estudio diario (clips reales)</h3>
      <p style={{ margin: "0 0 8px", color: C.tenue, fontSize: 13 }}>
        Videos verticales para todas tus redes (YouTube, Instagram y su historia, TikTok, Facebook, Telegram y Threads si está conectado; en LinkedIn, el texto con la liga del video), hechos con <b>tus clips reales</b> (máquinas cortando, piezas terminadas): el guionista escribe un gancho de 3 segundos, dos o tres golpes rápidos y la llamada a la acción; se pone la voz, subtítulos grandes y música, y se programa a la hora que mejor ha funcionado. Sin gasto en IA de video.
        Antes de guardarlo se revisa que dure 15 s o más, que tenga los clips, voz que se oiga y subtítulos; si no, queda en error con el motivo.
      </p>
      <div style={{ fontSize: 13, border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginBottom: 8 }}>
        <b>📱 Banco de clips</b> <span style={{ color: C.tenue }}>({banco.total} clips · {TEMAS.map(([k, n]) => `${n} ${banco.por_tema?.[k] || 0}`).join(" · ")})</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 6 }}>
          <span style={{ color: C.tenue }}>Videos de 5 a 60 s grabados con el celular, MP4 o MOV.</span>
          <select value={temaClip} onChange={(e) => setTemaClip(e.target.value)} disabled={subiendoClip} style={{ padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }}>
            {TEMAS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
          </select>
          <label style={{ ...boton("primario"), display: "inline-block", cursor: subiendoClip ? "wait" : "pointer" }}>
            {subiendoClip ? "Subiendo…" : "⬆️ Subir clip"}
            <input type="file" accept="video/mp4,video/quicktime" style={{ display: "none" }} disabled={subiendoClip} onChange={(e) => { const a = e.target.files?.[0]; e.target.value = ""; if (a) void subirClip(a) }} />
          </label>
        </div>
        {banco.aviso && <div style={{ color: C.rojo, fontWeight: 600, marginTop: 6 }}>{banco.aviso}</div>}
        {banco.clips?.length > 0 && (
          <div style={{ display: "grid", gap: 2, marginTop: 6, maxHeight: 160, overflowY: "auto" }}>
            {banco.clips.map((c: any) => (
              <div key={c.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 12 }}>
                <span style={{ color: C.tenue, minWidth: 90 }}>{TEMAS.find(([k]) => k === c.tema)?.[1] || c.tema}</span>
                <a href={c.url} target="_blank" rel="noreferrer" style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.nombre || "clip"}</a>
                <span style={{ color: C.tenue }}>{Math.round(c.segundos)} s</span>
                <button type="button" style={boton("normal")} disabled={ocupado} onClick={async () => { if (!confirm("¿Quitar este clip del banco?")) return; try { const r = await api({ accion: "clip_quitar", id: c.id }); setD({ ...d, banco: r.banco }) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }}>Quitar</button>
              </div>
            ))}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="checkbox" checked={!!d.activo} disabled={ocupado || !d.listo} onChange={async (e) => { try { setD(await api({ activo: e.target.checked })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} /> Hacerlos solos (de madrugada, los días del ritmo semanal)
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }} title="El mismo video sale con tres aperturas distintas (una por red) y el sistema aprende cuál retiene y trae más. Sólo graba de más dos frases cortas de voz.">
          <input type="checkbox" checked={d.tres_ganchos !== false} disabled={ocupado} onChange={async (e) => { try { setD(await api({ tres_ganchos: e.target.checked })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} /> Tres ganchos por video
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }} title="El video del día abre con un error caro, un peligro, una pregunta de dinero, un rescate, un reto o una polémica; cuenta un solo problema, guarda la respuesta para el final y cierra con una pregunta. Apagado, usa los ganchos de siempre.">
          <input type="checkbox" checked={d.modo_curiosidad !== false} disabled={ocupado} onChange={async (e) => { try { setD(await api({ modo_curiosidad: e.target.checked })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} /> Curiosidad y problemas
        </label>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }} title="El video del día sale con la plantilla de la marca: gancho animado, transiciones entre clips, la palabra que se dice en amarillo, barra de avance y cierre con el logo. Si el diseño falla, el video se arma con el formato de antes y aquí se avisa por qué.">
          <input type="checkbox" checked={d.motor_diseno !== false} disabled={ocupado} onChange={async (e) => { try { setD(await api({ motor_diseno: e.target.checked })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} /> Motor de diseño{d.plantillas?.[0] ? ` («${d.plantillas[0].nombre}»)` : ""}
        </label>
        <button type="button" style={boton("normal")} disabled={ocupado || !banco.listo} title="Muestra de unos 8 segundos con clips de tu banco y textos de ejemplo. Sin voz ni IA: no cuesta. No se publica." onClick={() => void verPlantilla()}>Vista previa de plantilla</button>
        <button type="button" style={boton("primario")} disabled={ocupado || !d.listo || !banco.listo} title={banco.aviso || ""} onClick={() => void hacer()}>🎬 Hacer el de hoy</button>
        <button type="button" style={boton("normal")} disabled={ocupado || !d.especial_listo} title={d.especial_listo ? `Con IA de video; tope del mes ${d.tope_fal_mes} USD (ESTUDIO_TOPE_FAL_MES)` : "Falta FAL_KEY en el servidor"} onClick={() => { if (confirm(`El especial con IA gasta en fal (tope del mes: ${d.tope_fal_mes} USD; van ${d.gasto_fal_mes} USD). ¿Hacerlo?`)) void hacer(undefined, true) }}>✨ Especial con IA</button>
        <button type="button" style={boton("normal")} onClick={() => void cargar()}>Actualizar</button>
        <button type="button" style={boton("normal")} disabled={ocupado} title="Hace una imagen pro de muestra (cuesta ~0.06 USD)" onClick={async () => { setOcupado(true); setNota({ ok: true, t: "Haciendo la imagen de prueba (unos 30 segundos)…" }); try { const r = await api({ accion: "imagen_prueba" }); window.open(r.url, "_blank", "noopener"); setNota({ ok: true, t: `✓ Imagen de prueba lista: «${r.idea.linea1} ${r.idea.linea2}». Se abrió en otra pestaña.` }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>🖼️ Imagen pro de prueba</button>
        <button type="button" style={boton("normal")} disabled={ocupado} title="Busca en el servidor los videos que se hicieron pero no se guardaron por un error" onClick={async () => { setOcupado(true); try { const r = await api({ accion: "recuperar" }); setNota({ ok: true, t: r.recuperados ? `✓ Recuperé ${r.recuperados} videos: ábrelos con "Ver video" y publícalos si te gustan.` : "No encontré videos perdidos." }); void cargar() } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>Recuperar videos</button>
      </div>
      <IdeasSemana inicial={d.ideas} google={d.datos?.google} api={api} avisar={setNota} />
      <CortosVideo inicial={d.cortos} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 8, borderTop: `1px solid ${C.borde}`, paddingTop: 8 }}>
        <b>📐 Carrusel (láminas)</b>
        <span style={{ color: C.tenue }}>Láminas con dibujos técnicos y voz, para carruseles de Instagram. Ya no es el video diario; hazlo cuando lo necesites. Queda en Pendientes y te llega a Telegram.</span>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="checkbox" checked={d.explicativo === true} disabled={ocupado} onChange={async (e) => { try { setD(await api({ explicativo: e.target.checked })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} /> Uno cada día
        </label>
        <input value={temaExp} onChange={(e) => setTemaExp(e.target.value)} placeholder="Tema (opcional): ej. cómo elegir la fresa" maxLength={200} style={{ flex: 1, minWidth: 200, padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }} />
        <button type="button" style={boton("primario")} disabled={ocupado} onClick={async () => { setOcupado(true); try { await api({ accion: "explicativo", tema: temaExp.trim() || undefined }); setTemaExp(""); setNota({ ok: true, t: "✓ Haciendo el carrusel: guion, voz y dibujos. Tarda de 3 a 8 minutos; llega a Pendientes y a Telegram." }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>📐 Hacer carrusel</button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <b>🎬 Video largo YouTube</b>
        <span style={{ color: C.tenue }}>Horizontal, 4 a 6 minutos con capítulos (~0.80 USD). Usa el mismo campo de tema. Tarda de 30 a 60 minutos.</span>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
          <input type="checkbox" checked={d.largo !== false} disabled={ocupado} onChange={async (e) => { try { setD(await api({ largo: e.target.checked })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} /> Uno cada semana (domingo)
        </label>
        <button type="button" style={boton("normal")} disabled={ocupado} onClick={async () => { setOcupado(true); try { await api({ accion: "explicativo_largo", tema: temaExp.trim() || undefined }); setTemaExp(""); setNota({ ok: true, t: "✓ Haciendo el video largo para YouTube. Tarda de 30 a 60 minutos; llega a Pendientes y a Telegram." }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>🎬 Hacer video largo</button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <b>📖 Historia larga</b>
        <span style={{ color: C.tenue }}>Horizontal, 8 a 10 minutos: un misterio al inicio y la respuesta al final, con imágenes ilustradas, voz y música. Usa el mismo campo de tema. Cuesta cerca de 1.50 USD y tarda entre 20 y 60 minutos.</span>
        <button type="button" style={boton("normal")} disabled={ocupado} onClick={async () => { const tema = temaExp.trim(); if (!confirm(`Se va a hacer una historia larga.\n\nTema: ${tema || "lo elige la IA"}\nCosto aproximado: 1.50 USD (imágenes, voz y guion).\n\nQueda en Pendientes: no se publica sola. ¿Continuar?`)) return; setOcupado(true); try { await api({ accion: "historia_larga", tema: tema || undefined }); setTemaExp(""); setNota({ ok: true, t: "✓ Haciendo la historia larga. Tarda entre 20 y 60 minutos; llega a Pendientes y a Telegram con los datos que conviene comprobar." }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>📖 Hacer historia larga</button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <b>🧒 Video para niños</b>
        <span style={{ color: C.tenue }}>De 8 a 12 años, horizontal, 4 a 6 minutos: caricatura animada en la que el personaje se mueve y habla, con un reto para pensar y la respuesta al final. Incluye 3 cortos verticales. Sin ventas ni marca, para un canal aparte. Usa el mismo campo de tema. Cuesta cerca de 0.70 USD (voz y guion).</span>
        <button type="button" style={boton("normal")} disabled={ocupado} onClick={async () => { const tema = temaExp.trim(); if (!confirm(`Se va a hacer un video para niños de 8 a 12 años.\n\nTema: ${tema || "lo elige la IA"}\nCosto aproximado: 0.70 USD (voz y guion; la animación no cuesta).\n\nNo se publica: queda en la lista para descargarlo y subirlo a tu canal para niños. ¿Continuar?`)) return; setOcupado(true); try { await api({ accion: "historia_larga", ninos: true, tema: tema || undefined }); setTemaExp(""); setNota({ ok: true, t: "✓ Haciendo el video para niños. Con sus 3 cortos tarda entre 20 y 55 minutos; te aviso por Telegram cuando puedas descargarlo." }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>🧒 Hacer video para niños</button>
        <OpcionesNinos inicial={d.ninos} ocupado={ocupado} api={api} elegir={setTemaExp} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <b>🎙️ Voz de los videos</b>
        <select value={d.voz || "auto"} disabled={ocupado} onChange={async (e) => { try { setD(await api({ voz: e.target.value })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} style={{ padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }}>
          <option value="auto">Automática (ElevenLabs si está configurado)</option>
          <option value="elevenlabs">ElevenLabs</option>
          <option value="minimax">MiniMax (fal.ai)</option>
        </select>
        <span style={{ color: C.tenue }}>
          {d.eleven_listo ? `Ahora suena con ${d.voz_activa === "elevenlabs" ? "ElevenLabs (costo según tu plan)" : "MiniMax"}. Si ElevenLabs falla, esa frase usa MiniMax.` : "ElevenLabs no está configurado en el servidor (ELEVENLABS_API_KEY y ELEVENLABS_VOZ_VIDEO o ELEVENLABS_VOZ): se usa MiniMax."}
        </span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <b>🎬 Modelo de video</b>
        <select value={d.video || "seedance"} disabled={ocupado} onChange={async (e) => { try { setD(await api({ video: e.target.value })) } catch (er) { setNota({ ok: false, t: (er as Error).message }) } }} style={{ padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6 }}>
          <option value="seedance">Seedance (como antes)</option>
          <option value="wan">Wan 2.2 (fal.ai)</option>
          <option value="auto">Automático (Wan si hay FAL_KEY)</option>
        </select>
        <span style={{ color: C.tenue }}>
          {`Ahora anima con ${d.video_activo === "wan" ? "Wan 2.2" : "Seedance"}. Si Wan falla en una escena, esa escena usa Seedance. Costo según tarifa de fal.`}
        </span>
      </div>
      <div style={{ fontSize: 12, color: C.tenue, marginTop: 6 }}>
        {d.listo ? <span style={{ color: C.verde, fontWeight: 600 }}>Listo para trabajar</span> : <span style={{ color: C.rojo, fontWeight: 600 }}>Falta {d.falta} en el servidor</span>}
        {" · "}IA de video este mes: {d.gasto_fal_mes ?? 0} USD de {d.tope_fal_mes ?? 5} USD · gasto total del mes: {d.gasto_mes} USD
        {d.motor && <>{" · "}Motor de video: {d.motor}</>}
      </div>
      {d.videos?.length > 0 && (
        <div style={{ marginTop: 8, display: "grid", gap: 4 }}>
          {d.videos.map((v: any) => (
            <div key={v.id} style={{ fontSize: 12, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", borderTop: `1px solid ${C.borde}`, paddingTop: 4 }}>
              <span style={{ color: C.tenue }}>{v.dia}</span>
              <span>{v.tipo === "real" ? "📱" : v.tipo === "novela" ? "🎬" : v.tipo === "explicativo" ? "📐" : v.ninos ? "🧒" : v.historia ? "📖" : v.tipo === "explicativo_largo" ? "🎞️" : "🎓"}</span>
              <b style={{ flex: 1, minWidth: 180 }}>{v.titulo || v.tema || "(guion en proceso)"}</b>
              <span style={{ color: v.estado === "listo" ? C.verde : v.estado === "error" ? C.rojo : C.tenue, fontWeight: 600 }}>{v.estado === "listo" ? "Listo" : v.estado === "error" ? "Error" : "Haciendo…"}</span>
              <span style={{ color: C.tenue }}>{v.costo.toFixed(2)} USD</span>
              {v.video && <a href={v.video} target="_blank" rel="noreferrer">Ver video</a>}
              {v.historia && !v.ninos && v.estado === "listo" && v.video && <button type="button" style={boton("normal")} disabled={ocupado} onClick={async () => { if (!confirm("Se van a sacar de 3 a 5 cortos verticales de esta historia.\n\nCosto aproximado: 0.25 USD (imágenes verticales nuevas; la voz ya está pagada).\n\nQuedan en «Cortos desde un video» y no se publican solos. ¿Continuar?")) return; setOcupado(true); try { const r = await api({ accion: "corto_historia", id: v.id }); setD((x: any) => ({ ...x, cortos: r.cortos })); setNota({ ok: true, t: "✓ Los cortos de la historia ya están en la cola. Míralos en «Cortos desde un video»." }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>✂️ Sacar cortos</button>}
              {v.publicable && <button type="button" style={boton("primario")} disabled={ocupado} onClick={async () => { setOcupado(true); try { const r = await api({ accion: "publicar", id: v.id }); setNota({ ok: true, t: r.estado === "programada" && r.hora != null ? `✓ Programado para las ${r.hora}:00` : "✓ Quedó en Pendientes del Social Hub para que lo apruebes" }); void cargar() } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>Publicar</button>}
              {v.error && <span style={{ color: C.rojo, width: "100%" }}>{v.error}</span>}
              {v.ninos && v.estado === "listo" && v.video && <>
                <a href={v.video} download="video-ninos.mp4">Descargar</a>
                <button type="button" style={boton("normal")} onClick={() => copiar(v.descripcion || "")}>Copiar descripción</button>
                {!v.cortos?.length && <button type="button" style={boton("normal")} disabled={ocupado} onClick={async () => { setOcupado(true); try { await api({ accion: "ninos_cortos", id: v.id }); setNota({ ok: true, t: "✓ Haciendo los 3 cortos. Tarda entre 5 y 15 minutos; te aviso por Telegram." }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }}>✂️ Hacer 3 cortos (centavos)</button>}
                {v.cortos?.map((k: any, i: number) => (
                  <span key={k.url} style={{ width: "100%", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", paddingLeft: 12 }}>
                    <b>✂️ Corto {i + 1}</b> <span>{k.titulo} · {Math.round(k.segundos)} s</span>
                    <a href={k.url} target="_blank" rel="noreferrer">Ver corto {i + 1}</a>
                    <a href={k.url} download={`corto-ninos-${i + 1}.mp4`}>Descargar</a>
                    <button type="button" style={{ ...boton("normal"), fontSize: 12, padding: "3px 8px" }} onClick={() => copiar(`${k.titulo}\n\n${k.descripcion}`)}>Copiar título y texto</button>
                  </span>
                ))}
                <span style={{ color: C.tenue, width: "100%" }}>Súbelo a mano a tu canal para niños y marca «Sí, está hecho para niños». Descárgalo pronto: el servidor borra los videos viejos.</span>
              </>}
              {v.miniatura && !v.opciones?.length && <a href={v.miniatura} target="_blank" rel="noreferrer">Miniatura</a>}
              {v.historia && v.estado === "listo" && <OpcionesHistoria v={v} ocupado={ocupado} hacer={async (cuerpo, bien) => { setOcupado(true); try { const x = await api(cuerpo); setNota({ ok: true, t: bien(x) }); await cargar() } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) } }} />}
              {v.avisos && <span style={{ color: C.tenue, width: "100%", whiteSpace: "pre-line" }}>{v.avisos}</span>}
              {v.plantilla && <span style={{ color: C.tenue }}>🎨 Plantilla: {v.plantilla}</span>}
              {v.plantilla_motivo && <span style={{ color: C.rojo, width: "100%" }}>🎨 {v.plantilla_motivo}</span>}
              {v.revision_gancho && <span style={{ color: C.rojo, width: "100%" }}>🪝 {v.revision_gancho}</span>}
              {v.ligas && (
                <span style={{ color: C.tenue, width: "100%" }}>
                  {v.medicion?.publicado
                    ? <>📊 {([["vistas", "Vistas (Instagram y YouTube)"], ["retencion", "Llegó al final (YouTube)"], ["visitas", "Visitas"], ["cotizaciones", "Cotizaciones"], ["registros", "Registros"]] as const).map(([k, n]) => `${n}: ${v.medicion[k] == null ? "sin datos" : k === "retencion" ? `${v.medicion[k]}%` : v.medicion[k]}`).join(" · ")}</>
                    : "📊 Sin datos todavía: se mide cuando se publica."}
                  {" · "}
                  <details style={{ display: "inline" }}>
                    <summary style={{ display: "inline", cursor: "pointer", textDecoration: "underline" }}>Liga medida</summary>
                    <span style={{ display: "grid", gap: 2, marginTop: 4 }}>
                      {Object.entries(v.ligas as Record<string, string>).map(([red, url]) => (
                        <span key={red}>{red}: <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} style={{ ...campo, width: "min(100%, 520px)", padding: 3, fontSize: 11 }} /></span>
                      ))}
                      <span>La publicación ya lleva su liga corta, que manda a ésta. Usa estas ligas si pegas el video a mano (perfil, comentario fijado).</span>
                    </span>
                  </details>
                </span>
              )}
              {v.variantes && (
                <span style={{ color: C.tenue, width: "100%", display: "grid", gap: 2 }}>
                  {v.variantes.map((va: any) => (
                    <span key={va.id}>
                      🪝 <b>{GANCHOS[va.estilo] || va.estilo}</b>{va.redes.length ? ` · ${va.redes.join(", ")}` : ""} · «{va.gancho}»
                      {va.motivo
                        ? <span style={{ color: C.rojo }}> · No salió: {va.motivo} Sus redes llevan otro gancho.</span>
                        : va.publicado
                        ? <> · {([["vistas", "Vistas"], ["retencion", "Llegó al final"], ["visitas", "Visitas"], ["cotizaciones", "Cotizaciones"], ["registros", "Registros"]] as const).map(([k, n]) => `${n}: ${va[k] == null ? "sin datos" : k === "retencion" ? `${va[k]}%` : va[k]}`).join(" · ")}</>
                        : " · sin datos todavía"}
                    </span>
                  ))}
                </span>
              )}
            </div>
          ))}
        </div>
      )}
      {d.aprendizaje && (
        <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: C.suave, fontSize: 12 }}>
          <b>🧠 Qué está funcionando</b> <span style={{ color: C.tenue }}>({d.aprendizaje.muestra} videos publicados en {d.aprendizaje.dias} días)</span>
          {([["mejor", "Mejor tema", C.verde], ["peor", "El que menos trae", C.rojo]] as const).map(([k, n, color]) => {
            const t = d.aprendizaje[k]
            return (
              <div key={k} style={{ marginTop: 4 }}>
                <span style={{ color, fontWeight: 600 }}>{n}:</span> {TEMAS.find(([c]) => c === t.clave)?.[1] || t.clave} · {t.videos} {t.videos === 1 ? "video" : "videos"} · {t.cotizaciones} cotizaciones · {t.registros} registros · {t.visitas} visitas
              </div>
            )
          })}
          <div style={{ color: C.tenue, marginTop: 4 }}>El video diario elige más seguido los temas que traen cotizaciones y registros, y 1 de cada 4 veces prueba otro tema.</div>
        </div>
      )}
      {d.aprendizaje_ganchos && (
        <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: C.suave, fontSize: 12 }}>
          <b>🪝 Qué gancho está funcionando</b> <span style={{ color: C.tenue }}>({d.aprendizaje_ganchos.muestra} publicaciones en {d.aprendizaje_ganchos.dias} días)</span>
          {([["mejor", "Mejor gancho", C.verde], ["peor", "El que menos trae", C.rojo]] as const).map(([k, n, color]) => {
            const t = d.aprendizaje_ganchos[k]
            return (
              <div key={k} style={{ marginTop: 4 }}>
                <span style={{ color, fontWeight: 600 }}>{n}:</span> {GANCHOS[t.clave] || t.clave} · {t.videos} {t.videos === 1 ? "publicación" : "publicaciones"} · {t.cotizaciones} cotizaciones · {t.registros} registros · {t.visitas} visitas
              </div>
            )
          })}
          <div style={{ color: C.tenue, marginTop: 4 }}>Cada gancho se compara contra lo normal de su red, y cambia de red cada día. Los videos siguientes usan los mejores y siempre prueban al menos uno distinto.</div>
        </div>
      )}
      {d.aprendizaje_curiosidad && d.modo_curiosidad !== false && (
        <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: C.suave, fontSize: 12 }}>
          <b>🔥 Curiosidad y problemas: cuál trae más</b>
          {d.aprendizaje_curiosidad.resumen
            ? d.aprendizaje_curiosidad.resumen.estilos.map((t: any, k: number) => (
              <div key={t.clave} style={{ marginTop: 4 }}>{k + 1}. <b>{GANCHOS[t.clave] || t.clave}</b> · {t.videos} {t.videos === 1 ? "publicación" : "publicaciones"} · vistas (Instagram y YouTube): {t.vistas == null ? "sin datos" : t.vistas} · {t.cotizaciones} cotizaciones · {t.visitas} visitas</div>
            ))
            : <div style={{ color: C.tenue, marginTop: 4 }}>{d.aprendizaje_curiosidad.muestra < d.aprendizaje_curiosidad.minimo ? `Todavía no hay datos suficientes: van ${d.aprendizaje_curiosidad.muestra} de ${d.aprendizaje_curiosidad.minimo} publicaciones medidas. Mientras, los ganchos se turnan.` : "Aún no hay diferencia clara entre los ganchos. Se siguen turnando."}</div>}
        </div>
      )}
      {d.datos && <EstudioDatos datos={d.datos} api={api} alCambiar={cargar} avisar={setNota} />}
      {nota && <div style={{ fontSize: 12, fontWeight: 600, color: nota.ok ? C.verde : C.rojo, marginTop: 6 }}>{nota.t}</div>}
      {vista && (
        <div style={{ marginTop: 8, fontSize: 12, color: C.tenue }}>
          <div>Vista previa de «{vista.nombre}» ({Math.round(vista.segundos)} s, sin voz). <button type="button" style={{ ...boton("normal"), padding: "2px 8px", fontSize: 12 }} onClick={() => setVista(null)}>Cerrar</button></div>
          <video src={vista.url} controls playsInline style={{ width: 200, borderRadius: 8, marginTop: 4, background: "#000" }} />
        </div>
      )}
    </section>
  )
}

/** Agentes de datos del Estudio: tendencias (1), referencias del dueño y retención (7). */
export function EstudioDatos({ datos, api, alCambiar, avisar }: { datos: any; api: (c?: unknown) => Promise<any>; alCambiar: () => void; avisar: (n: { ok: boolean; t: string }) => void }) {
  const [url, setUrl] = useState("")
  const [ocupado, setOcupado] = useState(false)
  const g = datos.google || {}
  const correr = async (cuerpo: any, ok: (x: any) => string) => {
    setOcupado(true)
    try { const x = await api(cuerpo); if (cuerpo.accion === "google" && x.url) { window.open(x.url, "_blank", "noopener"); avisar({ ok: true, t: "Se abrió Google: entra con la cuenta del canal de YouTube y acepta. Luego aprieta Actualizar." }) } else avisar({ ok: true, t: ok(x) }); alCambiar() } catch (e) { avisar({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
  }
  return (
    <div style={{ borderTop: `1px solid ${C.borde}`, marginTop: 10, paddingTop: 8, fontSize: 13 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <b>📊 Datos (tendencias y retención)</b>
        <span style={{ color: g.conectado ? C.verde : C.tenue, fontWeight: 600 }}>{!g.configurado ? "Faltan GOOGLE_CLIENT_ID y GOOGLE_CLIENT_SECRET en el servidor" : g.conectado ? `YouTube conectado${g.canal ? ` (${g.canal})` : ""}` : "YouTube sin conectar"}</span>
        <span style={{ flex: 1 }} />
        {g.configurado && <button type="button" style={boton(g.conectado ? "normal" : "primario")} disabled={ocupado} onClick={() => void correr({ accion: "google" }, () => "")}>{g.conectado ? "Volver a conectar" : "Conectar Google (YouTube)"}</button>}
        {g.conectado && <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => void correr({ accion: "tendencias" }, (x) => `✓ Revisé ${x.revisados} videos; ${x.alarmas.length} alarmas (${datos.umbral}× la media).`)}>Revisar tendencias</button>}
        {g.conectado && <button type="button" style={boton("normal")} disabled={ocupado} onClick={() => void correr({ accion: "retencion" }, (x) => x.notas.length ? `✓ ${x.notas.length} notas para el guionista.` : "Todavía no hay videos del Estudio con 2 días publicados en YouTube.")}>Revisar retención</button>}
      </div>
      {!g.configurado && <div style={{ color: C.tenue, fontSize: 12, marginTop: 4 }}>URI de redireccionamiento para Google Cloud: {g.redirect}</div>}
      {datos.tendencias?.length > 0 && (
        <div style={{ marginTop: 6 }}>
          <div style={{ fontSize: 12, color: C.tenue }}>Lo que más está pegando (vistas contra la media de su canal):</div>
          {datos.tendencias.map((t: any) => (
            <div key={t.url} style={{ fontSize: 12 }}>
              {t.alarma ? "🚨" : "•"} <a href={t.url} target="_blank" rel="noreferrer">{t.titulo}</a> <span style={{ color: C.tenue }}>· {t.canal} · {Number(t.vistas).toLocaleString("es-MX")} vistas · <b>{t.veces}×</b></span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 8, flexWrap: "wrap" }}>
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Pega la liga de un video que te guste (TikTok, Instagram o YouTube)" style={{ flex: 1, minWidth: 260, padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6, fontSize: 12 }} />
        <button type="button" style={boton("normal")} disabled={ocupado || !url.trim()} onClick={() => void correr({ accion: "referencia", url }, (x) => { setUrl(""); return `✓ Referencia guardada: ${x.titulo}` })}>Agregar referencia</button>
      </div>
      {datos.referencias?.length > 0 && <div style={{ fontSize: 12, color: C.tenue, marginTop: 4 }}>Referencias: {datos.referencias.map((r: any) => r.titulo).join(" · ")}</div>}
      {datos.notas?.length > 0 && (
        <div style={{ marginTop: 6, fontSize: 12 }}>
          <div style={{ color: C.tenue }}>Notas para el guionista:</div>
          {datos.notas.map((n: any, i: number) => <div key={i}>📉 {n.nota}</div>)}
        </div>
      )}
    </div>
  )
}

/** Buen Fin: fechas, descuento y cupón los pone el dueño; sin eso no se publica nada. */
export function BuenFin() {
  const [d, setD] = useState<any>(null)
  const [f, setF] = useState<any>(null)
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const api = async (cuerpo?: unknown) => {
    const r = await fetch("/admin/hetna-fabrica/buen-fin", { credentials: "include", ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }) })
    const x = await r.json().catch(() => ({}))
    if (r.status === 401) throw new Error(MSG_SESION)
    if (!r.ok) throw new Error(x?.message || `Error ${r.status}`)
    return x
  }
  const tomar = (x: any) => { setD(x); setF({ activo: x.activo, desde: x.desde, hasta: x.hasta, descuento: x.descuento, cupon: x.cupon, etiquetas: (x.etiquetas || []).join(", ") }) }
  useEffect(() => { api().then(tomar).catch((e) => setNota({ ok: false, t: (e as Error).message })) }, [])
  if (!f) return null
  const campo = { padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6, fontSize: 13 }
  const guardar = async () => {
    setOcupado(true)
    try { tomar(await api({ ...f, etiquetas: String(f.etiquetas).split(",").map((x: string) => x.trim()).filter(Boolean) })); setNota({ ok: true, t: "✓ Guardado" }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
  }
  return (
    <section style={caja}>
      <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>🛍️ Buen Fin</h3>
      <p style={{ margin: "0 0 10px", color: C.tenue, fontSize: 13 }}>
        Pon las fechas y el descuento <b>tal como lo vas a dar</b>. 5 días antes sale un aviso cada 2 días y durante el Buen Fin una imagen y un video diarios con los productos que tengan la etiqueta. Nada sale después del último día. Sin estos datos no se publica nada.
      </p>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
        <label style={{ display: "flex", gap: 4, alignItems: "center" }}><input type="checkbox" checked={!!f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} /> Activo</label>
        <span>Del</span><input type="date" value={f.desde} onChange={(e) => setF({ ...f, desde: e.target.value })} style={campo} />
        <span>al</span><input type="date" value={f.hasta} onChange={(e) => setF({ ...f, hasta: e.target.value })} style={campo} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <input value={f.descuento} onChange={(e) => setF({ ...f, descuento: e.target.value })} placeholder="Descuento (ej. 10% en productos seleccionados)" style={{ ...campo, flex: 2, minWidth: 240 }} />
        <input value={f.cupon} onChange={(e) => setF({ ...f, cupon: e.target.value })} placeholder="Cupón (opcional, debe existir en Promociones)" style={{ ...campo, flex: 1, minWidth: 180 }} />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13, marginTop: 6 }}>
        <span style={{ color: C.tenue }}>Etiqueta de los productos con descuento:</span>
        <input value={f.etiquetas} onChange={(e) => setF({ ...f, etiquetas: e.target.value })} style={{ ...campo, flex: 1, minWidth: 160 }} />
        <button type="button" style={boton("primario")} disabled={ocupado} onClick={() => void guardar()}>Guardar</button>
        <button type="button" style={boton("normal")} disabled={ocupado || !d?.etapa || !d?.productos?.length} onClick={async () => {
          setOcupado(true)
          try { const x = await api({ hacer: true }); setNota({ ok: true, t: `✓ Haciendo la imagen y el video con: ${x.productos.join(", ")}. En unos minutos aparecen en Pendientes.` }) } catch (e) { setNota({ ok: false, t: `✗ ${(e as Error).message}` }) } finally { setOcupado(false) }
        }}>🎬 Hacer ahora</button>
      </div>
      <div style={{ fontSize: 12, marginTop: 6, color: C.tenue }}>
        {d.etapa === "durante" ? "🟢 En curso" : d.etapa === "antes" ? "🟡 En días de aviso" : "⚪ Fuera de fechas"}
        {" · "}
        <span style={{ color: d.productos.length ? C.verde : C.rojo, fontWeight: 600 }}>{d.productos.length ? `${d.productos.length}${d.productos.length >= 6 ? "+" : ""} productos con la etiqueta` : "Ningún producto con la etiqueta"}</span>
        {d.cupon && <> · Cupón {d.cupon}: <span style={{ color: d.cupon_ok === false ? C.rojo : C.verde, fontWeight: 600 }}>{d.cupon_ok === false ? "no existe o no está activo" : d.cupon_ok ? "activo" : "sin revisar"}</span></>}
      </div>
      {nota && <div style={{ fontSize: 12, fontWeight: 600, color: nota.ok ? C.verde : C.rojo, marginTop: 4 }}>{nota.t}</div>}
    </section>
  )
}

export function FechasEspeciales() {
  const [fechas, setFechas] = useState<FechaE[] | null>(null)
  const [edit, setEdit] = useState<Record<string, string>>({})
  const [nota, setNota] = useState<Record<string, { ok: boolean; t: string }>>({})
  const [haciendo, setHaciendo] = useState<string | null>(null)
  const api = async (cuerpo?: unknown) => {
    const r = await fetch("/admin/hetna-fabrica/temporadas", { credentials: "include", ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }) })
    const d = await r.json().catch(() => ({}))
    if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
    return d
  }
  const [invit, setInvit] = useState<Record<string, any>>({})
  const cargar = async () => { const d = await api().catch(() => ({ fechas: [] })); setFechas(d.fechas || []); setInvit(d.invitaciones || {}) }
  useEffect(() => { void cargar() }, [])
  const avisar = (clave: string, ok: boolean, t: string) => setNota((n) => ({ ...n, [clave]: { ok, t } }))
  return (
    <section style={caja}>
      <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>📅 Fechas especiales: videos de productos</h3>
      <p style={{ margin: "0 0 10px", color: C.tenue, fontSize: 13 }}>
        En la temporada de cada fecha se hacen solos (de madrugada) una imagen y un video con hasta 3 productos que tengan su <b>etiqueta</b> o <b>categoría</b>, con el fondo de la fecha.
        Diario la última semana; antes, cada 3 días. Nada sale después del día de la fecha. Si ningún producto tiene la etiqueta, no se hace video: ponle la etiqueta al producto en Productos.
      </p>
      {!fechas && <p style={{ fontSize: 13, color: C.tenue }}>Cargando…</p>}
      {(fechas || []).map((f) => (
        <div key={f.clave} style={{ borderTop: `1px solid ${C.borde}`, padding: "10px 0", display: "grid", gap: 6, opacity: f.activa ? 1 : 0.55 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <b style={{ flex: 1, minWidth: 180 }}>{f.nombre}</b>
            <span style={{ fontSize: 12, color: C.tenue }}>{f.fecha} · {f.faltan === 0 ? "hoy" : `faltan ${f.faltan} días`}</span>
            {f.en_temporada && <span style={{ fontSize: 11, fontWeight: 700, color: "#fff", background: C.verde, borderRadius: 999, padding: "2px 8px" }}>En temporada</span>}
            <span style={{ fontSize: 12, fontWeight: 700, color: f.productos.length ? C.verde : C.rojo }}>{f.productos.length ? `${f.productos.length}${f.productos.length >= 6 ? "+" : ""} productos` : "Sin productos"}</span>
            <label style={{ fontSize: 12, display: "flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={f.activa} onChange={async (e) => { try { const d = await api({ clave: f.clave, activa: e.target.checked }); setFechas(d.fechas) } catch (er) { avisar(f.clave, false, (er as Error).message) } }} /> Activa
            </label>
            <button type="button" disabled={haciendo === f.clave || !f.productos.length} style={{ ...boton("normal"), opacity: haciendo === f.clave || !f.productos.length ? 0.6 : 1 }}
              onClick={async () => {
                setHaciendo(f.clave)
                try { const d = await api({ clave: f.clave, hacer: true }); avisar(f.clave, true, `✓ Haciendo la imagen y el video con: ${d.productos.join(", ")}. En unos minutos aparecen en Pendientes.`) } catch (er) { avisar(f.clave, false, `✗ ${(er as Error).message}`) } finally { setHaciendo(null) }
              }}>{haciendo === f.clave ? "Haciendo…" : "🎬 Hacer video ahora"}</button>
            {f.faltan <= 45 && (() => {
              const k = `${f.clave}-${f.fecha.slice(0, 4)}`
              const v = invit[k]
              return (
                <button type="button" disabled={haciendo === f.clave || v?.activo} title="Correo y aviso a tus talleres para que publiquen productos de esta fecha (una vez por taller)" style={{ ...boton("normal"), opacity: v?.activo ? 0.6 : 1 }}
                  onClick={async () => {
                    setHaciendo(f.clave)
                    try { const d = await api({ clave: f.clave, invitar: true }); avisar(f.clave, true, d.hoy ? `✓ Invitando a ${d.hoy} talleres hoy a publicar productos de ${f.nombre}. Lo que publiquen con «${f.nombre}» en el nombre se etiqueta solo.` : "Ya se invitó a todos los talleres para esta fecha."); void cargar() } catch (er) { avisar(f.clave, false, `✗ ${(er as Error).message}`) } finally { setHaciendo(null) }
                  }}>{v?.activo ? `📨 Invitando (${v.invitados})` : v?.terminada ? `📨 Invitados (${v.invitados})` : "📨 Invitar a talleres"}</button>
              )
            })()}
          </div>
          <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap", fontSize: 12 }}>
            <span style={{ color: C.tenue }}>Etiquetas o categorías:</span>
            <input value={edit[f.clave] ?? f.etiquetas.join(", ")} onChange={(e) => setEdit({ ...edit, [f.clave]: e.target.value })} style={{ flex: 1, minWidth: 220, padding: "4px 8px", border: `1px solid ${C.borde}`, borderRadius: 6, fontSize: 12 }} />
            {edit[f.clave] !== undefined && (
              <button type="button" style={boton("primario")} onClick={async () => {
                try { const d = await api({ clave: f.clave, etiquetas: edit[f.clave].split(",").map((x) => x.trim()).filter(Boolean) }); setFechas(d.fechas); setEdit(({ [f.clave]: _, ...r }) => r); avisar(f.clave, true, "✓ Guardado") } catch (er) { avisar(f.clave, false, `✗ ${(er as Error).message}`) }
              }}>Guardar</button>
            )}
          </div>
          {f.productos.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {f.productos.map((p) => (
                <span key={p.id} title={p.titulo} style={{ display: "flex", gap: 4, alignItems: "center", fontSize: 11, border: `1px solid ${C.borde}`, borderRadius: 6, padding: "2px 6px", maxWidth: 220 }}>
                  {p.foto && <img src={p.foto} alt="" style={{ width: 22, height: 22, objectFit: "cover", borderRadius: 4 }} />}
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.titulo}</span>
                </span>
              ))}
            </div>
          )}
          {nota[f.clave] && <div style={{ fontSize: 12, fontWeight: 600, color: nota[f.clave].ok ? C.verde : C.rojo }}>{nota[f.clave].t}</div>}
        </div>
      ))}
    </section>
  )
}

export function Fabrica({ alCambiar, irA }: { alCambiar: () => void; irA: (v: string) => void }) {
  const [d, setD] = useState<{ trabajos: Trabajo[]; fondos: FondoB[]; musica: MusicaB[]; temas: string[]; ffmpeg: boolean; runpod?: { configurado: boolean; ok?: boolean; workers?: any } } | null>(null)
  const [f, setF] = useState({ guion: "", tema: "", mercado: "mx", publico: "clientes", tema_visual: "", voz: "hombre", ia_escenas: true })
  const [subiendo, setSubiendo] = useState<number | null>(null)
  const [nota, setNota] = useState("")
  const [verBib, setVerBib] = useState(false)
  const [fondo, setFondo] = useState({ tema: "laser", fuente: "", licencia: "" })
  const [mus, setMus] = useState({ titulo: "", estilo: "", licencia: "" })
  const cargar = useCallback(async () => {
    try {
      setD(await apiFab())
    } catch (e) {
      setNota((e as Error).message)
    }
  }, [])
  useEffect(() => {
    void cargar()
  }, [cargar])
  // Mientras algo se produce, se actualiza solo
  useEffect(() => {
    if (!d?.trabajos.some((t) => ["pendiente", "produciendo"].includes(t.estado))) return
    const t = setInterval(() => void cargar(), 8000)
    return () => clearInterval(t)
  }, [d, cargar])
  const crear = async () => {
    setNota("")
    try {
      await apiFab({ accion: "crear", ...f, tema_visual: f.tema_visual || undefined })
      setNota("Listo: la Fábrica está escribiendo y produciendo tu paquete. Tarda unos minutos; aquí abajo verás el avance.")
      setF({ ...f, guion: "", tema: "" })
      void cargar()
    } catch (e) {
      setNota((e as Error).message)
    }
  }
  const palabras = f.guion.trim() ? f.guion.trim().split(/\s+/).length : 0
  const subirArchivo = async (archivo: File) => subirImagen(archivo)
  return (
    <div>
      {!d?.ffmpeg && d && <p style={{ ...caja, color: C.rojo, fontSize: 13 }}>Falta FFmpeg en el servidor: los cortos de video no se pueden producir. En el VPS corre: apt-get install -y ffmpeg</p>}
      {d && (
        <p style={{ fontSize: 12, color: d.runpod?.configurado ? (d.runpod.ok ? C.verde : "#8A5A00") : C.tenue, margin: "0 0 10px" }}>
          {d.runpod?.configurado
            ? d.runpod.ok ? "✓ RunPod conectado: voz, imágenes con IA, video largo y tus videos están activos (la GPU se prende sólo cuando hay trabajo)." : "RunPod configurado pero no respondió; revisa el endpoint."
            : "RunPod sin configurar: la Fábrica funciona sin voz, sin imágenes con IA y sin video largo. Ver infra/fabrica-ia/README.md."}
        </p>
      )}
      <section style={caja}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Del guion a todas las redes</h3>
        <p style={{ color: C.tenue, fontSize: 13, margin: "0 0 8px" }}>
          Pega tu guion (o escribe sólo el tema) y la Fábrica hace: 5 cortos verticales con música, un carrusel, la publicación de cada red con su tarjeta, el título, descripción, capítulos, guion y miniatura del video largo de YouTube, y un artículo para Aprendizaje CNC. Todo queda como borrador en la semana para que lo revises.
        </p>
        <div style={{ display: "grid", gap: 8 }}>
          <textarea style={{ ...campo, minHeight: 160 }} placeholder="Guion: lo que quieres explicar o contar. Ej. 5 errores al pedir corte láser y cómo evitarlos…" value={f.guion} onChange={(e) => setF({ ...f, guion: e.target.value })} />
          <span style={{ fontSize: 12, color: C.tenue }}>
            {palabras} palabras{palabras ? ` · el video largo duraría unos ${Math.max(1, Math.round(palabras / 145))} min` : ""} (un video de 8 min necesita unas 1,150 palabras)
          </span>
          <input style={campo} placeholder="…o sólo el tema (si no tienes guion)" value={f.tema} onChange={(e) => setF({ ...f, tema: e.target.value })} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", fontSize: 13 }}>
            <label>Público{" "}
              <select style={{ ...campo, width: "auto", padding: 5 }} value={f.publico} onChange={(e) => setF({ ...f, publico: e.target.value })}>
                <option value="clientes">Clientes y makers</option>
                <option value="empresas">Empresas</option>
                <option value="talleres">Talleres</option>
                <option value="proveedores">Proveedores</option>
              </select>
            </label>
            <label>Mercado{" "}
              <select style={{ ...campo, width: "auto", padding: 5 }} value={f.mercado} onChange={(e) => setF({ ...f, mercado: e.target.value })}>
                <option value="mx">México</option><option value="us">Estados Unidos</option><option value="co">Colombia</option><option value="cl">Chile</option><option value="pe">Perú</option><option value="ar">Argentina</option><option value="br">Brasil</option><option value="us_es">Hispanos en EE. UU.</option><option value="es">España</option>
              </select>
            </label>
            <label>Fondo{" "}
              <select style={{ ...campo, width: "auto", padding: 5 }} value={f.tema_visual} onChange={(e) => setF({ ...f, tema_visual: e.target.value })}>
                <option value="">Que lo elija la IA</option>
                {(d?.temas || []).map((t) => <option key={t} value={t}>{NOMBRE_TEMA[t] || t}</option>)}
              </select>
            </label>
            <label>Voz{" "}
              <select style={{ ...campo, width: "auto", padding: 5 }} value={f.voz} onChange={(e) => setF({ ...f, voz: e.target.value })}>
                <option value="hombre">Hombre</option><option value="mujer">Mujer</option><option value="ninguna">Sin voz</option>
              </select>
            </label>
            <label style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={f.ia_escenas} onChange={(e) => setF({ ...f, ia_escenas: e.target.checked })} /> Imágenes con IA en el video largo
            </label>
            <button type="button" style={boton("primario")} disabled={!f.guion.trim() && !f.tema.trim()} onClick={() => void crear()}>Producir paquete</button>
          </div>
          {nota && <p style={{ fontSize: 13, margin: 0 }}>{nota}</p>}
        </div>
      </section>

      <section style={caja}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>🎥 Sube tu video grabado</h3>
        <p style={{ color: C.tenue, fontSize: 13, margin: "0 0 8px" }}>
          Hasta 95 MB (MP4, MOV o WebM). La IA lo transcribe, te devuelve el video completo con subtítulos y saca los 5 mejores momentos como cortos verticales con gancho y subtítulos, cada uno con su texto por red. Usa el público, mercado y voz de arriba.
        </p>
        <label style={{ ...boton("normal"), fontWeight: 600, display: "inline-block" }}>
          {subiendo !== null ? `Subiendo… ${subiendo}%` : "+ Elegir video"}
          <input
            type="file"
            accept="video/mp4,video/quicktime,video/webm"
            style={{ display: "none" }}
            disabled={subiendo !== null}
            onChange={(e) => {
              const a = e.target.files?.[0]
              if (!a) return
              if (a.size > 95 * 1024 * 1024) return setNota("El video pesa más de 95 MB: recórtalo o bájale la calidad.")
              const fd = new FormData()
              fd.append("archivo", a)
              fd.append("mercado", f.mercado)
              fd.append("publico", f.publico)
              fd.append("voz", f.voz)
              const xhr = new XMLHttpRequest()
              xhr.open("POST", "/admin/hetna-fabrica/video")
              xhr.withCredentials = true
              const h = cabeceras()
              if (h.authorization) xhr.setRequestHeader("authorization", h.authorization)
              xhr.upload.onprogress = (ev) => ev.lengthComputable && setSubiendo(Math.round((ev.loaded / ev.total) * 100))
              xhr.onload = () => {
                setSubiendo(null)
                let j: any = {}
                try { j = JSON.parse(xhr.responseText) } catch {}
                setNota(xhr.status < 300 ? "Video recibido: la Fábrica lo está transcribiendo y cortando. Tarda unos minutos." : j.message || `Error ${xhr.status}`)
                void cargar()
              }
              xhr.onerror = () => { setSubiendo(null); setNota("Se cortó la conexión al subir el video.") }
              setSubiendo(0)
              xhr.send(fd)
            }}
          />
        </label>
      </section>

      <EstudioDiario />
      <FechasEspeciales />
      <BuenFin />

      <section style={caja}>
        <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
          <h3 style={{ margin: 0, fontSize: 15, flex: 1 }}>Paquetes</h3>
          {[["producto", "🛒 Promover un producto"], ["blog", "📚 Promover un artículo"], ["cotizador", "💰 Promover el Cotizador"], ["3d", "🧊 Promover 3D Studio (foto a STL)"], ["cotizador-us", "🇺🇸 Cotizador en inglés"], ["3d-us", "🇺🇸 3D Studio en inglés"], ["herramienta", "🧰 Promover una herramienta"], ["radar", "📡 Radar por estado (para talleres)"], ["talleres", "🏭 Talleres listos (para clientes)"]].map(([tipo, t2]) => (
            <button key={tipo} type="button" style={boton("normal")} onClick={async () => { try { await apiFab({ accion: "promo", tipo: tipo.replace(/-us$/, ""), ...(tipo.endsWith("-us") ? { mercado: "us" } : {}) }); setNota("Haciendo la imagen y el video. En 1 a 10 minutos aparecen en Pendientes (filtra por \"Con video\"). Si no aparece nada, todavía no hay datos suficientes (mínimo 3 solicitudes o talleres) o ya se promovió hace poco."); } catch (e) { setNota((e as Error).message) } }}>{t2}</button>
          ))}
          <button type="button" style={boton("normal")} onClick={async () => { try { const x = await apiFab<any>({ accion: "semanales" }); setNota(x.creadas?.length ? `Creadas: ${x.creadas.join(", ")}.` : "No hubo piezas semanales nuevas (faltan evaluaciones, reseñas o cotizaciones suficientes)."); alCambiar() } catch (e) { setNota((e as Error).message) } }}>Generar piezas semanales ahora</button>
          <button type="button" style={boton("normal")} onClick={() => setVerBib(!verBib)}>{verBib ? "Cerrar biblioteca" : "🎵 Biblioteca de fondos y música"}</button>
        </div>
        {(d?.trabajos || []).length === 0 && <p style={{ color: C.tenue, fontSize: 13 }}>Todavía no hay paquetes.</p>}
        {(d?.trabajos || []).map((t) => {
          const [txt, col] = ESTADO_TRABAJO[t.estado] || [t.estado, C.tenue]
          const pz = t.piezas || {}
          return (
            <div key={t.id} style={{ borderTop: `1px solid ${C.borde}`, padding: "10px 0", display: "grid", gap: 6 }}>
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <b style={{ color: col, fontSize: 12 }}>{txt}</b>
                <b style={{ flex: 1 }}>{t.titulo || t.entrada?.tema || (t.entrada?.guion || "").slice(0, 80)}</b>
                <span style={{ fontSize: 12, color: C.tenue }}>{fecha(t.created_at)}</span>
                {t.estado === "listo" && <button type="button" style={{ ...boton("normal"), padding: "3px 10px" }} onClick={() => irA("pendientes")}>Revisar borradores →</button>}
                {["error", "listo"].includes(t.estado) && <button type="button" style={{ ...boton("normal"), padding: "3px 10px" }} onClick={async () => { await apiFab({ accion: "reintentar", id: t.id }); void cargar() }}>{t.estado === "error" ? "Reintentar" : "Producir de nuevo"}</button>}
              </div>
              {t.error && <span style={{ color: C.rojo, fontSize: 12 }}>{t.error}</span>}
              {pz.aviso && <span style={{ color: "#8A5A00", fontSize: 12 }}>{pz.aviso}</span>}
              {(pz.cortos?.length || pz.carrusel?.length) ? (
                <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
                  {(pz.cortos || []).map((c: any) => <video key={c.url} src={c.url} controls preload="metadata" style={{ height: 180, borderRadius: 6, background: "#000" }} />)}
                  {(pz.carrusel || []).map((u: string) => <img key={u} src={u} alt="" style={{ height: 180, borderRadius: 6 }} />)}
                  {pz.miniatura && <img src={pz.miniatura} alt="" style={{ height: 120, borderRadius: 6, alignSelf: "center" }} />}
                </div>
              ) : null}
              {pz.articulo && <span style={{ fontSize: 12, color: C.tenue }}>Artículo guardado como borrador en Aprendizaje CNC.</span>}
              {(pz.aviso_voz || pz.aviso_largo) && <span style={{ color: "#8A5A00", fontSize: 12 }}>{[pz.aviso_voz, pz.aviso_largo].filter(Boolean).join(" ")}</span>}
              {(pz.largo?.clave || pz.completo) && (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {[pz.largo?.clave && ["Descargar video largo", pz.largo.clave], pz.completo && ["Descargar tu video con subtítulos", pz.completo]].filter(Boolean).map(([t2, clave]: any) => (
                    <button key={clave} type="button" style={{ ...boton("normal"), padding: "3px 10px" }} onClick={async () => { try { const x = await apiFab<any>({ accion: "descargar", clave }); window.open(x.url, "_blank") } catch (er) { setNota((er as Error).message) } }}>
                      ⬇ {t2}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </section>

      {verBib && d && (
        <section style={caja}>
          <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>Fondos por tema</h3>
          <p style={{ color: C.tenue, fontSize: 12, margin: "0 0 8px" }}>
            Fotos reales (tuyas, de talleres con permiso, o de bancos gratuitos con licencia comercial como Pexels o Pixabay) o imágenes de IA. Si un tema no tiene fotos, se usa una escena dibujada. Anota de dónde salió y su licencia.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <select style={{ ...campo, width: "auto", padding: 5 }} value={fondo.tema} onChange={(e) => setFondo({ ...fondo, tema: e.target.value })}>
              {d.temas.map((t) => <option key={t} value={t}>{NOMBRE_TEMA[t] || t}</option>)}
            </select>
            <input style={{ ...campo, width: 180, padding: 5 }} placeholder="Fuente (ej. Pexels, taller X)" value={fondo.fuente} onChange={(e) => setFondo({ ...fondo, fuente: e.target.value })} />
            <input style={{ ...campo, width: 220, padding: 5 }} placeholder="Liga de la licencia (opcional)" value={fondo.licencia} onChange={(e) => setFondo({ ...fondo, licencia: e.target.value })} />
            {d.runpod?.configurado && (
              <button type="button" style={boton("normal")} onClick={async () => { try { await apiFab({ accion: "fondos_ia", tema: fondo.tema, cantidad: 4 }); setNota(`Generando 4 fondos de "${NOMBRE_TEMA[fondo.tema] || fondo.tema}" con IA. Aparecen aquí en unos minutos (recarga la pestaña).`) } catch (er) { setNota((er as Error).message) } }}>
                ✨ Generar 4 con IA
              </button>
            )}
            <label style={{ ...boton("normal"), fontWeight: 600 }}>
              + Subir foto
              <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: "none" }} onChange={async (e) => { const a = e.target.files?.[0]; if (!a) return; try { const url = await subirArchivo(a); await apiFab({ accion: "fondo", ...fondo, url }); void cargar() } catch (er) { setNota((er as Error).message) } }} />
            </label>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
            {d.fondos.map((x) => (
              <div key={x.id} style={{ position: "relative" }}>
                <img src={x.url} alt="" title={`${NOMBRE_TEMA[x.tema] || x.tema}${x.fuente ? ` · ${x.fuente}` : ""}`} style={{ width: 110, height: 80, objectFit: "cover", borderRadius: 6 }} />
                <span style={{ position: "absolute", left: 4, bottom: 4, background: "rgba(0,0,0,.6)", color: "#fff", fontSize: 10, padding: "1px 5px", borderRadius: 4 }}>{NOMBRE_TEMA[x.tema] || x.tema}</span>
                <button type="button" title="Quitar" onClick={async () => { await apiFab({ accion: "borrar_fondo", id: x.id }); void cargar() }} style={{ position: "absolute", top: 2, right: 2, border: 0, borderRadius: 99, cursor: "pointer", fontSize: 11 }}>✕</button>
              </div>
            ))}
          </div>

          <h3 style={{ margin: "16px 0 4px", fontSize: 15 }}>Música</h3>
          <p style={{ color: C.tenue, fontSize: 12, margin: "0 0 8px" }}>
            Sólo pistas con licencia para uso comercial en redes (por ejemplo, Pixabay Music). Pon la liga de la licencia: es tu comprobante si alguien reclama.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <input style={{ ...campo, width: 180, padding: 5 }} placeholder="Título de la pista" value={mus.titulo} onChange={(e) => setMus({ ...mus, titulo: e.target.value })} />
            <input style={{ ...campo, width: 140, padding: 5 }} placeholder="Estilo (ej. energética)" value={mus.estilo} onChange={(e) => setMus({ ...mus, estilo: e.target.value })} />
            <input style={{ ...campo, width: 240, padding: 5 }} placeholder="Liga de la licencia" value={mus.licencia} onChange={(e) => setMus({ ...mus, licencia: e.target.value })} />
            <label style={{ ...boton("normal"), fontWeight: 600 }}>
              + Subir audio (MP3)
              <input type="file" accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/aac,audio/mp4" style={{ display: "none" }} onChange={async (e) => { const a = e.target.files?.[0]; if (!a) return; try { const url = await subirArchivo(a); await apiFab({ accion: "musica", ...mus, url }); setMus({ titulo: "", estilo: "", licencia: "" }); void cargar() } catch (er) { setNota((er as Error).message) } }} />
            </label>
          </div>
          <div style={{ display: "grid", gap: 4, marginTop: 8 }}>
            {d.musica.map((m) => (
              <div key={m.id} style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 13, flexWrap: "wrap" }}>
                <b>{m.titulo}</b>
                <span style={{ color: C.tenue }}>{m.estilo}</span>
                <audio src={m.url} controls preload="none" style={{ height: 30 }} />
                {m.licencia && <a href={m.licencia} target="_blank" rel="noreferrer" style={{ color: C.naranja, fontSize: 12 }}>licencia ↗</a>}
                <button type="button" style={{ ...boton("normal"), padding: "2px 8px", fontSize: 12 }} onClick={async () => { await apiFab({ accion: "borrar_musica", id: m.id }); void cargar() }}>Quitar</button>
              </div>
            ))}
            {d.musica.length === 0 && <span style={{ color: C.tenue, fontSize: 12 }}>Sin música todavía: los cortos saldrán sin música hasta que subas pistas.</span>}
          </div>
        </section>
      )}
    </div>
  )
}

export async function apiCamp<T>(cuerpo?: unknown): Promise<T> {
  const r = await fetch("/admin/hetna-campanas", {
    credentials: "include",
    ...(cuerpo === undefined ? { headers: cabeceras() } : { method: "POST", headers: { ...cabeceras(), "content-type": "application/json" }, body: JSON.stringify(cuerpo) }),
  })
  const d = (await r.json().catch(() => ({}))) as any
  if (!r.ok) throw new Error(d?.message || `Error ${r.status}`)
  return d as T
}

/** Motor de campañas de anuncios: Google, Meta y TikTok. */
export function CampanasAds() {
  const [d, setD] = useState<any>(null)
  const [f, setF] = useState<any>({ que: "cotizador", objetivo: "registros", zona: "Todo México", diario: 100, dias: 7, plataformas: ["meta", "google", "tiktok"] })
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [abierta, setAbierta] = useState<string | null>(null)
  const cargar = useCallback(async () => setD(await apiCamp<any>().catch((e) => ({ error: (e as Error).message }))), [])
  useEffect(() => { void cargar() }, [cargar])
  // Mientras haya una generándose, se actualiza cada 10 s
  useEffect(() => {
    if (!d?.campanas?.some((c: any) => c.estado === "generando")) return
    const t = setTimeout(() => void cargar(), 10_000)
    return () => clearTimeout(t)
  }, [d, cargar])
  if (!d) return <p>Cargando…</p>
  if (d.error) return <p style={{ color: C.rojo }}>{d.error}</p>
  const op = d.opciones
  const pesos = (n: number) => "$" + Math.round(Number(n) || 0).toLocaleString("es-MX")
  const NOMBRE_PLAT: Record<string, string> = { meta: "Meta (Facebook e Instagram)", google: "Google Ads (búsqueda)", tiktok: "TikTok Ads" }
  const hacer = async (cuerpo: any, msj: string, clave: string) => {
    setOcupado(clave)
    try {
      const r = await apiCamp<any>(cuerpo)
      if (cuerpo.accion === "csv_google") {
        const url = URL.createObjectURL(new Blob(["﻿" + r.csv], { type: "text/csv;charset=utf-8" }))
        const a = document.createElement("a")
        a.href = url
        a.download = r.nombre
        a.click()
        URL.revokeObjectURL(url)
      }
      if (cuerpo.accion === "meta" && r.administrador) window.open(r.administrador, "_blank", "noopener")
      setNota({ ok: true, t: msj })
      void cargar()
    } catch (e) {
      setNota({ ok: false, t: `✗ ${(e as Error).message}` })
    } finally {
      setOcupado(null)
    }
  }
  const copiar = (t: string) => { void navigator.clipboard?.writeText(t); setNota({ ok: true, t: "✓ Copiado" }) }
  const campo: CSSProperties = { padding: "6px 8px", border: `1px solid ${C.borde}`, borderRadius: 6, fontSize: 13 }
  return (
    <div>
      <section style={caja}>
        <h3 style={{ margin: "0 0 4px", fontSize: 15 }}>🚀 Campañas Ads: el motor arma tu campaña completa</h3>
        <p style={{ margin: "0 0 10px", color: C.tenue, fontSize: 13 }}>
          Escoge qué vender y el motor arma públicos, palabras clave, 3 versiones de textos e imágenes con el estilo de HETNA, con los datos reales de tu sistema.
          Meta se crea en tu cuenta <b>en pausa</b> (tú la activas); Google sale como archivo para Google Ads Editor y TikTok listo para copiar en TikTok Ads Manager. No se gasta nada hasta que tú lo actives.
        </p>
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", fontSize: 13 }}>
          <label>Qué vender<br /><select style={{ ...campo, width: "100%" }} value={f.que} onChange={(e) => setF({ ...f, que: e.target.value })}>{Object.entries(op.que).map(([k, v]: any) => <option key={k} value={k}>{v.nombre}</option>)}</select></label>
          <label>Objetivo<br /><select style={{ ...campo, width: "100%" }} value={f.objetivo} onChange={(e) => setF({ ...f, objetivo: e.target.value })}>{op.objetivos.map((o: string) => <option key={o} value={o}>{{ clics: "Visitas (clics)", registros: "Registros", ventas: "Ventas" }[o] || o}</option>)}</select></label>
          <label>Zona<br /><input style={{ ...campo, width: "100%" }} value={f.zona} onChange={(e) => setF({ ...f, zona: e.target.value })} placeholder="Todo México, Jalisco, CDMX…" /></label>
          <label>Presupuesto por día (MXN)<br /><input type="number" min={20} style={{ ...campo, width: "100%" }} value={f.diario} onChange={(e) => setF({ ...f, diario: Number(e.target.value) })} /></label>
          <label>Días<br /><input type="number" min={3} max={30} style={{ ...campo, width: "100%" }} value={f.dias} onChange={(e) => setF({ ...f, dias: Number(e.target.value) })} /></label>
        </div>
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center", marginTop: 10, fontSize: 13 }}>
          {op.plataformas.map((p: string) => (
            <label key={p} style={{ display: "flex", gap: 4, alignItems: "center" }}>
              <input type="checkbox" checked={f.plataformas.includes(p)} onChange={(e) => setF({ ...f, plataformas: e.target.checked ? [...f.plataformas, p] : f.plataformas.filter((x: string) => x !== p) })} /> {NOMBRE_PLAT[p]}
            </label>
          ))}
          <span style={{ flex: 1 }} />
          <span style={{ color: C.tenue }}>Total máx.: {pesos(f.diario * f.dias)} por plataforma</span>
          <button type="button" style={boton("primario")} disabled={!!ocupado || !f.plataformas.length} onClick={() => void hacer({ accion: "generar", ...f }, "✓ Armando la campaña (1 o 2 minutos). Aparece abajo en cuanto esté.", "generar")}>{ocupado === "generar" ? "Enviando…" : "Generar campaña"}</button>
        </div>
        {nota && <div style={{ fontSize: 12, fontWeight: 600, color: nota.ok ? C.verde : C.rojo, marginTop: 8 }}>{nota.t}</div>}
      </section>

      {(d.campanas || []).map((c: any) => {
        const p = c.plan
        const abiertaEsta = abierta === c.id
        const r = c.resultados || {}
        return (
          <section key={c.id} style={caja}>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <b style={{ fontSize: 12, color: c.estado === "error" ? C.rojo : c.estado === "generando" ? "#8A5A00" : c.estado === "creada_meta" ? C.verde : C.tenue }}>
                {{ generando: "Armando…", lista: "Lista", creada_meta: "Creada en Meta (en pausa)", error: "Error" }[c.estado as string] || c.estado}
              </b>
              <b style={{ flex: 1 }}>{c.nombre}</b>
              <span style={{ color: C.tenue, fontSize: 12 }}>{pesos(c.diario)}/día · {c.dias} días · {c.zona}</span>
              {p && <button type="button" style={boton("normal")} onClick={() => setAbierta(abiertaEsta ? null : c.id)}>{abiertaEsta ? "Cerrar" : "Ver campaña"}</button>}
              {c.estado !== "creada_meta" && <button type="button" style={boton("normal")} disabled={!!ocupado} onClick={() => { if (confirm("¿Borrar esta campaña?")) void hacer({ accion: "borrar", id: c.id }, "Campaña borrada", "b" + c.id) }}>Borrar</button>}
            </div>
            {c.error && <div style={{ color: C.rojo, fontSize: 12, marginTop: 4 }}>{c.error}</div>}
            {Object.keys(r).length > 0 && (
              <div style={{ fontSize: 12, color: C.tenue, marginTop: 4 }}>
                {Object.entries(r).map(([pl, x]: any) => `${NOMBRE_PLAT[pl] || pl}: ${x.clics} clics${x.registro_cliente ? `, ${x.registro_cliente} registros` : ""}${x.prueba_cotizador ? `, ${x.prueba_cotizador} pruebas` : ""}${x.pago_cotizador || x.compra_creditos || x.venta ? `, ${(x.pago_cotizador || 0) + (x.compra_creditos || 0) + (x.venta || 0)} pagos` : ""}`).join(" · ")}
              </div>
            )}
            {abiertaEsta && p && (
              <div style={{ display: "grid", gap: 12, marginTop: 10, fontSize: 13 }}>
                <div><b>Estrategia:</b> {p.resumen}<br /><b>A quién:</b> {p.publico}</div>
                {(c.creativos || []).length > 0 && (
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {c.creativos.map((x: any) => <a key={x.url} href={x.url} target="_blank" rel="noreferrer"><img src={x.url} alt={x.titulo} style={{ height: 160, borderRadius: 8, border: `1px solid ${C.borde}` }} /></a>)}
                  </div>
                )}
                {c.plataformas.includes("meta") && (
                  <div style={{ borderTop: `1px solid ${C.borde}`, paddingTop: 8 }}>
                    <b>Meta</b> · edad {p.meta.edad_min}–{p.meta.edad_max} · intereses: {p.meta.intereses.join(", ") || "—"} · botón {p.meta.cta}
                    {p.meta.textos.map((t: any, i: number) => (
                      <div key={i} style={{ background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginTop: 6 }}>
                        <div style={{ fontSize: 11, color: C.tenue }}>Versión {i + 1}</div>
                        <div>{t.principal}</div><b>{t.titulo}</b> <span style={{ color: C.tenue }}>{t.descripcion}</span>
                      </div>
                    ))}
                    <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      {c.meta?.campana ? (
                        <a href={`https://adsmanager.facebook.com/adsmanager/manage/campaigns?act=${d.cuenta_meta}&selected_campaign_ids=${c.meta.campana}`} target="_blank" rel="noreferrer" style={{ fontWeight: 700 }}>Abrir en el Administrador de anuncios →</a>
                      ) : (
                        <button type="button" style={boton("primario")} disabled={!!ocupado || !d.meta_listo} onClick={() => { if (confirm(`Se crea en tu cuenta de Meta EN PAUSA (no gasta hasta que la actives). Máximo ${pesos(c.diario * c.dias)}. ¿Crear?`)) void hacer({ accion: "meta", id: c.id }, "✓ Creada en Meta en pausa. Revísala y actívala en el Administrador de anuncios.", "m" + c.id) }}>{ocupado === "m" + c.id ? "Creando…" : "Crear en Meta (en pausa)"}</button>
                      )}
                      {!d.meta_listo && <span style={{ color: C.tenue, fontSize: 12 }}>Falta el token o la cuenta en Resultados → Anuncios en Meta.</span>}
                    </div>
                  </div>
                )}
                {c.plataformas.includes("google") && (
                  <div style={{ borderTop: `1px solid ${C.borde}`, paddingTop: 8 }}>
                    <b>Google Ads</b> · {p.google.grupos.length} grupos · negativas: {p.google.negativas.slice(0, 12).join(", ") || "—"}
                    {p.google.grupos.map((g: any, i: number) => (
                      <div key={i} style={{ background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginTop: 6 }}>
                        <b>{g.nombre}</b>
                        <div style={{ fontSize: 12 }}><b>Palabras:</b> {g.palabras.join(" · ")}</div>
                        <div style={{ fontSize: 12 }}><b>Títulos:</b> {g.titulos.join(" | ")}</div>
                        <div style={{ fontSize: 12 }}><b>Descripciones:</b> {g.descripciones.join(" | ")}</div>
                      </div>
                    ))}
                    <button type="button" style={{ ...boton("primario"), marginTop: 6 }} disabled={!!ocupado} onClick={() => void hacer({ accion: "csv_google", id: c.id }, "✓ Archivo descargado. Ábrelo en Google Ads Editor: Cuenta → Importar → Desde archivo. Queda en pausa.", "g" + c.id)}>Descargar para Google Ads Editor</button>
                  </div>
                )}
                {c.plataformas.includes("tiktok") && (
                  <div style={{ borderTop: `1px solid ${C.borde}`, paddingTop: 8 }}>
                    <b>TikTok Ads</b> · edad {p.tiktok.edad_min}–{p.tiktok.edad_max} · intereses: {p.tiktok.intereses.join(", ") || "—"} · botón "{p.tiktok.cta}"
                    {p.tiktok.textos.map((t: string, i: number) => (
                      <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", background: C.fondo, border: `1px solid ${C.borde}`, borderRadius: 8, padding: 8, marginTop: 6 }}>
                        <span style={{ flex: 1 }}>{t}</span>
                        <button type="button" style={boton("normal")} onClick={() => copiar(t)}>Copiar</button>
                      </div>
                    ))}
                    <div style={{ fontSize: 12, color: C.tenue, marginTop: 6 }}>
                      En TikTok Ads Manager: crea la campaña con objetivo de tráfico, usa las imágenes verticales (9:16) de arriba o un video de la Fábrica, pega un texto y pon esta liga: {c.ligas?.tiktok}
                      <button type="button" style={{ ...boton("normal"), marginLeft: 6 }} onClick={() => copiar(c.ligas?.tiktok || "")}>Copiar liga</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
        )
      })}
    </div>
  )
}
