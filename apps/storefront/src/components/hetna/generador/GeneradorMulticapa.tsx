"use client"

// Imagen multicapa (2D Studio › Imagen): una foto, logo o dibujo separado en 2 a 5
// láminas que se cortan y se apilan, con efecto mandala opcional.
// Motor: lib/generador/multicapa.ts (corre en un Web Worker).
import { strToU8, zipSync } from "fflate"
import { useEffect, useMemo, useRef, useState } from "react"

import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { ProbarEjemplo } from "@/components/hetna/estudio/ProbarEjemplo"
import { Aviso, Boton, CampoNum, Interruptor, Opciones, Seccion, descargar, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { extruir } from "@/lib/generador/extruir"
import { dibujo, largoCorte } from "@/lib/generador/geo2d"
import { type DetalleMulticapa, type FormaMulticapa, MULTICAPA_INICIO as I, type OpcionesMulticapa, type ResultadoMulticapa, type SepararMulticapa, type SueltasMulticapa, hacerMulticapa } from "@/lib/generador/multicapa"
import type { Imagen } from "@/lib/generador/trazado"
import { dibujoDXF, dibujoSVG, mallaSTL } from "@/lib/generador/vectores"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useImagenSubida } from "./useImagenSubida"

const LADO_IMAGEN = 1200

// del fondo al frente
const TONOS = {
  madera: ["#3B2314", "#6B4326", "#9C6B40", "#CDA274", "#EBD3AE"],
  azul: ["#0B1F3A", "#1B4470", "#3B78A8", "#86B6D6", "#DCECF5"],
  verde: ["#10291F", "#1F5240", "#3F8265", "#8DBB9C", "#E0EFDF"],
  gris: ["#17191D", "#41464E", "#737A84", "#AEB4BC", "#E9ECEF"],
}
type Tono = keyof typeof TONOS

/** Las capas apiladas con su sombra; con `separar` se ven en perspectiva, una sobre otra. */
function VistaCapas({ r, tono, separar }: { r: ResultadoMulticapa; tono: Tono; separar: number }) {
  const t = useT()
  const formas = useMemo(
    () => r.capas.map((c) => c.trazos.filter((x) => x.capa === "corte").map((x) => "M" + x.pts.map(([a, b]) => `${a.toFixed(2)} ${(r.alto - b).toFixed(2)}`).join("L") + "Z").join("")),
    [r],
  )
  const n = r.capas.length
  const sombra = Math.max(r.ancho, r.alto) / 130
  return (
    <div role="img" aria-label={t("Las capas apiladas")} className="flex min-h-0 flex-1 items-center justify-center overflow-clip p-3 lg:min-h-[320px] lg:items-start lg:p-6" style={{ perspective: "1400px", containerType: "size" }}>
      <div
        className="relative transition-transform duration-300 lg:sticky lg:top-44 motion-reduce:transition-none"
        style={{ aspectRatio: `${r.ancho} / ${r.alto}`, width: `min(100%, calc(60vh * ${r.ancho / r.alto}), calc(100cqh * ${r.ancho / r.alto}))`, transformStyle: "preserve-3d", transform: `rotateX(${separar * 0.55}deg) rotateZ(${-separar * 0.3}deg) scale(${1 - separar * 0.003})` }}
      >
        {formas.map((d, i) => (
          <svg key={i} viewBox={`0 0 ${r.ancho} ${r.alto}`} className="absolute inset-0 h-full w-full overflow-visible" style={{ transform: `translateZ(${(i - (n - 1) / 2) * separar * 1.1}px)`, filter: i ? `drop-shadow(${sombra * 0.4}px ${sombra}px ${sombra * 0.8}px rgba(0,0,0,.5))` : undefined }} aria-hidden="true">
            <path d={d} fillRule="evenodd" fill={TONOS[tono][Math.round((i * 4) / Math.max(1, n - 1))]} />
          </svg>
        ))}
      </div>
    </div>
  )
}

