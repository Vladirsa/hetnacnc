// Exportar "Resultados" a una tabla plana (CSV) para cruzarla con Search Console
// y Google Analytics. No lleva datos personales: sólo conteos y folios.
export type FilaExportacion = [seccion: string, concepto: string, valor: string | number | null, detalle?: string]

type Paso = { id?: string; nombre: string; n: number }
type Embudo = { pasos: Paso[]; perdida?: { de: string; a: string; pct: number } | null }

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null)

function filasEmbudo(seccion: string, e: Embudo | null | undefined): FilaExportacion[] {
  if (!e) return []
  const f: FilaExportacion[] = e.pasos.map((p, i) => {
    const antes = i > 0 ? e.pasos[i - 1].n : 0
    return [seccion, p.nombre, p.n, i > 0 && antes ? `${Math.round((p.n / antes) * 100)}% del paso anterior` : ""]
  })
  if (e.perdida) f.push([seccion, "Mayor pérdida", e.perdida.pct, `${e.perdida.de} → ${e.perdida.a} (%)`])
  return f
}

/** Arma todas las filas de la pantalla (embudo de compra + licitaciones). */
export function filasDeResultados(dias: number, compra: any | null, lic: any | null): FilaExportacion[] {
  const f: FilaExportacion[] = [
    ["General", "Fecha de exportación", new Date().toISOString().slice(0, 10)],
    ["General", "Periodo (días)", dias],
  ]
  if (compra) {
    const t = compra.talleres
    if (t) {
      f.push(...filasEmbudo("Talleres (foto de hoy)", t))
      for (const a of t.atorados || []) f.push(["Talleres: dónde está parado", a.nombre, a.n])
      const p = t.periodo || {}
      f.push(
        ["Talleres: periodo", "Solicitudes que llegaron", num(p.solicitudes)],
        ["Talleres: periodo", "Sin ninguna propuesta", num(p.sin_propuesta)],
        ["Talleres: periodo", "Propuestas enviadas", num(p.propuestas)],
        ["Talleres: periodo", "Talleres de la app avisados", num(p.talleres_app_avisados)],
        ["Talleres: periodo", "Avisos a la app", num(p.avisos)],
        ["Talleres", "Suspendidos (no cuentan)", num(t.suspendidos)]
      )
      if (t.app) f.push(["Talleres", "Talleres en la app del Cotizador", t.app.talleres, t.app.problema || `se sabe el estado de ${t.app.con_estado}`])
    }
    const a = compra.asistente
    if (a) {
      f.push(...filasEmbudo("Cotizador", a.total))
      if (a.desde) f.push(["Cotizador", "Cuenta desde", a.desde])
      for (const p of a.pasos || []) f.push(["Cotizador: paso por paso", p.nombre, p.n])
      for (const o of a.por_origen || [])
        f.push(["Cotizador: página de entrada", o.origen, o.vieron, `empiezan ${o.empezaron}; llegan a datos ${o.datos}; mandan ${o.enviadas}`])
    }
    if (compra.herramientas) {
      f.push(...filasEmbudo("Herramientas del Estudio", compra.herramientas.total))
      if (compra.herramientas.desde) f.push(["Herramientas del Estudio", "Cuenta desde", compra.herramientas.desde])
      for (const h of compra.herramientas.por_herramienta || [])
        f.push([
          "Herramienta",
          h.nombre,
          h.vista,
          `diseñan ${h.diseno}; ven precio ${h.precio}; descargan ${h.descarga}; cotizan ${h.cotizar}; fabrican ${h.fabricar}; correo ${h.correo}; solicitudes ${h.solicitudes}`,
        ])
    }
    // Hasta el 25 dic 2026 esta sección se llamaba «Tienda (carritos)» y contaba carritos
    f.push(...filasEmbudo("Tienda (personas)", compra.tienda))
    const t2 = compra.tienda
    if (t2)
      f.push(
        ["Tienda: en piezas", "Carritos con productos", num(t2.carritos)],
        ["Tienda: en piezas", "De WhatsApp", num(t2.de_whatsapp)],
        ["Tienda: en piezas", "Pedidos pagados", num(t2.pedidos_pagados)],
        ["Tienda: en piezas", "Carritos de la casa (no se cuentan)", num(t2.de_casa)]
      )
  }
  if (lic) {
    const etiquetas: Record<string, string> = {
      creadas: "Solicitudes", difundidas: "Enviadas a talleres", con_propuesta: "Con al menos una propuesta",
      elegidas: "Eligieron taller", pagadas: "Pagadas", entregadas: "Entregadas",
    }
    for (const [k, v] of Object.entries(lic.pasos || {})) f.push(["Licitaciones", etiquetas[k] || k, num(v)])
    for (const [k, v] of Object.entries(lic.perdidas || {})) f.push(["Licitaciones: dónde se quedan", k, num(v)])
    const th = lic.tiempos_horas || {}
    f.push(
      ["Licitaciones: tiempos (horas, mediana)", "Hasta la primera propuesta", num(th.primera_propuesta)],
      ["Licitaciones: tiempos (horas, mediana)", "De la primera propuesta a elegir", num(th.elegir)],
      ["Licitaciones: tiempos (horas, mediana)", "De elegir a pagar", num(th.pagar)],
      ["Licitaciones", "Propuestas por solicitud", num(lic.propuestas_por_solicitud)],
      ["Licitaciones", "Talleres avisados (promedio)", num(lic.talleres_avisados_promedio)],
      ["Licitaciones", "Talleres que respondieron (%)", num(lic.respuesta_talleres_pct)]
    )
    for (const [k, v] of Object.entries(lic.motivos_no_cotizar || {})) f.push(["Licitaciones: por qué no cotizan", k, num(v)])
    for (const s of lic.semanas || []) f.push(["Licitaciones: por semana", s.semana, s.creadas, `pagadas ${s.pagadas}`])
    for (const x of lic.atoradas || []) f.push(["Licitaciones: atoradas", x.folio, x.dias, x.motivo])
  }
  return f
}

const celdaCsv = (v: unknown) => {
  const s = v == null ? "" : String(v)
  // evita que Excel lea "=..." como fórmula
  const seguro = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s
  return /[",\n;]/.test(seguro) ? `"${seguro.replace(/"/g, '""')}"` : seguro
}

export function aCsv(filas: FilaExportacion[]): string {
  const cab = ["seccion", "concepto", "valor", "detalle"]
  return [cab, ...filas].map((r) => cab.map((_, i) => celdaCsv(r[i])).join(",")).join("\n")
}

/** Texto para pegar en una conversación (una línea por dato). */
export function aTexto(filas: FilaExportacion[]): string {
  return filas.map(([s, c, v, d]) => `${s} | ${c}: ${v ?? "—"}${d ? ` (${d})` : ""}`).join("\n")
}
