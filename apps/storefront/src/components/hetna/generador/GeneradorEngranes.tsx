"use client"

// Engranes (2D Studio): engranes rectos de evolvente que sí engranan, solos o
// en par con la distancia entre centros ya calculada. Además del archivo de
// corte: vista 3D con su espesor sobre la mesa de la máquina (STL para
// imprimir), plano técnico con corte A-A y cotas, resultados (diámetros y
// medida sobre k dientes para revisar con calibrador) y la comprobación del
// diseño según se fabrique en impresora 3D o en CNC/láser.
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { useDeferredValue, useMemo, useState } from "react"
import dynamic from "next/dynamic"

import { CampoNum, Interruptor, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { hacerEngranes, type OpcionesEngrane } from "@/lib/generador/engranes"
import { type Proceso, datosTecnicos, medidaSobreDientes } from "@/lib/generador/engranes-tecnico"
import { extruir } from "@/lib/generador/extruir"
import { mallaSTL } from "@/lib/generador/vectores"

import { PlanoEngrane } from "./PlanoEngrane"
import { Visor3D } from "./Visor3D"

const Malla3D = dynamic(() => import("./Malla3D"), { ssr: false })

const mm2 = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString("es-MX", { maximumFractionDigits: 2 })} mm`

export function GeneradorEngranes({ cabecera }: { cabecera?: React.ReactNode }) {
  const t = useT()
  const [proceso, setProceso] = useState<Proceso>("impresion")
  const [dientes, setDientes] = useState("24")
  const [modulo, setModulo] = useState("2")
  const [presion, setPresion] = useState<"14.5" | "20" | "25">("20")
  const [juego, setJuego] = useState("0.15")
  const [espesor, setEspesor] = useState("10")
  const [boquilla, setBoquilla] = useState("0.4")
  const [fresa, setFresa] = useState("3.175")
  const [barreno, setBarreno] = useState("8")
  const [cunero, setCunero] = useState(false)
  const [rayos, setRayos] = useState("0")
  const [par, setPar] = useState(true)
  const [dientesPar, setDientesPar] = useState("12")
  const [barrenoPar, setBarrenoPar] = useState("6")
  // k elegido a mano, ligado a los dientes y la presión con que se eligió
  const [kElegido, setKElegido] = useState<{ k: number; clave: string } | null>(null)

  const opciones: OpcionesEngrane = useMemo(
    () => ({
      dientes: numero(dientes) || 24,
      modulo: Math.max(0.3, numero(modulo) || 2),
      presion: numero(presion),
      juego: Math.min(Math.max(0, numero(juego) || 0), 2),
      barreno: Math.max(0, numero(barreno) || 0),
      cunero,
      rayos: Math.round(numero(rayos) || 0),
      par,
      dientesPar: numero(dientesPar) || 12,
      barrenoPar: Math.max(0, numero(barrenoPar) || 0),
    }),
    [dientes, modulo, presion, juego, barreno, cunero, rayos, par, dientesPar, barrenoPar],
  )
  const b = Math.max(1, Math.min(200, numero(espesor) || 10))
  const r = useMemo(() => hacerEngranes(opciones), [opciones])
  const z = Math.round(Math.max(6, Math.min(200, opciones.dientes)))
  const z2 = Math.round(Math.max(6, Math.min(200, opciones.dientesPar)))

  const tec = useMemo(
    () =>
      datosTecnicos({
        dientes: z,
        modulo: opciones.modulo,
        presion: opciones.presion,
        juego: opciones.juego,
        barreno: opciones.barreno,
        espesor: b,
        proceso,
        boquilla: Math.max(0.1, numero(boquilla) || 0.4),
        fresa: Math.max(0.1, numero(fresa) || 3.175),
        dientesPar: par ? z2 : undefined,
      }),
    [z, z2, opciones, b, proceso, boquilla, fresa, par],
  )
  // sólo los k en que las bocas del calibrador tocan la evolvente: db ≤ √(db² + Wk²) ≤ da
  const kValidos = useMemo(() => {
    const m = opciones.modulo
    const db = m * z * Math.cos((opciones.presion * Math.PI) / 180)
    const da = m * z + 2 * m
    const lista: number[] = []
    for (let n = 2; n <= Math.max(2, Math.floor(z / 2)); n++) {
      const w = medidaSobreDientes(z, m, opciones.presion, n)
      if (Math.hypot(db, w) <= da) lista.push(n)
    }
    if (!lista.includes(tec.k)) lista.push(tec.k)
    return lista.sort((x, y) => x - y)
  }, [z, opciones.modulo, opciones.presion, tec.k])
  const claveK = `${z}/${opciones.presion}`
  const k = kElegido && kElegido.clave === claveK && kValidos.includes(kElegido.k) ? kElegido.k : tec.k
  const wk = medidaSobreDientes(z, opciones.modulo, opciones.presion, k, opciones.juego)
  const wkSinJuego = medidaSobreDientes(z, opciones.modulo, opciones.presion, k)

  // la vista 3D se arma con el valor diferido: escribir no se traba con engranes grandes
  const dibujoDiferido = useDeferredValue(r.dibujo)
  const bDiferido = useDeferredValue(b)
  const malla = useMemo(() => extruir(dibujoDiferido, { alto: bDiferido, base: 0, margenBase: 0, redondearBase: 0, espejo: false }).malla, [dibujoDiferido, bDiferido])
  const fallas = tec.comprobaciones.filter((c) => !c.ok).length

  const panel = (
    <div className="flex flex-col gap-4">
      <Seccion titulo="¿Cómo lo vas a fabricar?">
        <Opciones opciones={[{ id: "impresion", nombre: "Impresión 3D" }, { id: "cnc", nombre: "CNC o láser" }]} valor={proceso} cambiar={setProceso} />
      </Seccion>
      <Seccion titulo="Engrane" nota="El módulo es el tamaño del diente: dos engranes sólo engranan si tienen el mismo módulo.">
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Dientes" valor={dientes} cambiar={setDientes} sufijo="" paso={1} min={6} />
          <CampoNum etiqueta="Módulo" valor={modulo} cambiar={setModulo} paso={0.5} min={0.5} />
          <CampoNum etiqueta="Espesor" valor={espesor} cambiar={setEspesor} paso={1} min={1} />
          <CampoNum etiqueta="Juego entre dientes" valor={juego} cambiar={setJuego} paso={0.05} min={0} />
        </div>
      </Seccion>
      <Seccion titulo="Ángulo de presión" nota="20° es el estándar. 14.5° para engranes antiguos; 25° para dientes más fuertes.">
        <Opciones opciones={[{ id: "14.5", nombre: "14.5°" }, { id: "20", nombre: "20°" }, { id: "25", nombre: "25°" }]} valor={presion} cambiar={setPresion} />
      </Seccion>
      <Seccion titulo={proceso === "impresion" ? "Impresora" : "Herramienta"} nota={proceso === "impresion" ? "Con 0.15–0.2 mm de juego los engranes impresos giran sin trabarse." : "La fresa debe caber en el hueco entre dientes. Con láser, el juego compensa el ancho del corte."}>
        {proceso === "impresion" ? (
          <CampoNum etiqueta="Boquilla" valor={boquilla} cambiar={setBoquilla} paso={0.2} min={0.2} />
        ) : (
          <CampoNum etiqueta="Diámetro de la fresa" valor={fresa} cambiar={setFresa} />
        )}
      </Seccion>
      <Seccion titulo="Centro">
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Barreno" valor={barreno} cambiar={setBarreno} paso={1} min={0} />
          <CampoNum etiqueta="Rayos" valor={rayos} cambiar={setRayos} sufijo="" paso={1} min={0} />
        </div>
        <Interruptor etiqueta="Cuñero en el barreno" activo={cunero} cambiar={setCunero} />
      </Seccion>
      <Seccion titulo="Par">
        <Interruptor etiqueta="Agregar el engrane que engrana" activo={par} cambiar={setPar} />
        {par && (
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Dientes del par" valor={dientesPar} cambiar={setDientesPar} sufijo="" paso={1} min={6} />
            <CampoNum etiqueta="Barreno del par" valor={barrenoPar} cambiar={setBarrenoPar} paso={1} min={0} />
          </div>
        )}
      </Seccion>

      <div className="flex flex-col gap-2 rounded-[12px] border border-[#2A3648] bg-[#0F151E] p-3" data-testid="resultados-engrane">
        <span className="text-[12px] font-bold uppercase tracking-wider text-[#FF9F57]"><T>Resultados</T></span>
        <dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[12.5px]">
          {(
            [
              ["Diámetro primitivo", mm2(tec.primitivo)],
              ["Diámetro exterior", mm2(tec.cabeza)],
              ["Diámetro de pie", mm2(tec.pie)],
              ["Diámetro base", mm2(tec.base)],
              ["Paso", mm2(tec.paso)],
              ...(tec.par
                ? ([
                    ["Entre centros", mm2(tec.par.distancia)],
                    ["Relación", `1 : ${tec.par.relacion.toFixed(2)}`],
                    ["Recubrimiento", tec.par.recubrimiento.toFixed(2)],
                  ] as [string, string][])
                : []),
            ] as [string, string][]
          ).map(([n, v]) => (
            <div key={n} className="flex flex-col">
              <dt className="text-[11px] text-[#8A97AB]"><T>{n}</T></dt>
              <dd className="m-0 font-semibold text-white">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-1 rounded-[10px] bg-[#1C2431] p-2.5 text-[12.5px]">
          <div className="flex flex-wrap items-center gap-2 text-white">
            <b><T>Medida sobre</T></b>
            <select value={k} onChange={(e) => setKElegido({ k: Number(e.target.value), clave: claveK })} className="rounded-[6px] bg-[#0F151E] px-1.5 py-0.5 text-white" aria-label={t("Dientes que abarca el calibrador")}>
              {kValidos.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
            <b><T>dientes</T>: {wk > 0 ? mm2(wk) : "—"}</b>
          </div>
          <p className="m-0 mt-1 text-[11.5px] leading-snug text-[#8A97AB]">
            <T>{`Mide con calibrador sobre ${k} dientes, con las bocas planas en los flancos. Con el juego de ${opciones.juego} mm debe dar ${mm2(wk)} (sin juego: ${mm2(wkSinJuego)}).`}</T>
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-2 rounded-[12px] border border-[#2A3648] bg-[#0F151E] p-3" data-testid="comprobacion-engrane">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-bold uppercase tracking-wider text-[#FF9F57]"><T>Comprobación del diseño</T></span>
          <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${fallas ? "bg-[#3A2A10] text-[#F5C451]" : "bg-[#12301F] text-[#9BE3B8]"}`}>
            {fallas ? <T>{`${fallas} por revisar`}</T> : "OK"}
          </span>
        </div>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {tec.comprobaciones.map((c) => (
            <li key={c.titulo} className="flex gap-2 text-[12px] leading-snug">
              <span aria-hidden="true" className={c.ok ? "text-[#30A46C]" : "text-[#F5C451]"}>{c.ok ? "✓" : "⚠"}</span>
              <span>
                <b className="text-white"><T>{c.titulo}</T></b> <span className="text-[#8A97AB]"><T>{c.detalle}</T></span>
              </span>
            </li>
          ))}
        </ul>
        <p className="m-0 text-[11px] leading-snug text-[#6B7A90]">
          <T>Perfil de evolvente sin corrimiento; el pie del diente es un arco simplificado. Sirve para prototipos y piezas de carga ligera.</T>
        </p>
      </div>
    </div>
  )

  return (
    <Estudio2D
      titulo="Engranes"
      acento="2D · 3D"
      subtitulo="Engranes rectos que sí engranan, con plano técnico"
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" />
          <circle cx="12" cy="12" r="7" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          {panel}
        </>
      }
      dibujo={r.dibujo}
      avisos={[]}
      archivo={`engrane-${z}d-m${opciones.modulo}${par ? `-y-${z2}d` : ""}`}
      pieza={`Engrane de ${z} dientes, módulo ${opciones.modulo}, ${b} mm de espesor${par ? ` y su par de ${z2}` : ""}`}
      datos={[
        ["Ø exterior", mm2(tec.cabeza)],
        ["Ø pie", mm2(tec.pie)],
        [`W${k}`, wk > 0 ? mm2(wk) : "—"],
        ...(tec.par ? ([["Entre centros", mm2(tec.par.distancia)]] as [string, string][]) : []),
      ]}
      nombre3D="Engrane 3D"
      vista3D={
        malla.tris.length ? (
          <Visor3D oscuro alto="h-full min-h-[260px]">
            <Malla3D oscuro tris={malla.tris} />
          </Visor3D>
        ) : undefined
      }
      stl={() => (malla.tris.length ? mallaSTL(malla) : null)}
      plano={<PlanoEngrane opciones={opciones} espesor={b} datos={tec} />}
    />
  )
}