export function GeneradorMulticapa({ cabecera }: { cabecera?: React.ReactNode }) {
  const maquina = useMaquina("multicapa")
  const { proceso, espesor, reglas } = maquina
  const [capas, setCapas] = useState(String(I.capas))
  const [forma, setForma] = useState<FormaMulticapa>(I.forma)
  const [gajos, setGajos] = useState("0")
  const [giro, setGiro] = useState(0)
  const [ancho, setAncho] = useState(String(I.ancho))
  const [modo, setModo] = useState<SepararMulticapa>("auto")
  const [escalon, setEscalon] = useState(String(I.escalon))
  const [marco, setMarco] = useState(String(I.marco))
  const [fondo, setFondo] = useState<"oscuro" | "claro">(I.fondo)
  const [detalle, setDetalle] = useState<DetalleMulticapa>(I.detalle)
  const [manual, setManual] = useState<number[] | null>(null)
  const [minimo, setMinimo] = useState(String(I.minimo))
  const [sueltas, setSueltas] = useState<SueltasMulticapa>(I.sueltas)
  const [guia, setGuia] = useState(true)
  const [barrenos, setBarrenos] = useState(true)
  const [diametro, setDiametro] = useState(String(I.diametro))
  const [tono, setTono] = useState<Tono>("madera")
  const [separar, setSeparar] = useState(0)
  // el resultado guarda la máquina y el grueso con que se calculó
  const [res, setRes] = useState<ResultadoMulticapa | null>(null)
  const [calculando, setCalculando] = useState(false)
  const [errorCalculo, setErrorCalculo] = useState("")

  // hueco y puente mínimos de la máquina; se pueden editar
  useEffect(() => setMinimo(String(Math.round(reglas.minimoMm(espesor) * 10) / 10)), [reglas, espesor])

  const { subida, error: errorImagen, abrir } = useImagenSubida(LADO_IMAGEN, () => {
    setRes(null)
    setManual(null)
    setErrorCalculo("")
  })
  const im = subida?.im ?? null

  const trabajador = useRef<Worker | null>(null)
  const enviada = useRef<Imagen | null>(null)
  const ultimo = useRef(0)
  useEffect(() => () => trabajador.current?.terminate(), [])

  const opciones: OpcionesMulticapa = {
    capas: numero(capas),
    ancho: numero(ancho) || I.ancho,
    forma,
    separar: modo,
    escalon: numero(escalon) || I.escalon,
    marco: numero(marco) || 0,
    fondo,
    umbrales: manual,
    gajos: numero(gajos) || 0,
    giro,
    detalle,
    minimo: numero(minimo) || I.minimo,
    sueltas,
    guia: guia && reglas.graba,
    barrenos,
    diametro: numero(diametro) || I.diametro,
  }
  const clave = JSON.stringify(opciones)
  // Un momento después del último cambio, en un Web Worker; un resultado viejo se descarta
  useEffect(() => {
    if (!im) return
    const id = ++ultimo.current
    setCalculando(true)
    const o = JSON.parse(clave) as OpcionesMulticapa
    const listo = (r: ResultadoMulticapa) => {
      setRes(r)
      setErrorCalculo("")
      setCalculando(false)
    }
    const fallo = () => {
      setRes(null)
      setErrorCalculo("No se pudo separar la imagen con estos datos. Revisa las medidas o prueba con otra imagen.")
      setCalculando(false)
    }
    // navegador sin Web Worker, o el script no cargó
    const aqui = () => {
      try {
        listo(hacerMulticapa(im, o))
      } catch {
        fallo()
      }
    }
    const espera = setTimeout(() => {
      try {
        trabajador.current ??= new Worker(new URL("../../../lib/generador/multicapa.worker.ts", import.meta.url))
      } catch {
        return aqui()
      }
      const w = trabajador.current
      w.onmessage = (e: MessageEvent<{ id: number; resultado?: ResultadoMulticapa }>) => {
        if (e.data.id !== ultimo.current) return
        if (e.data.resultado) listo(e.data.resultado)
        else fallo()
      }
      w.onerror = () => {
        w.terminate()
        trabajador.current = null
        enviada.current = null
        if (id === ultimo.current) aqui()
      }
      w.postMessage({ id, opciones: o, ...(enviada.current !== im ? { imagen: im } : {}) })
      enviada.current = im
    }, 300)
    return () => clearTimeout(espera)
  }, [im, clave])

  const n = res?.capas.length ?? 0
  const hay = n > 1
  const archivo = `multicapa-${subida?.nombre || "imagen"}-${n}capas-${Math.round(res?.ancho ?? 0)}mm`

  // Una capa por archivo; en impresión 3D, también el STL de cada una
  const bajarZip = () => {
    if (!res) return
    const z: Record<string, Uint8Array> = {}
    for (const c of res.capas) {
      const d = dibujo(c.trazos)
      const nombre = `capa-${c.numero}${c.numero === 1 ? "-fondo" : c.numero === n ? "-frente" : ""}`
      z[`${nombre}.dxf`] = strToU8(dibujoDXF(d))
      z[`${nombre}.svg`] = strToU8(dibujoSVG(d))
      if (proceso === "3d") {
        const e = extruir(d, { alto: espesor, base: 0, margenBase: 0, redondearBase: 0, espejo: false, operacion: (x) => (x.capa === "corte" ? "corte" : "ignorar") })
        if (!e.errores.length) z[`${nombre}.stl`] = new Uint8Array(mallaSTL(e.malla))
      }
    }
    descargar(`${archivo}.zip`, new Blob([zipSync(z) as BlobPart], { type: "application/zip" }), "application/zip")
  }

  // precio: cada capa es una pieza del tamaño completo, con el corte promedio
  const precio = useMemo(() => {
    if (!res || !hay || !maquina.precio) return undefined
    const corte = res.dibujo.trazos.filter((x) => x.capa === "corte")
    return { ...maquina.precio, anchoMm: res.ancho, largoMm: res.alto, cantidad: n, unidad: "piezas" as const, corte_mm: largoCorte(corte) / n, perforaciones: Math.round(corte.length / n) - 1 }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [res, hay, n, proceso, espesor])

  const cambiarCapas = (v: string) => {
    setCapas(v)
    setManual(null) // los tonos a mano son de otra cantidad de capas
  }

  const panel = (
    <div className="flex flex-col gap-4">
      {cabecera}
      <Seccion titulo="1. Tu imagen" nota="Van mejor las imágenes con buen contraste: retratos, animales, paisajes o dibujos. No sale de tu equipo.">
        <label className="flex cursor-pointer items-center justify-center rounded-[10px] border-2 border-dashed border-[#2A3546] px-3 py-4 text-center text-[13px] text-[#C9D2E0] focus-within:border-[#C2560A] hover:border-[#C2560A]">
          <T>{im ? "Cambiar imagen" : "Subir imagen (JPG, PNG o WEBP)"}</T>
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { abrir(e.target.files?.[0]); e.target.value = "" }} />
        </label>
        <ProbarEjemplo slug="imagen-multicapa" abrir={abrir} oscuro />
        {(errorImagen || errorCalculo) && <Aviso tipo="error"><T>{errorImagen || errorCalculo}</T></Aviso>}
      </Seccion>

      <Seccion titulo="2. Capas" nota="La capa 1 es el fondo, una placa entera. Las demás van caladas encima.">
        <Opciones opciones={["2", "3", "4", "5"].map((x) => ({ id: x, nombre: x }))} valor={capas} cambiar={cambiarCapas} />
        <Opciones opciones={[{ id: "oscuro", nombre: <T>Lo oscuro al fondo</T> }, { id: "claro", nombre: <T>Lo claro al fondo</T> }]} valor={fondo} cambiar={(v) => { setFondo(v); setManual(null) }} />
        <Opciones opciones={[{ id: "auto" as const, nombre: <T>Automático</T> }, { id: "tonos" as const, nombre: <T>Por tonos (foto)</T> }, { id: "escalones" as const, nombre: <T>Escalones (logo)</T> }]} valor={modo} cambiar={(v) => { setModo(v); setManual(null) }} />
        {(modo === "escalones" || (modo === "auto" && res?.modo === "escalones")) && <CampoNum etiqueta="Cuánto se abre cada capa" valor={escalon} cambiar={setEscalon} />}
        <Interruptor etiqueta="Mover los tonos a mano" activo={!!manual} cambiar={(v) => { if (v && modo === "auto" && res) setModo(res.modo); setManual(v ? (res?.umbrales.length ? res.umbrales : Array.from({ length: numero(capas) - 1 }, (_, i) => Math.round((255 * (i + 1)) / numero(capas)))) : null) }} />
        {manual?.map((u, i) => (
          <label key={i} className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
            <span><T>Corte entre tonos</T> {i + 1}: {u}</span>
            <input
              type="range" min={2 + i} max={254 - (manual.length - 1 - i)} value={u} className="accent-[#C2560A]"
              onChange={(e) => {
                // los vecinos se recorren para que nunca se crucen
                const v = Number(e.target.value)
                setManual(manual.map((x, j) => (j === i ? v : j < i ? Math.min(x, v - (i - j)) : Math.max(x, v + (j - i)))))
              }}
            />
          </label>
        ))}
      </Seccion>

      <Seccion titulo="3. Efecto mandala" nota="Repite tu imagen en espejo alrededor del centro.">
        <Opciones opciones={[{ id: "0", nombre: <T>No</T> }, ...["4", "6", "8", "12", "16"].map((x) => ({ id: x, nombre: x }))]} valor={gajos} cambiar={(v) => { if (gajos === "0" && v !== "0") setForma("circulo"); setGajos(v) }} />
        {gajos !== "0" && (
          <label className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
            <span><T>Parte de la imagen que se repite</T>: {giro}°</span>
            <input type="range" min={0} max={359} value={giro} onChange={(e) => setGiro(Number(e.target.value))} className="accent-[#C2560A]" />
          </label>
        )}
      </Seccion>

      <Seccion titulo="4. Forma y tamaño">
        <Opciones opciones={[{ id: "imagen" as const, nombre: <T>Como la imagen</T> }, { id: "cuadrado" as const, nombre: <T>Cuadrado</T> }, { id: "circulo" as const, nombre: <T>Círculo</T> }]} valor={forma} cambiar={setForma} />
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Ancho" valor={ancho} cambiar={setAncho} />
          <CampoNum etiqueta="Marco" valor={marco} cambiar={setMarco} />
        </div>
        <Interruptor etiqueta="Barrenos para alinear las capas" activo={barrenos} cambiar={setBarrenos} />
        {barrenos && <CampoNum etiqueta="Diámetro del barreno" valor={diametro} cambiar={setDiametro} />}
      </Seccion>

      <SelectorMaquina m={maquina} />

      <Seccion titulo="Detalle y limpieza" nota="Lo más angosto que el mínimo se quita: la máquina no lo corta bien.">
        <Opciones opciones={[{ id: "fino" as const, nombre: <T>Fino</T> }, { id: "medio" as const, nombre: <T>Medio</T> }, { id: "simple" as const, nombre: <T>Simple</T> }]} valor={detalle} cambiar={setDetalle} />
        <CampoNum etiqueta="Hueco y puente mínimos" valor={minimo} cambiar={setMinimo} />
      </Seccion>

      <Seccion titulo="Piezas que quedan sueltas">
        <Opciones opciones={[{ id: "pegar" as const, nombre: <T>Pegarlas</T> }, { id: "puentes" as const, nombre: <T>Ponerles puente</T> }, { id: "quitar" as const, nombre: <T>Quitarlas</T> }]} valor={sueltas} cambiar={setSueltas} />
        {sueltas === "pegar" && reglas.graba && <Interruptor etiqueta="Grabar dónde va cada pieza" activo={guia} cambiar={setGuia} />}
      </Seccion>

      <Seccion titulo="Colores de la vista">
        <Opciones opciones={[{ id: "madera" as const, nombre: <T>Madera</T> }, { id: "azul" as const, nombre: <T>Azul</T> }, { id: "verde" as const, nombre: <T>Verde</T> }, { id: "gris" as const, nombre: <T>Gris</T> }]} valor={tono} cambiar={setTono} />
        <label className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
          <T>Separar las capas</T>
          <input type="range" min={0} max={100} value={separar} onChange={(e) => setSeparar(Number(e.target.value))} className="accent-[#C2560A]" />
        </label>
      </Seccion>

      {hay && (
        <Boton tipo="primario" onClick={bajarZip} disabled={calculando}>
          <T>{proceso === "3d" ? "Bajar una capa por archivo (ZIP: STL, DXF y SVG)" : "Bajar una capa por archivo (ZIP: DXF y SVG)"}</T>
        </Boton>
      )}
      <p role="status" className="m-0 min-h-[18px] text-[12.5px] text-[#8A97AB]">{calculando && <T>Calculando…</T>}</p>
    </div>
  )

  const vacio = <p className="text-center text-[14px] text-[#8A97AB]"><T>{calculando ? "Separando tu imagen en capas…" : "Sube una imagen y aquí aparece separada en capas."}</T></p>

  return (
    <Estudio2D
      titulo="Imagen multicapa"
      acento="2D"
      subtitulo="Tu foto o dibujo en 2 a 5 capas para cortar y apilar"
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l9 5-9 5-9-5z" />
          <path d="M3 13l9 5 9-5" />
        </svg>
      }
      panel={panel}
      dibujo={hay ? res!.dibujo : null}
      avisos={res?.avisos ?? []}
      vista3D={hay ? <VistaCapas r={res!} tono={tono} separar={separar} /> : <div className="flex flex-1 items-center justify-center p-6">{vacio}</div>}
      nombre3D="Capas armadas"
      archivo={archivo}
      pieza={`Cuadro multicapa de ${n} capas (${Math.round(res?.ancho ?? 0)} × ${Math.round(res?.alto ?? 0)} mm)`}
      medidasFabricar={res ? `${Math.round(res.ancho)} × ${Math.round(res.alto)} mm` : undefined}
      cantidadFabricar={hay ? `${n} capas` : undefined}
      material={maquina.material}
      cotizar={{ ...maquina.cotizar, nota: `Cuadro multicapa: ${n} capas de ${Math.round(res?.ancho ?? 0)} × ${Math.round(res?.alto ?? 0)} mm que se apilan.` }}
      precio={precio}
      datos={hay ? [["Capas", String(n)], ["Tamaño", `${Math.round(res!.ancho)} × ${Math.round(res!.alto)} mm`], ["Piezas sueltas", String(res!.capas.reduce((s, c) => s + c.sueltas, 0))]] : []}
      vacio={vacio}
    />
  )
}
