"use client"

// Panel izquierdo, segunda parte: editar en 3D, medidas, uniones, costo, planos y presupuesto.
// Todo el estado viene de useEditorMueble.
import Link from "next/link"
import { CampoNum, Seccion, numero } from "@/components/hetna/estudio3d/Controles"
import { type TipoUnion, UNIONES } from "@/lib/generador/tableros"
import { HERRAJE_DE_UNION } from "@/lib/generador/herrajes"
import { htmlEtiquetas, htmlPlanos } from "@/lib/generador/planosTaller"
import { MATERIALES, PREDETERMINADO, ROLES, type Rol, materialDe } from "@/lib/generador/componentes"
import { abrirHueco, duplicar, mover, quitar, quitarHuecos } from "@/lib/generador/editorTableros"
import { ComprasEnTienda } from "../ComprasEnTienda"
import { claveDiseno } from "../GeneradorEnsamble"
import { BibliotecaHerrajes } from "../BibliotecaHerrajes"

import { medidaTablero } from "./base"
import { BarraCelular, EnCelular } from "./Celular"
import type { EditorMueble } from "./useEditorMueble"

export function PanelEditar({ g }: { g: EditorMueble }) {
  const { siguen, setSiguen, moverSel, abrir, acomodar, acomodo, agregarComp, agregarTablero, aplicar, avisoCotiz, avisoDoc, avisoPrecios, avisoPresu, avisoRegistro, base, cambiar, cambiarGrosor, clave, cliente, copias, costo, cotizarMueble, datosDoc, deshacer, enviandoCotiz, esEjemplo, futuro, herraje, herrajes, hueco, locale, m, material, nombre, nombreUnion, pagados, pasado, pesos, precios, presu, punto, registrarEnCotizador, registro, rehacer, revisandoPresu, sel, selT, setAcomodar, setCliente, setHerraje, setHueco, setPrecios, setPresu, setUnion, setWhatsCliente, traerPreciosCotizador, union, v, verPresupuesto, whatsCliente } = g
  return (
    <>
      <EnCelular g={g} en="editar">
      <BarraCelular g={g} />
      <div className="rounded-[10px] border border-[#2A3546] bg-[#141B26] p-3 text-[12.5px] text-[#C9D2E0]">
        <b className="text-white">{nombre}.</b> {m.piezas.length} piezas, {m.uniones} uniones {union === "espiga" ? "de caja y espiga, sin tornillos" : union === "dedos" ? "de dedos en las esquinas (y caja y espiga en las T), sin tornillos" : `con ${nombreUnion.toLowerCase()}`}.
        {esEjemplo && " Es un ejemplo: sube tu imagen para reemplazarlo."}
      </div>

      <Seccion titulo="Editar en 3D">
        <span className="text-[12px] text-[#8A97AB]">
          Toca una pieza para seleccionarla. Arrastra una de sus caras para estirarla; la cara grande la mueve completa. Se pega sola al acercarla a otra (con Shift no se pega y avanza de 1 en 1 mm). El punto azul marca dónde se agrega o se abre un hueco.
        </span>
        <div className="flex gap-2 max-lg:hidden">
          <button type="button" disabled={!pasado.length} onClick={deshacer} className="flex-1 rounded-[8px] bg-[#1C2431] px-2 py-2 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-40">↶ Deshacer</button>
          <button type="button" disabled={!futuro.length} onClick={rehacer} className="flex-1 rounded-[8px] bg-[#1C2431] px-2 py-2 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045] disabled:opacity-40">↷ Rehacer</button>
        </div>
        <label className="flex min-h-[40px] items-center justify-between gap-2 rounded-[8px] max-lg:hidden bg-[#141B26] px-2.5 py-1.5 text-[12.5px] text-[#C9D2E0]">
          <span>
            <b className="text-white">Las piezas vecinas siguen</b>
            <span className="block text-[11.5px] text-[#8A97AB]">Al mover un costado, techo, piso, división o repisa, lo que llega a él se estira.</span>
          </span>
          <input type="checkbox" checked={siguen} onChange={(e) => setSiguen(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#C2560A]" />
        </label>
        <span className="text-[12px] font-semibold text-[#C9D2E0]">Agregar {punto ? "en el punto azul" : "al centro del mueble"}</span>
        <div className="grid grid-cols-2 gap-2">
          {([["repisa", "Repisa"], ["division", "División"], ["respaldo", "Respaldo"], ["travesano", "Travesaño"]] as const).map(([t, n]) => (
            <button key={t} type="button" onClick={() => agregarTablero(t)} className="rounded-[8px] bg-[#243045] px-2 py-2 text-[12.5px] font-semibold text-white ring-1 ring-[#2F3D55] hover:ring-[#C2560A]">
              + {n}
            </button>
          ))}
        </div>
        <span className="text-[12px] font-semibold text-[#C9D2E0]">Componentes</span>
        <div className="grid grid-cols-3 gap-2">
          {([["puerta", "Puerta"], ["puertas", "2 puertas"], ["cajon", "Cajón"], ["fondo", "Fondo"], ["cubierta", "Cubierta"]] as const).map(([t, n]) => (
            <button key={t} type="button" onClick={() => agregarComp(t)} className="rounded-[8px] bg-[#2A1C12] px-2 py-2 text-[12.5px] font-semibold text-white ring-1 ring-[#5A3A1E] hover:ring-[#C2560A]">
              + {n}
            </button>
          ))}
        </div>
        <span className="text-[11.5px] text-[#8A97AB]">Puertas y cajones llenan el hueco donde tocaste: sobrepuestos, con bisagras de cazoleta o correderas. El fondo y la cubierta cubren todo el mueble.</span>
        {selT && sel !== null && (
          <div className="flex flex-col gap-2 rounded-[10px] border border-[#C2560A] bg-[#1A1410] p-2.5">
            <div className="flex items-center justify-between gap-2 text-[12.5px]">
              <b className="truncate text-white">{selT.nombre}</b>
              <span className="text-[#C9D2E0]">{medidaTablero(selT)}</span>
            </div>
            <label className="flex items-center justify-between gap-2 text-[12px] text-[#C9D2E0]">
              Es
              {/* el tubo de colgar se compra: ni otro tablero se vuelve tubo ni el tubo se vuelve tablero */}
              <select value={selT.rol || "estructura"} disabled={selT.rol === "tubo"} onChange={(e) => aplicar((ts) => ts.map((t, j) => (j === sel ? { ...t, rol: e.target.value as Rol } : t)))} className="rounded-[7px] border border-[#2A3546] bg-[#0B0F15] px-2 py-1 text-[12.5px] text-white disabled:opacity-70">
                {ROLES.filter((r) => r.id !== "tubo" || selT.rol === "tubo").map((r) => (
                  <option key={r.id} value={r.id}>{r.nombre}</option>
                ))}
              </select>
            </label>
            {selT.rol && selT.rol !== "estructura" && selT.rol !== "tubo" && (
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                  Material
                  <select value={selT.material || PREDETERMINADO[selT.rol as Exclude<Rol, "estructura">]?.material || material} onChange={(e) => aplicar((ts) => ts.map((t, j) => (j === sel ? { ...t, material: e.target.value } : t)))} className="rounded-[7px] border border-[#2A3546] bg-[#0B0F15] px-2 py-1 text-[12.5px] text-white">
                    {MATERIALES.map((x) => (
                      <option key={x.id} value={x.id}>{x.nombre}</option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1 text-[12px] text-[#C9D2E0]">
                  Grosor
                  <select value={String(Math.round(Math.min(selT.x1 - selT.x0, selT.y1 - selT.y0, selT.z1 - selT.z0)))} onChange={(e) => cambiarGrosor(sel, Number(e.target.value))} className="rounded-[7px] border border-[#2A3546] bg-[#0B0F15] px-2 py-1 text-[12.5px] text-white">
                    {[...new Set([...materialDe(selT.material || PREDETERMINADO[selT.rol as Exclude<Rol, "estructura">]?.material || material).grosores, Math.round(Math.min(selT.x1 - selT.x0, selT.y1 - selT.y0, selT.z1 - selT.z0))])].sort((a, b) => a - b).map((g) => (
                      <option key={g} value={g}>{g} mm</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            {selT.rol === "puerta" && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
                Bisagras:
                {([["izq", "Izquierda"], ["der", "Derecha"], ["arriba", "Arriba"]] as const).map(([b, n]) => (
                  <button key={b} type="button" aria-pressed={(selT.bisagra || "izq") === b} onClick={() => aplicar((ts) => ts.map((t, j) => (j === sel ? { ...t, bisagra: b } : t)))} className={`rounded-[6px] px-2 py-1 font-semibold ${(selT.bisagra || "izq") === b ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
                    {n}
                  </button>
                ))}
              </div>
            )}
            {(selT.rol === "puerta" || selT.rol === "frente") && (
              <div className="flex flex-wrap items-center gap-1.5 text-[12px] text-[#C9D2E0]">
                Jaladera:
                {[0, 96, 128, 160].map((j) => (
                  <button key={j} type="button" aria-pressed={(selT.jaladera || 0) === j} onClick={() => aplicar((ts) => ts.map((t, k) => (k === sel ? { ...t, jaladera: j } : t)))} className={`rounded-[6px] px-2 py-1 font-semibold ${(selT.jaladera || 0) === j ? "bg-[#C2560A] text-white" : "bg-[#1C2431] hover:bg-[#243045]"}`}>
                    {j ? `${j} mm` : "Sin"}
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-3 gap-1.5 text-[12px] max-lg:hidden">
              {([[0, "←", -10], [0, "→", 10], [2, "↑", 10], [2, "↓", -10], [1, "Al frente", -10], [1, "Atrás", 10]] as const).map(([eje, t, d]) => (
                <button key={t} type="button" onClick={() => moverSel(eje, d)} className="rounded-[7px] bg-[#1C2431] px-1.5 py-1.5 font-semibold text-[#C9D2E0] hover:bg-[#243045]" title={`Mover 10 mm`}>
                  {t}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 max-lg:hidden">
              <button type="button" onClick={() => aplicar((ts) => duplicar(ts, sel), base().length)} className="flex-1 rounded-[7px] bg-[#1C2431] px-2 py-1.5 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">Duplicar</button>
              <button type="button" onClick={() => aplicar((ts) => quitar(ts, sel), null)} className="flex-1 rounded-[7px] bg-[#2A1C1C] px-2 py-1.5 text-[12.5px] font-semibold text-[#F6B8AE] hover:bg-[#3A2222]">Quitar</button>
            </div>
            <span className="text-[12px] font-semibold text-[#C9D2E0]">Hueco (pasacables, ventana, agarradera)</span>
            <div className="grid grid-cols-2 gap-2">
              <CampoNum etiqueta="Ancho" valor={hueco.ancho} cambiar={(x) => setHueco((h) => ({ ...h, ancho: x }))} sufijo="mm" />
              <CampoNum etiqueta="Alto" valor={hueco.alto} cambiar={(x) => setHueco((h) => ({ ...h, alto: x }))} sufijo="mm" />
            </div>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => aplicar((ts) => abrirHueco(ts, sel, numero(hueco.ancho) || 160, numero(hueco.alto) || 60, punto))} className="flex-1 rounded-[7px] bg-[#243045] px-2 py-1.5 text-[12.5px] font-semibold text-white hover:bg-[#2C3A52]">
                Abrir hueco {punto ? "en el punto" : "al centro"}
              </button>
              {!!selT.aberturas?.length && (
                <button type="button" onClick={() => aplicar((ts) => quitarHuecos(ts, sel))} className="rounded-[7px] px-2 py-1.5 text-[12.5px] font-semibold text-[#F6B8AE] hover:bg-[#2A1C1C]">
                  Quitar huecos
                </button>
              )}
            </div>
          </div>
        )}
      </Seccion>

      <Seccion titulo="Medidas totales">
        <div className="grid grid-cols-3 gap-2">
          <CampoNum etiqueta="Ancho" valor={v.ancho} cambiar={cambiar("ancho")} sufijo="mm" />
          <CampoNum etiqueta="Fondo" valor={v.fondo} cambiar={cambiar("fondo")} sufijo="mm" />
          <CampoNum etiqueta="Alto" valor={v.alto} cambiar={cambiar("alto")} sufijo="mm" />
        </div>
        <span className="text-[12px] text-[#8A97AB]">
          Vacío = las medidas de la imagen ({m.original.ancho} × {m.original.fondo} × {m.original.alto} mm). Al cambiarlas todo el mueble se ajusta y las uniones se recalculan.
        </span>
      </Seccion>

      </EnCelular>

      <EnCelular g={g} en="material">
      <Seccion titulo="Uniones">
        <div className="grid grid-cols-2 gap-2">
          {UNIONES.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={union === x.id}
              onClick={() => setUnion(x.id)}
              className={`flex flex-col items-start rounded-[9px] px-2.5 py-2 text-left ${union === x.id ? "bg-[#2A1C12] ring-1 ring-[#C2560A]" : "bg-[#141B26] ring-1 ring-[#2A3546] hover:ring-[#3A4A63]"}`}
            >
              <span className="text-[13px] font-semibold text-white">{x.nombre}</span>
              <span className="text-[11.5px] text-[#8A97AB]">{x.nota}</span>
            </button>
          ))}
        </div>
        {union !== "espiga" && union !== "dedos" && (
          <BibliotecaHerrajes
            valor={herraje}
            lista={herrajes}
            cambiar={(h) => {
              setHerraje(h)
              const u = (Object.keys(HERRAJE_DE_UNION) as TipoUnion[]).find((k) => HERRAJE_DE_UNION[k] === h.id)
              setUnion(u || "biblioteca")
            }}
          />
        )}
        {union !== "espiga" && union !== "dedos" && (
          <span className="text-[12px] text-[#8A97AB]">
            Las piezas van a tope. Los barrenos de la cara salen en el archivo con su diámetro y profundidad (los marcados «abajo» se hacen volteando la pieza). Los del canto van marcados en la orilla y se hacen con taladro y guía.
          </span>
        )}
        {m.compras.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-1 rounded-[9px] border border-[#2A3546] bg-[#111821] p-2.5 text-[12.5px] text-[#C9D2E0]">
            {m.compras.map((c) => (
              <li key={c.nombre}>
                <b className="text-white">{c.cantidad}</b> × {c.nombre}
                {c.nota && <span className="block text-[11.5px] text-[#8A97AB]">{c.nota}</span>}
              </li>
            ))}
          </ul>
        )}
        {m.compras.length > 0 && !m.errores.length && (
          <ComprasEnTienda compras={m.compras.map((c) => ({ nombre: c.nombre, cantidad: c.cantidad * costo.veces }))} locale={locale} />
        )}
      </Seccion>

      </EnCelular>

      <EnCelular g={g} en="costo">
      <div id="costo-mueble" className="scroll-mt-20" />
      <Seccion titulo="Costo del mueble">
        <span className="text-[11.5px] text-[#8A97AB]">
          Pon tus precios: se guardan en este navegador.{" "}
          {costo.filas.some((f) => !f.exacto) ? "Las hojas son una estimación (80 % de aprovechamiento) porque alguna pieza no se pudo acomodar." : `Hojas contadas con el acomodo real de las piezas${costo.veces > 1 ? `, para ${costo.veces} muebles` : ""}.`}
        </span>
        <label className="flex min-h-[40px] items-center justify-between gap-2 rounded-[8px] bg-[#1C2431] px-2.5 py-1.5 text-[12.5px] font-semibold text-white">
          <span>
            Acomodar las piezas en hojas
            <span className="block text-[11px] font-normal text-[#8A97AB]">Dibuja y descarga el acomodo; el costo ya usa el acomodo real.</span>
          </span>
          <input type="checkbox" checked={acomodar} onChange={(e) => setAcomodar(e.target.checked)} className="h-5 w-5 accent-[#C2560A]" />
        </label>
        <div className="flex flex-col gap-1 text-[12.5px] text-[#C9D2E0]">
          {costo.filas.map((f) => (
            <div key={f.k} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                {f.hojas} {f.hojas === 1 ? "hoja" : "hojas"} · {f.nombre}
              </span>
              <label className="flex items-center gap-1 text-[11.5px] text-[#8A97AB]">
                $/hoja
                {/* sin precio del taller, la pista enseña el de referencia con el que se está sumando */}
                <input value={precios[f.k] ?? ""} placeholder={f.inicio} title={f.inicio ? "Precio de referencia: escribe el tuyo" : undefined} onChange={(e) => setPrecios((x) => ({ ...x, [f.k]: e.target.value }))} inputMode="decimal" className="w-20 rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-white placeholder:text-[#8A97AB]" aria-label={`Precio por hoja de ${f.nombre}`} />
              </label>
              <span className="w-20 text-right text-white">{f.precio ? pesos(f.total) : "—"}</span>
            </div>
          ))}
          {costo.cantos.map((c) => (
            <div key={c.k} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">{c.metros} m de {c.k === "canto" ? "canto" : c.nombre.replace(/^Canto/, "canto")}</span>
              <label className="flex items-center gap-1 text-[11.5px] text-[#8A97AB]">
                $/metro
                <input value={precios[c.k] ?? ""} onChange={(e) => setPrecios((x) => ({ ...x, [c.k]: e.target.value }))} inputMode="decimal" className="w-20 rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-white" aria-label={`Precio por metro de ${c.k === "canto" ? "canto" : c.nombre.replace(/^Canto/, "canto")}`} />
              </label>
              <span className="w-20 text-right text-white">{c.precio ? pesos(c.total) : "—"}</span>
            </div>
          ))}
          {costo.herr.map((h) => (
            <div key={h.nombre} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                {h.cantidad} × {h.nombre}
              </span>
              <span className="w-20 text-right text-white">{pesos(h.total)}</span>
            </div>
          ))}
          {costo.otras.map((o) => (
            <div key={o.k} className="flex items-center gap-2">
              <span className="min-w-0 flex-1">
                {o.cantidad} × {o.nombre}
              </span>
              <label className="flex items-center gap-1 text-[11.5px] text-[#8A97AB]">
                $/pza
                <input value={precios[o.k] ?? ""} onChange={(e) => setPrecios((x) => ({ ...x, [o.k]: e.target.value }))} inputMode="decimal" className="w-20 rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-white" aria-label={`Precio por pieza de ${o.nombre}`} />
              </label>
              <span className={`w-20 text-right ${o.unit ? "text-white" : "text-[#F6D58E]"}`}>{o.unit ? pesos(o.total) : "falta precio"}</span>
            </div>
          ))}
          <div className="mt-1 flex items-center justify-between border-t border-[#2A3546] pt-1.5 text-[13.5px] font-semibold text-white">
            <span>Costo de material<span className={costo.faltan ? "" : "invisible"}> (faltan precios)</span></span>
            <span>{pesos(costo.total)}</span>
          </div>
        </div>
        <button type="button" onClick={traerPreciosCotizador} className="self-start min-h-[36px] rounded-[7px] bg-[#1C2431] px-3 py-1.5 text-[12.5px] font-semibold text-[#C9D2E0] hover:bg-[#243045]">
          Traer precios de mi cotizador
        </button>
        {/* Ronda 8: espacio reservado para que la página no brinque al escribir precios */}
        <span role="status" className="min-h-[18px] text-[12px] text-[#F6D58E]" data-testid="aviso-traer-precios">{avisoPrecios || ""}</span>
        <span className="text-[11.5px] text-[#8A97AB]">El precio de cada herraje se cambia en Uniones → Ajustar medidas. No incluye mano de obra ni corte.</span>
      </Seccion>

      <Seccion titulo="Planos, etiquetas y presupuesto">
        <span className="text-[11.5px] text-[#8A97AB]">Se abren en otra pestaña: de ahí imprimes o guardas en PDF.</span>
        {pagados[claveDiseno(clave)] ? (
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" onClick={() => abrir(htmlPlanos(datosDoc()))} className="rounded-[8px] bg-[#1C2431] px-2 py-2 text-[12.5px] font-semibold text-white hover:bg-[#243045]">
              Planos de taller
              <span className="block text-[11px] font-normal text-[#8A97AB]">Vistas acotadas, lista de corte y plano de cada pieza</span>
            </button>
            <button type="button" onClick={() => abrir(htmlEtiquetas(datosDoc(), acomodo ? copias : 1))} className="rounded-[8px] bg-[#1C2431] px-2 py-2 text-[12.5px] font-semibold text-white hover:bg-[#243045]">
              Etiquetas con QR
              <span className="block text-[11px] font-normal text-[#8A97AB]">Hoja A4 de 24 (70 × 37 mm)</span>
            </button>
          </div>
        ) : (
          <span className="text-[12px] text-[#8A97AB]">Los planos de taller y las etiquetas se activan al descargar el diseño.</span>
        )}
        <div className="flex flex-col gap-1.5 rounded-[9px] border border-[#2A3546] bg-[#111821] p-2.5">
          <span className="text-[12.5px] font-semibold text-white">Presupuesto para tu cliente</span>
          <div className="grid grid-cols-2 gap-1.5">
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Tu taller
              <input value={presu.taller} onChange={(e) => setPresu((x) => ({ ...x, taller: e.target.value.slice(0, 60) }))} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Teléfono
              <input value={presu.telefono} onChange={(e) => setPresu((x) => ({ ...x, telefono: e.target.value.slice(0, 30) }))} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Cliente
              <input value={cliente} onChange={(e) => setCliente(e.target.value.slice(0, 80))} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              WhatsApp del cliente
              <input value={whatsCliente} onChange={(e) => setWhatsCliente(e.target.value.slice(0, 20))} inputMode="tel" placeholder="Opcional" className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Mano de obra $
              <input value={presu.manoObraTxt} onChange={(e) => setPresu((x) => ({ ...x, manoObraTxt: e.target.value, manoObra: Math.max(0, numero(e.target.value) || 0) }))} inputMode="decimal" className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Utilidad %
              <input value={presu.margenTxt} onChange={(e) => setPresu((x) => ({ ...x, margenTxt: e.target.value, margen: Math.max(0, numero(e.target.value) || 0) }))} inputMode="decimal" className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Anticipo %
              <input value={String(presu.anticipo)} onChange={(e) => setPresu((x) => ({ ...x, anticipo: Math.min(100, Math.max(0, Math.round(numero(e.target.value) || 0))) }))} inputMode="numeric" className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-right text-[12px] text-white" />
            </label>
            <label className="flex flex-col gap-0.5 text-[11px] text-[#8A97AB]">
              Entrega
              <input value={presu.entrega} onChange={(e) => setPresu((x) => ({ ...x, entrega: e.target.value.slice(0, 40) }))} className="rounded-[6px] border border-[#2A3546] bg-[#0B0F15] px-1.5 py-1 text-[12px] text-white" />
            </label>
          </div>
          <div className="flex flex-wrap gap-3 text-[12px] text-[#C9D2E0]">
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={presu.iva} onChange={(e) => setPresu((x) => ({ ...x, iva: e.target.checked }))} className="h-3.5 w-3.5 accent-[#C2560A]" />
              Sumar IVA 16 %
            </label>
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={presu.desglose} onChange={(e) => setPresu((x) => ({ ...x, desglose: e.target.checked }))} className="h-3.5 w-3.5 accent-[#C2560A]" />
              Desglosar materiales
            </label>
          </div>
          {(() => {
            const sub = (costo.total + presu.manoObra) * (1 + presu.margen / 100)
            const total = sub * (presu.iva ? 1.16 : 1)
            return (
              <div className="flex items-center justify-between text-[13px] text-white">
                <span>Precio al cliente<span className={`block text-[11.5px] text-[#F6D58E] ${costo.faltan ? "" : "invisible"}`}>Incompleto: faltan precios en Costo del mueble</span></span>
                {costo.faltan ? <span className="text-[12px] text-[#8A97AB] line-through decoration-[#F6D58E]/60" title="Faltan precios">{pesos(Math.round(total * 100) / 100)}</span> : <b>{pesos(Math.round(total * 100) / 100)}</b>}
              </div>
            )
          })()}
          <button type="button" disabled={!m.piezas.length || revisandoPresu} onClick={verPresupuesto} className="rounded-[8px] bg-[#C2560A] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#A84A08] disabled:opacity-50">
            {revisandoPresu ? "Preparando…" : "Ver presupuesto (PDF)"}
          </button>
          <span className="text-[11px] text-[#8A97AB]">Con cuenta gratis, 1 presupuesto al mes. Si bajas los archivos de este diseño, o con plan Taller, Pro o Industrial, sin límite.</span>
          {avisoPresu && (
            <span className="text-[12px] text-[#F6D58E]" role="status" data-testid="aviso-presupuesto">
              {avisoPresu.texto}{" "}
              {avisoPresu.login && <Link href={`/${locale}/login`} className="underline">Iniciar sesión</Link>}
              {avisoPresu.pagar && <a href="#descargar-mueble" className="underline">Bajar los archivos</a>}
            </span>
          )}
          <button type="button" disabled={!m.piezas.length || enviandoCotiz || !!costo.faltan} onClick={registrarEnCotizador} title={costo.faltan ? "Faltan precios en Costo del mueble" : "Se guarda en tu Cotizador con folio y liga para que tu cliente la acepte y pague el anticipo"} className="rounded-[8px] border border-[#19B374] px-3 py-2 text-[13px] font-semibold text-[#5FE0A6] hover:bg-[#0F2A1E] disabled:opacity-50" data-testid="registrar-cotizador">
            {enviandoCotiz ? "Registrando…" : "Registrar en mi Cotizador"}
          </button>
          {registro && (
            <span className="text-[12px] text-[#9FE0B5]" role="status" data-testid="registro-cotizador">
              Quedó en tu Cotizador{registro.folio ? ` con el folio ${registro.folio}` : ""}.{" "}
              <a href={registro.liga} target="_blank" rel="noopener noreferrer" className="underline">Ver la liga del cliente</a>
              {registro.whatsapp && <>{" · "}<a href={registro.whatsapp} target="_blank" rel="noopener noreferrer" className="underline">Mandarla por WhatsApp</a></>}
            </span>
          )}
          {avisoRegistro && (
            <span className="text-[12px] text-[#F6D58E]" role="status">
              {avisoRegistro.texto}{" "}
              {avisoRegistro.login && <Link href={`/${locale}/login`} className="underline">Iniciar sesión</Link>}
              {avisoRegistro.vincular && <a href="/api/app/entrar-cotizador" target="_blank" rel="noopener noreferrer" className="underline">Conectar mi Cotizador</a>}
            </span>
          )}
          <button type="button" disabled={!m.piezas.length || !!m.errores.length} onClick={() => cotizarMueble()} className="rounded-[8px] bg-[#16794F] px-3 py-2 text-[13px] font-semibold text-white hover:bg-[#12623F] disabled:opacity-50">
            Cotizar con mi tarifa (Cotizador CNC)
          </button>
          <span className="text-[11px] text-[#8A97AB]">Manda cada pieza con su cantidad: el cotizador precia el proyecto completo con tus tarifas, con el resumen de piezas, material y herrajes en la nota para el cliente, y lo guarda en tu historial.</span>
          {avisoCotiz && <span className="text-[12px] text-[#F6D58E]">{avisoCotiz}</span>}
        </div>
        {avisoDoc && <span className="text-[12px] text-[#F6D58E]">{avisoDoc}</span>}
      </Seccion>
      </EnCelular>
    </>
  )
}
