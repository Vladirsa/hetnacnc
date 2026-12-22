"use client"

// Esferas navideñas con nombre (2D Studio, Decoración): una esfera de una
// sola pieza por cada nombre, lista para corte láser, plotter o impresión.
// 7 dic 2026: nombres sin límite, copias por nombre y acomodo en la hoja lo más
// pegado posible (rejilla, escalonado o alternado) con la separación que pida
// el cliente; si no caben en una hoja, siguen en otra.
import { T } from "@/components/hetna/i18n/Idioma"
import { useDeferredValue, useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"

import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import {
  type DisenoEsfera,
  type NombreEsfera,
  DISENOS_ESFERA,
  acomodarEsferas,
  armarEsfera,
  armarEsferaDeCabeza,
  type EsferaInicial,
  esferaInicial,
  trazosInicial,
  marcoEsfera,
  nombreEsfera,
  resolucionEsfera,
} from "@/lib/generador/esferas"
import { FUENTES } from "@/lib/generador/fuentes"
import { type Trazo, dibujo } from "@/lib/generador/geo2d"
import { type Dibujo, mallaSTL } from "@/lib/generador/vectores"

import { avisoEsfera } from "@/lib/generador/ajusteMaquina"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useFuente } from "./useFuente"
import { Visor3D } from "./Visor3D"

// three.js se carga sólo al abrir la vista 3D o al descargar el STL
const Malla3D = dynamic(() => import("./Malla3D"), { ssr: false })
const MATERIALES = [
  { id: "abedul", nombre: "Triplay de abedul", color: 0xd8b98e },
  { id: "mdf", nombre: "MDF", color: 0xa6835c },
  { id: "cerezo", nombre: "Cerezo", color: 0x9a5534 },
  { id: "rojo", nombre: "Acrílico rojo", color: 0xc8202c },
  { id: "verde", nombre: "Acrílico verde", color: 0x1f7a3d },
  { id: "dorado", nombre: "Acrílico dorado", color: 0xc9a227 },
  { id: "blanco", nombre: "Acrílico blanco", color: 0xf2f2ee },
] as const

