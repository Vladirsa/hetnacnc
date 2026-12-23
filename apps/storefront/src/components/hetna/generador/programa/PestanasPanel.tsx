"use client"

// Pestañas del panel derecho: una cosa a la vez (Mueble · Cuarto · Material · Costo)
// en vez de una columna larga que hay que recorrer para llegar a lo de abajo.

export type Pestana<T extends string> = { id: T; nombre: string; aviso?: number }

/** Fila de pestañas. Se queda pegada arriba del panel mientras su contenido se recorre. */
export function PestanasPanel<T extends string>({ lista, activa, cambiar, etiqueta }: { lista: Pestana<T>[]; activa: T; cambiar: (id: T) => void; etiqueta: string }) {
  return (
    <div role="tablist" aria-label={etiqueta} data-testid="pestanas-panel" className="sticky top-0 z-[2] -mx-3 -mt-3 mb-3 flex border-b border-[#1F2937] bg-[#0F141C] px-1">
      {lista.map((p) => {
        const act = p.id === activa
        return (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`pestana-${p.id}`}
            aria-selected={act}
            aria-controls={`panel-${p.id}`}
            onClick={() => cambiar(p.id)}
            className={`relative min-h-[44px] flex-1 px-1 text-[13px] font-semibold ${act ? "text-white" : "text-[#8A97AB] hover:text-[#C9D2E0]"}`}
          >
            {p.nombre}
            {!!p.aviso && <span className="ml-1 rounded-full bg-[#FF6A1A] px-1.5 text-[10px] font-bold text-black" aria-label={`${p.aviso} avisos`}>{p.aviso}</span>}
            {act && <span className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-[#FF6A1A]" aria-hidden />}
          </button>
        )
      })}
    </div>
  )
}

/** Contenido de una pestaña: se esconde sin desmontar, para no perder lo que se estaba escribiendo. */
export function HojaPestana<T extends string>({ id, activa, children }: { id: T; activa: T; children: React.ReactNode }) {
  return (
    <div role="tabpanel" id={`panel-${id}`} aria-labelledby={`pestana-${id}`} hidden={id !== activa}>
      {children}
    </div>
  )
}
