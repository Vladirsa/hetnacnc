// Social Hub > Conversaciones: palabras clave («Comenta GUÍA y te la mando»).
// El dueño define la palabra, a dónde lleva la liga y el mensaje. Sin reglas
// activas no se manda nada.
import { useCallback, useEffect, useState } from "react"
import { C, api, boton, caja, campo } from "./comun"

type Regla = { id?: string; palabra: string; destino: string; mensaje: string; activa: boolean }
type Conteo = { detectados: number | null; enviados: number | null; publicas: number | null; fallos: number | null; pendientes: number | null; ultimo_motivo: string | null; clics: number | null }
type Vista = {
  reglas: Regla[]
  tope_corrida: number
  tope_dia: number
  cta_estudio: boolean | null
  cta_texto: string
  conteos: Record<string, Conteo>
  destinos: { url: string; nombre: string }[]
  mensaje_inicial: string
  cta_inicial: string
  aviso_publico: string
  cta_hoy: string | null
  auto_respuestas: boolean
}

const dato = (n: number | null | undefined) => (n == null ? "sin datos" : String(n))

export function PalabrasClave() {
  const [v, setV] = useState<Vista | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [nota, setNota] = useState<{ ok: boolean; t: string } | null>(null)
  const cargar = useCallback(async () => {
    setV(await api<Vista>("/palabras").catch(() => null))
  }, [])
  useEffect(() => {
    void cargar()
  }, [cargar])
  if (!v) return null
  const regla = (i: number, cambio: Partial<Regla>) => setV({ ...v, reglas: v.reglas.map((r, j) => (j === i ? { ...r, ...cambio } : r)) })
  const guardar = async () => {
    setOcupado(true)
    setNota(null)
    try {
      setV(await api<Vista>("/palabras", { reglas: v.reglas, tope_corrida: v.tope_corrida, tope_dia: v.tope_dia, cta_estudio: v.cta_estudio, cta_texto: v.cta_texto }))
      setNota({ ok: true, t: "✓ Guardado." })
    } catch (e) {
      setNota({ ok: false, t: (e as Error).message })
    }
    setOcupado(false)
  }
  const hayActiva = v.reglas.some((r) => r.activa)
  const ctaPrendida = v.cta_estudio ?? hayActiva
  const mini = { fontSize: 12, color: C.tenue } as const
  return (
    <section style={caja}>
      <h3 style={{ margin: "0 0 4px", fontSize: 16 }}>🔑 Palabras clave: «Comenta GUÍA y te la mando»</h3>
      <p style={{ ...mini, margin: "0 0 8px" }}>
        Cuando alguien comenta la palabra en una publicación tuya de Instagram o Facebook, se le manda la liga por mensaje privado y se le avisa en público («{v.aviso_publico}»). Si el mensaje privado no sale, la liga va en una respuesta pública. Una sola vez por persona y publicación, sólo en comentarios de menos de 7 días. En TikTok y YouTube no aplica (ahí no se leen comentarios). Nada sale por WhatsApp.
      </p>
      <p style={{ fontSize: 12, margin: "0 0 10px", padding: "6px 10px", borderRadius: 8, background: C.suave, color: v.auto_respuestas ? C.verde : "#8A5A00" }}>
        {v.auto_respuestas
          ? "«Respuestas automáticas» está prendido: las palabras activas se responden solas."
          : "«Respuestas automáticas» está apagado (Configuración): cada comentario con la palabra te llega a Telegram y aquí abajo para que lo apruebes; no se manda solo."}
      </p>
      <datalist id="palabras-destinos">
        {v.destinos.map((d) => <option key={d.url} value={d.url}>{d.nombre}</option>)}
      </datalist>
      {v.reglas.length === 0 && <p style={{ fontSize: 13, color: C.tenue }}>Todavía no hay palabras. Mientras no actives una, no se manda nada.</p>}
      {v.reglas.map((r, i) => {
        const n = r.id ? v.conteos[r.id] : null
        return (
          <div key={r.id || `nueva-${i}`} style={{ borderTop: `1px solid ${C.borde}`, padding: "10px 0", display: "grid", gap: 6 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
              <input style={{ ...campo, width: 140, textTransform: "uppercase", fontWeight: 700 }} value={r.palabra} maxLength={20} placeholder="GUIA" aria-label="Palabra clave" onChange={(e) => regla(i, { palabra: e.target.value })} />
              <input style={{ ...campo, flex: 1, minWidth: 220 }} value={r.destino} list="palabras-destinos" placeholder="https://hetnacnc.com/mx/… (a dónde lleva la liga)" aria-label="Destino" onChange={(e) => regla(i, { destino: e.target.value })} />
              <label style={{ fontSize: 13, display: "flex", gap: 4, alignItems: "center", fontWeight: 700, color: r.activa ? C.verde : C.tenue }}>
                <input type="checkbox" checked={r.activa} onChange={(e) => regla(i, { activa: e.target.checked })} /> Activa
              </label>
              <button type="button" style={{ ...boton("normal"), padding: "4px 8px" }} onClick={() => setV({ ...v, reglas: v.reglas.filter((_, j) => j !== i) })}>🗑 Quitar</button>
            </div>
            <textarea style={{ ...campo, minHeight: 48, fontSize: 13 }} value={r.mensaje} maxLength={600} aria-label="Mensaje" onChange={(e) => regla(i, { mensaje: e.target.value })} />
            <span style={mini}>La liga medida se pone donde escribas {"{liga}"}. Sólo páginas de hetnacnc.com.</span>
            {n && (
              <div style={{ fontSize: 12, display: "flex", gap: 12, flexWrap: "wrap" }}>
                <span>Comentarios detectados: <b>{dato(n.detectados)}</b></span>
                <span>Mensajes enviados: <b>{dato(n.enviados)}</b></span>
                <span>Respuestas públicas: <b>{dato(n.publicas)}</b></span>
                <span>Clics en la liga: <b>{dato(n.clics)}</b></span>
                <span>Por aprobar o en espera: <b>{dato(n.pendientes)}</b></span>
                <span style={{ color: n.fallos ? C.rojo : C.texto }}>Fallos del privado: <b>{dato(n.fallos)}</b>{n.ultimo_motivo ? ` — último: ${n.ultimo_motivo}` : ""}</span>
              </div>
            )}
          </div>
        )
      })}
      <div style={{ borderTop: `1px solid ${C.borde}`, paddingTop: 10, display: "grid", gap: 8 }}>
        <div>
          <button type="button" style={boton("normal")} onClick={() => setV({ ...v, reglas: [...v.reglas, { palabra: "", destino: "", mensaje: v.mensaje_inicial, activa: false }] })}>+ Agregar palabra</button>
        </div>
        <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          Tope por lectura (cada 15 min)
          <input type="number" min={1} max={50} style={{ ...campo, width: 70 }} value={v.tope_corrida} onChange={(e) => setV({ ...v, tope_corrida: Number(e.target.value) })} />
          Tope en 24 horas
          <input type="number" min={1} max={1000} style={{ ...campo, width: 80 }} value={v.tope_dia} onChange={(e) => setV({ ...v, tope_dia: Number(e.target.value) })} />
        </label>
        <label style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
          <input type="checkbox" checked={ctaPrendida} disabled={!hayActiva} onChange={(e) => setV({ ...v, cta_estudio: e.target.checked })} />
          Poner la frase en el pie de los videos del Estudio (Instagram y Facebook)
          <input style={{ ...campo, width: 280 }} value={v.cta_texto} maxLength={120} placeholder={v.cta_inicial} aria-label="Frase del video" onChange={(e) => setV({ ...v, cta_texto: e.target.value })} />
        </label>
        <span style={mini}>
          {hayActiva ? (v.cta_hoy ? `Guardado ahora: «${v.cta_hoy}». ` : "Guardado ahora: apagada. ") : "Se prende sola cuando actives una palabra. "}
          Usa {"{palabra}"} donde va la palabra (la primera activa). La frase quemada en el video no cambia, porque el mismo video también sale en YouTube y TikTok.
        </span>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button type="button" style={boton("primario")} disabled={ocupado} onClick={guardar}>{ocupado ? "⏳ Guardando…" : "Guardar palabras"}</button>
          {nota && <span style={{ fontSize: 13, fontWeight: 600, color: nota.ok ? C.verde : C.rojo }}>{nota.t}</span>}
        </div>
      </div>
    </section>
  )
}
