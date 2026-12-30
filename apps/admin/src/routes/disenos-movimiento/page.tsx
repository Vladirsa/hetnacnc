// Dashboard > Diseños sin movimiento: qué diseños no se venden y qué conviene
// hacer con cada uno (packages/api/src/lib/disenos-sin-movimiento.ts).
// Sólo informa: no cambia precios ni manda nada.
import { useEffect, useState } from "react"

type Accion = "origen" | "vendido" | "nuevo" | "correo" | "descuento" | "paquete" | "gratis"
type Diseno = { id: string; titulo: string; imagen: string | null; dias: number; vistas: number; vistas30: number; ventas: number; accion: Accion }
type Datos = { reglas: { descuentoPct: number }; resumen: Record<Accion, number>; disenos: Diseno[] }

const C = { borde: "var(--border-base, #e5e5e5)", fondo: "var(--bg-base, #ffffff)", tenue: "var(--fg-subtle, #6b6a63)", naranja: "#C2560A" }

const ACCIONES: Record<Accion, { nombre: string; que: string }> = {
  descuento: { nombre: "Poner descuento", que: "Lleva más de 45 días sin venderse" },
  paquete: { nombre: "Meter a un paquete", que: "Más de 75 días y sí lo abren" },
  gratis: { nombre: "Regalar", que: "Más de 75 días y casi nadie lo abre" },
  correo: { nombre: "Sacar en el correo", que: "30 días sin venta" },
  origen: { nombre: "Confirmar origen", que: "Falta registrar que es tuyo" },
  nuevo: { nombre: "Darle tiempo", que: "Menos de 30 días publicado" },
  vendido: { nombre: "Ya se vende", que: "Tiene al menos una venta" },
}
const ORDEN = Object.keys(ACCIONES) as Accion[]

const cabeceras = (): Record<string, string> => {
  try {
    const t = localStorage.getItem("medusa_auth_token")
    return t ? { authorization: `Bearer ${t}` } : {}
  } catch {
    return {}
  }
}

export default function DisenosMovimientoPage() {
  const [d, setD] = useState<Datos | null>(null)
  const [aviso, setAviso] = useState("")
  const [filtro, setFiltro] = useState<Accion | null>(null)
  const [limite, setLimite] = useState(50)

  useEffect(() => {
    fetch("/admin/hetna-disenos-movimiento", { credentials: "include", headers: cabeceras() })
      .then(async (r) => {
        const j = await r.json().catch(() => null)
        if (!r.ok) throw new Error(j?.message || "No se pudo cargar. Si se está actualizando, espera 5 minutos y recarga.")
        setD(j)
      })
      .catch((e) => setAviso((e as Error).message))
  }, [])

  const lista = (d?.disenos || []).filter((x) => !filtro || x.accion === filtro)

  return (
    <div style={{ padding: 16, maxWidth: 900, margin: "0 auto" }}>
      <h1 style={{ fontSize: 22, fontWeight: 800, margin: "0 0 4px" }}>Diseños sin movimiento</h1>
      <p style={{ color: C.tenue, margin: "0 0 12px", fontSize: 14 }}>
        Qué no se está vendiendo y qué conviene hacer. Esta pantalla sólo informa: no cambia precios ni manda correos.
      </p>
      {aviso && <p style={{ color: C.naranja }}>{aviso}</p>}
      {!d && !aviso && <p>Cargando…</p>}
      {d && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 8, marginBottom: 14 }}>
            {ORDEN.map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => {
                  setFiltro(filtro === a ? null : a)
                  setLimite(50)
                }}
                style={{ textAlign: "left", padding: 10, borderRadius: 10, cursor: "pointer", background: C.fondo, color: "inherit", border: `2px solid ${filtro === a ? C.naranja : C.borde}` }}
              >
                <div style={{ fontSize: 22, fontWeight: 800 }}>{d.resumen[a]}</div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{a === "descuento" ? `Descuento del ${d.reglas.descuentoPct} %` : ACCIONES[a].nombre}</div>
                <div style={{ color: C.tenue, fontSize: 12 }}>{ACCIONES[a].que}</div>
              </button>
            ))}
          </div>
          {!lista.length && <p style={{ color: C.tenue }}>No hay diseños en esta lista.</p>}
          {lista.slice(0, limite).map((x) => (
            <a
              key={x.id}
              href={`/dashboard/products/${x.id}`}
              style={{ display: "flex", gap: 10, alignItems: "center", padding: 8, border: `1px solid ${C.borde}`, borderRadius: 10, marginBottom: 6, background: C.fondo, color: "inherit", textDecoration: "none" }}
            >
              {x.imagen ? <img src={x.imagen} alt="" loading="lazy" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 8 }} /> : <div style={{ width: 56 }} />}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.titulo}</div>
                <div style={{ color: C.tenue, fontSize: 12 }}>
                  {x.dias} días · {x.vistas} veces abierto ({x.vistas30} en 30 días) · {x.ventas} ventas
                </div>
                <div style={{ color: C.naranja, fontSize: 12, fontWeight: 700 }}>{ACCIONES[x.accion].nombre}</div>
              </div>
            </a>
          ))}
          {lista.length > limite && (
            <button type="button" onClick={() => setLimite(limite + 50)} style={{ padding: "10px 14px", borderRadius: 8, border: `1px solid ${C.borde}`, background: C.fondo, color: "inherit", cursor: "pointer" }}>
              Ver más ({lista.length - limite})
            </button>
          )}
        </>
      )}
    </div>
  )
}

export const config = {
  label: "Diseños sin movimiento",
  nested: "/recursos",
  icon: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  ),
}
