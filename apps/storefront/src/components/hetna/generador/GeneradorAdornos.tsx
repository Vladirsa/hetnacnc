"use client"

// Adornos navideños con apellido (2D Studio › Navidad): eliges la forma, escribes
// los apellidos (uno por renglón) y sale una pieza por familia, con el texto en la
// capa de grabado. Para quien no sabe diseñar. Motor: lib/generador/adornosApellido.ts.
import { T } from "@/components/hetna/i18n/Idioma"
import { useDeferredValue, useMemo, useState } from "react"

import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { ADORNO_INICIO, ADORNOS_CALADO, CALADO_INICIO, FORMAS_ADORNO, MARCOS_CALADO, type AdornoCalado, type FormaAdorno, type MarcoCalado, hacerAdornos } from "@/lib/generador/adornosApellido"
import { extruirEn } from "@/lib/generador/contornos"
import { FUENTES } from "@/lib/generador/fuentes"
import { mallaSTL } from "@/lib/generador/vectores"

import { useFuente } from "./useFuente"

const MAX_APELLIDOS = 20
// las de esténcil no van bien para grabar un apellido
const LETRAS = FUENTES.filter((f) => f.grupo !== "Esténcil")

export function GeneradorAdornos({ cabecera }: { cabecera?: React.ReactNode }) {
  // calado: el nombre cortado de lado a lado dentro de un marco; grabado: el texto grabado sobre la forma
  const [estilo, setEstilo] = useState<"calado" | "grabado">("calado")
  const [marco, setMarco] = useState<MarcoCalado>("aro")
  const [adorno, setAdorno] = useState<AdornoCalado>("copos")
  const [forma, setForma] = useState<FormaAdorno>("esfera")
  const [apellidos, setApellidos] = useState("Rivera\nSánchez")
  const [arriba, setArriba] = useState(ADORNO_INICIO.arriba)
  const [abajo, setAbajo] = useState(ADORNO_INICIO.abajo)
  const [letraGrabado, setLetraGrabado] = useState("anton")
  const [letraCalado, setLetraCalado] = useState("pacifico")
  const letra = estilo === "calado" ? letraCalado : letraGrabado
  const setLetra = estilo === "calado" ? setLetraCalado : setLetraGrabado
  const [ancho, setAncho] = useState(String(ADORNO_INICIO.ancho))
  const [grosor, setGrosor] = useState("3")
  const { fuente, error } = useFuente(letra)

  const lineas = apellidos.split("\n").map((a) => a.trim()).filter(Boolean)
  const sobran = lineas.length > MAX_APELLIDOS
  // se difiere un texto (no un objeto nuevo en cada render): el cálculo corre sólo cuando algo cambió
  const clave = useDeferredValue(JSON.stringify({ estilo, marco, adorno, forma, lista: lineas.slice(0, MAX_APELLIDOS).join("\n"), arriba, abajo, ancho }))
  const pedido = useMemo(() => JSON.parse(clave) as { estilo: "calado" | "grabado"; marco: MarcoCalado; adorno: AdornoCalado; forma: FormaAdorno; lista: string; arriba: string; abajo: string; ancho: string }, [clave])
  const r = useMemo(() => {
    if (!fuente) return null
    const W = numero(pedido.ancho)
    const o = { ...ADORNO_INICIO, forma: pedido.forma, arriba: pedido.arriba, abajo: pedido.abajo, ancho: Number.isFinite(W) ? W : ADORNO_INICIO.ancho }
    return hacerAdornos(fuente, pedido.lista.split("\n"), o, pedido.estilo === "calado" ? { ...CALADO_INICIO, marco: pedido.marco, adorno: pedido.adorno } : undefined)
  }, [fuente, pedido])
  const listo = !!r && !r.errores.length && r.piezas.length > 0
  const G = Math.max(1, Math.min(20, numero(grosor) || 3))
  const nombreForma = estilo === "calado" ? `${MARCOS_CALADO.find((m) => m.id === marco)?.nombre || "Aro"} calado` : FORMAS_ADORNO.find((f) => f.id === forma)?.nombre || "Adorno"

  const panel = (
    <div className="flex flex-col gap-4">
      <Seccion titulo="Estilo">
        <Opciones opciones={[{ id: "calado", nombre: "Nombre calado" }, { id: "grabado", nombre: "Texto grabado" }]} valor={estilo} cambiar={setEstilo} />
        <span className="text-[12px] text-[#8A97AB]">
          <T>{estilo === "calado" ? "El nombre se corta de lado a lado dentro del marco, en letra cursiva. Todo sale de una pieza." : "El texto se graba sobre la forma; arriba y abajo van los renglones chicos."}</T>
        </span>
      </Seccion>
      {estilo === "calado" ? (
        <>
          <Seccion titulo="Marco">
            <Opciones opciones={MARCOS_CALADO} valor={marco} cambiar={setMarco} columnas={4} />
          </Seccion>
          <Seccion titulo="Adorno">
            <Opciones opciones={ADORNOS_CALADO} valor={adorno} cambiar={setAdorno} columnas={3} />
          </Seccion>
        </>
      ) : (
        <Seccion titulo="Forma" nota="Todas traen argolla (menos el letrero, que lleva dos barrenos) y lugar para el apellido.">
          <Opciones opciones={FORMAS_ADORNO} valor={forma} cambiar={setForma} columnas={4} />
        </Seccion>
      )}
      <Seccion titulo={`${estilo === "calado" ? "Nombres" : "Apellidos"} (uno por renglón, hasta ${MAX_APELLIDOS})`}>
        <textarea
          value={apellidos}
          onChange={(e) => setApellidos(e.target.value)}
          rows={4}
          maxLength={600}
          placeholder={"Rivera\nSánchez\nGarcía"}
          className="w-full resize-y rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none placeholder:text-[#5B6880] focus:ring-1 focus:ring-[#C2560A]"
        />
        <span className="text-[12px] text-[#8A97AB]"><T>Cada apellido sale en su propia pieza, todas en el mismo archivo.</T></span>
        {estilo === "calado" && <span className="text-[12px] text-[#8A97AB]"><T>Para dos renglones en el mismo adorno sepáralos con / (Fernanda & / Alejandro).</T></span>}
        {sobran && <span className="text-[12px] text-[#F6B8AE]"><T>Sólo se usan los primeros</T> {MAX_APELLIDOS} <T>apellidos.</T></span>}
      </Seccion>
      {estilo === "grabado" && <Seccion titulo="Renglones chicos" nota="Déjalos vacíos si sólo quieres el apellido.">
        <label className="flex flex-col gap-1">
          <span className="text-[12.5px] text-[#C9D2E0]"><T>Arriba</T></span>
          <input value={arriba} onChange={(e) => setArriba(e.target.value)} maxLength={30} className="rounded-[8px] bg-[#1C2431] px-3 py-2 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]" />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-[12.5px] text-[#C9D2E0]"><T>Abajo</T></span>
          <input value={abajo} onChange={(e) => setAbajo(e.target.value)} maxLength={30} className="rounded-[8px] bg-[#1C2431] px-3 py-2 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]" />
        </label>
      </Seccion>}
      <Seccion titulo="Letra">
        <select value={letra} onChange={(e) => setLetra(e.target.value)} className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
          {(estilo === "calado" ? (["Cursiva", "Molde"] as const) : (["Molde", "Cursiva"] as const)).map((g) => (
            <optgroup key={g} label={g === "Molde" ? "De molde" : "Cursiva"}>
              {LETRAS.filter((f) => f.grupo === g).map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nombre}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        {estilo === "calado" && <span className="text-[12px] text-[#8A97AB]"><T>En calado van mejor las cursivas (letras unidas). Con letra de molde se agrega una línea fina que une las letras.</T></span>}
        {error && <span className="text-[12px] text-[#F6B8AE]"><T>No se pudo cargar la letra. Revisa tu conexión o elige otra.</T></span>}
      </Seccion>
      <Seccion titulo="Tamaño" nota={estilo === "calado" ? "El grosor sólo cambia el STL." : "El grosor sólo cambia el STL: placa del grosor y el texto en relieve de 1 mm (para imprimir a dos colores)."}>
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Ancho de cada pieza" valor={ancho} cambiar={setAncho} />
          <CampoNum etiqueta="Grosor" valor={grosor} cambiar={setGrosor} />
        </div>
      </Seccion>
    </div>
  )

  return (
    <Estudio2D
      titulo="Adornos con apellido"
      acento="2D"
      subtitulo="Escribe el nombre o el apellido y listo: una pieza por cada uno"
      icono={
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="14" r="7" />
          <path d="M10 7h4V5h-4zM8.5 14h7" />
        </svg>
      }
      panel={
        <>
          {cabecera}
          {panel}
        </>
      }
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      archivo={`adornos-${estilo === "calado" ? `calado-${marco}` : forma}-${Math.round(numero(ancho) || 90)}mm`}
      pieza={`${r?.piezas.length || 1} adorno${(r?.piezas.length || 1) === 1 ? "" : "s"} navideño${(r?.piezas.length || 1) === 1 ? "" : "s"} (${nombreForma}) con apellido`}
      material={estilo === "calado" ? "MDF de 3 mm" : "MDF de 3 mm, texto grabado"}
      datos={[
        ["Piezas", String(r?.piezas.length || 0)],
        ["Forma", nombreForma],
      ]}
      stl={async () => {
        if (!listo) return null
        const tris: number[] = []
        for (const p of r!.piezas) {
          // (con push(...) una malla grande pasa del límite de argumentos)
          for (const v of extruirEn(p.corte, G)) tris.push(v)
          if (p.grabado.length) for (const v of extruirEn(p.grabado, 1, G)) tris.push(v)
        }
        return tris.length ? mallaSTL({ tris, avisos: [] }) : null
      }}
      vacio={!fuente && !error ? <span className="text-[13px] text-[#8A97AB]"><T>Cargando la letra…</T></span> : undefined}
    />
  )
}
