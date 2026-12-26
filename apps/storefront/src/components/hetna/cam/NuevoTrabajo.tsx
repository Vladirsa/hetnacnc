"use client"

// «Nuevo trabajo»: lo primero que se define es qué se va a hacer (una cara, dos caras o giratorio) y con
// qué material. Es un borrador: nada cambia en el proyecto hasta pulsar «Empezar».
import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"

import { T, useT } from "@/components/hetna/i18n/Idioma"
import { NOMBRE_VOLTEO, VOLTEOS } from "@/lib/cam/doble-cara"
import { CARAS, GIROS_Z, escalaParaMaterial, loQueNoCabe, medidasDeSTL, medidasGiradas, secuenciaDeGiro, type CaraArriba, type MaterialModelo } from "@/lib/cam/orientar-modelo"
import { mandarALaboratorio, trabajoLabDe } from "@/lib/generador/aLaboratorio"
import { lienzoDesplegado, radioDeGiro, type ProyectoCam, type TipoTrabajo } from "@/lib/cam/proyecto-campos"

import { CampoMedida, MATERIALES } from "./BarraProyecto"
import { DibujoGiratorio } from "./DibujoGiratorio"
import { leerProyecto, publicarProyecto } from "./proyecto-cam"

const VistaModelo3D = dynamic(() => import("./VistaModelo3D"), { ssr: false })

const TARJETAS: { tipo: TipoTrabajo; nombre: string; nota: string; icono: string }[] = [
  { tipo: "un_lado", nombre: "Placa plana (1 lado)", nota: "MDF, triplay, acrílico: corte y tallado por una cara", icono: "M3 9l9-4 9 4-9 4zM3 9v4l9 4 9-4V9" },
  { tipo: "doble_cara", nombre: "Frente y reverso (2 lados)", nota: "Se maquinan las dos caras; la pieza se voltea entre una y otra", icono: "M3 8l9-4 9 4-9 4zM3 8v3l9 4 9-4V8M7 17a6 3 0 0 0 10 0" },
  { tipo: "giratorio", nombre: "Giratorio (4.º eje)", nota: "Piezas torneadas: patas, columnas, cilindros", icono: "M4 8h14a2 4 0 0 1 0 8H4a2 4 0 0 1 0-8zM1 12h22" },
]

const boton = (activo: boolean) => `min-h-[34px] rounded-[6px] border px-2.5 text-[12.5px] ${activo ? "border-[#F28A3C] bg-[#F28A3C]/15 text-white" : "border-[#2B3648] bg-[#0D1015] text-white/80"}`

