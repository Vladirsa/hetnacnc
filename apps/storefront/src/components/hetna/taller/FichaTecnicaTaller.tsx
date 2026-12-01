import { TS } from "@/i18n/TS"
import { nombreTipoMaquina, type Perfil } from "@/lib/hetna/talleres"
import { VOLUMENES, tieneFicha } from "@/lib/hetna/taller-tecnico"

// Ficha técnica del taller en su página pública (1 dic 2026). Junta lo que el
// taller declara (lib/hetna/taller-tecnico.ts) con lo que ya se sabe de sus
// máquinas: el área de trabajo más grande y cuántas tiene de cada tipo.

const CAJA = "rounded-2xl border border-[#E7E4DC] bg-white p-6 sm:p-8"
const H2 = "mb-4 text-xl font-extrabold text-[#142033]"
const CHIP = "rounded-full bg-[#F3F1EA] px-3 py-1 text-sm text-[#40403A]"

const OFRECE: Record<string, string> = {
  diseno: "Diseño: ajusta o hace tu archivo",
  entrega_local: "Entrega local en su zona",
  envio: "Envío por paquetería",
}

/** Área de trabajo más grande (X × Y × Z en mm) entre sus máquinas. */
export function areaMaxima(p: Perfil): string | null {
  const conArea = p.maquinas.filter((m) => m.x && m.y)
  if (!conArea.length) return null
  const m = conArea.reduce((a, b) => ((b.x || 0) * (b.y || 0) > (a.x || 0) * (a.y || 0) ? b : a))
  return `${m.x} × ${m.y}${m.z ? ` × ${m.z}` : ""} mm`
}

const tiposDeMaquina = (p: Perfil): [string, number][] => {
  const c = new Map<string, number>()
  for (const m of p.maquinas) {
    const n = nombreTipoMaquina(m.tipo) || ""
    if (n) c.set(n, (c.get(n) || 0) + 1)
  }
  return [...c.entries()].sort((a, b) => b[1] - a[1])
}

/** Los datos clave en renglones (para la portada y la pestaña de capacidades). */
export function datosClave(p: Perfil): [string, string][] {
  const f = p.tecnica
  const area = areaMaxima(p)
  return [
    f.tolerancia ? ["Tolerancia", f.tolerancia] : null,
    area ? ["Área de trabajo máxima", area] : null,
    f.pieza_max ? ["Pieza más grande", f.pieza_max] : null,
    f.espesor_max ? ["Espesor máximo", f.espesor_max] : null,
    f.lote_min ? ["Pedido mínimo", f.lote_min === 1 ? "Desde 1 pieza" : `${f.lote_min} piezas`] : null,
    f.capacidad_mes ? ["Capacidad", f.capacidad_mes] : null,
    f.turnos ? ["Turnos", f.turnos === 1 ? "1 turno" : `${f.turnos} turnos`] : null,
    f.empleados ? ["Personas en el taller", String(f.empleados)] : null,
    f.superficie_m2 ? ["Superficie del taller", `${f.superficie_m2} m²`] : null,
    p.factura ? ["Factura", p.factura === "si" ? "Sí emite factura" : "No emite factura"] : null,
  ].filter(Boolean) as [string, string][]
}

function Lista({ titulo, items }: { titulo: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div>
      <h3 className="mb-2 text-sm font-bold uppercase tracking-wider text-[#6B675C]"><TS>{titulo}</TS></h3>
      <div className="flex flex-wrap gap-2">
        {items.map((x) => (
          <span key={x} className={CHIP}><TS>{x}</TS></span>
        ))}
      </div>
    </div>
  )
}

export function FichaTecnicaTaller({ p }: { p: Perfil }) {
  const f = p.tecnica
  const datos = datosClave(p)
  const tipos = tiposDeMaquina(p)
  const extras = [
    f.urgentes ? "Acepta trabajos urgentes" : null,
    f.confidencialidad ? "Firma acuerdo de confidencialidad (NDA)" : null,
    ...p.ofrece.map((o) => OFRECE[o]).filter(Boolean),
  ].filter(Boolean) as string[]
  if (!tieneFicha(f) && !datos.length && !tipos.length && !extras.length) return null
  return (
    <section className={CAJA} id="ficha-tecnica">
      <h2 className={H2}><TS>Ficha técnica</TS></h2>
      {datos.length > 0 && (
        <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {datos.map(([k, v]) => (
            <div key={k} className="rounded-xl bg-[#FAF9F5] px-4 py-3">
              <dt className="text-xs text-[#6B675C]"><TS>{k}</TS></dt>
              <dd className="font-bold text-[#142033]"><TS>{v}</TS></dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {tipos.length > 0 && (
          <Lista titulo="Equipo" items={tipos.map(([n, c]) => (c > 1 ? `${n} × ${c}` : n))} />
        )}
        <Lista titulo="Volúmenes que acepta" items={f.volumenes.map((v) => VOLUMENES.find(([k]) => k === v)?.[1] || v)} />
        <Lista titulo="Equipo de medición e inspección" items={f.inspeccion} />
        <Lista titulo="Formatos de archivo que recibe" items={f.formatos} />
        <Lista titulo="Software CAD/CAM" items={f.software} />
        <Lista titulo="Industrias que atiende" items={f.industrias} />
        <Lista titulo="Documentos que entrega" items={f.documentos} />
        <Lista titulo="Además" items={extras} />
      </div>
      <p className="mt-4 text-xs text-[#6B675C]">
        <TS>Datos que declara el taller. Pide en tu solicitud lo que necesites comprobado (por ejemplo, un reporte de medición).</TS>
      </p>
    </section>
  )
}
