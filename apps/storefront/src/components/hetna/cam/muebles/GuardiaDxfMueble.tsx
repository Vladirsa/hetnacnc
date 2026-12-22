"use client"

// Vigila los archivos que se suben al CAM 2D. Si es el DXF de un mueble, el CAM arrancaría con
// «corte, todas las capas» y saldrían pasados todos los barrenos: aquí se avisa y se ofrece abrir
// cada hoja con sus operaciones ya puestas, igual que «Abrir en el CAM» de Muebles.
import { useEffect, useRef, useState } from "react"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { leerDXF, leerSVG } from "@/lib/generador/vectores"
import { type DxfDeMueble, leerDxfDeMueble } from "@/lib/muebles/dxfDeMueble"

import { HojasAlCam } from "./HojasAlCam"

const mm = (s: string) => {
  const v = Number(s.replace(",", "."))
  return v >= 1 && v <= 80 ? v : 0
}

export function GuardiaDxfMueble({ children }: { children: React.ReactNode }) {
  const [visto, setVisto] = useState<{ d: DxfDeMueble; nombre: string } | null>(null)
  const ultimo = useRef(0)
  // no toca el archivo ni detiene al CAM: sólo lo lee también
  const revisar = async (f?: File | null) => {
    if (!f || !/\.(dxf|svg)$/i.test(f.name)) return
    const yo = ++ultimo.current
    try {
      const texto = await f.text()
      const d = leerDxfDeMueble((/\.svg$/i.test(f.name) ? leerSVG(texto) : leerDXF(texto)).trazos, f.name)
      if (yo === ultimo.current) setVisto(d ? { d, nombre: f.name.replace(/\.\w+$/, "") } : null)
    } catch {
      // un archivo que no se puede leer lo dice el CAM
    }
  }
  return (
    <div
      className="contents"
      onChangeCapture={(e) => {
        const x = e.target as unknown as HTMLInputElement
        if (x.type === "file") void revisar(x.files?.[0])
      }}
      onDropCapture={(e) => void revisar(e.dataTransfer.files?.[0])}
    >
      {children}
      {visto && <Ventana key={visto.nombre} {...visto} cerrar={() => setVisto(null)} />}
    </div>
  )
}

function Ventana({ d, nombre, cerrar }: { d: DxfDeMueble; nombre: string; cerrar: () => void }) {
  const t = useT()
  const [grosores, setGrosores] = useState(() => d.hojas.map(() => (d.grosorNombre ? String(d.grosorNombre) : "")))
  const caja = useRef<HTMLDivElement>(null)
  useEffect(() => caja.current?.focus(), [])
  // al salir del primero se copia a las hojas con barrenos que sigan vacías; las lisas (el fondo) suelen ser de otro
  const copiar = (i: number) => {
    if (!mm(grosores[i]) || !d.hojas[i].hondo) return
    setGrosores((l) => l.map((g, j) => (g || !d.hojas[j].hondo ? g : l[i])))
  }
  const delgado = (i: number) => mm(grosores[i]) > 0 && mm(grosores[i]) < d.hojas[i].hondo
  return (
    <div className="tema-estudio fixed inset-0 z-[80] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onKeyDown={(e) => e.key === "Escape" && cerrar()}>
      <div ref={caja} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="titulo-dxf-mueble" data-testid="dxf-de-mueble" className="flex max-h-[92dvh] w-full max-w-[520px] flex-col gap-3 overflow-y-auto rounded-t-[16px] border border-[#2B3648] bg-[#111722] p-4 text-white outline-none sm:rounded-[16px] sm:p-5">
        <h2 id="titulo-dxf-mueble" className="m-0 text-[17px] font-bold"><T>Este archivo es de un mueble</T></h2>
        {d.sinAcomodar ? (
          <p className="m-0 text-[13.5px] leading-snug text-[#C9D2E0]">
            <T>Sus piezas vienen en fila, sin acomodar en hojas, y no caben así en la mesa. Regresa a Muebles, prende «Acomodar las piezas en hojas» y descárgalo otra vez.</T>
          </p>
        ) : (
          <>
            <p className="m-0 text-[13.5px] leading-snug text-[#C9D2E0]">
              <T>Escribe el grosor real del tablero y abre la hoja que vas a cortar: llega con cada barreno y ranura a su profundidad.</T>
            </p>
            <HojasAlCam
              hojas={d.hojas.map((h, i) => ({ ...h, grosor: mm(grosores[i]) }))}
              nombre={nombre}
              fresa={6}
              espera={(i) => !mm(grosores[i]) || delgado(i)}
              antes={(i) => (
                <div className="mb-1 mt-1">
                  <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
                    <span><T>Grosor del tablero</T>{!d.hojas[i].hondo && <span className="text-[#8A97AB]"> · <T>sin barrenos (¿el fondo?)</T></span>}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      <input value={grosores[i]} onChange={(e) => setGrosores((l) => l.map((g, j) => (j === i ? e.target.value : g)))} onBlur={() => copiar(i)} inputMode="decimal" placeholder="—" aria-label={`${t("Grosor del tablero")}, ${t(d.hojas[i].nombre)}`} className="min-h-[40px] w-[76px] rounded-[8px] border border-[#2B3648] bg-[#0B0F15] px-2 text-right font-mono text-[16px] text-white outline-none focus:border-[#F07A1A]" />
                      mm
                    </span>
                  </label>
                  {delgado(i) && <p role="alert" className="m-0 mt-1 text-[12px] text-[#F6B8AE]"><T>{`Esta hoja lleva barrenos de ${d.hojas[i].hondo} mm de hondo: no caben en ese grosor.`}</T></p>}
                </div>
              )}
            />
          </>
        )}
        {d.otras.length > 0 && !d.sinAcomodar && (
          <p className="m-0 text-[12px] leading-snug text-[#F2D29B]"><T>Estas capas no las reconozco y van sin operación; ponla tú en el CAM:</T> {d.otras.slice(0, 6).join(", ")}</p>
        )}
        <button type="button" onClick={cerrar} className="min-h-[44px] rounded-[10px] border border-[#2B3648] px-3 text-[13px] font-semibold text-[#C9D2E0] hover:border-white/50">
          <T>Seguir con el dibujo completo</T>
        </button>
        <p className="m-0 text-[12px] leading-snug text-[#F6B8AE]"><T>Con el dibujo completo, «Todas las capas» corta también los barrenos de lado a lado. Pon una operación por capa.</T></p>
      </div>
    </div>
  )
}
