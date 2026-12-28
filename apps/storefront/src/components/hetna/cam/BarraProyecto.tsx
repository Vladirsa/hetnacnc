"use client"

// Franja del proyecto compartido (debajo de la barra del CAM): material, espesor y las medidas del área
// de trabajo se capturan aquí una vez y los usan Diseñar, Relieve y 2D. Sólo aparece en las herramientas
// que los ocupan. El botón «Configuración del material» abre el panel completo (como el de Vectric).
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { NOMBRE_ORIGEN_XY, NOMBRE_TIPO_TRABAJO as NOMBRE_TIPO, ORIGENES_XY, TIPOS_TRABAJO, lienzoDesplegado, radioDeGiro, resumenMedidas, type CeroZ, type TipoTrabajo } from "@/lib/cam/proyecto-campos"
import { useEffect, useState } from "react"

import { alternarProyectoAsomado, usePantallaCompleta, useProyectoAsomado } from "./PantallaCompletaCam"
import { NOMBRE_VOLTEO, VOLTEOS } from "@/lib/cam/doble-cara"

import { DibujoGiratorio } from "./DibujoGiratorio"

import { publicarProyecto, useProyectoCam } from "./proyecto-cam"

export const MATERIALES = [
  ["mdf", "MDF"],
  ["pino", "Pino"],
  ["encino", "Encino"],
  ["acrilico", "Acrílico"],
  ["aluminio", "Aluminio"],
] as const

const NOTA_TIPO: Record<TipoTrabajo, string> = {
  un_lado: "Se corta por una cara.",
  doble_cara: "En el CAM 2D eliges qué cara maquinar; la cara B sale reflejada según el volteo. Dibuja todo visto desde la cara A.",
  giratorio: "Captura el largo y el diámetro del cilindro: el lienzo pasa a ser el cilindro desenrollado. El G-code de 4.º eje se genera en Maquinar → Torno o 3 y 4 ejes.",
}

const MM_POR_PULGADA = 25.4

/** Campo numérico que muestra el valor en la unidad elegida y guarda siempre en mm. */
export function CampoMedida({ etiqueta, mm, pulgadas, cambiar, permitirCero }: { etiqueta: string; mm?: number; pulgadas: boolean; cambiar: (mm: number) => void; permitirCero?: boolean }) {
  const mostrar = (v?: number) => (v === undefined ? "" : String(pulgadas ? Math.round((v / MM_POR_PULGADA) * 1000) / 1000 : v))
  const [texto, setTexto] = useState(mostrar(mm))
  useEffect(() => setTexto(mostrar(mm)), [mm, pulgadas]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className="flex flex-col gap-1 text-[12px]">
      <span className="text-white/60"><T>{etiqueta}</T></span>
      <span className="flex items-center gap-1">
        <input
          inputMode="decimal"
          value={texto}
          onChange={(e) => {
            const v = e.target.value.replace(",", ".")
            setTexto(v)
            const n = Number(v)
            if (n > 0 || (permitirCero && n === 0 && v.trim() !== "")) cambiar(pulgadas ? n * MM_POR_PULGADA : n)
          }}
          className="min-h-[34px] w-24 rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2 text-white"
        />
        <span className="text-white/60">{pulgadas ? "in" : "mm"}</span>
      </span>
    </label>
  )
}

/** Resumen del proyecto para la barra de abajo de una herramienta en pantalla completa: «Pino · 18 mm · 600 × 400 mm».
 *  Al tocarlo asoma (o esconde) la franja «Mi proyecto» sin salir de la pantalla completa. */
export function ResumenProyecto() {
  const t = useT()
  const p = useProyectoCam()
  const completa = usePantallaCompleta()
  const asomada = useProyectoAsomado()
  if (!completa) return null
  const pulgadas = p.unidades === "in"
  const u = pulgadas ? "in" : "mm"
  const n = (mm: number) => String(pulgadas ? Math.round((mm / MM_POR_PULGADA) * 1000) / 1000 : Math.round(mm * 100) / 100)
  const material = MATERIALES.find(([id]) => id === p.material)?.[1]
  const partes = [
    material ? t(material) : "",
    Number(p.espesor) > 0 ? `${n(Number(p.espesor))} ${u}` : "",
    Number(p.ancho) > 0 && Number(p.alto) > 0 ? `${n(Number(p.ancho))} × ${n(Number(p.alto))} ${u}` : "",
  ].filter(Boolean)
  return (
    <button
      type="button"
      data-testid="resumen-proyecto"
      aria-expanded={asomada}
      onClick={alternarProyectoAsomado}
      title={t(asomada ? "Esconder «Mi proyecto»" : "Cambiar material, espesor o medidas sin salir de la pantalla completa")}
      className={`h-7 max-w-[260px] shrink-0 truncate rounded-[7px] border px-2 text-[11.5px] font-semibold ${asomada ? "border-[#F07A1A] bg-[#F07A1A]/15 text-[#F28A3C]" : "border-[#2B3648] bg-[#0D1015] text-[#C5CEDB] hover:text-white"}`}
    >
      {partes.length ? partes.join(" · ") : t("Mi proyecto")} {asomada ? "▴" : "▾"}
    </button>
  )
}

