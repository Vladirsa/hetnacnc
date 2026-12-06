// Calendario semanal del Social Hub: ver lo programado por día y hora, moverlo
// arrastrando (cambia programada_para con la misma acción "programar" que ya
// usa la tarjeta) y detectar choques de horario (misma red, mismo día y hora).
// Las publicaciones con error se resaltan para que no pasen desapercibidas.
// La creación y edición completa reutiliza los formularios que ya existen en
// routes/social/page.tsx (Nueva y Tarjeta); este archivo sólo agrega la vista
// de cuadrícula y el arrastrar-y-soltar.
import { useMemo, useState } from "react"
import { C, boton, api } from "./comun"
import type { Pub, RedInfo } from "./comun"
import { Tarjeta } from "../../routes/social/page"

const DIA_MS = 86400000
const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"]
const HORAS = Array.from({ length: 18 }, (_, i) => i + 6) // 6:00 a 23:00

function lunesDe(d: Date) {
  const x = new Date(d)
  const dia = (x.getDay() + 6) % 7 // 0 = lunes
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - dia)
  return x
}

export function CalendarioSemanal({ publicaciones, redes, alCambiar }: { publicaciones: Pub[]; redes: RedInfo[]; alCambiar: () => void }) {
  const [inicio, setInicio] = useState(() => lunesDe(new Date()))
  const [abiertoId, setAbiertoId] = useState<string | null>(null)
  const [arrastrando, setArrastrando] = useState<string | null>(null)
  const [nota, setNota] = useState("")

  // Sólo lo programado y lo que falló al publicar (para que el error no se pierda)
  const ps = useMemo(() => publicaciones.filter((p) => (p.estado === "programada" || p.estado === "error") && p.programada_para), [publicaciones])

  // Agrupa por celda (día de la semana mostrada × hora)
  const celdas = useMemo(() => {
    const m = new Map<string, Pub[]>()
    for (const p of ps) {
      const f = new Date(p.programada_para as string)
      const diaBase = new Date(f.getFullYear(), f.getMonth(), f.getDate())
      const diff = Math.round((diaBase.getTime() - inicio.getTime()) / DIA_MS)
      if (diff < 0 || diff > 6) continue
      const hora = Math.min(Math.max(f.getHours(), HORAS[0]), HORAS[HORAS.length - 1])
      const k = `${diff}-${hora}`
      const lista = m.get(k)
      if (lista) lista.push(p)
      else m.set(k, [p])
    }
    return m
  }, [ps, inicio])

  // Choque de horario: misma red, mismo día y misma hora
  const chocan = useMemo(() => {
    const s = new Set<string>()
    for (const lista of celdas.values()) {
      for (let i = 0; i < lista.length; i++) {
        for (let j = i + 1; j < lista.length; j++) {
          if (lista[i].redes.some((r) => lista[j].redes.includes(r))) {
            s.add(lista[i].id)
            s.add(lista[j].id)
          }
        }
      }
    }
    return s
  }, [celdas])

  const mover = async (id: string, dia: number, hora: number) => {
    const p = ps.find((x) => x.id === id)
    if (!p) return
    const base = new Date(p.programada_para as string)
    const nueva = new Date(inicio)
    nueva.setDate(nueva.getDate() + dia)
    nueva.setHours(hora, base.getMinutes(), 0, 0)
    try {
      await api(`/${id}`, { accion: "programar", programada_para: nueva.toISOString() })
      setNota("Movida.")
      alCambiar()
    } catch (e) {
      setNota((e as Error).message)
    }
  }

  const abierta = abiertoId ? publicaciones.find((p) => p.id === abiertoId) || null : null

  return (
    <div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, flexWrap: "wrap" }}>
        <button type="button" style={boton("normal")} onClick={() => setInicio(lunesDe(new Date(inicio.getTime() - 7 * DIA_MS)))}>
          ← Semana anterior
        </button>
        <b style={{ fontSize: 14 }}>
          {inicio.toLocaleDateString("es-MX", { day: "numeric", month: "short" })} – {new Date(inicio.getTime() + 6 * DIA_MS).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}
        </b>
        <button type="button" style={boton("normal")} onClick={() => setInicio(lunesDe(new Date(inicio.getTime() + 7 * DIA_MS)))}>
          Semana siguiente →
        </button>
        <button type="button" style={boton("normal")} onClick={() => setInicio(lunesDe(new Date()))}>
          Hoy
        </button>
        <span style={{ flex: 1 }} />
        <span style={{ fontSize: 12, color: C.tenue }}>Arrastra una publicación a otro día u hora para moverla. 🔴 = choque de horario (misma red). ⚠ = no se pudo publicar.</span>
      </div>
      {nota && <p style={{ fontSize: 13 }}>{nota}</p>}
      <div style={{ overflowX: "auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "56px repeat(7, minmax(120px, 1fr))", gap: 2, minWidth: 900 }}>
          <div />
          {DIAS.map((d, i) => {
            const fd = new Date(inicio.getTime() + i * DIA_MS)
            const hoy = fd.toDateString() === new Date().toDateString()
            return (
              <div key={d} style={{ textAlign: "center", fontSize: 12, fontWeight: 700, padding: 4, background: hoy ? "#FFF1E6" : C.suave, borderRadius: 6 }}>
                {d} {fd.getDate()}
              </div>
            )
          })}
          {HORAS.map((h) => (
            <>
              <div key={`h-${h}`} style={{ fontSize: 11, color: C.tenue, textAlign: "right", paddingRight: 4, paddingTop: 4 }}>
                {h}:00
              </div>
              {DIAS.map((_, dia) => {
                const lista = celdas.get(`${dia}-${h}`) || []
                return (
                  <div
                    key={`${dia}-${h}`}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault()
                      const id = e.dataTransfer.getData("text/plain") || arrastrando
                      if (id) void mover(id, dia, h)
                      setArrastrando(null)
                    }}
                    style={{ minHeight: 34, border: `1px solid ${C.borde}`, borderRadius: 6, padding: 2, display: "grid", gap: 2, background: C.fondo }}
                  >
                    {lista.map((p) => {
                      const choque = chocan.has(p.id)
                      const err = p.estado === "error"
                      return (
                        <div
                          key={p.id}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", p.id)
                            setArrastrando(p.id)
                          }}
                          onClick={() => setAbiertoId(p.id)}
                          title={p.titulo}
                          style={{
                            fontSize: 11,
                            padding: "2px 5px",
                            borderRadius: 5,
                            cursor: "grab",
                            background: err ? "#fdecec" : choque ? "#fff0e0" : "#eaf2ff",
                            border: `1px solid ${err ? C.rojo : choque ? "#C2560A" : "#9cb8e8"}`,
                            color: err ? C.rojo : C.texto,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {err ? "⚠ " : choque ? "🔴 " : ""}
                          {p.titulo}
                        </div>
                      )
                    })}
                  </div>
                )
              })}
            </>
          ))}
        </div>
      </div>
      {abierta && (
        <div style={{ marginTop: 16 }}>
          <Tarjeta p={abierta} redes={redes} alCambiar={alCambiar} />
        </div>
      )}
    </div>
  )
}
