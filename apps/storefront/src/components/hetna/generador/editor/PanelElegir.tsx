"use client"

// Panel izquierdo, primera parte: de dónde sale el mueble (foto, catálogo, biblioteca, habitación, cocina o gabinete).
// Todo el estado viene de useEditorMueble.
import Link from "next/link"
import { useState } from "react"
import { CampoNum, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { GRUPOS_MODELO } from "@/lib/generador/bibliotecaCocina"
import { type Abertura, COCINA_INICIO, MODULOS, type TipoModulo, cocina, habitacion, proponerModulos } from "@/lib/generador/cocina"
import { GABINETE_INICIO, type TipoGabinete, gabinete } from "@/lib/generador/gabinete"
import { LUGARES_MODELO, type TipoModelo, lugarDeGrupo, paraBuscar, tiposDeModelo, tiposEn } from "@/lib/generador/tiposModelo"
import { FiltroCatalogo } from "./FiltroCatalogo"
import { EnCelular } from "./Celular"
import type { EditorMueble } from "./useEditorMueble"

export function PanelElegir({ g }: { g: EditorMueble }) {
  const { abrirModelo, alturaAltos, aplicar, buscarBib, campoGab, catalogo, conAltos, conColumna, conCubierta, costo, enfoque, foto, gab, grupoBib, hab, habTxt, interruptorMovibles, lectura, leyendo, locale, m, medModelo, modeloActual, modeloSel, modelos, modulos, movibles, numHab, opciones, panelCuenta, pared, pesos, setAb, setAjustar, setAlturaAltos, setBuscarBib, setConAltos, setConColumna, setConCubierta, setGab, setGabTxt, setGrupoBib, setHab, setHabTxt, setHabVista, setLectura, setMaterial, setMedModelo, setModeloSel, setModulos, setNombre, setPared, setPunto, setUnion, setVarios, setVerHab, setVista, sinBiblioteca, subirImagen, sumaModulos, union } = g
  // los mismos dos filtros de Cuarto completo: el cuarto y cómo es el mueble
  const [tipoBib, setTipoBib] = useState<TipoModelo | null>(null)
  const qBib = paraBuscar(buscarBib)
  const delLugar = modelos.filter((x) => grupoBib === "todos" || lugarDeGrupo(x.grupo) === grupoBib)
  const tiposBib = tiposEn(delLugar)
  // al escribir se busca en toda la biblioteca
  const modelosBib = qBib ? modelos.filter((x) => paraBuscar(x.nombre).includes(qBib)) : delLugar.filter((x) => !tipoBib || tiposDeModelo(x).includes(tipoBib))
  return (
    <EnCelular g={g} en="muebles">
      {/* Ronda 8 (Héctor): la página mide ~8,500 px y Descargar quedaba al fondo */}
      {/* Ronda 9 (Héctor): el costo quedaba a ~6,000 px de arriba */}
      <div className="hidden grid-cols-2 gap-2 lg:grid">
        <button
          type="button"
          onClick={() => document.getElementById("costo-mueble")?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="min-h-[40px] rounded-[8px] bg-[#1C2431] px-3 py-2 text-left text-[13px] font-semibold text-white ring-1 ring-[#2A3546] hover:bg-[#243045]"
          data-testid="ver-costo-mueble"
        >
          Ver costo{m.piezas.length ? `: ${pesos(costo.total)}` : ""} ↓
        </button>
        <button
          type="button"
          onClick={() => document.getElementById("descargar-mueble")?.scrollIntoView({ behavior: "smooth", block: "center" })}
          className="min-h-[40px] rounded-[8px] bg-[#1C2431] px-3 py-2 text-left text-[13px] font-semibold text-white ring-1 ring-[#C2560A]/60 hover:bg-[#243045]"
        >
          Ir a descargar ↓
        </button>
      </div>
      {/* celular: los créditos van al final; primero lo que se vino a escoger */}
      <div className="order-last flex flex-col gap-4 lg:contents">{panelCuenta}</div>
      {enfoque === "imagen" && (
        <>
      <Seccion titulo="Sube la imagen de tu mueble">
        <label className={`flex cursor-pointer flex-col items-center gap-1 rounded-[10px] border-2 border-dashed border-[#2A3546] p-3 text-center hover:border-[#C2560A] ${leyendo ? "pointer-events-none opacity-60" : ""}`}>
          <span className="text-[13.5px] font-semibold text-white">{leyendo ? "Leyendo la imagen…" : "Foto, boceto, render o plano"}</span>
          <span className="text-[12px] text-[#8A97AB]">La IA lo convierte en piezas para maquilar · 2 créditos</span>
          <input type="file" accept="image/*" className="hidden" onChange={(e) => { subirImagen(e.target.files?.[0]); e.target.value = "" }} />
        </label>
        {foto && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="Imagen que subiste" className="max-h-40 w-full rounded-[8px] border border-[#2A3546] bg-white object-contain" />
        )}
        {lectura && (
          <p className={`m-0 text-[12.5px] ${lectura.tipo === "ok" ? "text-[#9FE0B5]" : lectura.tipo === "aviso" ? "text-[#F6D58E]" : "text-[#F6B8AE]"}`}>
            {lectura.texto}{" "}
            {lectura.login && <Link href={`/${locale}/login`} className="underline">Iniciar sesión</Link>}
            {lectura.creditos && <Link href={`/${locale}/user/creditos`} className="underline">Comprar créditos</Link>}
          </p>
        )}
        <span className="text-[11.5px] text-[#5B6880]">
          Funciona con muebles de tablero plano a escuadra (libreros, mesas, bancos, repisas, exhibidores). Curvas e inclinaciones se aproximan con rectángulos. Si la imagen no sirve, no se cobra.
        </span>
      </Seccion>

      <Seccion titulo="Catálogo de muebles">
        <FiltroCatalogo catalogo={catalogo}>
          {(c) => (
            <button
              key={c.id}
              type="button"
              title={`${c.nombre} · ${c.nota}`}
              onClick={() => {
                aplicar(() => c.generar(opciones.grosor), null)
                setVarios(!!c.varios)
                setNombre(c.nombre)
                setUnion(c.union)
                setMaterial(c.material)
                setPunto(null)
                setAjustar((k) => k + 1)
                setLectura(null)
              }}
              className="flex flex-col items-center gap-0.5 rounded-[9px] bg-[#141B26] p-1.5 text-center ring-1 ring-[#2A3546] hover:ring-[#C2560A]"
            >
              {/* miniatura generada aquí mismo (no viene de afuera) */}
              <span className="block h-[56px] w-full" dangerouslySetInnerHTML={{ __html: c.svg }} />
              <span className="text-[11px] font-semibold leading-tight text-white">{c.nombre}</span>
              <span className="text-[10px] leading-tight text-[#8A97AB]">{c.nota}</span>
            </button>
          )}
        </FiltroCatalogo>
        <span className="text-[11.5px] text-[#8A97AB]">Elige uno y modifícalo: medidas totales, material, uniones, puertas, cajones, repisas y huecos. Reemplaza el mueble actual (puedes deshacer).</span>
      </Seccion>

        </>
      )}

      {enfoque === "cocina" && !sinBiblioteca && (
        <>
      <Seccion titulo="Biblioteca de cocina y muebles">
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Tipo de cuarto" data-testid="bib-lugar">
          {[{ id: "todos", nombre: "Todos" }, ...LUGARES_MODELO].map((l) => (
            <button key={l.id} type="button" role="tab" aria-selected={grupoBib === l.id} onClick={() => { setGrupoBib(l.id); setTipoBib(null) }} className={`rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${grupoBib === l.id ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
              {l.nombre}
            </button>
          ))}
        </div>
        {!qBib && tiposBib.length > 1 && (
          <div className="flex flex-wrap gap-1 border-t border-[#1F2937] pt-2" role="group" aria-label="Filtrar por tipo" data-testid="bib-tipo">
            {[{ id: null, nombre: "Todos" }, ...tiposBib].map((x) => (
              <button key={x.id || "todos"} type="button" aria-pressed={tipoBib === x.id} onClick={() => setTipoBib(x.id)} className={`rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${tipoBib === x.id ? "border-[#C2560A] bg-[#C2560A]/20 text-white" : "border-[#2A3546] text-[#C9D2E0] hover:text-white"}`}>
                {x.nombre}
              </button>
            ))}
          </div>
        )}
        <input
          type="search"
          value={buscarBib}
          onChange={(e) => setBuscarBib(e.target.value)}
          placeholder="Buscar: ropero, cajones, TV…"
          aria-label="Buscar en la biblioteca"
          className="w-full rounded-[8px] border border-[#2A3546] bg-[#141B26] px-2.5 py-1.5 text-[12.5px] text-white placeholder:text-[#5B6880] focus:border-[#C2560A] focus:outline-none"
        />
        {GRUPOS_MODELO.map(([g, etiqueta]) => {
          const lista = modelosBib.filter((x) => x.grupo === g)
          if (!lista.length) return null
          return (
          <div key={g} className="flex flex-col gap-1">
            <span className="text-[12px] font-semibold text-[#C9D2E0]">{etiqueta}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {lista.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-pressed={modeloSel === x.id}
                  onClick={() => {
                    setModeloSel(x.id)
                    setMedModelo({ ancho: String(x.medidas.ancho), alto: String(x.medidas.alto), fondo: String(x.medidas.fondo) })
                    // Ronda 4 (dic 2026): el panel de medidas salía ~900 px abajo, fuera de la vista
                    window.setTimeout(() => document.getElementById("panel-modelo-elegido")?.scrollIntoView({ behavior: "smooth", block: "center" }), 60)
                  }}
                  className={`flex flex-col items-center gap-0.5 rounded-[9px] p-1.5 text-center ring-1 ${modeloSel === x.id ? "bg-[#2A1C12] ring-[#C2560A]" : "bg-[#141B26] ring-[#2A3546] hover:ring-[#3A4A63]"}`}
                >
                  {/* miniatura generada aquí mismo */}
                  <span className="block h-[50px] w-full" dangerouslySetInnerHTML={{ __html: x.svg }} />
                  <span className="text-[11px] font-semibold leading-tight text-white">{x.nombre}</span>
                </button>
              ))}
            </div>
          </div>
          )
        })}
        {!modelosBib.length && <span className="text-[12px] text-[#F6D58E]">{qBib ? "No hay muebles con ese nombre. Prueba «cajón», «puerta» o «librero»." : "Ningún mueble cumple esos filtros. Quita uno."}</span>}
        {modeloActual && (
          <div id="panel-modelo-elegido" className="flex scroll-mt-24 flex-col gap-2 rounded-[10px] border border-[#C2560A] bg-[#1A1410] p-2.5">
            <b className="text-[13px] text-white">{modeloActual.nombre}</b>
            <div className="grid grid-cols-3 gap-2">
              <CampoNum etiqueta="Ancho" valor={medModelo.ancho} cambiar={(x) => setMedModelo((m0) => ({ ...m0, ancho: x }))} sufijo="mm" />
              <CampoNum etiqueta="Alto" valor={medModelo.alto} cambiar={(x) => setMedModelo((m0) => ({ ...m0, alto: x }))} sufijo="mm" />
              <CampoNum etiqueta="Fondo" valor={medModelo.fondo} cambiar={(x) => setMedModelo((m0) => ({ ...m0, fondo: x }))} sufijo="mm" />
            </div>
            {interruptorMovibles}
            <button
              type="button"
              onClick={() => {
                const med = { ancho: numero(medModelo.ancho) || modeloActual.medidas.ancho, alto: numero(medModelo.alto) || modeloActual.medidas.alto, fondo: numero(medModelo.fondo) || modeloActual.medidas.fondo }
                abrirModelo(modeloActual, med)
                // De regreso al 3D para que se vea el cambio
                window.setTimeout(() => document.querySelector("canvas")?.scrollIntoView({ behavior: "smooth", block: "center" }), 80)
              }}
              className="rounded-[8px] bg-[#C2560A] px-3 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#A84A08]"
            >
              Abrir en el editor
            </button>
            <span className="text-[11.5px] text-[#8A97AB]">Después cambias material, uniones, puertas, cajones, repisas y huecos en 3D. Reemplaza el mueble actual (puedes deshacer).</span>
          </div>
        )}
      </Seccion>

      <Seccion titulo="Cocina en la habitación (L, U, isla)">
        <div className="grid grid-cols-3 gap-1.5">
          {([["recta", "Recta"], ["L", "En L"], ["U", "En U"]] as const).map(([f, n]) => (
            <button key={f} type="button" aria-pressed={hab.forma === f} onClick={() => setHab((h) => ({ ...h, forma: f }))} className={`rounded-[8px] px-2 py-1.5 text-[12px] font-semibold ${hab.forma === f ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
              {n}
            </button>
          ))}
        </div>
        {hab.forma === "L" && (
          <div className="flex items-center gap-1.5 text-[12px] text-[#C9D2E0]">
            Segunda pared:
            {([["izq", "a la izquierda"], ["der", "a la derecha"]] as const).map(([l, n]) => (
              <button key={l} type="button" aria-pressed={hab.ladoL === l} onClick={() => setHab((h) => ({ ...h, ladoL: l }))} className={`rounded-[6px] px-2 py-1 font-semibold ${hab.ladoL === l ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
                {n}
              </button>
            ))}
          </div>
        )}
        <div className="grid grid-cols-3 gap-2">
          <CampoNum etiqueta="Pared del fondo" {...numHab("l0", hab.largos[0], (n) => setHab((h) => ({ ...h, largos: [n, h.largos[1], h.largos[2]] })))} sufijo="mm" />
          {hab.forma !== "recta" && <CampoNum etiqueta={hab.forma === "U" ? "Pared izquierda" : "Segunda pared"} {...numHab("l1", hab.largos[1], (n) => setHab((h) => ({ ...h, largos: [h.largos[0], n, h.largos[2]] })))} sufijo="mm" />}
          {hab.forma === "U" && <CampoNum etiqueta="Pared derecha" {...numHab("l2", hab.largos[2], (n) => setHab((h) => ({ ...h, largos: [h.largos[0], h.largos[1], n] })))} sufijo="mm" />}
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-semibold text-white">Ventanas y puertas</span>
          {hab.aberturas.map((a, i) => (
            <div key={i} className="flex flex-wrap items-end gap-1.5 rounded-[8px] bg-[#111821] p-1.5 text-[11px] text-[#8A97AB]">
              <select value={a.tipo} onChange={(e) => setAb(i, { tipo: e.target.value as Abertura["tipo"], ...(e.target.value === "puerta" ? { sobrePiso: 0, alto: 2100, ancho: 900 } : { sobrePiso: 1100, alto: 1000 }) })} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1 py-1 text-[12px] text-white" aria-label="Tipo">
                <option value="ventana">Ventana</option>
                <option value="puerta">Puerta</option>
              </select>
              <select value={a.pared} onChange={(e) => setAb(i, { pared: Number(e.target.value) })} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1 py-1 text-[12px] text-white" aria-label="Pared">
                <option value={0}>Fondo</option>
                {hab.forma !== "recta" && <option value={1}>{hab.forma === "U" ? "Izquierda" : "Segunda"}</option>}
                {hab.forma === "U" && <option value={2}>Derecha</option>}
              </select>
              {([["desde", "Desde"], ["ancho", "Ancho"], ["alto", "Alto"], ...(a.tipo === "ventana" ? [["sobrePiso", "Sobre piso"]] : [])] as [keyof Abertura, string][]).map(([k, n]) => (
                <label key={k} className="flex w-[3.9rem] flex-col gap-0.5">
                  {n}
                  <input value={habTxt[`a${i}${k}`] ?? String(a[k])} onChange={(e) => { setHabTxt((t) => ({ ...t, [`a${i}${k}`]: e.target.value })); if (Number.isFinite(numero(e.target.value))) setAb(i, { [k]: numero(e.target.value) }) }} inputMode="numeric" className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1 py-1 text-[12px] text-white" />
                </label>
              ))}
              <button type="button" onClick={() => { setHab((h) => ({ ...h, aberturas: h.aberturas.filter((_, j) => j !== i) })); setHabTxt({}) }} className="px-1 pb-1 text-[#F6B8AE]" aria-label="Quitar">✕</button>
            </div>
          ))}
          <div className="flex gap-1.5">
            <button type="button" onClick={() => setHab((h) => ({ ...h, aberturas: [...h.aberturas, { tipo: "ventana", pared: 0, desde: 800, ancho: 1000, alto: 1000, sobrePiso: 1100 }] }))} className="rounded-[7px] bg-[#1C2431] px-2 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">+ Ventana</button>
            <button type="button" onClick={() => setHab((h) => ({ ...h, aberturas: [...h.aberturas, { tipo: "puerta", pared: h.forma === "recta" ? 0 : 1, desde: 1200, ancho: 900, alto: 2100, sobrePiso: 0 }] }))} className="rounded-[7px] bg-[#1C2431] px-2 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">+ Puerta</button>
          </div>
          <span className="text-[11px] text-[#8A97AB]">«Desde»: en la pared del fondo, desde la esquina izquierda; en las de los lados, desde la esquina con el fondo.</span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#C9D2E0]">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hab.conAltos} onChange={(e) => setHab((h) => ({ ...h, conAltos: e.target.checked }))} className="accent-[#C2560A]" /> Gabinetes altos</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hab.conColumna} onChange={(e) => setHab((h) => ({ ...h, conColumna: e.target.checked }))} className="accent-[#C2560A]" /> Columna (alacena)</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={hab.conIsla} onChange={(e) => setHab((h) => ({ ...h, conIsla: e.target.checked }))} className="accent-[#C2560A]" /> Isla</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!hab.refri} onChange={(e) => setHab((h) => ({ ...h, refri: e.target.checked }))} className="accent-[#C2560A]" /> Refrigerador</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={!!hab.lavavajillas} onChange={(e) => setHab((h) => ({ ...h, lavavajillas: e.target.checked }))} className="accent-[#C2560A]" /> Lavavajillas</label>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
          Estufa:
          {([["parrilla", "Parrilla empotrada"], ["libre", "De piso"], ["ninguna", "Sin estufa"]] as const).map(([k, n]) => (
            <button key={k} type="button" aria-pressed={hab.estufa === k} onClick={() => setHab((h) => ({ ...h, estufa: k }))} className={`rounded-[6px] px-2 py-1 font-semibold ${hab.estufa === k ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
              {n}
            </button>
          ))}
        </div>
        {hab.conIsla && (
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Largo de la isla" {...numHab("isla", hab.islaLargo, (n) => setHab((h) => ({ ...h, islaLargo: n })))} sufijo="mm" />
            <CampoNum etiqueta="Pasillo" {...numHab("pasillo", hab.islaPasillo, (n) => setHab((h) => ({ ...h, islaPasillo: n })))} sufijo="mm" />
          </div>
        )}
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Altura de los altos" {...numHab("altos", hab.alturaAltos, (n) => setHab((h) => ({ ...h, alturaAltos: n })))} sufijo="mm" />
          <CampoNum etiqueta="Alto del techo" {...numHab("techo", hab.altoTecho, (n) => setHab((h) => ({ ...h, altoTecho: n })))} sufijo="mm" />
        </div>
        {interruptorMovibles}
        <button
          type="button"
          onClick={() => {
            const { conIsla, islaLargo, islaPasillo, ...resto } = hab
            const r = habitacion({ ...resto, grosor: opciones.grosor, repisasMovibles: movibles, isla: conIsla ? { largo: islaLargo, distancia: islaPasillo } : undefined })
            aplicar(() => r.tableros, null)
            setVarios(true)
            setHabVista({ firma: r.tableros[0]?.nombre || "", colocacion: r.colocacion, ambiente: { muros: r.muros, vidrios: r.vidrios, aparatos: r.aparatos } })
            setVerHab(true)
            setNombre(`Cocina ${hab.forma === "recta" ? "recta" : `en ${hab.forma}`} ${Math.round(hab.largos[0])} mm${conIsla ? " con isla" : ""}`)
            if (union === "espiga" || union === "dedos") setUnion("confirmat")
            setPunto(null)
            setVista(undefined)
            setAjustar((n) => n + 1)
            setLectura(r.avisos.length ? { texto: r.avisos.join(" "), tipo: "aviso" } : null)
          }}
          className="rounded-[8px] bg-[#C2560A] px-3 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#A84A08]"
        >
          Crear cocina en la habitación
        </button>
        <span className="text-[11.5px] text-[#8A97AB]">Pone esquineros ciegos en las esquinas, el fregadero bajo la ventana, deja libre donde hay puertas y no pone altos frente a las ventanas. En el 3D la ves en el cuarto; con «Ver recto» la editas pared por pared. Cada pared sale en la lista de corte, los planos y el acomodo.</span>
      </Seccion>

      <Seccion titulo="Cocina completa en una pared">
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Largo de la pared" valor={pared} cambiar={setPared} sufijo="mm" />
          <CampoNum etiqueta="Altura de los altos" valor={alturaAltos} cambiar={setAlturaAltos} sufijo="mm" />
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#C9D2E0]">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={conColumna} onChange={(e) => setConColumna(e.target.checked)} className="accent-[#C2560A]" /> Columna (alacena)</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={conAltos} onChange={(e) => setConAltos(e.target.checked)} className="accent-[#C2560A]" /> Gabinetes altos</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={conCubierta} onChange={(e) => setConCubierta(e.target.checked)} className="accent-[#C2560A]" /> Cubierta corrida</label>
        </div>
        <button type="button" onClick={() => setModulos(proponerModulos(numero(pared) || 3000, conColumna))} className="rounded-[8px] bg-[#1C2431] px-3 py-2 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
          Proponer módulos para {Math.round(numero(pared) || 0)} mm
        </button>
        <div className="flex flex-col gap-1.5">
          {modulos.map((md, i) => (
            <div key={i} className="flex items-center gap-1.5 text-[12px]">
              <span className="w-6 text-[#8A97AB]">M{i + 1}</span>
              <select value={md.tipo} onChange={(e) => setModulos((ms) => ms.map((x, j) => (j === i ? { ...x, tipo: e.target.value as TipoModulo } : x)))} className="flex-1 rounded-[7px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" aria-label={`Tipo del módulo ${i + 1}`}>
                {MODULOS.map((x) => (
                  <option key={x.id} value={x.id}>{x.nombre}</option>
                ))}
              </select>
              <input type="number" value={md.ancho} onChange={(e) => setModulos((ms) => ms.map((x, j) => (j === i ? { ...x, ancho: Number(e.target.value) || 0 } : x)))} className="w-20 rounded-[7px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" aria-label={`Ancho del módulo ${i + 1}`} />
              <button type="button" onClick={() => setModulos((ms) => ms.filter((_, j) => j !== i))} className="px-1 text-[#F6B8AE]" aria-label={`Quitar módulo ${i + 1}`}>✕</button>
            </div>
          ))}
          <div className="flex items-center justify-between text-[12px]">
            <button type="button" onClick={() => setModulos((ms) => [...ms, { tipo: "puertas", ancho: 600 }])} className="rounded-[7px] bg-[#1C2431] px-2 py-1 font-semibold text-[#C9D2E0] hover:bg-[#243045]">+ Módulo</button>
            <span className={Math.abs(sumaModulos - (numero(pared) || 0)) > 1 ? "text-[#F6D58E]" : "text-[#8A97AB]"}>
              Suma: {Math.round(sumaModulos)} mm{Math.abs(sumaModulos - (numero(pared) || 0)) > 1 ? ` (pared ${Math.round(numero(pared) || 0)})` : ""}
            </span>
          </div>
        </div>
        {interruptorMovibles}
        <button
          type="button"
          disabled={!modulos.length}
          onClick={() => {
            const c = cocina({ ...COCINA_INICIO, modulos, grosor: opciones.grosor, conAltos, cubierta: conCubierta, alturaAltos: numero(alturaAltos) || COCINA_INICIO.alturaAltos, repisasMovibles: movibles })
            aplicar(() => c.tableros, null)
            setVarios(true)
            setHabVista(c.aparatos.length ? { firma: c.tableros[0]?.nombre || "", colocacion: [], ambiente: { muros: [], vidrios: [], aparatos: c.aparatos } } : null)
            setNombre(`Cocina de ${Math.round(c.largo)} mm`)
            if (union === "espiga" || union === "dedos") setUnion("confirmat")
            setPunto(null)
            setAjustar((n) => n + 1)
            setLectura(c.avisos.length ? { texto: c.avisos.join(" "), tipo: "aviso" } : null)
          }}
          className="rounded-[8px] bg-[#C2560A] px-3 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-50"
        >
          Crear cocina
        </button>
        <span className="text-[11.5px] text-[#8A97AB]">Cada módulo es un gabinete completo (zoclo, fondo en ranura, puertas o cajones); los altos van alineados arriba, contra la pared. Todo sale en una sola lista de corte, acomodo y lista de compra.</span>
      </Seccion>

      <Seccion titulo="Gabinete a la medida">
        <div className="grid grid-cols-3 gap-1.5">
          {([["bajo", "Bajo"], ["alto", "Alto (aéreo)"], ["columna", "Columna"]] as const).map(([t, n]) => (
            <button key={t} type="button" aria-pressed={gab.tipo === t} onClick={() => { setGab(GABINETE_INICIO[t as TipoGabinete]); setGabTxt({}) }} className={`rounded-[8px] px-2 py-1.5 text-[12px] font-semibold ${gab.tipo === t ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
              {n}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <CampoNum etiqueta="Ancho" {...campoGab("ancho")} sufijo="mm" />
          <CampoNum etiqueta="Alto" {...campoGab("alto")} sufijo="mm" />
          <CampoNum etiqueta="Fondo" {...campoGab("fondo")} sufijo="mm" />
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
          Techo:
          {([["completo", "Completo"], ["travesanos", "Travesaños"], ["sin", "Sin techo"]] as const).map(([t, n]) => (
            <button key={t} type="button" aria-pressed={gab.techo === t} onClick={() => setGab((g) => ({ ...g, techo: t }))} className={`rounded-[6px] px-2 py-1 font-semibold ${gab.techo === t ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>{n}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
          Fondo:
          {([["ranura", "HDF en ranura"], ["clavado", "Clavado"], ["sin", "Sin fondo"]] as const).map(([t, n]) => (
            <button key={t} type="button" aria-pressed={gab.fondoTipo === t} onClick={() => setGab((g) => ({ ...g, fondoTipo: t }))} className={`rounded-[6px] px-2 py-1 font-semibold ${gab.fondoTipo === t ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>{n}</button>
          ))}
        </div>
        {gab.tipo !== "alto" && (
          <div className="grid grid-cols-2 gap-2">
            <CampoNum etiqueta="Zoclo (0 = sin)" {...campoGab("zoclo")} sufijo="mm" />
            <CampoNum etiqueta="Remetido del zoclo" {...campoGab("zocloRemetido")} sufijo="mm" />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
          Frente:
          {([["nada", "Abierto"], ["puerta", "1 puerta"], ["puertas", "2 puertas"], ["cajones", "Cajones"]] as const).map(([t, n]) => (
            <button key={t} type="button" aria-pressed={gab.frente === t} onClick={() => setGab((g) => ({ ...g, frente: t }))} className={`rounded-[6px] px-2 py-1 font-semibold ${gab.frente === t ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>{n}</button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {gab.frente === "cajones" ? <CampoNum etiqueta="Cuántos cajones" {...campoGab("cajones")} /> : <CampoNum etiqueta="Repisas" {...campoGab("repisas")} />}
        </div>
        {interruptorMovibles}
        <button
          type="button"
          onClick={() => {
            const g = gabinete({ ...gab, grosor: opciones.grosor, gFrente: opciones.grosor, repisasMovibles: movibles })
            aplicar(() => g.tableros, null)
            setVarios(false)
            setNombre(`Gabinete ${gab.tipo === "bajo" ? "bajo" : gab.tipo === "alto" ? "alto" : "columna"} ${Math.round(gab.ancho)} mm`)
            // los gabinetes de cocina van con herraje: confirmat si estaba en caja y espiga
            if (union === "espiga" || union === "dedos") setUnion("confirmat")
            setPunto(null)
            setAjustar((n) => n + 1)
            if (g.avisos.length) setLectura({ texto: g.avisos.join(" "), tipo: "aviso" })
          }}
          className="rounded-[8px] bg-[#C2560A] px-3 py-2.5 text-[13.5px] font-semibold text-white hover:bg-[#A84A08]"
        >
          Crear gabinete
        </button>
        <span className="text-[11.5px] text-[#8A97AB]">Reemplaza el mueble actual (puedes deshacer). Sale con zoclo, fondo de HDF en ranura de 4 × 8 mm a 11 mm de la orilla, repisas o cajones con corredera, y lo editas en 3D.</span>
      </Seccion>

        </>
      )}
    </EnCelular>
  )
}
