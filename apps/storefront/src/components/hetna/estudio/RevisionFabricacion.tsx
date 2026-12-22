"use client"

// «Revisión para fabricar» del 2D Studio (columna derecha): material y grueso
// real, zonas delgadas, agujeros chicos, holgura de encastre y compensación de
// kerf. El motor está en lib/generador/fabricacion.
import { T, useT } from "@/components/hetna/i18n/Idioma"

import { Interruptor } from "@/components/hetna/estudio3d/Controles"
import { type Maquina2D, MATERIALES_FAB, type Revision, TOPE_ZONAS } from "@/lib/generador/fabricacion"

const f2 = (x: number) => String(Math.round(x * 100) / 100)
const f3 = (x: number) => String(Math.round(x * 1000) / 1000)
// zonasDelgadas se detiene en TOPE_ZONAS
const cuenta = (n: number) => (n >= TOPE_ZONAS ? `más de ${TOPE_ZONAS}` : String(n))

export function RevisionFabricacion({
  revision,
  maquina,
  kerfPropio,
  compensar,
  cambiarCompensar,
  kerf,
  cambiarKerf,
  cambiarMaterial,
  cambiarEspesor,
  verZonas,
  cambiarVerZonas,
  enAcomodo,
}: {
  revision: Revision
  maquina: Maquina2D
  kerfPropio?: boolean
  compensar: boolean
  cambiarCompensar: (v: boolean) => void
  kerf: number
  cambiarKerf: (v: number) => void
  cambiarMaterial: (id: string) => void
  cambiarEspesor: (mm: number) => void
  verZonas: boolean
  cambiarVerZonas: (v: boolean) => void
  enAcomodo: boolean
}) {
  const tr = useT()
  const r = revision
  const problemas = r.delgadas.length + r.chicos.length
  return (
    <section className="flex flex-col gap-2 rounded-[12px] border border-[#1F2937] bg-[#0F151E] p-3" aria-label={tr("Revisión para fabricar")}>
      <h3 className="m-0 flex flex-wrap items-center justify-between gap-1 text-[12px] font-bold uppercase tracking-wide text-[#8A97AB]">
        <T>Revisión para fabricar</T>
        <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] normal-case tracking-normal ${problemas ? "bg-[#3A2A12] text-[#F5C451]" : "bg-[#12301F] text-[#9BE3B8]"}`}>
          <T>{problemas ? `${problemas >= TOPE_ZONAS ? `${TOPE_ZONAS}+` : problemas} por revisar` : "Todo bien"}</T>
        </span>
      </h3>
      <div className="grid grid-cols-[minmax(0,1fr)_84px] gap-2">
        <select value={r.material.id} onChange={(e) => cambiarMaterial(e.target.value)} aria-label="Material" className="min-w-0 rounded-[8px] border border-[#2B3648] bg-[#0D1015] px-2 py-1.5 text-[13px] text-white">
          {MATERIALES_FAB.map((m) => (
            <option key={m.id} value={m.id}>
              <T>{m.nombre}</T>
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 rounded-[8px] border border-[#2B3648] bg-[#0D1015] px-2 text-[13px] text-white">
          <input
            type="number"
            min={0.5}
            step={0.5}
            value={r.espesor}
            aria-label={tr("Espesor nominal en mm")}
            onChange={(e) => {
              const v = Number(e.target.value)
              if (v > 0) cambiarEspesor(v)
            }}
            className="w-full min-w-0 bg-transparent py-1.5 text-right outline-none"
          />
          <span className="text-[11px] text-[#8A97AB]">mm</span>
        </label>
      </div>
      <p className="m-0 text-[12px] leading-snug text-[#8A97AB]">
        <T>{`Tu hoja de ${f2(r.espesor)} mm suele medir ${f2(r.real[0])} a ${f2(r.real[1])} mm. ${r.material.nota}`}</T>
      </p>

      {/* Zonas delgadas y agujeros chicos */}
      <ul className="m-0 flex list-none flex-col gap-1.5 p-0 text-[12.5px]">
        <li className={r.delgadas.length ? "text-[#F5C451]" : "text-[#9BE3B8]"}>
          <T>
            {r.delgadas.length
              ? `⚠ ${cuenta(r.delgadas.length)} ${r.delgadas.length === 1 ? "zona" : "zonas"} de menos de ${f2(r.puente)} mm de material: se puede romper o quemar. Ensancha el puente o usa material más delgado.`
              : `✓ Ningún puente de menos de ${f2(r.puente)} mm.`}
          </T>
        </li>
        <li className={r.chicos.length ? "text-[#F5C451]" : "text-[#9BE3B8]"}>
          <T>
            {r.chicos.length
              ? `⚠ ${r.chicos.length} ${r.chicos.length === 1 ? "agujero" : "agujeros"} de menos de ${f2(r.agujero)} mm: ${maquina === "router" ? "la fresa no entra" : "no sale limpio en este grueso"}.`
              : `✓ Ningún agujero de menos de ${f2(r.agujero)} mm.`}
          </T>
        </li>
      </ul>
      {problemas > 0 &&
        (enAcomodo ? (
          <p className="m-0 text-[11.5px] text-[#8A97AB]"><T>Quita «Acomodar en hojas» para verlas marcadas en el dibujo.</T></p>
        ) : (
          <button type="button" onClick={() => cambiarVerZonas(!verZonas)} aria-pressed={verZonas} className="self-start text-[12.5px] font-semibold text-[#F28A3C] hover:underline">
            <T>{verZonas ? "Ocultar en el dibujo" : "Marcarlas en el dibujo"}</T>
          </button>
        ))}

      {/* Holgura de encastre */}
      <p className="m-0 border-t border-[#1F2937] pt-2 text-[12px] leading-snug text-[#C9D2E0]">
        <T>{`Si tu diseño encaja piezas: holgura de ${f2(r.holgura[0])} mm (apretado) a ${f2(r.holgura[1])} mm (deslizante) sobre el grueso que mediste. Haz una prueba de encaje en un recorte.`}</T>
      </p>

      {/* Kerf */}
      <div className="flex flex-col gap-1.5 border-t border-[#1F2937] pt-2">
        {maquina === "router" ? (
          <p className="m-0 text-[12px] text-[#8A97AB]"><T>Con router no se compensa aquí: el CAM corta por fuera o por dentro según el radio de la fresa.</T></p>
        ) : kerfPropio ? (
          <p className="m-0 text-[12px] text-[#8A97AB]"><T>Esta herramienta ya descuenta el kerf en sus medidas.</T></p>
        ) : (
          <>
            <Interruptor etiqueta="Compensar kerf al descargar" activo={compensar} cambiar={cambiarCompensar} />
            <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
              <T>Kerf de tu láser</T>
              <span className="flex items-center gap-1">
                <input
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={kerf}
                  onChange={(e) => {
                    const v = Number(e.target.value)
                    if (v >= 0 && v <= 1) cambiarKerf(v)
                  }}
                  className="w-[70px] rounded-[7px] border border-[#2B3648] bg-[#0D1015] px-2 py-1 text-right text-[12.5px] text-white"
                />
                <span className="text-[11px] text-[#8A97AB]">mm</span>
              </span>
            </label>
            <p className="m-0 text-[11.5px] leading-snug text-[#8A97AB]">
              <T>{compensar ? `La pieza sale a la medida dibujada: el contorno crece ${f3(kerf / 2)} mm por lado y los huecos se achican ${f3(kerf / 2)} mm. Mide tu kerf con la prueba de kerf.` : `Apagado: el archivo sale tal cual y el láser se come ${f3(kerf / 2)} mm por lado. Actívalo para que la pieza salga a la medida dibujada.`}</T>
            </p>
          </>
        )}
      </div>
    </section>
  )
}
