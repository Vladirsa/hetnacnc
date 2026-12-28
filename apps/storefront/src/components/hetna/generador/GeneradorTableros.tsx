"use client"

// Mueble desde una imagen (2D Studio, Muebles): el cliente sube la foto, boceto
// o plano de cualquier mueble de tablero; la IA lo describe como tableros a
// escala y el motor (lib/generador/tableros.ts) calcula espigas, mortajas y
// alivios. La vista principal es el mueble armado en 3D, hecho con las mismas
// piezas que se cortan. Leer la imagen cuesta 2 créditos (se regresan si no
// sirve); ver, ajustar y medir es gratis; descargar los archivos, $50 cada diseño.
import Link from "next/link"
import { LigasCuenta } from "@/components/hetna/cam/muebles/LigasCuenta"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { PRECIO_PLAN } from "@/lib/hetna/app-taller"
import { cobrarDescargaMueble } from "@/lib/muebles/acciones"
import { claveDiseno } from "./GeneradorEnsamble"
import { textoCreditos } from "@/lib/hetna/precios-diseno"
import { precioCreditosTexto } from "@/lib/hetna/precio-credito"
import { trackHerramienta } from "@/lib/analytics/events"
import { avisarUso } from "@/lib/generador/uso"

import { TABLERO } from "./editor/base"
import { PestanasCelular, PestanasEscritorio } from "./editor/Celular"
import { PanelCorte } from "./editor/PanelCorte"
import { PanelEditar } from "./editor/PanelEditar"
import { PanelElegir } from "./editor/PanelElegir"
import { type PropsEditor, useEditorMueble } from "./editor/useEditorMueble"
import { VisorEditor } from "./editor/VisorEditor"

export type { DisenoInicial } from "./editor/base"