async function extruirEsferas(d: Dibujo, grosor: number) {
  const { extruir } = await import("@/lib/generador/extruir")
  return extruir(d, { alto: grosor, base: 0, margenBase: 0, redondearBase: 0, espejo: false })
}
function descargarArchivo(nombre: string, datos: BlobPart, tipo: string) {
  const url = URL.createObjectURL(new Blob([datos], { type: tipo }))
  const a = document.createElement("a")
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

// Hojas de material comunes (ancho × alto en mm); "sin hoja" acomoda en un bloque
const HOJAS = [
  { id: "sin", nombre: "Sin hoja (bloque)", ancho: 0, alto: 0 },
  { id: "600x400", nombre: "Láser 600 × 400", ancho: 600, alto: 400 },
  { id: "900x600", nombre: "Láser 900 × 600", ancho: 900, alto: 600 },
  { id: "1300x900", nombre: "Láser 1300 × 900", ancho: 1300, alto: 900 },
  { id: "1220x610", nombre: "Media hoja 1220 × 610", ancho: 1220, alto: 610 },
  { id: "2440x1220", nombre: "Hoja completa 2440 × 1220", ancho: 2440, alto: 1220 },
  { id: "otra", nombre: "Otra medida", ancho: 0, alto: 0 },
] as const
// separación entre hojas en el dibujo (sólo para verlas, no se corta)
const ENTRE_HOJAS = 40
// tipografías que funcionan bien en la banda (las de esténcil y las muy delgadas no)
const LETRAS = FUENTES.filter((f) => f.grupo !== "Esténcil" && !["great-vibes", "sacramento"].includes(f.id))

export function GeneradorEsferas({ cabecera }: { cabecera?: React.ReactNode }) {
  const [diseno, setDiseno] = useState<DisenoEsfera>("copos")
  const [nombres, setNombres] = useState("Sofía")
  const [letra, setLetra] = useState("anton")
  const [mayusculas, setMayusculas] = useState(true)
  const [ancho, setAncho] = useState("75")
  const maquina = useMaquina("esferas")
  const { grueso: grosor, setGrueso: setGrosor } = maquina
  const [material, setMaterial] = useState<(typeof MATERIALES)[number]["id"]>("abedul")
  const [copias, setCopias] = useState("1")
  const [hojaId, setHojaId] = useState<(typeof HOJAS)[number]["id"]>("600x400")
  const [hojaAncho, setHojaAncho] = useState("600")
  const [hojaAlto, setHojaAlto] = useState("400")
  const [separacion, setSeparacion] = useState("3")
  const [margen, setMargen] = useState("5")
  // Esfera con inicial (monograma): aro, letra grande y ramitas (7 dic 2026)
  const [modo, setModo] = useState<"nombre" | "inicial">("nombre")
  const [iniciales, setIniciales] = useState("A 3\nI 1")
  const [letraIni, setLetraIni] = useState("cinzel")
  const [ramitas, setRamitas] = useState(true)
  const [ver3D, setVer3D] = useState(false)
  const [tris, setTris] = useState<number[] | null>(null)
  const [aviso3D, setAviso3D] = useState("")
  const { fuente, error } = useFuente(modo === "inicial" ? letraIni : letra)
  const tipo = LETRAS.find((f) => f.id === letra) || LETRAS[0]
  const cursiva = tipo.grupo === "Cursiva"

  const D = Math.max(40, Math.min(300, numero(ancho) || 75))
  const px = resolucionEsfera(D)
  // la lista de nombres se procesa sin trabar la escritura (sin límite de nombres)
  const lista = useDeferredValue(
    nombres
      .split("\n")
      .map((n) => n.trim())
      .filter(Boolean)
      .map((n) => (mayusculas && !cursiva ? n.toLocaleUpperCase("es-MX") : n)),
  )
  const clave = lista.join("\n")
  const nCopias = Math.max(1, Math.min(500, Math.round(numero(copias) || 1)))
  const num0 = (v: string, def: number) => (Number.isFinite(numero(v)) ? numero(v) : def)
  const sep = Math.max(0, Math.min(50, num0(separacion, 3)))
  const mar = Math.max(0, Math.min(100, num0(margen, 5)))
  const hojaSel = HOJAS.find((h) => h.id === hojaId) || HOJAS[1]
  const hoja =
    hojaSel.id === "sin"
      ? null
      : hojaSel.id === "otra"
        ? { ancho: Math.max(0, numero(hojaAncho) || 0), alto: Math.max(0, numero(hojaAlto) || 0), margen: mar }
        : { ancho: hojaSel.ancho, alto: hojaSel.alto, margen: mar }

  const marco = useMemo(() => marcoEsfera(diseno, D, px), [diseno, D, px])
  // cada nombre se calcula una sola vez aunque se repita o se agreguen más
  const cacheNombres = useMemo(() => new Map<string, NombreEsfera | null>(), [fuente, diseno, D, px, cursiva])
  const hojaClave = hoja ? `${hoja.ancho}x${hoja.alto}m${hoja.margen}` : "sin"
  const rNom = useMemo(() => {
    const avisos: string[] = []
    const vacio = { d: null, avisos, n: 0, alto: marco.medidas.alto, soportes: 0, porHoja: 0, hojas: 0, patron: "" }
    if (!fuente) return vacio
    const unicos = clave ? clave.split("\n") : [""]
    const nombresOk = unicos.flatMap((nom) => Array.from({ length: nCopias }, () => nom))
    const ac = acomodarEsferas(marco.medidas, nombresOk.length, sep, hoja)
    if ("error" in ac) return { ...vacio, avisos: [ac.error] }
    const trazos: Trazo[] = []
    let soportes = 0
    const angostos = new Set<string>()
    const faltan = new Set<string>()
    const paso = (hoja?.ancho || 0) + ENTRE_HOJAS
    // contorno de cada hoja (capa "hoja": se ve pero no se corta ni se exporta)
    if (hoja) for (let h = 0; h < ac.hojas; h++) trazos.push({ pts: [[h * paso, 0], [h * paso + hoja.ancho, 0], [h * paso + hoja.ancho, hoja.alto], [h * paso, hoja.alto]], cerrado: true, capa: "hoja" } as Trazo)
    nombresOk.forEach((nom, i) => {
      let n = cacheNombres.get(nom)
      if (n === undefined) {
        n = nom ? nombreEsfera(fuente, nom, { diseno, diametro: D, cursiva }, px) : null
        cacheNombres.set(nom, n)
      }
      const q = ac.pos[i]
      const dx = q.x + q.hoja * paso
      const e = q.deCabeza ? armarEsferaDeCabeza(marco, n, dx, q.y) : armarEsfera(marco, n, dx, q.y)
      trazos.push(...e.trazos)
      soportes += e.soportes
      if (e.compresion < 0.55) angostos.add(nom)
      e.faltan.forEach((c) => faltan.add(c))
    })
    if (angostos.size)
      avisos.push(`${[...angostos].join(", ")}: el nombre es largo y las letras quedan muy angostas. Usa una letra más angosta (Bebas Neue, Anton, Oswald) o una esfera más grande.`)
    if (faltan.size) avisos.push(`La tipografía no tiene: ${[...faltan].join(" ")}. Elige otra o quita esos caracteres.`)
    if (D < 60) avisos.push("En esferas de menos de 60 mm las paredes quedan delgadas: córtalas en MDF o acrílico de 3 mm como máximo.")
    if (nombresOk.length > 150) avisos.push("Son muchas esferas: la vista puede tardar unos segundos en actualizarse.")
    return {
      d: dibujo(trazos),
      avisos,
      n: nombresOk.filter(Boolean).length,
      alto: marco.medidas.alto,
      soportes,
      porHoja: hoja ? ac.porHoja : 0,
      hojas: hoja ? ac.hojas : 0,
      patron: ac.patron.nombre,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fuente, clave, nCopias, sep, hojaClave, diseno, D, px, cursiva, marco, cacheNombres])

  // ---- Iniciales: "A 3" = tres esferas con la A. Se acomodan en filas por su caja.
  const listaIni = useDeferredValue(iniciales)
  const cacheIni = useMemo(() => new Map<string, EsferaInicial>(), [fuente, D, ramitas])
  const rIni = useMemo(() => {
    const avisos: string[] = []
    const vacio = { d: null, avisos, n: 0, alto: D, soportes: 0, porHoja: 0, hojas: 0, patron: "" }
    if (!fuente) return vacio
    const piezas: string[] = []
    for (const lin of listaIni.split("\n")) {
      const t = lin.trim()
      if (!t) continue
      const m = t.match(/^(\d+)\s*[x×*]?\s*(\S)$/i) || t.match(/^(\S)\s*[x×*]?\s*(\d+)?\s*(pzas?|piezas?)?$/i)
      if (!m) continue
      const [ch, cant] = /^\d+$/.test(m[1]) && m[2] && !/^\d$/.test(m[2]) ? [m[2], Number(m[1])] : [m[1], Number(m[2] || 1)]
      const letraOk = ch.toLocaleUpperCase("es-MX")
      for (let i = 0; i < Math.max(1, Math.min(500, cant || 1)); i++) piezas.push(letraOk)
    }
    if (!piezas.length) return { ...vacio, avisos: ["Escribe una letra por renglón con sus piezas, por ejemplo: A 3"] }
    const pxI = Math.max(3, Math.min(14, 1200 / (D * 1.3)))
    const formas = piezas.map((ch) => {
      let e = cacheIni.get(ch)
      if (!e) {
        e = esferaInicial(fuente, ch, { diametro: D, ramitas }, pxI)
        cacheIni.set(ch, e)
      }
      return e
    })
    const faltan = [...new Set(piezas.filter((_, i) => formas[i].faltan))]
    if (faltan.length) avisos.push(`La tipografía no tiene: ${faltan.join(" ")}. Elige otra letra.`)
    // acomodo en filas (por la caja de cada pieza), hoja por hoja
    const W = hoja ? hoja.ancho - 2 * hoja.margen : Math.ceil(Math.sqrt(piezas.length)) * (Math.max(...formas.map((f) => f.ancho)) + sep)
    const H = hoja ? hoja.alto - 2 * hoja.margen : Infinity
    const mar0 = hoja ? hoja.margen : 0
    const paso = (hoja?.ancho || 0) + ENTRE_HOJAS
    const trazos: Trazo[] = []
    let hojaN = 0
    let x = 0
    let y = 0
    let filaAlto = 0
    let porHoja = 0
    let enEsta = 0
    for (const f of formas) {
      if (f.ancho > W + 0.01 || f.alto > H + 0.01) return { ...vacio, avisos: ["La esfera no cabe en la hoja con ese margen."] }
      if (x > 0 && x + f.ancho > W + 0.01) {
        x = 0
        y += filaAlto + sep
        filaAlto = 0
      }
      if (y + f.alto > H + 0.01) {
        porHoja = Math.max(porHoja, enEsta)
        enEsta = 0
        hojaN++
        x = 0
        y = 0
        filaAlto = 0
      }
      trazos.push(...trazosInicial(f, mar0 + hojaN * paso + x, mar0 + y))
      x += f.ancho + sep
      filaAlto = Math.max(filaAlto, f.alto)
      enEsta++
    }
    porHoja = Math.max(porHoja, enEsta)
    if (hoja) for (let h = 0; h <= hojaN; h++) trazos.push({ pts: [[h * paso, 0], [h * paso + hoja.ancho, 0], [h * paso + hoja.ancho, hoja.alto], [h * paso, hoja.alto]], cerrado: true, capa: "hoja" } as Trazo)
    return { d: dibujo(trazos), avisos, n: piezas.length, alto: Math.max(...formas.map((f) => f.alto)), soportes: 0, porHoja: hoja ? porHoja : 0, hojas: hoja ? hojaN + 1 : 0, patron: "En filas" }
  }, [fuente, listaIni, D, ramitas, cacheIni, sep, hojaClave])
  const r = modo === "inicial" ? rIni : rNom

  const G = Math.max(0.5, Math.min(20, maquina.espesor))
  useEffect(() => {
    if (!ver3D || !r.d) return
    let vivo = true
    setTris(null)
    extruirEsferas(r.d, G).then((m) => {
      if (!vivo) return
      if (m.errores.length || !m.malla.tris.length) setAviso3D(m.errores[0] || "No se pudo armar el modelo 3D.")
      else {
        setAviso3D("")
        setTris(m.malla.tris)
      }
    })
    return () => {
      vivo = false
    }
  }, [ver3D, r.d, G])
  const descargarSTL = async () => {
    if (!r.d) return
    const m = await extruirEsferas(r.d, G)
    if (m.errores.length || !m.malla.tris.length) return setAviso3D(m.errores[0] || "No se pudo armar el modelo 3D.")
    descargarArchivo(`esferas-${diseno}-${Math.round(D)}mm-${G}mm.stl`, mallaSTL(m.malla), "model/stl")
  }
  const color = MATERIALES.find((x) => x.id === material)?.color ?? 0xd8b98e

  const panel = (
    <div className="flex flex-col gap-4">
      <Seccion titulo="Tipo de esfera">
        <Opciones
          opciones={[{ id: "nombre", nombre: "Con nombre" }, { id: "inicial", nombre: "Con inicial" }]}
          valor={modo}
          cambiar={(v) => setModo(v as typeof modo)}
        />
      </Seccion>
      {modo === "inicial" && (
        <Seccion titulo="Iniciales (letra y piezas, una por renglón)">
          <textarea
            value={iniciales}
            onChange={(e) => setIniciales(e.target.value)}
            rows={4}
            maxLength={5000}
            placeholder={"A 3\nI 1"}
            className="w-full resize-y rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none placeholder:text-[#5B6880] focus:ring-1 focus:ring-[#C2560A]"
          />
          <span className="text-[12px] text-[#8A97AB]"><T>Ejemplo: «A 3» son tres esferas con la A.</T></span>
          <select
            value={letraIni}
            onChange={(e) => setLetraIni(e.target.value)}
            className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
          >
            {LETRAS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.nombre}
              </option>
            ))}
          </select>
          <Opciones
            opciones={[{ id: "si", nombre: "Con ramitas" }, { id: "no", nombre: "Sólo aro y letra" }]}
            valor={ramitas ? "si" : "no"}
            cambiar={(v) => setRamitas(v === "si")}
          />
        </Seccion>
      )}
      {modo === "nombre" && (
      <>
      <Seccion titulo="Diseño">
        <Opciones opciones={DISENOS_ESFERA} valor={diseno} cambiar={setDiseno} columnas={4} />
      </Seccion>
      <Seccion titulo="Nombres (uno por renglón, sin límite)">
        <textarea
          value={nombres}
          onChange={(e) => setNombres(e.target.value)}
          rows={5}
          maxLength={50000}
          placeholder={"Sofía\nMateo\nAbuela"}
          className="w-full resize-y rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none placeholder:text-[#5B6880] focus:ring-1 focus:ring-[#C2560A]"
        />
        <span className="text-[12px] text-[#8A97AB]"><T>Cada nombre sale en su propia esfera, todas en el mismo archivo.</T></span>
        <CampoNum etiqueta="Copias de cada nombre" valor={copias} cambiar={setCopias} />
      </Seccion>
      </>
      )}
      <Seccion titulo="Hoja y acomodo">
        <select
          value={hojaId}
          onChange={(e) => setHojaId(e.target.value as typeof hojaId)}
          className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
        >
          {HOJAS.map((h) => (
            <option key={h.id} value={h.id}>
              {h.nombre}
            </option>
          ))}
        </select>
        {hojaId === "otra" && (
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Ancho de la hoja" valor={hojaAncho} cambiar={setHojaAncho} sufijo="mm" />
            <CampoNum etiqueta="Alto de la hoja" valor={hojaAlto} cambiar={setHojaAlto} sufijo="mm" />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Separación entre piezas" valor={separacion} cambiar={setSeparacion} sufijo="mm" />
          {hojaId !== "sin" && <CampoNum etiqueta="Margen de la orilla" valor={margen} cambiar={setMargen} sufijo="mm" />}
        </div>
        <span className="text-[12px] text-[#8A97AB]">
          <T>Se acomodan lo más pegadas posible, con esa separación entre todas (pon al menos el grosor del corte de tu láser o el diámetro de tu fresa).</T>
        </span>
        {r.patron && (
          <span className="text-[12px] font-semibold text-[#C9D2E0]">
            <T>Acomodo:</T> <T>{r.patron}</T>
            {r.porHoja > 0 && (
              <>
                {" · "}
                {r.porHoja} <T>por hoja</T> · {r.hojas} {r.hojas === 1 ? <T>hoja</T> : <T>hojas</T>}
              </>
            )}
          </span>
        )}
      </Seccion>
      {modo === "nombre" && (
      <Seccion titulo="Letra">
        <select
          value={letra}
          onChange={(e) => setLetra(e.target.value)}
          className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
        >
          {(["Molde", "Cursiva"] as const).map((g) => (
            <optgroup key={g} label={g === "Molde" ? "De molde" : "Cursiva (letras unidas)"}>
              {LETRAS.filter((f) => f.grupo === g).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {!cursiva && (
          <Opciones
            opciones={[{ id: "si", nombre: "MAYÚSCULAS" }, { id: "no", nombre: "Como lo escribo" }]}
            valor={mayusculas ? "si" : "no"}
            cambiar={(v) => setMayusculas(v === "si")}
          />
        )}
        {error && <span className="text-[12px] text-[#F6B8AE]"><T>No se pudo cargar la letra. Revisa tu conexión o elige otra.</T></span>}
      </Seccion>
      )}
      <Seccion titulo="Tamaño">
        <CampoNum etiqueta="Ancho de la esfera" valor={ancho} cambiar={setAncho} sufijo="mm" />
        <span className="text-[12px] text-[#8A97AB]">
          {Math.round(D)} × {Math.round(modo === "inicial" ? r.alto : marco.medidas.alto)} <T>mm con la argolla. De 40 a 300 mm.</T>
        </span>
      </Seccion>
      <SelectorMaquina m={maquina} />
      <Seccion titulo="3D e impresión 3D">
        <div className="grid gap-2">
          <label className="flex min-w-0 flex-col gap-1">
            <span className="text-[12.5px] text-[#C9D2E0]"><T>Material</T></span>
            <select
              value={material}
              onChange={(e) => setMaterial(e.target.value as typeof material)}
              className="w-full rounded-[8px] bg-[#1C2431] px-2.5 py-2 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
            >
              {MATERIALES.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!r.d}
            onClick={() => setVer3D(true)}
            className="rounded-[8px] bg-[#243045] px-2 py-2.5 text-[13px] font-semibold text-white ring-1 ring-[#C2560A] hover:bg-[#2C3A52] disabled:opacity-50"
          >
            <T>Ver en 3D</T>
          </button>
          <button
            type="button"
            disabled={!r.d}
            onClick={descargarSTL}
            className="rounded-[8px] bg-[#1C2431] px-2 py-2.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-50"
          >
            <T>Descargar STL</T>
          </button>
        </div>
        <span className="text-[12px] text-[#8A97AB]"><T>El grueso y el material sólo cambian la vista 3D y el STL; el DXF y el SVG siguen siendo el corte en 2D.</T></span>
        {aviso3D && <span className="text-[12px] text-[#F6B8AE]">{aviso3D}</span>}
      </Seccion>
    </div>
  )

  return (
    <>
      {ver3D && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/70 p-3" role="dialog" aria-modal="true" aria-label="Vista 3D de las esferas">
          <div className="w-full max-w-[960px] overflow-hidden rounded-[14px] border border-[#1F2937] bg-[#0F151E]">
            <div className="flex items-center justify-between gap-3 border-b border-[#1F2937] px-4 py-2.5">
              <span className="text-[14px] font-semibold text-white">
                <T>Vista 3D ·</T> {MATERIALES.find((x) => x.id === material)?.nombre} <T>de</T> {G} <T>mm</T>
              </span>
              <div className="flex gap-2">
                <button type="button" onClick={descargarSTL} className="rounded-[8px] bg-[#C2560A] px-3 py-1.5 text-[13px] font-semibold text-white hover:bg-[#A84A08]">
                  <T>Descargar STL</T>
                </button>
                <button type="button" onClick={() => setVer3D(false)} className="rounded-[8px] bg-[#1C2431] px-3 py-1.5 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
                  <T>Cerrar</T>
                </button>
              </div>
            </div>
            {tris ? (
              <Visor3D oscuro alto="h-[60vh]">
                <Malla3D oscuro tris={tris} color={color} />
              </Visor3D>
            ) : (
              <div className="grid h-[60vh] place-items-center text-[14px] text-[#8A97AB]"><T>{aviso3D || "Armando el modelo 3D…"}</T></div>
            )}
          </div>
        </div>
      )}
      <Estudio2D
      stl={async () => {
        if (!r.d) return null
        const m = await extruirEsferas(r.d, G)
        return m.errores.length || !m.malla.tris.length ? null : mallaSTL(m.malla)
      }}
      titulo={modo === "inicial" ? "Esferas navideñas con inicial" : "Esferas navideñas con nombre"}
      acento="2D"
      subtitulo="Una pieza por nombre, lista para corte láser"
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="14" r="7" />
          <path d="M10 7h4V5h-4zM12 5V3M5.5 13h13" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          {panel}
        </>
      }
      dibujo={r.d}
      avisos={[...r.avisos, ...(r.d ? avisoEsfera(D, maquina.reglas.minimoMm(maquina.espesor)) : [])]}
      archivo={modo === "inicial" ? `esferas-inicial-${Math.round(D)}mm` : `esferas-${diseno}-${Math.round(D)}mm`}
      pieza={`${r.n || 1} esfera${r.n === 1 ? "" : "s"} navideña${r.n === 1 ? "" : "s"} de ${Math.round(D)} mm con ${modo === "inicial" ? "inicial" : "nombre"}`}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[
        ["Medida de cada esfera", modo === "inicial" ? `${Math.round(D)} mm de aro (${Math.round(r.alto)} mm con la argolla)` : `${Math.round(D)} × ${Math.round(r.alto)} mm`],
        ["Esferas", String(r.n)],
        ["Máquina", maquina.nombre],
        ...(r.hojas ? ([["Hojas", `${r.hojas} (${r.porHoja} por hoja, ${r.patron.toLowerCase()})`]] as [string, string][]) : []),
        ...(r.soportes ? ([["Soportes agregados", String(r.soportes)]] as [string, string][]) : []),
      ]}
      vacio={!fuente && !error ? <span className="text-[13px] text-[#8A97AB]"><T>Cargando la letra…</T></span> : undefined}
      />
    </>
  )
}