export function NuevoTrabajo({ hayDibujo, alCerrar, alEmpezar }: { hayDibujo: boolean; alCerrar: () => void; alEmpezar: (vaciar: boolean) => void }) {
  const t = useT()
  // sin material elegido se propone MDF (el más común en router): queda a la vista y se cambia de un toque
  const [b, setB] = useState<ProyectoCam>(() => { const p = leerProyecto(); return { ...p, material: p.material || "mdf" } })
  const [vaciar, setVaciar] = useState(false)
  const cambiar = (c: ProyectoCam) => setB((x) => ({ ...x, ...c }))
  const tipo: TipoTrabajo = b.tipoTrabajo ?? "un_lado"
  const pulgadas = b.unidades === "in"
  const lienzo = tipo === "giratorio" ? lienzoDesplegado(b) : null
  const falta = tipo === "giratorio" ? !lienzo : !(Number(b.ancho) > 0 && Number(b.alto) > 0 && Number(b.espesor) > 0)

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); alCerrar() }
    }
    window.addEventListener("keydown", alTeclear, true)
    return () => window.removeEventListener("keydown", alTeclear, true)
  }, [alCerrar])

  // Importar un modelo 3D (STL, OBJ, STEP): se guarda el trabajo y el modelo se abre en «3 y 4 ejes»
  // con el material ya puesto: placa → por arriba (3 ejes); giratorio → montado en la barra (4.º eje).
  const { locale } = useParams<{ locale: string }>()
  const entradaModelo = useRef<HTMLInputElement>(null)
  const [estadoModelo, setEstadoModelo] = useState("")
  const [modelo, setModelo] = useState<{ archivo: File; datos: ArrayBuffer; medidas: [number, number, number] | null } | null>(null)
  const [cara, setCara] = useState<CaraArriba>("arriba")
  const [giroZ, setGiroZ] = useState(0)
  const [escala, setEscala] = useState(1)
  const giros = secuenciaDeGiro(cara, giroZ)
  const material: MaterialModelo = (() => {
    const w = trabajoLabDe({ ...b, tipoTrabajo: tipo })
    return w.tipo === "giratorio" ? (w.cuadrado ? { tipo: "giratorio", lado: w.diametro, largo: w.largo } : { tipo: "giratorio", diametro: w.diametro, largo: w.largo }) : { tipo: "plano", ancho: w.ancho, alto: w.alto, espesor: w.espesor }
  })()
  // medidas del modelo ya girado y escalado, en mm (los STL no guardan unidades: se toman como mm)
  const girado = modelo?.medidas ? medidasGiradas(modelo.medidas, giros) : null
  const final = girado ? (girado.map((v) => v * escala) as [number, number, number]) : null
  const sobra = final ? loQueNoCabe(final, material) : []
  const paraAjustar = girado ? escalaParaMaterial(girado, material) : null
  const elegirModelo = async (archivo: File | undefined) => {
    if (!archivo) return
    if (!/\.(stl|obj|step|stp|iges|igs)$/i.test(archivo.name)) return setEstadoModelo("Ese archivo no es un modelo 3D. Usa STL, OBJ o STEP.")
    if (archivo.size > 80 * 1024 * 1024) return setEstadoModelo("El modelo pesa más de 80 MB. Redúcelo antes de subirlo.")
    const datos = await archivo.arrayBuffer()
    setModelo({ archivo, datos, medidas: /\.stl$/i.test(archivo.name) ? medidasDeSTL(datos) : null })
    setCara("arriba"); setGiroZ(0); setEscala(1); setEstadoModelo("")
  }
  const abrirModelo = async () => {
    if (!modelo) return
    setEstadoModelo("Abriendo el modelo…")
    const proyecto = { ...b, tipoTrabajo: tipo, ...(lienzo ? { ancho: lienzo.ancho, alto: lienzo.alto } : {}) }
    if (!falta) publicarProyecto(proyecto)
    const base = falta ? { tipo: tipo === "giratorio" ? ("giratorio" as const) : ("plano" as const), ...(tipo === "doble_cara" ? { dosCaras: true } : {}) } : trabajoLabDe({ ...b, tipoTrabajo: tipo })
    const ok = await mandarALaboratorio(modelo.archivo.name, modelo.datos.slice(0), locale || "mx", { ...base, giros, escala })
    if (!ok) setEstadoModelo("No se pudo abrir el modelo. Intenta de nuevo.")
  }

  const empezar = () => {
    if (falta) return
    // en giratorio el lienzo es el cilindro desenrollado
    publicarProyecto({ ...b, tipoTrabajo: tipo, ...(lienzo ? { ancho: lienzo.ancho, alto: lienzo.alto } : {}) })
    alEmpezar(hayDibujo && vaciar)
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-black/60 p-3 sm:p-6" onPointerDown={(e) => { if (e.target === e.currentTarget) alCerrar() }}>
      <div role="dialog" aria-modal="true" aria-label={t("Nuevo trabajo")} data-testid="nuevo-trabajo" className="w-full max-w-[820px] rounded-[14px] border border-[#2B3648] bg-[#111722] p-4 text-[13px] text-white shadow-2xl sm:p-5">
        <h2 className="m-0 text-[17px] font-bold"><T>Nuevo trabajo: define el material</T></h2>
        <p className="mb-3 mt-1 text-[12.5px] text-white/60"><T>Elige el tipo de trabajo y las medidas. Se puede cambiar después en «Configuración del material».</T></p>

        <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("Tipo de trabajo")}>
          {TARJETAS.map((c) => (
            <button key={c.tipo} type="button" role="radio" aria-checked={tipo === c.tipo} data-testid={`tipo-${c.tipo}`} onClick={() => cambiar({ tipoTrabajo: c.tipo })} className={`flex items-start gap-2.5 rounded-[10px] border p-3 text-left ${tipo === c.tipo ? "border-[#F28A3C] bg-[#F28A3C]/12 ring-1 ring-[#F28A3C]" : "border-[#2B3648] bg-[#0D1015] hover:border-[#F28A3C]/60"}`}>
              <svg viewBox="0 0 24 24" className="mt-0.5 h-8 w-8 shrink-0" fill="none" stroke={tipo === c.tipo ? "#F28A3C" : "#8A97AB"} strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d={c.icono} /></svg>
              <span>
                <b className="block text-[13.5px]"><T>{c.nombre}</T></b>
                <span className="block text-[11.5px] leading-snug text-white/60"><T>{c.nota}</T></span>
              </span>
            </button>
          ))}
        </div>

        {/* El material se elige aquí, de entrada: antes el trabajo arrancaba con «Material —» en la barra del proyecto */}
        <div className="mb-1 text-[12px] text-white/60"><T>Material</T></div>
        <div className="mb-3 flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Material")} data-testid="material-nuevo-trabajo">
          {MATERIALES.map(([id, nombre]) => (
            <button key={id} type="button" role="radio" aria-checked={b.material === id} onClick={() => cambiar({ material: id })} className={boton(b.material === id)}><T>{nombre}</T></button>
          ))}
        </div>

        <div className={`grid grid-cols-1 gap-4 ${tipo === "giratorio" ? "md:grid-cols-2" : ""}`}>
          <div>
            <div className="mb-1 text-[12px] text-white/60"><T>Unidades</T></div>
            <div className="mb-3 flex gap-1.5">
              {([["mm", "Milímetros"], ["in", "Pulgadas"]] as const).map(([u, nombre]) => (
                <button key={u} type="button" onClick={() => cambiar({ unidades: u })} aria-pressed={(b.unidades ?? "mm") === u} className={boton((b.unidades ?? "mm") === u)}><T>{nombre}</T></button>
              ))}
            </div>

            {tipo !== "giratorio" ? (
              <>
                <div className="mb-1 text-[12px] text-white/60"><T>Tamaño del material</T></div>
                <div className="mb-3 flex flex-wrap gap-3">
                  <CampoMedida etiqueta="Ancho (X)" mm={b.ancho} pulgadas={pulgadas} cambiar={(v) => cambiar({ ancho: v })} />
                  <CampoMedida etiqueta="Alto (Y)" mm={b.alto} pulgadas={pulgadas} cambiar={(v) => cambiar({ alto: v })} />
                  <CampoMedida etiqueta="Espesor (Z)" mm={b.espesor} pulgadas={pulgadas} cambiar={(v) => cambiar({ espesor: v })} />
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>Cero Z</T></div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {([["superficie", "Superficie del material"], ["cama", "Cama de la máquina"]] as const).map(([z, nombre]) => (
                    <button key={z} type="button" onClick={() => cambiar({ ceroZ: z })} aria-pressed={(b.ceroZ ?? "superficie") === z} className={boton((b.ceroZ ?? "superficie") === z)}><T>{nombre}</T></button>
                  ))}
                </div>
                {tipo === "doble_cara" && (
                  <>
                    <div className="mb-1 text-[12px] text-white/60"><T>Cómo volteas el tablero</T></div>
                    <div className="mb-3 flex flex-wrap gap-1.5">
                      {VOLTEOS.map((v) => (
                        <button key={v} type="button" onClick={() => cambiar({ volteo: v })} aria-pressed={(b.volteo ?? "horizontal") === v} className={boton((b.volteo ?? "horizontal") === v)}><T>{NOMBRE_VOLTEO[v]}</T></button>
                      ))}
                    </div>
                    <p className="mb-3 text-[11.5px] text-white/50"><T>Dibuja todo visto desde la cara A; en Maquinar eliges qué cara cortar y la B sale reflejada.</T></p>
                  </>
                )}
              </>
            ) : (
              <>
                <div className="mb-1 text-[12px] text-white/60"><T>Forma del material antes de tornear</T></div>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {([["redondo", "Redondo"], ["cuadrado", "Cuadrado (polín)"], ["rectangular", "Rectangular"]] as const).map(([f, nombre]) => (
                    <button key={f} type="button" onClick={() => cambiar({ tocho: f })} aria-pressed={(b.tocho ?? "redondo") === f} className={boton((b.tocho ?? "redondo") === f)}><T>{nombre}</T></button>
                  ))}
                </div>
                <div className="mb-3 flex flex-wrap items-end gap-3">
                  <CampoMedida etiqueta="Largo (L)" mm={b.largoCilindro} pulgadas={pulgadas} cambiar={(v) => cambiar({ largoCilindro: v })} />
                  <CampoMedida etiqueta="Diámetro (D)" mm={b.diametro} pulgadas={pulgadas} cambiar={(v) => cambiar({ diametro: v })} />
                  {(b.tocho ?? "redondo") !== "redondo" && <CampoMedida etiqueta={b.tocho === "cuadrado" ? "Lado del polín" : "Ancho del material"} mm={b.tochoLado} pulgadas={pulgadas} cambiar={(v) => cambiar({ tochoLado: v })} />}
                  {b.tocho === "rectangular" && <CampoMedida etiqueta="Alto del material" mm={b.tochoLado2} pulgadas={pulgadas} cambiar={(v) => cambiar({ tochoLado2: v })} />}
                </div>
                {(b.tocho ?? "redondo") !== "redondo" && radioDeGiro(b) !== null && <p className="-mt-2 mb-3 text-[11.5px] text-white/60"><T>Al girar, la esquina barre un radio de</T> <b className="font-mono text-white">{radioDeGiro(b)} mm</b></p>}
                <div className="mb-1 text-[12px] text-white/60"><T>El eje rotativo va montado</T></div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {([["Y", "A lo largo de Y"], ["X", "A lo largo de X"]] as const).map(([e, nombre]) => (
                    <button key={e} type="button" onClick={() => cambiar({ ejeGiro: e })} aria-pressed={(b.ejeGiro ?? "Y") === e} className={boton((b.ejeGiro ?? "Y") === e)}><T>{nombre}</T></button>
                  ))}
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>El mandril queda</T></div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {((b.ejeGiro ?? "Y") === "X" ? [["inicio", "A la izquierda"], ["fin", "A la derecha"]] : [["inicio", "Al frente"], ["fin", "Al fondo"]]).map(([m, nombre]) => (
                    <button key={m} type="button" onClick={() => cambiar({ mandril: m as "inicio" | "fin" })} aria-pressed={(b.mandril ?? "fin") === m} className={boton((b.mandril ?? "fin") === m)}><T>{nombre}</T></button>
                  ))}
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>Cero a lo largo del eje</T></div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {([["mandril", "En el mandril"], ["medio", "En el medio"], ["contrapunto", "En el contrapunto"]] as const).map(([c, nombre]) => (
                    <button key={c} type="button" onClick={() => cambiar({ ceroLargo: c })} aria-pressed={(b.ceroLargo ?? "contrapunto") === c} className={boton((b.ceroLargo ?? "contrapunto") === c)}><T>{nombre}</T></button>
                  ))}
                </div>
                <div className="mb-1 text-[12px] text-white/60"><T>Cero Z del giratorio</T></div>
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {([["eje", "En el centro del eje"], ["superficie", "En la superficie del cilindro"]] as const).map(([z, nombre]) => (
                    <button key={z} type="button" onClick={() => cambiar({ ceroZGiro: z })} aria-pressed={(b.ceroZGiro ?? "eje") === z} className={boton((b.ceroZGiro ?? "eje") === z)}><T>{nombre}</T></button>
                  ))}
                </div>
              </>
            )}
          </div>

          {tipo === "giratorio" && (
            <div className="flex flex-col gap-2">
              <div className="rounded-[10px] border border-[#2B3648] bg-[#0D1015] p-2.5"><DibujoGiratorio p={b} /></div>
              <p className="m-0 rounded-[8px] bg-[#0D1015] px-2.5 py-2 text-[12px] leading-snug text-white/70"><T>En giratorio dibujas sobre la superficie desenrollada del cilindro; la máquina enrolla el dibujo alrededor de la pieza.</T></p>
              {lienzo && (
                <p data-testid="nt-desplegado" className="m-0 rounded-[8px] bg-[#0D1015] px-2.5 py-2 text-[12px] leading-snug text-white">
                  <T>Superficie desenrollada:</T> <b className="font-mono">{lienzo.ancho} × {lienzo.alto} mm</b> <span className="text-white/50">(π × <T>diámetro</T> × <T>largo</T>; 360° = <T>una vuelta</T>)</span>
                </p>
              )}
            </div>
          )}
        </div>

        <div data-testid="nt-modelo3d" className="mt-3 flex flex-col gap-1.5 rounded-[10px] border border-[#2B3648] bg-[#0D1015] p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <b className="text-[13px]"><T>¿Ya tienes un modelo 3D?</T></b>
            <input ref={entradaModelo} type="file" accept=".stl,.obj,.step,.stp,.iges,.igs" className="hidden" data-testid="nt-archivo-modelo" onChange={(e) => { void elegirModelo(e.target.files?.[0]); e.target.value = "" }} />
            <button type="button" data-testid="nt-importar-modelo" onClick={() => entradaModelo.current?.click()} className="min-h-[34px] rounded-[8px] border border-[#F28A3C] px-3 text-[12.5px] font-bold text-[#F6B27A] hover:bg-[#F28A3C]/15">
              <T>{modelo ? "Cambiar de modelo" : "Importar modelo 3D (STL, OBJ, STEP)"}</T>
            </button>
            {modelo && <span data-testid="nt-modelo-nombre" className="min-w-0 truncate font-mono text-[12px] text-white/80">{modelo.archivo.name}</span>}
          </div>
          {modelo && (
            <div data-testid="nt-orientar" className="mt-1 grid grid-cols-1 gap-3 border-t border-[#2B3648] pt-2.5 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <div>
                  <span className="mb-1 block text-[12px] text-white/60"><T>Orientación inicial: ¿qué cara del modelo ve hacia arriba?</T></span>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Orientación inicial")}>
                    {CARAS.map((c) => (
                      <button key={c.cara} type="button" role="radio" aria-checked={cara === c.cara} data-testid={`nt-cara-${c.cara}`} onClick={() => setCara(c.cara)} className={boton(cara === c.cara)}><T>{c.nombre}</T></button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="mb-1 block text-[12px] text-white/60"><T>Rotación sobre el eje Z</T></span>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={t("Rotación sobre el eje Z")}>
                    {GIROS_Z.map((g) => (
                      <button key={g} type="button" role="radio" aria-checked={giroZ === g} data-testid={`nt-giro-${g}`} onClick={() => setGiroZ(g)} className={`${boton(giroZ === g)} font-mono`}>{g > 0 ? `+${g}` : g}°</button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-2">
                {final && girado ? (
                  <>
                    <span className="block text-[12px] text-white/60"><T>Tamaño del modelo (las tres medidas cambian juntas)</T></span>
                    <div className="flex flex-wrap items-end gap-2">
                      {(tipo === "giratorio" ? ["Largo (X)", "Y", "Z"] : ["X", "Y", "Z"]).map((n, k) => (
                        <label key={n} className="flex flex-col text-[11.5px] text-white/60">
                          <T>{n}</T>
                          <input type="number" min={0.01} step="any" data-testid={`nt-tam-${k}`} disabled={!(girado[k] > 0)} value={+final[k].toFixed(3)} onChange={(e) => { const v = Number(e.target.value); if (v > 0 && girado[k] > 0) setEscala(Math.max(0.001, Math.min(1000, v / girado[k]))) }} className="h-[34px] w-[92px] rounded-[6px] border border-[#2B3648] bg-[#111722] px-2 font-mono text-[12.5px] text-white" />
                        </label>
                      ))}
                      <span className="pb-2 text-[12px] text-white/50">mm</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button type="button" data-testid="nt-ajustar" disabled={!paraAjustar} onClick={() => paraAjustar && setEscala(paraAjustar)} className={`${boton(false)} disabled:opacity-40`}><T>Ajustar al material</T></button>
                      <button type="button" data-testid="nt-original" onClick={() => setEscala(1)} className={boton(false)}><T>Tamaño original</T></button>
                      <span className="font-mono text-[12px] text-white/60">{(escala * 100).toFixed(1)} %</span>
                    </div>
                    {tipo === "giratorio" && !(material.tipo === "giratorio" && material.lado) && <span data-testid="nt-ocupa" className="text-[12px] text-white/70"><T>Diámetro que ocupa al girar (como máximo):</T> <b className="font-mono">{Math.hypot(final[1], final[2]).toFixed(1)} mm</b></span>}
                    {sobra.length > 0 && <span data-testid="nt-no-cabe" role="alert" className="text-[12px] text-[#F6C79B]"><T>No cabe en el material por:</T> {sobra.map((x) => t(x)).join(", ")}. <T>Pulsa «Ajustar al material» o cambia las medidas de arriba.</T></span>}
                  </>
                ) : (
                  <span className="text-[12px] leading-snug text-white/65"><T>De este formato no se pueden leer las medidas aquí: el tamaño se ajusta en la pantalla siguiente.</T></span>
                )}
              </div>
              {modelo.medidas && (
                <div className="md:col-span-2">
                  <div className="h-[260px] overflow-hidden rounded-[10px] border border-[#2B3648] bg-[#0D1015]"><VistaModelo3D datos={modelo.datos} giros={giros} escala={escala} material={material} /></div>
                  <span className="mt-1 block text-[11.5px] text-white/55"><T>{tipo === "giratorio" ? material.tipo === "giratorio" && material.lado ? "Azul: tu modelo. Naranja: la barra cuadrada. Rojo: el eje de giro. Arrastra para girar la vista." : "Azul: tu modelo. Naranja: la barra. Rojo: el eje de giro. Arrastra para girar la vista." : "Azul: tu modelo. Naranja: el bloque de material. Arrastra para girar la vista."}</T></span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2 md:col-span-2">
                <button type="button" data-testid="nt-abrir-modelo" onClick={() => void abrirModelo()} className="min-h-[38px] rounded-[8px] bg-[#F07A1A] px-4 text-[13px] font-bold text-white hover:bg-[#D96A10]"><T>Abrir el modelo y maquinar →</T></button>
                <span className="text-[12px] text-white/55"><T>Los STL no guardan unidades: se toman como milímetros.</T></span>
              </div>
            </div>
          )}
          <span className="text-[12px] leading-snug text-white/65">
            <T>{tipo === "giratorio" ? "Se monta en la barra con el diámetro y el largo de arriba y se maquina girando (4.º eje). Ahí lo orientas, lo escalas y eliges el eje de giro." : tipo === "doble_cara" ? "Se abre para maquinarlo por las dos caras (3 ejes): primero la cara A, volteas el material y después la cara B. La pieza queda colgada de un marco con puentes." : "Se coloca en el bloque de arriba y se maquina por arriba (3 ejes). Ahí lo orientas, lo escalas y eliges qué tan hondo queda."}</T>
          </span>
          {estadoModelo && <span role="status" className="text-[12px] text-[#F6C79B]"><T>{estadoModelo}</T></span>}
        </div>

        {hayDibujo && (
          <label className="mt-3 flex items-center gap-2 text-[12.5px] text-white/80">
            <input type="checkbox" data-testid="nt-vaciar" className="h-4 w-4 accent-[#F28A3C]" checked={vaciar} onChange={(e) => setVaciar(e.target.checked)} />
            <T>Empezar con el lienzo vacío (borra el dibujo actual; se puede deshacer con Ctrl+Z)</T>
          </label>
        )}
        <div className="mt-4 flex items-center justify-end gap-2">
          {falta && <span className="mr-auto text-[12px] text-[#F6C79B]"><T>Faltan medidas para empezar.</T></span>}
          <button type="button" onClick={alCerrar} className="min-h-[38px] rounded-[8px] border border-[#2B3648] px-4 font-semibold text-white/80 hover:text-white"><T>Cancelar</T></button>
          <button type="button" data-testid="nt-empezar" onClick={empezar} disabled={falta} className="min-h-[38px] rounded-[8px] bg-[#F07A1A] px-5 font-bold text-white hover:bg-[#D96A10] disabled:opacity-40"><T>Empezar</T></button>
        </div>
      </div>
    </div>
  )
}
