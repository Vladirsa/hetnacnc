"use client"

// Celular y tableta: cinco atajos siempre a la mano. Lo que se toca se abre debajo del 3D, que
// nunca se va de la pantalla. En computadora no salen: ahí los paneles van a los lados.

export type AtajoCel = "agregar" | "mueble" | "cuarto" | "material" | "costo"
/** Los que abren una pestaña del panel de propiedades. */
export const pestanaDe = (a: AtajoCel | null) => (a && a !== "agregar" ? a : null)

const ATAJOS: { id: AtajoCel; nombre: string; titulo: string; trazo: string }[] = [
  { id: "agregar", nombre: "Agregar", titulo: "Agregar mueble", trazo: "M12 5v14M5 12h14" },
  { id: "mueble", nombre: "Mueble", titulo: "Mueble elegido", trazo: "M4 4h16v16H4zM12 4v16M9.5 11v2M14.5 11v2" },
  { id: "cuarto", nombre: "Cuarto", titulo: "El cuarto", trazo: "M4 20V5h16v15M3 20h18M9 20v-8h6v8" },
  { id: "material", nombre: "Material", titulo: "Material", trazo: "M8 5a4 4 0 1 0 0 8a4 4 0 0 0 0-8M16 5a4 4 0 1 0 0 8a4 4 0 0 0 0-8M12 12a4 4 0 1 0 0 8a4 4 0 0 0 0-8" },
  { id: "costo", nombre: "Costo", titulo: "Costo", trazo: "M12 3v18M16 7.5c-1-2-7.5-2.3-7.5 1.2C8.5 12.5 16 10.6 16 14.6c0 3.6-7 3.3-8 .9" },
]

export function BarraAtajos({ activo, tocar }: { activo: AtajoCel | null; tocar: (a: AtajoCel) => void }) {
  return (
    <nav aria-label="Atajos" data-testid="atajos-celular" className="grid shrink-0 grid-cols-5 gap-0.5 border-t border-[#1F2937] bg-[#0B0F15] px-1.5 py-1 lg:hidden">
      {ATAJOS.map((a) => (
        <button key={a.id} type="button" aria-pressed={activo === a.id} data-testid={`atajo-${a.id}`} onClick={() => tocar(a.id)} className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-[10px] text-[12px] font-semibold ${activo === a.id ? "bg-[#FF6A1A]/15 text-[#FF8A3D]" : "text-[#C9D2E0]"}`}>
          <svg viewBox="0 0 24 24" className="h-[21px] w-[21px]" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={a.trazo} /></svg>
          {a.nombre}
        </button>
      ))}
    </nav>
  )
}

/** Encabezado de lo que se abrió: qué es, más espacio (el 3D se hace chico) y cerrar. */
export function EncabezadoAtajo({ atajo, amplio, ampliar, cerrar }: { atajo: AtajoCel; amplio: boolean; ampliar: () => void; cerrar: () => void }) {
  return (
    <div className="order-3 flex shrink-0 items-center border-t border-[#1F2937] bg-[#0F141C] pl-3 lg:hidden" data-testid="encabezado-atajo">
      <h2 className="m-0 min-w-0 flex-1 truncate text-[15px] font-bold text-white">{ATAJOS.find((a) => a.id === atajo)?.titulo}</h2>
      <button type="button" onClick={ampliar} aria-pressed={amplio} className="min-h-[44px] px-3 text-[12px] font-semibold text-[#C9D2E0]" data-testid="atajo-ampliar">{amplio ? "Ver más 3D ▾" : "Más espacio ▴"}</button>
      <button type="button" onClick={cerrar} aria-label="Cerrar" className="h-[44px] w-[44px] text-[15px] text-[#C9D2E0]" data-testid="atajo-cerrar">✕</button>
    </div>
  )
}
