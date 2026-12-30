"use client"

// Panel izquierdo, tercera parte: capas, acomodo en hojas, material, herramientas y la lista de tableros.
// Todo el estado viene de useEditorMueble.
import { SugerenciaHolgura } from "@/components/hetna/estudio/SugerenciaHolgura"
import { CampoNum, Opciones, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import type { Plano } from "@/lib/generador/ensamble"
import { HOJAS_TABLERO } from "@/lib/generador/acomodoHojas"
import { CAPAS_INICIO } from "@/lib/generador/capas"
import { DISENOS_FRENTE, TIRADORES, MATERIALES, materialDe } from "@/lib/generador/componentes"
import { CADA_TABLERO } from "@/lib/generador/presupuestoMueble"
import { ConQueCortas } from "@/components/hetna/cam/muebles/PlanSierra"
import { SelectorFresa } from "../SelectorFresa"

import { medidaTablero, PLANOS, tableroNuevo } from "./base"
import { EnCelular } from "./Celular"
import type { EditorMueble } from "./useEditorMueble"

export function PanelCorte({ g }: { g: EditorMueble }) {
  const { datosExcel, medidaHojas, cantoCorte, setDescontar, abierto, acomodar, acomodo, agregarFresa, ah, alivio, anchoEspiga, bajarLista, cambiar, cantoG, capas, capasPropias, conVeta, disenoFrente, editar, esquinas, etiquetas, fresas, herr, herrRanura, herrV, herramienta, hojaId, hojaPropia, laser, m, material, materialTexto, numEspigas, opciones, pagadoEste, patas, sepAuto, setAbierto, setAcomodar, setAh, setAlivio, setAnchoEspiga, setCantoG, setCapas, setConVeta, setDisenoFrente, setEsquinas, setEtiquetas, setHerr, setHerrRanura, setHerrV, setHojaId, setHojaPropia, setLaser, setMaterial, setNumEspigas, setPatas, setTableros, setTextos, setTirador, setV, setVetas, tableros, textos, tirador, union, v, vetaDe } = g
  return (
    <>
      <EnCelular g={g} en="fabricar">
      <ConQueCortas datos={datosExcel} pagado={!!pagadoEste} />
      <Seccion titulo="Capas para tu CAM">
        <span className="text-[11.5px] text-[#8A97AB]">
          Cómo se llaman las capas en el DXF. {"{d}"} = diámetro, {"{p}"} = profundidad (0 = pasado), {"{cara}"} = ARRIBA o ABAJO.
        </span>
        {(
          [
            ["corte", "Corte"],
            ["barrenoArriba", "Barreno arriba"],
            ["barrenoAbajo", "Barreno abajo"],
            ["ranura", "Ranura"],
            ["canto", "Barreno de canto"],
          ] as const
        ).map(([k, n]) => (
          <label key={k} className="flex items-center gap-2 text-[12.5px] text-[#C9D2E0]">
            <span className="w-32 shrink-0">{n}</span>
            <input value={capas[k]} onChange={(e) => setCapas((x) => ({ ...x, [k]: e.target.value.replace(/[^\w{}\- ]/g, "").slice(0, 40) }))} placeholder={CAPAS_INICIO[k]} className="min-w-0 flex-1 rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 font-mono text-[12px] text-white" />
          </label>
        ))}
        {capasPropias && (
          <button type="button" onClick={() => setCapas(() => CAPAS_INICIO)} className="self-start rounded-[6px] bg-[#1C2431] px-2 py-1 text-[12px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
            Volver a las de fábrica
          </button>
        )}
      </Seccion>

      <Seccion titulo="Acomodo en hojas">
        <label className="flex items-center justify-between gap-2 text-[13px] font-semibold text-white">
          Acomodar las piezas en hojas
          <input type="checkbox" checked={acomodar} onChange={(e) => setAcomodar(e.target.checked)} className="h-4 w-4 accent-[#C2560A]" />
        </label>
        {acomodar && (
          <>
            <div className="grid grid-cols-2 gap-1.5">
              {[{ id: CADA_TABLERO, nombre: "La de cada tablero" }, ...HOJAS_TABLERO, { id: "propia", nombre: "Otra medida" }].map((h) => (
                <button key={h.id} type="button" aria-pressed={hojaId === h.id} onClick={() => setHojaId(h.id)} className={`rounded-[8px] px-2 py-1.5 text-left text-[11.5px] font-semibold ${hojaId === h.id ? "bg-[#243045] text-white ring-1 ring-[#C2560A]" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
                  {h.nombre}
                </button>
              ))}
            </div>
            {hojaId === CADA_TABLERO && <span className="text-[12px] text-[#8A97AB]">Cada tablero va en la hoja en que lo compras (se marca en «Mis materiales», en Muebles). Elige una medida para probar todo en la misma hoja.</span>}
            {hojaId === "propia" && (
              <div className="grid grid-cols-2 gap-2">
                <CampoNum etiqueta="Largo de la hoja" valor={hojaPropia.largo} cambiar={(x) => setHojaPropia((h) => ({ ...h, largo: x }))} sufijo="mm" />
                <CampoNum etiqueta="Ancho de la hoja" valor={hojaPropia.ancho} cambiar={(x) => setHojaPropia((h) => ({ ...h, ancho: x }))} sufijo="mm" />
              </div>
            )}
            <div className="grid grid-cols-3 gap-2">
              <CampoNum etiqueta={`Separación (${sepAuto})`} valor={ah.separacion} cambiar={(x) => setAh((s) => ({ ...s, separacion: x }))} sufijo="mm" />
              <CampoNum etiqueta="Margen" valor={ah.margen} cambiar={(x) => setAh((s) => ({ ...s, margen: x }))} sufijo="mm" />
              <CampoNum etiqueta="Muebles" valor={ah.copias} cambiar={(x) => setAh((s) => ({ ...s, copias: x }))} />
            </div>
            <span className="text-[12px] text-[#8A97AB]">Separación vacía = la fresa más 2 mm. Margen = orilla de la hoja que no se usa (la prensa o el canto dañado).</span>
            <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
              Respetar la veta (madera, triplay, melamina con diseño)
              <input type="checkbox" checked={conVeta} onChange={(e) => setConVeta(e.target.checked)} className="h-4 w-4 accent-[#C2560A]" />
            </label>
            <label className="flex items-center justify-between gap-2 text-[12.5px] text-[#C9D2E0]">
              Número en cada pieza (capa ETIQUETA)
              <input type="checkbox" checked={etiquetas} onChange={(e) => setEtiquetas(e.target.checked)} className="h-4 w-4 accent-[#C2560A]" />
            </label>
            {conVeta && (
              <div className="flex flex-col gap-1 rounded-[9px] border border-[#2A3546] bg-[#111821] p-2">
                <span className="text-[12px] text-[#8A97AB]">Veta de cada pieza (la veta de la hoja va a lo largo):</span>
                {[...new Set(m.piezas.map((p) => p.nombre))].map((nom) => (
                  <div key={nom} className="flex items-center justify-between gap-2 text-[12px]">
                    <span className="truncate text-[#C9D2E0]">{nom}</span>
                    <span className="flex shrink-0 gap-1">
                      {([["largo", "A lo largo"], ["ancho", "Atravesada"], ["libre", "Libre"]] as const).map(([id, t]) => (
                        <button key={id} type="button" aria-pressed={vetaDe(nom) === id} onClick={() => setVetas((v) => ({ ...v, [nom]: id }))} className={`rounded-[6px] px-1.5 py-0.5 font-semibold ${vetaDe(nom) === id ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
                          {t}
                        </button>
                      ))}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {acomodo && (
              <div className="flex flex-col gap-2 rounded-[9px] bg-[#C2560A]/10 px-2.5 py-2 text-[12.5px] text-[#F2D29B]">
                <span>
                  {acomodo.piezas} piezas en <b className="text-white">{acomodo.hojas.length} {acomodo.hojas.length === 1 ? "hoja" : "hojas"}</b> de {medidaHojas}{/\d$/.test(medidaHojas) ? " mm" : ""} · aprovechamiento <b className="text-white">{Math.round(acomodo.aprovechamiento * 100)}%</b>
                </span>
                {acomodo.grupos.length > 1 && (
                  <ul className="m-0 list-none p-0 text-[12px]">
                    {acomodo.grupos.map((g) => (
                      <li key={g.nombre}>
                        {g.nombre}: <b className="text-white">{g.r.hojas.length} {g.r.hojas.length === 1 ? "hoja" : "hojas"}</b> de {g.largo} × {g.ancho}
                      </li>
                    ))}
                  </ul>
                )}
                {acomodo.vetaContinua > 0 && (
                  <span data-testid="veta-continua">
                    Veta continua: {acomodo.vetaContinua} {acomodo.vetaContinua === 1 ? "grupo de frentes va junto" : "grupos de frentes van juntos"} en la hoja, para que el dibujo siga de uno a otro.
                  </span>
                )}
                {acomodo.noCaben.length > 0 && (
                  <span className="text-[#F6B8AE]">
                    No caben: {acomodo.noCaben.slice(0, 3).join(", ")}{acomodo.noCaben.length > 3 ? "…" : ""}. {conVeta ? "Prueba con su veta libre o " : ""}Elige una hoja más grande.
                  </span>
                )}
                {pagadoEste ? (
                  <button type="button" onClick={bajarLista} className="self-start rounded-[7px] bg-[#1C2431] px-2.5 py-1.5 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
                    Descargar lista de corte (CSV)
                  </button>
                ) : (
                  <span className="text-[12px] text-[#8A97AB]">La lista de corte (CSV) se activa al descargar el diseño.</span>
                )}
              </div>
            )}
            <span className="text-[12px] text-[#8A97AB]">En «Piezas 2D» ves las hojas; la descarga DXF, SVG o PDF sale ya acomodada.</span>
          </>
        )}
      </Seccion>

      </EnCelular>

      <EnCelular g={g} en="material">
      <Seccion titulo="Material y patas">
        <select value={material} onChange={(e) => { setMaterial(e.target.value); const g = materialDe(e.target.value).grosores; if (!g.includes(numero(v.grosor))) setV((x) => ({ ...x, grosor: String(g.includes(18) ? 18 : g[g.length - 1]) })) }} className="rounded-[8px] border border-[#2A3546] bg-[#0B0F15] px-2.5 py-2 text-[13px] text-white" aria-label="Material de la estructura">
          {MATERIALES.map((x) => (
            <option key={x.id} value={x.id}>{x.nombre}</option>
          ))}
        </select>
        <div className="flex flex-wrap gap-1.5">
          {materialDe(material).grosores.map((g) => (
            <button key={g} type="button" aria-pressed={numero(v.grosor) === g} onClick={() => setV((x) => ({ ...x, grosor: String(g) }))} className={`rounded-[7px] px-2 py-1 text-[12px] font-semibold ${numero(v.grosor) === g ? "bg-[#C2560A] text-white" : "bg-[#1C2431] text-[#C9D2E0] hover:bg-[#243045]"}`}>
              {g} mm
            </button>
          ))}
        </div>
        <CampoNum etiqueta="Patas (alto, 0 = sin patas)" valor={patas} cambiar={setPatas} sufijo="mm" />
        {materialDe(material).canto && (
          <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
            Canto de PVC:
            {[...new Set([0.45, 1, 2, cantoG])].sort((a, b) => a - b).map((g) => (
              <button key={g} type="button" aria-pressed={cantoG === g} onClick={() => setCantoG(g)} className={`rounded-[6px] px-2 py-1 font-semibold ${cantoG === g ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
                {g} mm
              </button>
            ))}
            <label className="flex w-full items-start gap-2">
              <input type="checkbox" checked={cantoCorte > 0} onChange={(e) => setDescontar(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#C2560A]" data-testid="descontar-canto" />
              <span>
                Cortar las piezas sin el canto
                <br />
                <span className="text-[#8A97AB]">{cantoCorte > 0 ? `Los archivos y la lista van ${cantoCorte} mm más chicos en cada orilla con canto: ya enchapada, la pieza queda a su medida.` : "Los archivos van a medida final. Con canto de 1 o 2 mm la pieza enchapada queda más grande."}</span>
              </span>
            </label>
          </div>
        )}
        <span className="text-[12.5px] font-semibold text-white">Cómo se abren</span>
        <div className="grid grid-cols-2 gap-1.5">
          {TIRADORES.map((x) => (
            <button key={x.id} type="button" aria-pressed={tirador === x.id} onClick={() => setTirador(x.id)} className={`flex flex-col items-start rounded-[8px] px-2 py-1.5 text-left ${tirador === x.id ? "bg-[#2A1C12] ring-1 ring-[#C2560A]" : "bg-[#141B26] ring-1 ring-[#2A3546] hover:ring-[#3A4A63]"}`}>
              <span className="text-[12.5px] font-semibold text-white">{x.nombre}</span>
              <span className="text-[11px] text-[#8A97AB]">{x.nota}</span>
            </button>
          ))}
        </div>
        <span className="text-[12.5px] font-semibold text-white">Diseño de puertas y frentes</span>
        <div className="grid grid-cols-2 gap-1.5">
          {DISENOS_FRENTE.map((x) => (
            <button key={x.id} type="button" aria-pressed={disenoFrente === x.id} onClick={() => setDisenoFrente(x.id)} className={`flex flex-col items-start rounded-[8px] px-2 py-1.5 text-left ${disenoFrente === x.id ? "bg-[#2A1C12] ring-1 ring-[#C2560A]" : "bg-[#141B26] ring-1 ring-[#2A3546] hover:ring-[#3A4A63]"}`}>
              <span className="text-[12.5px] font-semibold text-white">{x.nombre}</span>
              <span className="text-[11px] text-[#8A97AB]">{x.nota}</span>
            </button>
          ))}
        </div>
        {disenoFrente !== "liso" && <span className="text-[11.5px] text-[#8A97AB]">Los rebajes salen en el DXF en capas RANURA (con su profundidad) para fresarlos en la router. Mejor en MDF para pintar.</span>}
        <span className="text-[12px] text-[#8A97AB]">Material de la estructura. Puertas, frentes, fondo y cubierta pueden llevar otro: selecciónalos en el 3D.{materialDe(material).canto ? " Lleva canto de PVC en las orillas del frente." : ""}</span>
      </Seccion>

      <Seccion titulo="Tablero y máquina">
        <div className="grid grid-cols-2 gap-2">
          <CampoNum etiqueta="Grosor real (medido)" valor={v.grosor} cambiar={cambiar("grosor")} sufijo="mm" />
          {(union === "espiga" || union === "dedos") && <CampoNum etiqueta="Holgura de ensamble" valor={v.holgura} cambiar={cambiar("holgura")} sufijo="mm" />}
          {(union === "espiga" || union === "dedos") && <SugerenciaHolgura material={materialTexto} maquina={herramienta.tipo === "laser" ? "laser" : "router"} actual={v.holgura} usar={cambiar("holgura")} />}
          {(union === "espiga" || union === "dedos") && <CampoNum etiqueta="Espiga sobresale" valor={v.saliente} cambiar={cambiar("saliente")} sufijo="mm" />}
        </div>
        <span className="text-[12px] text-[#8A97AB]">Mide el grosor con vernier: el MDF de «18 mm» suele medir entre 17.5 y 18.5.</span>
      </Seccion>

      <Seccion titulo="Herramientas de corte">
        <Opciones opciones={[{ id: "router", nombre: "Router CNC" }, { id: "laser", nombre: "Láser" }]} valor={laser ? "laser" : "router"} cambiar={(x) => setLaser(x === "laser")} />
        {!laser && (
          <>
            <SelectorFresa etiqueta="Corte" tipos={["recta", "upcut", "downcut", "compresion", "un_filo"]} valor={herr} cambiar={(f) => setHerr(f.id)} todas={fresas} agregar={agregarFresa} nota="Su diámetro da los alivios de las esquinas y la separación en las hojas." />
            {m.piezas.some((p) => p.ranuras.length) && (
              <SelectorFresa
                etiqueta="Ranura"
                tipos={["recta", "upcut", "downcut"]}
                valor={herrRanura}
                cambiar={(f) => setHerrRanura(f.id)}
                todas={fresas}
                agregar={agregarFresa}
                nota={(fresas.find((f) => f.id === herrRanura)?.diametro || 0) > 4 ? "Esa fresa es más ancha que la ranura del fondo (4 mm): usa una de 3 o 4 mm." : "La ranura del fondo mide 4 mm de ancho y 8 de hondo."}
              />
            )}
            {(etiquetas || m.piezas.some((p) => p.barrenos.length)) && <SelectorFresa etiqueta="Grabado en V" tipos={["v"]} valor={herrV} cambiar={(f) => setHerrV(f.id)} todas={fresas} agregar={agregarFresa} nota="Para los números de las piezas (capa ETIQUETA)." />}
            {(() => {
              // brocas que pide el diseño, y si están en tu base
              const ds = [...new Set(m.piezas.flatMap((p) => [...p.barrenos.map((b) => b.d), ...p.cantos.map((c) => c.d), ...p.huecos.filter((h) => h.length >= 20).map((h) => Math.round((Math.max(...h.map((q) => q[0])) - Math.min(...h.map((q) => q[0]))) * 10) / 10)]))].filter((d) => d <= 40).sort((a, b) => a - b)
              if (!ds.length) return null
              return (
                <div className="flex flex-col gap-1 rounded-[8px] border border-[#2A3546] bg-[#111821] p-2 text-[12px] text-[#C9D2E0]">
                  <span className="font-semibold text-white">Brocas que pide el diseño</span>
                  {ds.map((d) => {
                    const hay = fresas.find((f) => (f.tipo === "broca" || f.tipo === "recta") && Math.abs(f.diametro - d) < 0.3)
                    return (
                      <span key={d}>
                        Ø{d} mm: {hay ? <span className="text-[#9FE0B5]">{hay.nombre}</span> : <span className="text-[#F6D58E]">no está en tu base (agrégala con +)</span>}
                      </span>
                    )
                  })}
                </div>
              )
            })()}
          </>
        )}
      </Seccion>

      <Seccion titulo="Esquinas y espigas">
        <span className="text-[12px] font-semibold text-[#C9D2E0]">Esquinas exteriores de las piezas</span>
        <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
          {([["recta", "Rectas"], ["redonda", "Redondeadas"], ["chaflan", "Chaflán 45°"]] as const).map(([t, n]) => (
            <button key={t} type="button" aria-pressed={esquinas.tipo === t} onClick={() => setEsquinas((e) => ({ ...e, tipo: t }))} className={`rounded-[6px] px-2 py-1 font-semibold ${esquinas.tipo === t ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>{n}</button>
          ))}
        </div>
        {esquinas.tipo !== "recta" && <CampoNum etiqueta={esquinas.tipo === "redonda" ? "Radio" : "Chaflán"} valor={esquinas.medida} cambiar={(x) => setEsquinas((e) => ({ ...e, medida: x }))} sufijo="mm" />}
        {!laser && (union === "espiga" || union === "dedos") && (
          <>
            <span className="text-[12px] font-semibold text-[#C9D2E0]">Esquinas interiores (mortajas y raíz de las espigas)</span>
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
              {([["hueso", "Cabeza de fémur"], ["t", "En T"], ["ninguno", "Sin alivio"]] as const).map(([t, n]) => (
                <button key={t} type="button" aria-pressed={alivio === t} onClick={() => setAlivio(t)} className={`rounded-[6px] px-2 py-1 font-semibold ${alivio === t ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>{n}</button>
              ))}
            </div>
            <span className="text-[11.5px] text-[#8A97AB]">
              {alivio === "hueso" ? "Un círculo de la fresa en cada esquina: la espiga asienta hasta el fondo." : alivio === "t" ? "El círculo se abre hacia un solo lado (la orilla corta): las caras largas quedan limpias." : "Sin alivio: la esquina queda redonda del radio de la fresa; lima la espiga o usa láser."}
            </span>
          </>
        )}
        {(union === "espiga" || union === "dedos") && (
          <>
            <span className="text-[12px] font-semibold text-[#C9D2E0]">Espigas por unión</span>
            <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
              {[0, 1, 2, 3, 4].map((n) => (
                <button key={n} type="button" aria-pressed={numEspigas === n} onClick={() => setNumEspigas(n)} className={`rounded-[6px] px-2 py-1 font-semibold ${numEspigas === n ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>{n === 0 ? "Automático" : n}</button>
              ))}
            </div>
            <CampoNum etiqueta="Ancho de cada espiga (vacío = automático)" valor={anchoEspiga} cambiar={setAnchoEspiga} sufijo="mm" />
          </>
        )}
      </Seccion>

      </EnCelular>

      <EnCelular g={g} en="editar">
      <Seccion titulo={`Tableros (${tableros.length})`}>
        <div className="flex flex-col gap-1.5">
          {tableros.map((t, i) => {
            const fuera = m.descartados.some((x) => x.startsWith(t.nombre))
            return (
              <div key={i} className={`rounded-[8px] border ${abierto === i ? "border-[#C2560A]" : "border-[#2A3546]"} bg-[#111821]`}>
                <button type="button" onClick={() => setAbierto(abierto === i ? null : i)} className="flex w-full items-center gap-2 px-2.5 py-2 text-left text-[12.5px]">
                  <span className={`flex-1 truncate font-semibold ${fuera ? "text-[#F6B8AE] line-through" : "text-white"}`}>{t.nombre}</span>
                  <span className="text-[#8A97AB]">
                    {medidaTablero(t)}
                  </span>
                </button>
                {abierto === i && (
                  <div className="flex flex-col gap-2 border-t border-[#1F2937] p-2.5">
                    <input
                      value={t.nombre}
                      onChange={(e) => editar(i, { nombre: e.target.value })}
                      className="rounded-[7px] border border-[#2A3546] bg-[#0B0F15] px-2 py-1.5 text-[13px] text-white"
                      aria-label="Nombre del tablero"
                    />
                    <Opciones opciones={PLANOS} valor={(t.plano as Plano) || "horizontal"} cambiar={(p) => editar(i, { plano: p })} />
                    <div className="grid grid-cols-2 gap-2">
                      {(["x0", "x1", "y0", "y1", "z0", "z1"] as const).map((k) => (
                        <CampoNum
                          key={k}
                          etiqueta={{ x0: "Izquierda", x1: "Derecha", y0: "Frente", y1: "Atrás", z0: "Abajo", z1: "Arriba" }[k]}
                          valor={textos[`${i}:${k}`] ?? String(t[k])}
                          cambiar={(x) => {
                            // el texto se guarda tal cual (se puede borrar y reescribir); el número sólo cuando es válido
                            setTextos((s) => ({ ...s, [`${i}:${k}`]: x }))
                            if (x.trim() !== "" && Number.isFinite(numero(x))) editar(i, { [k]: numero(x) })
                          }}
                          sufijo="mm"
                        />
                      ))}
                    </div>
                    <button type="button" onClick={() => { setTableros((ts) => ts.filter((_, j) => j !== i)); setTextos({}); setAbierto(null) }} className="self-start rounded-[7px] px-2 py-1 text-[12.5px] font-semibold text-[#F6B8AE] hover:bg-[#2A1C1C]">
                      Quitar tablero
                    </button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
        <button
          type="button"
          onClick={() => { setTableros((ts) => [...ts, tableroNuevo(ts, opciones.grosor)]); setAbierto(tableros.length) }}
          className="rounded-[8px] bg-[#1C2431] px-3 py-2 text-[13px] font-semibold text-[#C9D2E0] hover:bg-[#243045]"
        >
          Agregar tablero
        </button>
        <span className="text-[12px] text-[#8A97AB]">Medidas en mm desde la esquina de abajo, al frente y a la izquierda del mueble. Las uniones se calculan solas.</span>
      </Seccion>
      </EnCelular>
    </>
  )
}
