"use client"

// Férulas dentro del 3D Studio: el profesional elige la parte del cuerpo (brazo, pierna
// o pata de perro o gato), mete las medidas del paciente, la ventilación y las correas, y
// sale la férula con forma en 2 o 3 piezas (o plana, para moldear con calor, en los tipos
// rectos). Motor: lib/generador/ferulas.ts.
import { T } from "@/components/hetna/i18n/Idioma"
import { useDeferredValue, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"

import { Aviso, Boton, CampoNum, Datos, Seccion, TarjetaExport, descargar, numero, r1 } from "@/components/hetna/estudio3d/Controles"
import { mandarAFabricar } from "@/lib/generador/aCotizador"
import { FERULAS, GRUPOS_FERULA, MEDIDAS_INICIALES, TALLAS, type TipoFerula, type Ventilacion, hacerFerula, hacerFerula3D, medidasDeTalla, tipoFerula } from "@/lib/generador/ferulas"
import { zipPorPieza } from "@/lib/generador/multicolor"
import { dibujoDXF, dibujoSVG, mallaSTL } from "@/lib/generador/vectores"

const Estudio3D = dynamic(() => import("@/components/hetna/estudio3d/Estudio3D").then((m) => m.Estudio3D), { ssr: false })

const botonSel = (activo: boolean) =>
  `rounded-[8px] px-1.5 py-2 text-[12px] font-semibold ${activo ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`

// un color por pieza en la vista, para distinguirlas
const COLORES_PIEZA = ["#E8792B", "#5B8DEF", "#52B788"]

const VENTILACIONES: { id: Ventilacion; nombre: string }[] = [
  { id: "hexagonos", nombre: "Panal" },
  { id: "ovalos", nombre: "Óvalos" },
  { id: "circulos", nombre: "Círculos" },
  { id: "ninguna", nombre: "Sin huecos" },
]

export function GeneradorFerulas() {
  const { locale } = useParams<{ locale: string }>()
  const [tipo, setTipo] = useState<TipoFerula>("antebrazo")
  const [lado, setLado] = useState<"derecho" | "izquierdo">("derecho")
  const ini = MEDIDAS_INICIALES[tipo]
  const [circ, setCirc] = useState<string[]>(ini.circunferencias.map(String))
  const [largos, setLargos] = useState<string[]>(ini.largos.map(String))
  const [cobertura, setCobertura] = useState(String(ini.cobertura * 100))
  const [holgura, setHolgura] = useState("6")
  const [grosor, setGrosor] = useState("3")
  const [margen, setMargen] = useState(String(ini.margen))
  const [ventilacion, setVentilacion] = useState<Ventilacion>("hexagonos")
  const [hueco, setHueco] = useState(String(ini.hueco))
  const [puente, setPuente] = useState("3.5")
  const [correas, setCorreas] = useState(String(ini.correas))
  const [anchoCorrea, setAnchoCorrea] = useState(String(ini.anchoCorrea))
  const [aviso, setAviso] = useState("")
  // "plana": se imprime plana y se moldea con calor; "forma": sale curva, en 2 mitades que cierran alrededor (Vlado, 28 nov 2026)
  const [forma, setFormaPedida] = useState<"plana" | "forma">("forma")
  const [angulo, setAngulo] = useState("")
  const [anchos, setAnchos] = useState<string[]>([])
  const def = tipoFerula(tipo)
  const art = def.articulacion
  const tallas = TALLAS[def.grupo === "animal" ? "animal" : "persona"]
  // las que pasan por una articulación sólo salen con forma (plana no se puede doblar en escuadra)
  const formaReal: "plana" | "forma" = art ? "forma" : forma

  // Al cambiar de tipo se cargan medidas de partida de ese tipo
  const cambiarTipo = (t: TipoFerula) => {
    const m = MEDIDAS_INICIALES[t]
    setTipo(t)
    setAngulo(String(tipoFerula(t).articulacion?.angulo ?? ""))
    setAnchos([])
    setCirc(m.circunferencias.map(String))
    setLargos(m.largos.map(String))
    setCobertura(String(m.cobertura * 100))
    setMargen(String(m.margen))
    setHueco(String(m.hueco))
    setCorreas(String(m.correas))
    setAnchoCorrea(String(m.anchoCorrea))
  }

  const ponerTalla = (factor: number) => {
    const m = medidasDeTalla(tipo, factor)
    setCirc(m.circunferencias.map(String))
    setLargos(m.largos.map(String))
    setHueco(String(m.hueco))
    setMargen(String(m.margen))
    setAnchoCorrea(String(m.anchoCorrea))
    setAnchos([])
  }

  const opciones = useMemo(
    () => ({
        tipo,
        lado,
        circunferencias: circ.map(numero),
        largos: largos.map(numero),
        cobertura: numero(cobertura) / 100,
        holgura: numero(holgura) || 0,
        grosor: numero(grosor),
        margen: numero(margen),
        ventilacion,
        hueco: numero(hueco),
        puente: numero(puente),
        correas: Math.max(0, Math.min(6, Math.round(numero(correas) || 0))),
        anchoCorrea: numero(anchoCorrea) || 20,
        anchos: anchos.map((a) => numero(a) || 0),
        angulo: numero(angulo) || undefined,
      }),
    [tipo, lado, circ, largos, cobertura, holgura, grosor, margen, ventilacion, hueco, puente, correas, anchoCorrea, anchos, angulo]
  )
  const conForma = formaReal === "forma"
  const r = useMemo(() => hacerFerula(opciones), [opciones])
  // la de 2 piezas pesa más: se recalcula con las medidas "diferidas" para no trabar el teclado
  const opcionesDiferidas = useDeferredValue(opciones)
  const r3 = useMemo(() => (conForma ? hacerFerula3D(opcionesDiferidas) : null), [opcionesDiferidas, conForma])
  // lo que se ve y se descarga en 3D: la pieza plana o las dos mitades con forma
  const malla3d = r3 && !r3.errores.length ? r3.malla : r.malla
  // con forma manda la pieza con forma (la plana sólo cuenta cuando es la que se descarga)
  const listo = r3 ? !r3.errores.length && r3.malla.tris.length > 0 : !r.errores.length && r.malla.tris.length > 0
  const nombreTipo = FERULAS.find((f) => f.id === tipo)?.nombre || "Férula"
  const archivo = `ferula-${tipo}${tipo === "antebrazo" ? `-${lado}` : ""}`
  const nPiezas = r3?.piezas || 2
  const medidas = listo ? (r3 ? `${nPiezas} piezas; armada mide ${r1(r3.medidas.ancho)} × ${r1(r3.medidas.fondo)} × ${r1(r3.medidas.alto)} mm` : `${r1(r.largo)} × ${r1(r.ancho)} × ${r1(numero(grosor))} mm`) : ""
  const colores = useMemo(() => (r3 && !r3.errores.length ? r3.malla.partes?.map((p, i) => ({ triangulos: p.triangulos, hex: COLORES_PIEZA[i % COLORES_PIEZA.length] })) : undefined), [r3])
  const vista2d = useMemo(() => (listo && !conForma && !r.errores.length ? dibujoSVG(r.dibujo, "vista") : ""), [r, listo, conForma])

  const panel = (
    <div className="flex flex-col gap-4">
      <Aviso>
        Para uso bajo indicación de un profesional de la salud o de un veterinario. No sustituye la valoración médica ni sirve para inmovilizar una
        fractura sin supervisión.
      </Aviso>
      <Seccion titulo="Parte del cuerpo">
        <div className="grid grid-cols-3 gap-1.5">
          {GRUPOS_FERULA.map((g) => (
            <button key={g.id} type="button" onClick={() => def.grupo !== g.id && cambiarTipo(FERULAS.find((f) => f.grupo === g.id)!.id)} aria-pressed={def.grupo === g.id} className={botonSel(def.grupo === g.id)}>
              <T>{g.nombre}</T>
            </button>
          ))}
        </div>
        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {FERULAS.filter((f) => f.grupo === def.grupo).map((f) => (
            <button key={f.id} type="button" onClick={() => cambiarTipo(f.id)} aria-pressed={tipo === f.id} title={f.detalle} className={botonSel(tipo === f.id)}>
              <T>{f.nombre}</T>
            </button>
          ))}
        </div>
        <p className="m-0 mt-2 text-[12.5px] text-[#8A97AB]"><T>{def.detalle}</T></p>
        {tipo === "antebrazo" && (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {(["derecho", "izquierdo"] as const).map((l) => (
              <button key={l} type="button" onClick={() => setLado(l)} aria-pressed={lado === l} className={botonSel(lado === l)}>
                Brazo <T>{l}</T>
              </button>
            ))}
          </div>
        )}
      </Seccion>
      <Seccion
        titulo="Forma"
        nota={
          art
            ? `Pasa por el ${art.nombre}: sale con forma, en ${nPiezas} piezas (la de atrás entera y las de adelante, una por tramo).`
            : conForma
              ? "Sale curva con la forma del cuerpo, en 2 mitades que cierran alrededor con las correas."
              : "Se imprime plana y el profesional la moldea con calor sobre el paciente."
        }
      >
        {!art && (
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => setFormaPedida("forma")} aria-pressed={conForma} className={botonSel(conForma)}>
              <T>Con forma (2 piezas)</T>
            </button>
            <button type="button" onClick={() => setFormaPedida("plana")} aria-pressed={!conForma} className={botonSel(!conForma)}>
              <T>Plana termoformable</T>
            </button>
          </div>
        )}
        {art && (
          <CampoNum etiqueta={`Ángulo del ${art.nombre} (de ${art.min}° a ${art.max}°; 180° sería recto)`} valor={angulo} cambiar={setAngulo} sufijo="°" />
        )}
      </Seccion>

      <Seccion titulo="Medidas del paciente (mm)" nota="Mide con cinta métrica sobre la piel, en la postura en que va a quedar. Las tallas son sólo para empezar: cámbialas por las medidas reales.">
        <div className="mb-2 grid grid-cols-4 gap-1.5">
          {tallas.map((t) => (
            <button key={t.id} type="button" onClick={() => ponerTalla(t.factor)} className={botonSel(false)}>
              <T>{t.nombre}</T>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-1 gap-2">
          {def.circ.map((c, i) => (
            <CampoNum key={`c${tipo}${i}`} etiqueta={c.nombre} valor={circ[i] ?? ""} cambiar={(v: string) => setCirc((a) => a.map((x, k) => (k === i ? v : x)))} />
          ))}
          {def.largos.map((l, i) => (
            <CampoNum key={`l${tipo}${i}`} etiqueta={l.nombre} valor={largos[i] ?? ""} cambiar={(v: string) => setLargos((a) => a.map((x, k) => (k === i ? v : x)))} />
          ))}
        </div>
        {conForma && (
          <details className="mt-2 rounded-[8px] bg-[#1C2431] px-3 py-2">
            <summary className="cursor-pointer text-[12.5px] font-semibold text-[#C9D2E0]"><T>Ajustar la forma: ancho en cada punto (opcional)</T></summary>
            <p className="m-0 my-2 text-[12px] text-[#8A97AB]"><T>Mide de lado a lado con un calibrador o dos reglas. Si lo dejas vacío se usa la forma común de esa parte del cuerpo.</T></p>
            <div className="grid grid-cols-1 gap-2">
              {def.circ.map((c, i) => (
                <CampoNum key={`a${tipo}${i}`} etiqueta={c.nombre.replace(/^Circunferencia/, "Ancho")} valor={anchos[i] ?? ""} cambiar={(v: string) => setAnchos((a) => def.circ.map((_, k) => (k === i ? v : a[k] ?? "")))} />
              ))}
            </div>
          </details>
        )}
      </Seccion>

      <Seccion titulo="Ajuste" nota="La cobertura es qué parte de la vuelta cubre: abierta para poder ponerla y quitarla. La holgura deja lugar al acolchado o la venda.">
        <div className="grid grid-cols-2 gap-2">
          {!conForma && <CampoNum etiqueta="Cobertura (%)" valor={cobertura} cambiar={setCobertura} />}
          <CampoNum etiqueta="Holgura (mm)" valor={holgura} cambiar={setHolgura} />
          <CampoNum etiqueta="Grosor (mm)" valor={grosor} cambiar={setGrosor} />
          <CampoNum etiqueta="Borde sólido (mm)" valor={margen} cambiar={setMargen} />
        </div>
      </Seccion>

      <Seccion titulo="Ventilación">
        <div className="grid grid-cols-4 gap-1.5">
          {VENTILACIONES.map((v) => (
            <button key={v.id} type="button" onClick={() => setVentilacion(v.id)} aria-pressed={ventilacion === v.id} className={botonSel(ventilacion === v.id)}>
              <T>{v.nombre}</T>
            </button>
          ))}
        </div>
        {ventilacion !== "ninguna" && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Tamaño del hueco" valor={hueco} cambiar={setHueco} />
            <CampoNum etiqueta="Separación" valor={puente} cambiar={setPuente} />
          </div>
        )}
      </Seccion>

      <Seccion titulo="Correas de velcro" nota="Ranuras a los dos lados para pasar la correa.">
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Cuántas correas" valor={correas} cambiar={setCorreas} />
          <CampoNum etiqueta="Ancho del velcro (mm)" valor={anchoCorrea} cambiar={setAnchoCorrea} />
        </div>
      </Seccion>

      {(conForma ? [] : r.errores).map((e) => (
        <Aviso key={e} tipo="error">
          <T>{e}</T>
        </Aviso>
      ))}
      {/* con forma, los avisos de las 2 piezas salen junto a la vista 3D */}
      {listo && !conForma && r.avisos.map((a) => <Aviso key={a}><T>{a}</T></Aviso>)}
    </div>
  )

  const diseno2d = (
    <div className="flex h-full flex-col gap-3 p-4">
      {!listo ? (
        <p className="m-0 text-[14px] text-[#8A97AB]">Revisa las medidas.</p>
      ) : (
        <>
          <Datos
            filas={[
              [conForma ? "Con forma" : "Pieza plana", medidas],
              ["Ventilación", ventilacion === "ninguna" ? "Sin huecos" : `${r3 ? r3.huecos : r.huecos} huecos`],
              ["Correas", `${r3 ? r3.correas : r.correas} de ${r1(numero(anchoCorrea))} mm`],
              ...(art ? ([[`Ángulo del ${art.nombre}`, `${Math.min(art.max, Math.max(art.min, numero(angulo) || art.angulo))}°`]] as [string, string][]) : []),
              ...(r3?.malla.partes || []).map((p, i) => [`Pieza ${i + 1}`, p.nombre] as [string, string]),
              ...(tipo === "antebrazo" ? ([["Pulgar", `Brazo ${lado}`]] as [string, string][]) : []),
            ]}
          />
          {conForma ? (
            <p className="m-0 text-[13px] text-[#8A97AB]">La férula con forma se ve en la pestaña 3D: cada pieza sale de un color para distinguirlas.</p>
          ) : (
            <>
              <div
                className="flex min-h-[300px] flex-1 items-center justify-center rounded-[10px] bg-[#0F151E] p-6 [&>svg]:max-h-[460px] [&>svg]:w-full [&>svg]:max-w-[560px]"
                dangerouslySetInnerHTML={{ __html: vista2d }}
              />
              <p className="m-0 text-[12.5px] text-[#8A97AB]">La pieza plana, vista desde el lado que toca la piel. El extremo de abajo va hacia el cuerpo.</p>
            </>
          )}
        </>
      )}
    </div>
  )

  const exportacion = !listo ? (
    <p className="m-0 text-[14px] text-[#8A97AB]">Revisa las medidas para generar los archivos.</p>
  ) : (
    <div className="flex max-w-[760px] flex-col gap-4">
      <div>
        <h3 className="m-0 text-[18px] font-bold">Archivos</h3>
        <p className="m-0 mt-1 text-[13px] text-[#8A97AB]">{conForma ? `En milímetros. Son ${nPiezas} piezas con forma: se imprime cada una por separado.` : "En milímetros. La férula se imprime plana y se moldea con calor."}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TarjetaExport titulo="Para impresión 3D" nota={conForma ? "PETG o PLA; cada pieza por separado, con soportes en árbol del lado de afuera; 3 o 4 perímetros y 30 % de relleno o más." : "PLA o PETG, plana sobre la cama, sin soportes; 3 o 4 perímetros y 30 % de relleno o más."}>
          <div className="flex gap-2">
            <Boton tipo="primario" onClick={() => descargar(`${archivo}${conForma ? `-${nPiezas}-piezas` : ""}.stl`, mallaSTL(malla3d), "model/stl")}>
              {conForma ? "STL (todas juntas)" : "STL"}
            </Boton>
            {conForma && (
              <Boton onClick={() => descargar(`${archivo}-por-pieza.zip`, new Blob([zipPorPieza(malla3d, archivo) as BlobPart], { type: "application/zip" }), "application/zip")}>ZIP (un STL por pieza)</Boton>
            )}
          </div>
        </TarjetaExport>
        {!art && !r.errores.length && <TarjetaExport titulo="Plantilla de corte" nota="Para cortar en láser una placa termoplástica, o imprimirla en papel y probar la medida antes.">
          <div className="flex gap-2">
            <Boton onClick={() => descargar(`${archivo}.svg`, dibujoSVG(r.dibujo), "image/svg+xml")}>SVG</Boton>
            <Boton onClick={() => descargar(`${archivo}.dxf`, dibujoDXF(r.dibujo), "application/dxf")}>DXF</Boton>
          </div>
        </TarjetaExport>}
      </div>
      {!conForma ? (
      <Aviso>
        Cómo se moldea: se calienta la pieza en agua caliente o con pistola de calor hasta que se ablande (el PLA se ablanda alrededor de 60 °C), se
        deja enfriar unos segundos para no quemar y se moldea sobre una media o venda tubular, en la postura indicada. Al enfriarse queda rígida. Lo
        debe hacer o supervisar el profesional que indicó la férula.
      </Aviso>
      ) : (
        <Aviso>{art ? `Cómo se pone: primero la pieza de atrás, que pasa por el ${art.nombre}; luego las de adelante, una en cada tramo, y se aprietan las correas por las ranuras. El pliegue queda libre.` : "Cómo se pone: se coloca la mitad de abajo, luego la de arriba encima y se aprietan las correas por las ranuras."} Pruébala con el acolchado o la venda que se va a usar. Lo debe revisar el profesional que indicó la férula.</Aviso>
      )}
      <div className="flex flex-col gap-2 rounded-[12px] border border-[#C2560A]/50 bg-[#C2560A]/10 p-4">
        <span className="text-[15px] font-bold">¿No tienes impresora 3D?</span>
        <span className="text-[13px] text-[#F2D29B]">{conForma ? "Un taller de HETNA imprime las piezas y te las envía." : "Un taller de HETNA la imprime y te la envía lista para moldear."}</span>
        <div className="flex gap-2">
          <Boton
            tipo="primario"
            onClick={() => {
              const ok = mandarAFabricar(`${archivo}${conForma ? `-${nPiezas}-piezas` : ""}.stl`, mallaSTL(malla3d), locale, {
                pieza: `${conForma ? `Férula con forma, ${nPiezas} piezas` : "Férula termoformable"} · ${nombreTipo}${tipo === "antebrazo" ? ` (brazo ${lado})` : ""}`,
                medidas,
                material: "PLA o PETG",
                proceso: "Impresión 3D",
              })
              if (!ok) setAviso("El archivo es muy grande para mandarlo. Descárgalo y súbelo en la solicitud.")
            }}
          >
            Imprimir en 3D
          </Boton>
        </div>
      </div>
      {aviso && <Aviso tipo="error"><T>{aviso}</T></Aviso>}
    </div>
  )

  return (
    <Estudio3D
      llenar
      titulo={nombreTipo}
      subtitulo={conForma ? `Férulas con forma, en ${nPiezas} piezas` : "Férulas termoformables"}
      materialInicial="naranja"
      tris={listo ? malla3d.tris : undefined}
      colores={listo ? colores : undefined}
      panel={panel}
      diseno2d={diseno2d}
      exportacion={exportacion}
      avisos={r3 ? [...r3.errores, ...r3.avisos] : []}
      barra={listo ? <span>· <T>{medidas}</T></span> : null}
    />
  )
}
