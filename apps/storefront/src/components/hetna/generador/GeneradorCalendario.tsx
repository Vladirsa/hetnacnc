"use client"

// Calendario perpetuo (2D Studio › Mesa y casa): cubos de escritorio, ventana con
// el mes completo o fichas que cuelgan. Motor: lib/generador/calendario.ts.
import { useDeferredValue, useEffect, useMemo, useState } from "react"

import { Estudio2D } from "@/components/hetna/estudio/Estudio2D"
import { CampoNum, Interruptor, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { T, useT } from "@/components/hetna/i18n/Idioma"
import { CALENDARIO_INICIO as I, type ModeloCalendario, type OpcionesCalendario, TAM_CALENDARIO, type VistaCalendario, hacerCalendario, vistaCalendario } from "@/lib/generador/calendario"
import { FUENTES } from "@/lib/generador/fuentes"

import { SelectorMaquina, useMaquina } from "./SelectorMaquina"
import { useFuente } from "./useFuente"

const campo = "rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[15px] font-semibold text-white outline-none focus:ring-1 focus:ring-[#C2560A]"
const LETRAS = FUENTES.filter((f) => f.grupo === "Molde") // con las cursivas el 6 de cabeza no se lee como 9

const NOTA: Record<ModeloCalendario, string> = {
  cubos: "Dos cubos con los números y tres barras con los meses, en un soporte de escritorio.",
  ventana: "El mes completo: una regla con los días corre detrás de la ventana. Se cuelga en la pared.",
  fichas: "Placas que cuelgan de tornillos. Es el modelo para plasma y para impresión 3D.",
}
const MEDIDA: Record<ModeloCalendario, string> = { cubos: "Lado del cubo", ventana: "Casilla de cada día", fichas: "Ancho de la ficha" }

const MADERA = { fondo: "#D9DEE6", madera: "#B98A56", frente: "#ECD3A8", tinta: "#3A2415", metal: "#7D8794" }
const LAMINA = { fondo: "#E3E7EC", madera: "#66707D", frente: "#B9C1CB", tinta: "#20262E", metal: "#3E4753" }

function VistaArmada({ v, metal }: { v: VistaCalendario; metal: boolean }) {
  const t = useT()
  const color = metal ? LAMINA : MADERA
  return (
    <div className="flex min-h-0 flex-1 items-start justify-center overflow-clip p-3 lg:min-h-[320px] lg:p-6">
      <svg role="img" aria-label={t("El calendario armado")} viewBox={`-2 -2 ${v.ancho + 4} ${v.alto + 4}`} className="h-full max-h-full w-full max-w-full lg:sticky lg:top-44 lg:h-[60vh]">
        {v.figuras.map((f, i) => (
          <path
            key={i} fill={color[f.tono]} fillRule="evenodd" stroke={f.tono === "tinta" ? "none" : "rgba(0,0,0,.35)"} strokeWidth={v.ancho / 700}
            d={f.pts.map((p) => "M" + p.map(([x, y]) => `${x.toFixed(2)} ${(v.alto - y).toFixed(2)}`).join("L") + "Z").join("")}
          />
        ))}
      </svg>
    </div>
  )
}

export function GeneradorCalendario({ cabecera }: { cabecera?: React.ReactNode }) {
  const t = useT()
  const [modelo, setModelo] = useState<ModeloCalendario>(I.modelo)
  const maquina = useMaquina(`calendario-${modelo}`)
  const { proceso, espesor, reglas, metal } = maquina
  const [tams, setTams] = useState({ cubos: String(TAM_CALENDARIO.cubos.inicio), ventana: String(TAM_CALENDARIO.ventana.inicio), fichas: String(TAM_CALENDARIO.fichas.inicio), plasma: "110" })
  const [nombre, setNombre] = useState(I.nombre)
  const [idioma, setIdioma] = useState(I.idioma)
  const [inicio, setInicio] = useState(I.inicio)
  const [semana, setSemana] = useState(I.semana)
  const [quiereCalado, setCalado] = useState(false)
  const [fresa, setFresa] = useState("3.175")
  const [letra, setLetra] = useState("anton")
  // la fecha de hoy es la del equipo del cliente: se pone al abrir, no en el servidor
  const [fecha, setFecha] = useState("2027-01-01")
  useEffect(() => {
    const h = new Date()
    setFecha(`${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`)
  }, [])
  const { fuente, error } = useFuente(letra)
  // el plasma no corta trazos delgados: sus fichas arrancan más grandes para que quepan el nombre y los meses
  const cual = modelo === "fichas" && proceso === "plasma" ? "plasma" : modelo
  const tam = tams[cual]

  const calado = modelo === "fichas" && (quiereCalado || !reglas.graba)
  const opciones: OpcionesCalendario = {
    modelo, tam: numero(tam), espesor, nombre, idioma, inicio, semana, calado,
    holgura: reglas.holgura, minimo: reglas.minimoMm(espesor), fresa: proceso === "router" ? Math.min(12, Math.max(0.5, numero(fresa) || 3.175)) : 0,
  }
  const clave = useDeferredValue(JSON.stringify(opciones))
  const r = useMemo(() => (fuente ? hacerCalendario(fuente, JSON.parse(clave)) : null), [fuente, clave])
  const dia = useDeferredValue(fecha)
  const vista = useMemo(() => {
    const [a, m, d] = dia.split("-").map(Number)
    return fuente && r && !r.errores.length && a && m && d ? vistaCalendario(fuente, JSON.parse(clave), { anio: a, mes: m - 1, dia: d }) : null
  }, [fuente, r, clave, dia])
  const listo = !!r && !r.errores.length
  const n = r?.piezas.length ?? 0

  const vacio = <span className="text-center text-[13px] text-[#8A97AB]"><T>{error ? "No se pudo cargar la letra. Revisa tu conexión o elige otra." : !r ? "Cargando la letra…" : "Ajusta los valores del panel."}</T></span>

  const panel = (
    <div className="flex flex-col gap-4">
      {cabecera}
      <Seccion titulo="Modelo" nota={NOTA[modelo]}>
        <Opciones opciones={[{ id: "cubos" as const, nombre: <T>Cubos</T> }, { id: "ventana" as const, nombre: <T>Ventana</T> }, { id: "fichas" as const, nombre: <T>Fichas</T> }]} valor={modelo} cambiar={setModelo} />
        <CampoNum etiqueta={MEDIDA[modelo]} valor={tam} cambiar={(v) => setTams((x) => ({ ...x, [cual]: v }))} />
      </Seccion>
      <Seccion titulo="Nombre o frase" nota="Va arriba del calendario. Déjalo vacío si no lo quieres.">
        <input value={nombre} onChange={(e) => setNombre(e.target.value)} maxLength={32} aria-label={t("Nombre o frase")} className={campo} />
      </Seccion>
      <SelectorMaquina m={maquina}>
        {proceso === "router" && <CampoNum etiqueta="Diámetro de la fresa" valor={fresa} cambiar={setFresa} />}
      </SelectorMaquina>
      <Seccion titulo="Números y letras">
        {modelo === "fichas" && reglas.graba && <Opciones opciones={[{ id: "no", nombre: <T>Grabados</T> }, { id: "si", nombre: <T>Calados</T> }]} valor={calado ? "si" : "no"} cambiar={(v) => setCalado(v === "si")} />}
        <select value={letra} onChange={(e) => setLetra(e.target.value)} aria-label={t("Letra")} className="w-full rounded-[8px] bg-[#1C2431] px-3 py-2.5 text-[14px] text-white outline-none focus:ring-1 focus:ring-[#C2560A]">
          {LETRAS.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
        </select>
        <Opciones opciones={[{ id: "es" as const, nombre: <T>Meses en español</T> }, { id: "en" as const, nombre: <T>Meses en inglés</T> }]} valor={idioma} cambiar={setIdioma} />
        {modelo === "ventana" && <Opciones opciones={[{ id: "lunes" as const, nombre: <T>Empieza en lunes</T> }, { id: "domingo" as const, nombre: <T>Empieza en domingo</T> }]} valor={inicio} cambiar={setInicio} />}
        {modelo === "fichas" && <Interruptor etiqueta="Con día de la semana" activo={semana} cambiar={setSemana} />}
      </Seccion>
      <Seccion titulo="Ver armado en esta fecha" nota="Es sólo para la vista: el calendario sirve para cualquier año.">
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} aria-label={t("Fecha")} className={campo} />
      </Seccion>
    </div>
  )

  return (
    <Estudio2D
      titulo="Calendario perpetuo"
      acento="2D"
      subtitulo="Se corta una vez y sirve todos los años"
      icono={<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18v16H3zM3 10h18M8 2v5M16 2v5" /></svg>}
      panel={panel}
      dibujo={listo ? r!.dibujo : null}
      avisos={r ? [...r.errores, ...r.avisos] : []}
      vista3D={vista ? <VistaArmada v={vista} metal={metal} /> : <div className="flex flex-1 items-center justify-center p-6">{vacio}</div>}
      nombre3D="Armado"
      archivo={`calendario-${modelo}-${Math.round(numero(tam) || 0)}mm`}
      pieza={`Calendario perpetuo de ${modelo}`}
      material={maquina.material}
      cotizar={maquina.cotizar}
      precio={maquina.precio}
      datos={[["Piezas", String(n)], ["Máquina", maquina.nombre]]}
      vacio={vacio}
    />
  )
}