export function GeneradorTableros(p: PropsEditor) {
  const g = useEditorMueble(p)
  const { medidaHojas, acomodo, acomodoReal, alPagar, areaM2, avisoCobro, avisos, bajarZip, cabecera, centinela, clave, cobrando, copias, costoCreditos, cotizarMueble, d, enfoque, etiquetas, fondoEscrito, fresaCorte, fresas, herrRanura, herrV, herramientaCobro, hojasEstimadas, incluidoPlan, laser, locale, m, materialTexto, medidasTxt, nombre, nombreUnion, opciones, pagados, renombrarCapa, setAvisoCobro, setCobrando, setPagados, setRecargaSaldo, vistaInicial } = g
  const panel = (
    <div className="flex flex-col gap-4 max-lg:[&_button]:min-h-[42px] max-lg:[&_input:not([type=checkbox]):not([type=range])]:min-h-[42px] max-lg:[&_select]:min-h-[42px]">
      <PanelElegir g={g} />
      <PanelEditar g={g} />
      <PanelCorte g={g} />
    </div>
  )
  const vista3D = <VisorEditor g={g} />

  return (
    <>
    <span ref={centinela} hidden />
    <Estudio2D
      vistaInicial={vistaInicial}
      sinDeshacer
      titulo={enfoque === "cocina" ? "Cocina y muebles de melamina" : "Mueble desde imagen"}
      acento="2D"
      subtitulo={enfoque === "cocina" ? "Gabinetes, libreros, roperos y cómodas a tu medida" : "Tu foto o plano, listo para maquilar"}
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="4" width="18" height="14" rx="2" />
          <path d="M7 18v2M17 18v2M3 11h18M12 4v7" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          <PestanasEscritorio g={g} />
          {panel}
        </>
      }
      vista3D={vista3D}
      celular={{ fila: <PestanasCelular g={g} />, exportar: g.pestanaCel === "fabricar" }}
      renombrarCapa={renombrarCapa}
      camBloqueado={pagados[claveDiseno(clave)] ? undefined : "Descarga el diseño y se activa el envío al CAM 2D."}
      sinAcomodo
      dibujo={d}
      avisos={avisos}
      archivo={`mueble-${m.medidas.ancho}x${m.medidas.alto}-${opciones.grosor}mm`}
      pieza={`${nombre}: ${medidasTxt}, ${m.piezas.length} piezas, unión ${nombreUnion.toLowerCase()}`}
      material={materialTexto}
      medidasFabricar={medidasTxt}
      cantidadFabricar={`${copias} ${copias === 1 ? "mueble" : "muebles"}`}
      alCotizar={() => cotizarMueble()}
      alFabricar={() => cotizarMueble(true)}
      datos={[
        ["Armado", medidasTxt],
        ["Nota de medidas", `El fondo que escribes es el del cuerpo (cajón)${fondoEscrito ? `: ${fondoEscrito} mm` : ""}. Fondo total con puertas: ${m.medidas.fondo} mm; con jaladeras la cota del 3D sale un poco mayor.`],
        ["Piezas", String(m.piezas.length)],
        acomodo
          ? ["Hojas", `${acomodo.hojas.length} de ${medidaHojas} · ${Math.round(acomodo.aprovechamiento * 100)}% aprovechado${copias > 1 ? ` · ${copias} muebles` : ""}`]
          : acomodoReal && acomodoReal.hojas.length
            ? ["Hojas", `${acomodoReal.hojas.length} de ${medidaHojas} · ${Math.round(acomodoReal.aprovechamiento * 100)}% aprovechado`]
            : ["Tablero", `${areaM2.toFixed(2)} m² · ~${hojasEstimadas} ${hojasEstimadas === 1 ? "hoja" : "hojas"} de ${TABLERO.largo} × ${TABLERO.ancho}`],
        ["Unión", nombreUnion],
        ["Herramientas", laser ? "Láser" : [fresaCorte?.nombre, m.piezas.some((p) => p.ranuras.length) ? fresas.find((f) => f.id === herrRanura)?.nombre : null, etiquetas ? fresas.find((f) => f.id === herrV)?.nombre : null].filter(Boolean).join(" · ")],
        ...m.compras.map((c) => [c.nombre, String(c.cantidad)] as [string, string]),
      ]}
      descargas={(exportar) => {
        const claveCobro = claveDiseno(clave)
        if (pagados[claveCobro])
          return (
            <div id="descargar-mueble" className="flex scroll-mt-24 flex-col gap-2">
              <div className="flex gap-2">
                {(["dxf", "svg", "pdf"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => exportar(t)} className={`flex-1 rounded-[8px] px-3 py-2.5 text-[13px] font-semibold ${t === "dxf" ? "bg-[#C2560A] text-white hover:bg-[#A84A08]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
                    {t.toUpperCase()}
                  </button>
                ))}
              </div>
              <button type="button" onClick={bajarZip} className="rounded-[8px] bg-[#1C2431] px-3 py-2 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
                Una pieza por archivo (ZIP de DXF)
              </button>
              <span className="text-[12px] text-[#9FE0B5]">Pagado. Puedes bajar los tres formatos de este diseño durante 24 horas sin costo extra.</span>
            </div>
          )
        return (
          <div id="descargar-mueble" className="flex scroll-mt-24 flex-col gap-2">
            <button
              type="button"
              disabled={cobrando || !!m.errores.length || !m.piezas.length}
              onClick={async () => {
                setCobrando(true)
                setAvisoCobro(null)
                const r = await cobrarDescargaMueble(claveCobro, `${nombre} ${medidasTxt}, ${opciones.grosor} mm`, herramientaCobro, m.piezas.length)
                setCobrando(false)
                setRecargaSaldo((n) => n + 1)
                if (!r.ok) return setAvisoCobro({ texto: r.mensaje, login: r.noAutenticado, creditos: r.saldoInsuficiente })
                setPagados((p) => ({ ...p, [claveCobro]: true }))
                alPagar?.()
                trackHerramienta("descarga")
                avisarUso("descarga")
                exportar("dxf")
              }}
              className="rounded-[8px] bg-[#C2560A] px-3 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-50"
            >
              {cobrando ? "Cobrando…" : incluidoPlan ? "Descargar archivos, planos y etiquetas · incluido en tu plan" : `Descargar archivos, planos y etiquetas · ${textoCreditos(costoCreditos)} (${precioCreditosTexto(costoCreditos)})`}
            </button>
            {avisoCobro && (
              <span className="text-[12px] text-[#F6B8AE]" role="status" data-testid="aviso-cobro">
                {avisoCobro.login ? "Para bajar los archivos entra a tu cuenta: crearla es gratis y tu diseño se queda guardado en este equipo." : avisoCobro.texto}
                <LigasCuenta locale={locale} login={avisoCobro.login} creditos={avisoCobro.creditos} />
              </span>
            )}
            <span className="text-[12px] text-[#8A97AB]">
              Ver el armado, las medidas y el material es gratis. Con plan Taller ({PRECIO_PLAN.taller} al mes) los archivos van incluidos:{" "}
              <Link href={`/${locale}/servicios/cotizador-cnc#planes`} className="underline">ver planes</Link>. Si no tienes máquina, Fabrícamelo es sin costo.
            </span>
          </div>
        )
      }}
    />
    </>
  )
}