export function BarraProyecto() {
  const t = useT()
  const completa = usePantallaCompleta()
  const asomada = useProyectoAsomado()
  const p = useProyectoCam()
  const [texto, setTexto] = useState("")
  const [abierto, setAbierto] = useState(false)
  useEffect(() => setTexto(p.espesor !== undefined ? String(p.espesor) : ""), [p.espesor])
  const pulgadas = p.unidades === "in"
  const tipo: TipoTrabajo = p.tipoTrabajo ?? "un_lado"
  const sobreTablero = (p.origenSobre ?? "pieza") === "tablero"
  return (
    <div data-barra-proyecto className={`relative border-b border-white/10 bg-[#111722] text-[12.5px] text-white/80 ${completa && !asomada ? "hidden" : ""}`}>
      {/* En celular la franja ocupaba cuatro renglones (147 px) y dejaba el lienzo en un tercio de la pantalla: ahí va
          compacta, en dos renglones (sin el rótulo y con la configuración resumida en sus medidas). */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-1.5 sm:gap-x-4 lg:px-4">
        <b className="hidden text-[#F28A3C] sm:inline"><T>Mi proyecto</T></b>
        <label className="flex items-center gap-1.5">
          <T>Material</T>
          <select
            value={p.material || ""}
            onChange={(e) => publicarProyecto({ material: e.target.value })}
            className="min-h-[30px] rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2 text-white"
          >
            {/* sin material elegido decía «—», que no se entendía: ahora invita a elegirlo */}
            {!p.material && <option value="">{t("Elige…")}</option>}
            {MATERIALES.map(([id, nombre]) => (
              <option key={id} value={id}>{nombre}</option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-1.5">
          <T>Espesor</T>
          <input
            inputMode="decimal"
            value={texto}
            onChange={(e) => {
              const v = e.target.value.replace(",", ".")
              setTexto(v)
              const n = Number(v)
              if (n > 0) publicarProyecto({ espesor: n })
            }}
            className="min-h-[30px] w-16 rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2 text-white"
            aria-label="Espesor en milímetros"
          />
          mm
        </label>
        <button
          type="button"
          onClick={() => setAbierto((a) => !a)}
          aria-expanded={abierto}
          aria-label={t("Configuración del material")}
          title={t("Configuración del material")}
          className="min-h-[30px] rounded-[6px] border border-[#2B3648] bg-[#0D1015] px-2.5 text-white hover:border-[#F28A3C]"
        >
          <span className="hidden sm:inline"><T>Configuración del material</T> <span className="font-mono text-white/60">· {resumenMedidas(p)}</span></span>
          <span className="font-mono sm:hidden" aria-hidden="true">⚙ {resumenMedidas(p).replace(/\s*×\s*/g, "×").replace(/\s*(mm|in)$/, "")}</span> {abierto ? "▴" : "▾"}
        </button>
        {/* aquí se acomodan los botones de envío del diseñador (Al CAM, Relieve 3D, Maquilar) */}
        <div id="hetna-envio-cam" className="ml-auto flex items-center gap-1" />
      </div>

      {abierto && (
        <div className="absolute left-2 top-full z-30 mt-1 w-[min(94vw,430px)] rounded-[10px] border border-[#2B3648] bg-[#151C29] p-3 shadow-2xl">
          <div className="mb-2 flex items-center justify-between">
            <b className="text-white"><T>Configuración del material</T></b>
            <button type="button" onClick={() => setAbierto(false)} className="min-h-[30px] rounded-[6px] px-2 text-white/70 hover:text-white" aria-label="Cerrar">✕</button>
          </div>

          <div className="mb-1 text-[12px] text-white/60"><T>Tipo de trabajo</T></div>
          <div className="mb-1 flex flex-wrap gap-1.5">
            {TIPOS_TRABAJO.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => publicarProyecto({ tipoTrabajo: t })}
                aria-pressed={tipo === t}
                className={`min-h-[34px] rounded-[6px] border px-2.5 ${tipo === t ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}
              >
                <T>{NOMBRE_TIPO[t]}</T>
              </button>
            ))}
          </div>
          <p className="mb-3 text-[11.5px] text-white/50"><T>{NOTA_TIPO[tipo]}</T></p>
          {tipo === "giratorio" && (() => {
            const lienzo = lienzoDesplegado(p)
            const yaPuesto = !!lienzo && p.ancho === lienzo.ancho && p.alto === lienzo.alto
            return (
              <div data-testid="config-giratorio" className="mb-3 rounded-[8px] border border-[#2B3648] bg-[#0D1015] p-2.5">
                <div className="mb-1 text-[12px] text-white/60"><T>Cilindro</T></div>
                <div className="mb-2 flex flex-wrap gap-3">
                  <CampoMedida etiqueta="Largo (L)" mm={p.largoCilindro} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ largoCilindro: v })} />
                  <CampoMedida etiqueta="Diámetro (D)" mm={p.diametro} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ diametro: v })} />
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>Forma del material antes de tornear</T></div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {([["redondo", "Redondo"], ["cuadrado", "Cuadrado (polín)"], ["rectangular", "Rectangular"]] as const).map(([f, nombre]) => (
                    <button key={f} type="button" onClick={() => publicarProyecto({ tocho: f })} aria-pressed={(p.tocho ?? "redondo") === f} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.tocho ?? "redondo") === f ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                      <T>{nombre}</T>
                    </button>
                  ))}
                </div>
                {(p.tocho ?? "redondo") !== "redondo" && (
                  <div className="mb-2 flex flex-wrap items-end gap-3">
                    <CampoMedida etiqueta={p.tocho === "cuadrado" ? "Lado del polín" : "Ancho del material"} mm={p.tochoLado} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ tochoLado: v })} />
                    {p.tocho === "rectangular" && <CampoMedida etiqueta="Alto del material" mm={p.tochoLado2} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ tochoLado2: v })} />}
                    {radioDeGiro(p) !== null && <span data-testid="radio-giro" className="pb-1.5 text-[11.5px] text-white/60"><T>Al girar, la esquina barre un radio de</T> <b className="font-mono text-white">{radioDeGiro(p)} mm</b></span>}
                  </div>
                )}
                <div className="mb-1 text-[12px] text-white/60"><T>El eje rotativo va montado</T></div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {([["Y", "A lo largo de Y (a lo largo de la mesa)"], ["X", "A lo largo de X (paralelo al puente)"]] as const).map(([e, nombre]) => (
                    <button key={e} type="button" onClick={() => publicarProyecto({ ejeGiro: e })} aria-pressed={(p.ejeGiro ?? "Y") === e} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.ejeGiro ?? "Y") === e ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                      <T>{nombre}</T>
                    </button>
                  ))}
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>El mandril queda</T></div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {((p.ejeGiro ?? "Y") === "X" ? [["inicio", "A la izquierda"], ["fin", "A la derecha"]] : [["inicio", "Al frente"], ["fin", "Al fondo"]] as const).map(([m, nombre]) => (
                    <button key={m} type="button" onClick={() => publicarProyecto({ mandril: m as "inicio" | "fin" })} aria-pressed={(p.mandril ?? "fin") === m} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.mandril ?? "fin") === m ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                      <T>{nombre}</T>
                    </button>
                  ))}
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>Cero a lo largo del eje</T></div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {([["mandril", "En el mandril"], ["medio", "En el medio"], ["contrapunto", "En el contrapunto"]] as const).map(([c, nombre]) => (
                    <button key={c} type="button" onClick={() => publicarProyecto({ ceroLargo: c })} aria-pressed={(p.ceroLargo ?? "contrapunto") === c} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.ceroLargo ?? "contrapunto") === c ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                      <T>{nombre}</T>
                    </button>
                  ))}
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>Cero Z del giratorio</T></div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {([["eje", "En el centro del eje"], ["superficie", "En la superficie del cilindro"]] as const).map(([z, nombre]) => (
                    <button key={z} type="button" onClick={() => publicarProyecto({ ceroZGiro: z })} aria-pressed={(p.ceroZGiro ?? "eje") === z} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.ceroZGiro ?? "eje") === z ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                      <T>{nombre}</T>
                    </button>
                  ))}
                </div>
                {(p.ceroZGiro ?? "eje") === "superficie" && (p.tocho ?? "redondo") !== "redondo" && (
                  <p className="mb-2 rounded-[6px] bg-[#2a1a0c] px-2 py-1.5 text-[11.5px] text-[#F6C79B]"><T>Con un polín cuadrado o rectangular no pongas el cero Z en la superficie: las esquinas sobresalen y la fresa se clavaría en ellas. Usa el centro del eje.</T></p>
                )}
                <div className="mb-2 rounded-[8px] border border-[#2B3648] bg-[#111722] p-2">
                  <DibujoGiratorio p={p} />
                </div>
                {lienzo ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span data-testid="lienzo-desplegado" className="text-[12.5px] text-white">
                      <T>Cilindro desenrollado:</T> <b className="font-mono">{lienzo.ancho} × {lienzo.alto} mm</b> <span className="text-white/50">(<T>una vuelta</T> = {lienzo.perimetro} mm)</span>
                    </span>
                    <button type="button" data-testid="usar-desplegado" disabled={yaPuesto} onClick={() => publicarProyecto({ ancho: lienzo.ancho, alto: lienzo.alto })} className="min-h-[30px] rounded-[6px] border border-[#F28A3C] bg-[#F28A3C]/15 px-2.5 text-[12px] font-semibold text-white disabled:border-[#2B3648] disabled:bg-transparent disabled:text-white/50">
                      <T>{yaPuesto ? "El lienzo ya tiene estas medidas" : "Usar como tamaño del lienzo"}</T>
                    </button>
                  </div>
                ) : (
                  <p className="text-[11.5px] text-white/50"><T>Captura el largo y el diámetro para ver el tamaño del cilindro desenrollado.</T></p>
                )}
                <p className="mt-1.5 text-[11.5px] text-white/50"><T>Estos datos los toma el Torno con su botón «Usar las medidas de Mi proyecto».</T></p>
              </div>
            )
          })()}
          {tipo === "doble_cara" && (
            <div data-testid="config-doble-cara" className="mb-3 rounded-[8px] border border-[#2B3648] bg-[#0D1015] p-2.5">
              <div className="mb-1 text-[12px] text-white/60"><T>Cómo volteas el tablero</T></div>
              <div className="mb-2 flex flex-wrap gap-1.5">
                {VOLTEOS.map((v) => (
                  <button key={v} type="button" onClick={() => publicarProyecto({ volteo: v })} aria-pressed={(p.volteo ?? "horizontal") === v} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.volteo ?? "horizontal") === v ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                    <T>{NOMBRE_VOLTEO[v]}</T>
                  </button>
                ))}
              </div>
              <div className="mb-1 text-[12px] text-white/60"><T>Cero Z al maquinar la cara B</T></div>
              <div className="mb-1 flex flex-wrap gap-1.5">
                {([["superficie", "Superficie del material"], ["cama", "Cama de la máquina"]] as [CeroZ, string][]).map(([z, nombre]) => (
                  <button key={z} type="button" onClick={() => publicarProyecto({ ceroZB: z })} aria-pressed={(p.ceroZB ?? p.ceroZ ?? "superficie") === z} className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.ceroZB ?? p.ceroZ ?? "superficie") === z ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#111722] text-white/80"}`}>
                    <T>{nombre}</T>
                  </button>
                ))}
              </div>
              <p className="text-[11.5px] text-white/50"><T>Con el cero en la cama en las dos caras, una diferencia de espesor del tablero no deja escalón donde se encuentran los cortes. Mide el espesor real con vernier.</T></p>
            </div>
          )}

          <div className="mb-1 text-[12px] text-white/60"><T>Tamaño del material</T></div>
          <div className="mb-2 flex flex-wrap gap-3">
            <CampoMedida etiqueta="Ancho (X)" mm={p.ancho} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ ancho: v })} />
            <CampoMedida etiqueta="Alto (Y)" mm={p.alto} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ alto: v })} />
            <CampoMedida etiqueta="Espesor (Z)" mm={p.espesor} pulgadas={pulgadas} cambiar={(v) => publicarProyecto({ espesor: v })} />
          </div>

          <div className="mb-1 text-[12px] text-white/60"><T>Unidades</T></div>
          <div className="mb-2 flex gap-1.5">
            {([["mm", "Milímetros"], ["in", "Pulgadas"]] as const).map(([u, nombre]) => (
              <button
                key={u}
                type="button"
                onClick={() => publicarProyecto({ unidades: u })}
                aria-pressed={(p.unidades ?? "mm") === u}
                className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.unidades ?? "mm") === u ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}
              >
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          <div className="mb-1 text-[12px] text-white/60"><T>Origen X/Y (el 0,0 de la pieza)</T></div>
          <div className="mb-2 flex items-start gap-3">
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Origen X/Y">
              {ORIGENES_XY.map((o) => {
                const activo = (p.origenXY ?? "ai") === o
                return (
                  <button
                    key={o}
                    type="button"
                    onClick={() => publicarProyecto({ origenXY: o })}
                    aria-pressed={activo}
                    aria-label={NOMBRE_ORIGEN_XY[o]}
                    title={NOMBRE_ORIGEN_XY[o]}
                    className={`h-9 w-9 rounded-[6px] border ${activo ? "border-[#F28A3C] bg-[#F28A3C]/25" : "border-[#2B3648] bg-[#0D1015]"}`}
                  >
                    <span className={`mx-auto block h-2.5 w-2.5 rounded-full ${activo ? "bg-[#F28A3C]" : "bg-white/40"}`} />
                  </button>
                )
              })}
            </div>
            <p className="text-[11.5px] text-white/50"><T>{sobreTablero ? "El 0,0 queda en este punto del TABLERO completo. Se aplica en el CAM 2D cuando «Mover el dibujo al origen» está activo." : "El 0,0 queda en este punto de la pieza dibujada. Se aplica en el CAM 2D cuando «Mover el dibujo al origen» está activo."}</T></p>
          </div>
          <div className="mb-1 text-[12px] text-white/60"><T>El origen se mide sobre</T></div>
          <div className="mb-1 flex flex-wrap gap-1.5">
            {([["pieza", "La pieza dibujada"], ["tablero", "El tablero completo"]] as ["pieza" | "tablero", string][]).map(([o, nombre]) => (
              <button
                key={o}
                type="button"
                onClick={() => publicarProyecto({ origenSobre: o })}
                aria-pressed={(p.origenSobre ?? "pieza") === o}
                className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.origenSobre ?? "pieza") === o ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}
              >
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          {(p.origenSobre ?? "pieza") === "tablero" && (
            <div className="mb-2">
              {!(Number(p.ancho) > 0 && Number(p.alto) > 0) && <p className="mb-1 text-[11.5px] text-[#F6B8AE]"><T>Captura arriba el ancho y el alto del tablero; sin ellos el origen se mide sobre la pieza.</T></p>}
              <div className="flex flex-wrap gap-3">
                <CampoMedida etiqueta="Pieza a X del tablero" mm={p.piezaX ?? 0} pulgadas={pulgadas} permitirCero cambiar={(mm) => publicarProyecto({ piezaX: mm })} />
                <CampoMedida etiqueta="Pieza a Y del tablero" mm={p.piezaY ?? 0} pulgadas={pulgadas} permitirCero cambiar={(mm) => publicarProyecto({ piezaY: mm })} />
              </div>
              <p className="mt-1 text-[11.5px] text-white/50"><T>Distancia de la esquina de abajo a la izquierda del tablero a la esquina de abajo a la izquierda de la pieza. Así el G-code sale con las coordenadas del tablero, como en Vectric.</T></p>
            </div>
          )}

          <div className="mb-1 text-[12px] text-white/60"><T>Cero Z</T></div>
          <div className="mb-1 flex flex-wrap gap-1.5">
            {([["superficie", "Superficie del material"], ["cama", "Cama de la máquina"]] as [CeroZ, string][]).map(([z, nombre]) => (
              <button
                key={z}
                type="button"
                onClick={() => publicarProyecto({ ceroZ: z })}
                aria-pressed={(p.ceroZ ?? "superficie") === z}
                className={`min-h-[34px] rounded-[6px] border px-2.5 ${(p.ceroZ ?? "superficie") === z ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`}
              >
                <T>{nombre}</T>
              </button>
            ))}
          </div>
          <p className="mb-2 text-[11.5px] text-white/50"><T>Con «Cama de la máquina» el programa de router sale con la cara de arriba del material en Z = espesor. En láser y plasma no aplica.</T></p>

          <p className="text-[11.5px] text-white/50"><T>Las medidas se guardan en milímetros; las pulgadas sólo cambian cómo se ven. Se comparten con Diseñar y la hoja de trabajo del CAM 2D.</T></p>
        </div>
      )}
    </div>
  )
}
