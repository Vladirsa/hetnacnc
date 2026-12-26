"use client"

// Tarjeta del mueble (o la pieza) elegido en Cuarto completo: lo que más se cambia, junto al
// mueble en computadora y como hoja de abajo en celular y tablet, para no perder de vista el 3D.
// Lo demás (cantos, herrajes, divisiones, recortes…) sigue en el panel de propiedades.
import { COLORES_ACC, esAccesorio, hexValido } from "@/lib/generador/accesorios"
import type { ModeloCocina } from "@/lib/generador/bibliotecaCocina"
import type { Material } from "@/lib/generador/componentes"
import { ANCHO_MIN_RELLENO, type AjustePieza, type ItemEscena, esRelleno, maxAncho, sinCaja } from "@/lib/generador/escenaMuebles"
import type { Frente } from "@/lib/generador/gabinete"

import { Contador, Medida, SUBTITULO } from "./controles"
import { FRENTES } from "./docEstudio"

const TRAZOS: Partial<Record<Frente, React.ReactNode>> = {
  puertas: <path d="M16 3v22M13 12v4M19 12v4" />,
  puerta: <path d="M22 12v4" />,
  cajones: <path d="M4 10.3h24M4 17.6h24M14 6.7h4M14 14h4M14 21.3h4" />,
  "cajon-puertas": <path d="M4 10h24M16 10v15M14 6.5h4" />,
  abatible: <path d="M12 21h8M4 3l12 8 12-8" />,
  nada: <path d="M4 14h24" strokeDasharray="3 2.5" />,
}

const ACCION = "min-h-[40px] rounded-[8px] border border-[#2A3546] px-2 text-[12px] font-semibold text-[#C9D2E0] hover:border-[#FF6A1A] disabled:opacity-35 max-lg:min-h-[44px]"

const ICONO = "grid h-9 w-9 shrink-0 place-items-center rounded-[8px] text-[16px] text-[#C9D2E0] hover:bg-[#1C2431] disabled:opacity-35 max-lg:h-11 max-lg:w-11"

type Props = {
  sel: ItemEscena
  modelo: ModeloCocina
  efectivo: { frente: Frente; repisas: number; cajones: number }
  editar: (c: Partial<ItemEscena>) => void
  colores: Material[]
  /** color del proyecto: el que lleva si no se le escogió otro */
  material: string
  pieza: string | null
  ajustarPieza: (nombre: string, aj: AjustePieza | null) => void
  soltarPieza: () => void
  /** el próximo toque elige una pieza, no el mueble */
  eligiendoPieza: boolean
  elegirPieza: () => void
  puedeMover: (lado: -1 | 1) => boolean
  mover: (lado: -1 | 1) => void
  /** null: no hay nada que deshacer */
  deshacer: (() => void) | null
  copiar: () => void
  quitar: () => void
  masOpciones: () => void
  cerrar: () => void
}

export function TarjetaMueble({ sel, modelo, efectivo, editar, colores, material, pieza, ajustarPieza, soltarPieza, eligiendoPieza, elegirPieza, puedeMover, mover, deshacer, copiar, quitar, masOpciones, cerrar }: Props) {
  const accesorio = esAccesorio(sel.modelo)
  const conCaja = !sinCaja(sel.modelo)
  const frentes = modelo.receta.frente === "esquinero" ? [{ id: "esquinero" as Frente, nombre: "Esquinero" }, ...FRENTES] : FRENTES
  const aj = pieza ? sel.piezas?.[pieza] : undefined
  const colorDe = pieza ? aj?.material || sel.material || material : sel.material || material
  return (
    <div className="space-y-2.5">
      <div className="flex items-center">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-bold text-white">{pieza || modelo.nombre}</h2>
          {pieza && <p className="truncate text-[12px] text-[#8A97AB]">Pieza de {modelo.nombre}</p>}
        </div>
        <button type="button" onClick={() => deshacer?.()} disabled={!deshacer} aria-label="Deshacer" title="Deshacer (Ctrl+Z)" className={ICONO}>↶</button>
        {!pieza && <button type="button" onClick={copiar} aria-label="Copiar mueble" title="Copiar (Ctrl+D)" className={ICONO}>⧉</button>}
        {!pieza && <button type="button" onClick={quitar} aria-label="Quitar mueble" title="Quitar (Supr)" className={ICONO}>🗑</button>}
        <button type="button" onClick={cerrar} aria-label="Cerrar" title="Cerrar (Esc)" className={ICONO}>✕</button>
      </div>

      {!pieza && conCaja && (
        <div role="group" aria-label="Qué lleva al frente" className="grid grid-cols-3 gap-1.5">
          {frentes.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={efectivo.frente === f.id}
              onClick={() => efectivo.frente !== f.id && editar({ frente: f.id })}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-[8px] border px-1 py-1 text-[12px] font-semibold leading-tight ${efectivo.frente === f.id ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : "border-[#2A3546] text-[#C9D2E0] hover:border-[#3A475C]"}`}
            >
              <svg viewBox="0 0 32 28" className="h-[18px] w-[21px]" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden><rect x="3" y="3" width="26" height="22" rx="1" />{TRAZOS[f.id]}</svg>
              {f.nombre}
            </button>
          ))}
        </div>
      )}

      {!pieza && (
        <div className="grid grid-cols-3 gap-1.5">
          <Medida corta etiqueta="Ancho" valor={sel.ancho} min={esRelleno(sel.modelo) ? ANCHO_MIN_RELLENO : 150} max={maxAncho(sel.modelo)} cambiar={(n) => editar({ ancho: n })} />
          <Medida corta etiqueta="Alto" valor={sel.alto} min={200} max={2600} cambiar={(n) => editar({ alto: n })} />
          <Medida corta etiqueta="Fondo" valor={sel.fondo} min={150} max={900} cambiar={(n) => editar({ fondo: n })} />
        </div>
      )}

      {!pieza && conCaja && (efectivo.frente === "cajones"
        ? <Contador etiqueta="Cajones" valor={efectivo.cajones} min={1} max={8} cambiar={(n) => editar({ cajones: n })} />
        : <Contador etiqueta="Repisas" valor={sel.repisasEn ? sel.repisasEn.length : efectivo.repisas} min={0} max={8} cambiar={(n) => editar({ repisas: n, repisasEn: undefined })} />)}

      {(pieza || conCaja || accesorio) && (
        <div>
          <span className={SUBTITULO}>{pieza ? "Color de la pieza" : "Color"}</span>
          <div className="flex gap-1.5 overflow-x-auto p-0.5 pb-1.5" role="group" aria-label="Color">
            {accesorio
              ? COLORES_ACC.map((x) => <Color key={x.id} hex={x.hex} nombre={x.nombre} activo={hexValido(sel.color)?.toLowerCase() === x.hex.toLowerCase()} poner={() => editar({ color: x.hex })} />)
              : colores.map((x) => <Color key={x.id} hex={x.color} nombre={x.nombre} activo={colorDe === x.id} poner={() => (pieza ? ajustarPieza(pieza, { ...aj, material: x.id }) : editar({ material: x.id }))} />)}
          </div>
        </div>
      )}

      {pieza ? (
        <div className="grid grid-cols-3 gap-1.5">
          <button type="button" onClick={soltarPieza} className={ACCION}>Todo el mueble</button>
          <button type="button" onClick={masOpciones} className={ACCION}>Más opciones</button>
          <button type="button" onClick={() => { ajustarPieza(pieza, { ...aj, quitar: true }); soltarPieza() }} className={`${ACCION} text-[#FF8A80]`} title="No se corta ni se arma (se puede regresar desde el mueble)">Quitar pieza</button>
        </div>
      ) : (
        <div className={`grid gap-1.5 ${conCaja ? "grid-cols-[40px_40px_1fr_1fr] max-lg:grid-cols-[44px_44px_1fr_1fr]" : "grid-cols-[40px_40px_1fr] max-lg:grid-cols-[44px_44px_1fr]"}`}>
          <button type="button" onClick={() => mover(-1)} disabled={!puedeMover(-1)} className={ACCION} aria-label="Mover a la izquierda" title="Mover a la izquierda (←)">◀</button>
          <button type="button" onClick={() => mover(1)} disabled={!puedeMover(1)} className={ACCION} aria-label="Mover a la derecha" title="Mover a la derecha (→)">▶</button>
          {conCaja && <button type="button" onClick={elegirPieza} aria-pressed={eligiendoPieza} className={`${ACCION} ${eligiendoPieza ? "border-[#FF6A1A] bg-[#FF6A1A]/15 text-white" : ""}`}>{eligiendoPieza ? "Toca la pieza…" : "Cambiar una pieza"}</button>}
          <button type="button" onClick={masOpciones} className={ACCION}>Más opciones</button>
        </div>
      )}
    </div>
  )
}

const Color = ({ hex, nombre, activo, poner }: { hex: string; nombre: string; activo: boolean; poner: () => void }) => (
  <button type="button" onClick={poner} aria-pressed={activo} title={nombre} aria-label={nombre} className={`h-8 w-8 shrink-0 rounded-full border-2 max-lg:h-10 max-lg:w-10 ${activo ? "border-[#FF6A1A] ring-2 ring-[#FF6A1A]/40" : "border-[#2A3546]"}`} style={{ background: hex }} />
)
