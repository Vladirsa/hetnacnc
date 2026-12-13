"use client"

// Menú de 3 rayitas para celular y tableta (hasta lg). Problema 5 de la
// auditoría: más compacto y sin inflar el HTML.
//
//   - Arriba, los accesos rápidos (cotizar, precio al instante, calculadora).
//   - Luego las cinco secciones del menú principal: Categorías, Fabricación
//     (por tipo de proceso), Herramientas CNC, Talleres y Foro CNC.
//   - Los árboles (categorías, fabricación, herramientas) se dibujan SÓLO
//     cuando se abre; antes va un primer nivel ligero de enlaces. Antes el árbol
//     completo de categorías iba en el HTML de cada página aunque nadie
//     abriera el menú (los buscadores ya lo leen en la barra de computadora).
//
// La casilla oculta sigue abriendo el panel con CSS; CerrarMenus la desmarca
// al cambiar de página.
import { T } from "@/components/hetna/i18n/Idioma"
import { useEffect, useState } from "react"

import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { ACCESOS_RAPIDOS, AYUDA, PARA_EMPRESAS, FABRICACION, FABRICACION_EXTRA, whatsappConTexto } from "@/lib/hetna/navegacion"
import { EMPRESA } from "@/lib/hetna/empresa"

import { CerrarMenus } from "./CerrarMenus"
import { ServicioIcono } from "./ServicioIcono"

// Árbol mínimo de categorías (nombre, handle, hijos): lo arma HetnaHeader
export type NodoMenu = { n: string; h: string; c: NodoMenu[] }
// Herramientas reducidas a lo que el menú muestra (también desde HetnaHeader):
// así los datos completos de lib/hetna/herramientas no viajan al navegador.
export type HerramientaMenu = { id: string; titulo: string; href: string; icono: string }

const Flecha = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true" className="opacity-60 shrink-0">
    <path d="M6 9l6 6 6-6" />
  </svg>
)

const Rama = ({ c, nivel }: { c: NodoMenu; nivel: number }) => {
  const sangria = { paddingLeft: 16 + nivel * 14 }
  if (!c.c.length) {
    return (
      <LocalizedClientLink href={"/categories/" + c.h} style={sangria} className="block py-2.5 pr-4 text-[14px] text-[#1B1B18]">
        {c.n}
      </LocalizedClientLink>
    )
  }
  return (
    <details>
      <summary
        style={sangria}
        className="flex cursor-pointer list-none items-center justify-between py-3 pr-4 text-[14.5px] font-semibold text-[#142033] [&::-webkit-details-marker]:hidden"
      >
        {c.n}
        <Flecha />
      </summary>
      <div className="bg-[#FAF6EF]">
        <LocalizedClientLink
          href={"/categories/" + c.h}
          style={{ paddingLeft: 16 + (nivel + 1) * 14 }}
          className="block py-2.5 pr-4 text-[13.5px] font-bold text-[#B34D07]"
        >
          <T>Ver todo en</T> {c.n}
        </LocalizedClientLink>
        {c.c.map((h) => (
          <Rama key={h.h} c={h} nivel={nivel + 1} />
        ))}
      </div>
    </details>
  )
}

const ENLACE_SIMPLE = "block border-b border-[#E7E4DC] px-4 py-4 text-[15px] font-bold text-[#142033]"
const TITULO_ACORDEON =
  "flex cursor-pointer list-none items-center justify-between border-b border-[#E7E4DC] px-4 py-4 text-[15px] font-bold text-[#142033] [&::-webkit-details-marker]:hidden"

const ParaEmpresas = () => (
  <div className="border-b border-[#E7E4DC] px-4 py-4">
    <p className="m-0 mb-2 text-[15px] font-bold text-[#142033]"><T>Para empresas</T></p>
    <div className="flex flex-wrap gap-2">
      {PARA_EMPRESAS.map((a) => (
        <LocalizedClientLink key={a.href} href={a.href} className="inline-flex min-h-[44px] items-center rounded-full border border-[#E7E4DC] bg-white px-3.5 text-[13.5px] font-semibold text-[#142033]">
          <T>{a.texto}</T>
        </LocalizedClientLink>
      ))}
    </div>
  </div>
)

// Ayuda y pedidos: siempre a la vista (sin acordeón), justo bajo los accesos rápidos
const Ayuda = () => (
  <div className="border-b border-[#E7E4DC] px-4 py-4">
    <p className="m-0 mb-2 text-[15px] font-bold text-[#142033]"><T>Ayuda y pedidos</T></p>
    <div className="flex flex-wrap gap-2">
      {AYUDA.map((a) => (
        <LocalizedClientLink key={a.href} href={a.href} className="inline-flex min-h-[44px] items-center rounded-full border border-[#E7E4DC] bg-white px-3.5 text-[13.5px] font-semibold text-[#142033]">
          <T>{a.texto}</T>
        </LocalizedClientLink>
      ))}
      <a
        href={whatsappConTexto(EMPRESA.whatsapp, "Hola HETNA CNC, tengo una duda sobre su página.")}
        // Frase completa y con la página donde estaba (prueba 2 con 20
        // celulares, dic 2026: "necesito ayuda con" llegaba cortado).
        onClick={(e) => {
          // En páginas de cuenta (login, registro…) el título no es el tema:
          // salía 'duda sobre "Iniciar sesión"' (ronda 4, Gaby)
          const cuenta = /^\/[a-z]{2}\/(login|register|forgot-password|reset-password|activar|sin-cuenta|user)(\/|$)/.test(window.location.pathname)
          const pagina = cuenta ? "" : (document.title || "").split("|")[0].trim()
          e.currentTarget.href = whatsappConTexto(
            EMPRESA.whatsapp,
            cuenta
              ? "Hola HETNA CNC, necesito ayuda con mi cuenta."
              : `Hola HETNA CNC, tengo una duda sobre ${pagina ? `"${pagina}"` : "su página"} (${window.location.href}).`
          )
        }}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-full bg-[#1FA855] px-3.5 py-2.5 text-[13.5px] font-bold text-white"
      >
        <T>WhatsApp</T>
      </a>
    </div>
  </div>
)


// Secciones que no caben en el primer nivel pero que la gente busca (ronda 14:
// Máquinas, Artesanos, Licitaciones, Importación y Distribuidores no tenían
// ningún camino desde el menú)
const MAS_SECCIONES = [
  { href: "/categories?tipo=disenos", texto: "Diseños gratis" },
  { href: "/modelos-3d-gratis", texto: "Modelos 3D gratis" },
  { href: "/programas", texto: "Programas gratis" },
  { href: "/artesanos", texto: "Artesanos" },
  { href: "/trabajos", texto: "Trabajos publicados" },
  { href: "/licitaciones-gobierno", texto: "Licitaciones de gobierno" },
  { href: "/importacion", texto: "Importación" },
  { href: "/distribuidores", texto: "Distribuidores de máquinas" },
  { href: "/novedades", texto: "Novedades" },
  // Ronda 16 (fernando): sólo estaban al fondo del pie de página
  { href: "/anunciate", texto: "Anúnciate" },
  { href: "/terminos-vendedores", texto: "Términos para vendedores" },
]

const MasSecciones = () => (
  // Ronda 15: al abrirse quedaba fuera de la vista, al fondo del menú
  <details
    onToggle={(e) => {
      const d = e.currentTarget
      if (d.open) window.setTimeout(() => d.scrollIntoView({ block: "start", behavior: "smooth" }), 50)
    }}
  >
    <summary className={TITULO_ACORDEON}>
      <T>Más secciones</T>
      <Flecha />
    </summary>
    <div className="flex flex-wrap gap-2 border-b border-[#E7E4DC] bg-[#FAF6EF] px-4 py-3">
      {MAS_SECCIONES.map((e) => (
        <LocalizedClientLink key={e.href} href={e.href} className="inline-flex min-h-[40px] items-center rounded-full border border-[#E7E4DC] bg-white px-3.5 text-[13.5px] text-[#142033]">
          <T>{e.texto}</T>
        </LocalizedClientLink>
      ))}
    </div>
  </details>
)

// Primer nivel, siempre en la página: así el panel nunca sale vacío aunque el
// JavaScript no haya cargado (o falle). Al abrirlo con JS se cambia por el
// menú completo con acordeones.
const Ligero = () => (
  <div className="flex-1 overflow-y-auto">
    <div className="grid grid-cols-3 gap-2 border-b border-[#E7E4DC] bg-[#FAF6EF] p-3">
      {ACCESOS_RAPIDOS.map((a) => (
        <LocalizedClientLink key={a.href} href={a.href} className="rounded-[10px] bg-white p-2.5 text-center shadow-sm">
          <span className="block text-[13px] font-bold leading-tight text-[#142033]"><T>{a.texto}</T></span>
        </LocalizedClientLink>
      ))}
    </div>
    {/* Ronda 20 (marisol): Ayuda quedaba al fondo del menú */}
    <Ayuda />
    <LocalizedClientLink href="/tienda" className={ENLACE_SIMPLE}><T>Tienda</T></LocalizedClientLink>
    <LocalizedClientLink href="/maquinas" className={ENLACE_SIMPLE}><T>Máquinas CNC</T></LocalizedClientLink>
    <LocalizedClientLink href="/fabricacion" className={ENLACE_SIMPLE}><T>Fabricación</T></LocalizedClientLink>
    <LocalizedClientLink href="/herramientas-cnc" className={ENLACE_SIMPLE}><T>Herramientas CNC</T></LocalizedClientLink>
    <LocalizedClientLink href="/talleres" className={ENLACE_SIMPLE}><T>Talleres</T></LocalizedClientLink>
    <LocalizedClientLink href="/foro-cnc" className={ENLACE_SIMPLE}><T>Foro CNC</T></LocalizedClientLink>
    <LocalizedClientLink href="/servicios/aprendizaje-cnc" className={ENLACE_SIMPLE}><T>Academia</T></LocalizedClientLink>
    <ParaEmpresas />
    <MasSecciones />
  </div>
)

const Contenido = ({ arbol, herramientas }: { arbol: NodoMenu[]; herramientas: HerramientaMenu[] }) => (
  <div className="flex-1 overflow-y-auto">
    {/* Accesos rápidos */}
    <div className="grid grid-cols-3 gap-2 border-b border-[#E7E4DC] bg-[#FAF6EF] p-3">
      {ACCESOS_RAPIDOS.map((a) => (
        <LocalizedClientLink key={a.href} href={a.href} className="rounded-[10px] bg-white p-2.5 text-center shadow-sm active:bg-[#F4F1EA]">
          <span className="block text-[13px] font-bold leading-tight text-[#142033]"><T>{a.texto}</T></span>
          {a.detalle && <span className="mt-0.5 block text-[11px] leading-tight text-[#6B6A63]"><T>{a.detalle}</T></span>}
        </LocalizedClientLink>
      ))}
    </div>
    {/* Ronda 20 (marisol): Ayuda quedaba al fondo del menú */}
    <Ayuda />

    {arbol.length ? (
      <details>
        <summary className={TITULO_ACORDEON}>
          <T>Categorías</T>
          <Flecha />
        </summary>
        <div className="border-b border-[#E7E4DC]">
          <LocalizedClientLink href="/tienda" className="block px-4 py-3 text-[14px] font-bold text-[#B34D07]">
            <T>Ver todo el catálogo</T>
          </LocalizedClientLink>
          {arbol.map((c) => (
            <Rama key={c.h} c={c} nivel={0} />
          ))}
        </div>
      </details>
    ) : (
      // Catálogo honesto: sin categorías con productos, liga directa a la tienda
      <LocalizedClientLink href="/tienda" className={ENLACE_SIMPLE}>
        <T>Todos los productos</T>
      </LocalizedClientLink>
    )}

    <details>
      <summary className={TITULO_ACORDEON}>
        <T>Fabricación</T>
        <Flecha />
      </summary>
      <div className="border-b border-[#E7E4DC] bg-[#FAF6EF] px-4 py-2">
        {FABRICACION.map((g) => (
          <div key={g.titulo} className="py-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#8A887F]"><T>{g.titulo}</T></p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {g.enlaces.map((e) => (
                <LocalizedClientLink key={e.href} href={e.href} data-evento={e.evento} className="rounded-full border border-[#E7E4DC] bg-white px-3 py-1.5 text-[13px] text-[#142033]">
                  <T>{e.texto}</T>
                </LocalizedClientLink>
              ))}
            </div>
          </div>
        ))}
        <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#E7E4DC] py-2">
          {FABRICACION_EXTRA.map((e) => (
            <LocalizedClientLink key={e.href} href={e.href} className="text-[13.5px] font-semibold text-[#B34D07]">
              <T>{e.texto}</T>
            </LocalizedClientLink>
          ))}
        </div>
      </div>
    </details>

    <details>
      <summary className={TITULO_ACORDEON}>
        <T>Herramientas CNC</T>
        <Flecha />
      </summary>
      <div className="border-b border-[#E7E4DC] p-2">
        <LocalizedClientLink href="/herramientas-cnc" className="block rounded-[8px] px-3 py-2.5 text-[14px] font-bold text-[#B34D07] active:bg-[#FAF6EF]">
          <T>Todas las herramientas</T>
        </LocalizedClientLink>
        {herramientas.map((g) => (
          <LocalizedClientLink key={g.id} href={g.href} className="flex items-center gap-3 rounded-[8px] px-3 py-2.5 active:bg-[#FAF6EF]">
            <span className="shrink-0 text-[#C2560A]">
              <ServicioIcono nombre={g.icono} size={18} />
            </span>
            <span className="text-[14px] font-semibold text-[#1B1B18]"><T>{g.titulo}</T></span>
          </LocalizedClientLink>
        ))}
      </div>
    </details>

    <LocalizedClientLink href="/talleres" className={ENLACE_SIMPLE}>
      <T>Talleres</T>
    </LocalizedClientLink>
    <LocalizedClientLink href="/foro-cnc" className={ENLACE_SIMPLE}>
      <T>Foro CNC</T>
    </LocalizedClientLink>
    <LocalizedClientLink href="/servicios/aprendizaje-cnc" className={ENLACE_SIMPLE}>
      <T>Academia y guías CNC</T>
    </LocalizedClientLink>
    <LocalizedClientLink href="/maquinas" className={ENLACE_SIMPLE}>
      <T>Máquinas CNC</T>
    </LocalizedClientLink>
    <ParaEmpresas />
    <MasSecciones />
    {/* La app Cotizador es para talleres: antes estaba en la barra de abajo y los
        compradores caían en su login. Ahora vive aquí, junto a vender. */}
    <LocalizedClientLink href="/servicios/cotizador-cnc" className={ENLACE_SIMPLE}>
      <T>Cotizador para talleres</T>
    </LocalizedClientLink>

    {/* Ronda 19 (fernando): Anúnciate y los términos sólo estaban al fondo del pie */}
    <div className="border-b border-[#E7E4DC] px-4 py-4">
      <p className="m-0 mb-2 text-[15px] font-bold text-[#142033]"><T>Vende en HETNA</T></p>
      <div className="flex flex-wrap gap-2">
        {[
          { href: "/anunciate", texto: "Anúnciate" },
          { href: "/terminos-vendedores", texto: "Términos para vendedores" },
        ].map((a) => (
          <LocalizedClientLink key={a.href} href={a.href} className="inline-flex min-h-[44px] items-center rounded-full border border-[#E7E4DC] bg-white px-3.5 text-[13.5px] font-semibold text-[#142033]">
            <T>{a.texto}</T>
          </LocalizedClientLink>
        ))}
      </div>
    </div>
    <LocalizedClientLink href="/talleres/unete" className="mx-4 my-5 block rounded-full bg-[#C2560A] py-3 text-center text-[14.5px] font-bold text-white">
      <T>Vende con nosotros</T>
    </LocalizedClientLink>
  </div>
)

export const MenuMovil = ({ arbol, herramientas, ajustes }: { arbol: NodoMenu[]; herramientas: HerramientaMenu[]; ajustes?: React.ReactNode }) => {
  // Se dibuja la primera vez que se abre y se queda (abrir de nuevo es instantáneo)
  const [abierto, setAbierto] = useState(false)
  // Ronda 14: el menú completo se armaba AL abrir y cambiaba los enlaces bajo el
  // dedo, así que el primer toque se perdía. Ahora se arma en un momento libre
  // después de cargar la página (el HTML del servidor sigue siendo el ligero).
  useEffect(() => {
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number }
    if (w.requestIdleCallback) w.requestIdleCallback(() => setAbierto(true))
    else setTimeout(() => setAbierto(true), 1500)
  }, [])

  return (
    <div className="lg:hidden shrink-0">
      <CerrarMenus />
      <input
        id="mm-menu"
        type="checkbox"
        data-menu-movil
        className="peer sr-only"
        onChange={(e) => e.target.checked && setAbierto(true)}
      />

      {/* El nombre va como texto oculto: aria-label no está permitido en <label> */}
      <label htmlFor="mm-menu" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-[10px] text-[#142033] active:bg-[#F4F1EA]">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
        <span className="sr-only"><T>Abrir menú</T></span>
      </label>

      <div
        data-menu-panel
        className="fixed inset-0 z-[80] hidden flex-col bg-white peer-checked:flex"
        // Cierra el menú al tocar cualquier enlace, también si lleva a la misma
        // página (p. ej. «Vende con nosotros» estando en /talleres/unete)
        onClick={(e) => {
          if ((e.target as HTMLElement).closest("a")) {
            const c = document.getElementById("mm-menu") as HTMLInputElement | null
            if (c) c.checked = false
          }
        }}
      >
        <div className="flex items-center justify-between bg-[#142033] px-4 py-3 text-white">
          <span className="text-[16px] font-bold"><T>Menú</T></span>
          <label htmlFor="mm-menu" className="cursor-pointer p-2 text-[20px] leading-none">
            <span aria-hidden="true">✕</span>
            <span className="sr-only"><T>Cerrar menú</T></span>
          </label>
        </div>
        {/* Idioma y moneda: salieron del encabezado del celular (6 dic 2026) */}
        {ajustes && (
          <div className="flex items-center justify-between gap-3 border-b border-[#E7E4DC] px-4 py-2.5">
            <span className="text-[13px] font-semibold text-[#44433D]"><T>Idioma y moneda</T></span>
            <div className="flex items-center gap-2">{ajustes}</div>
          </div>
        )}
        {abierto ? <Contenido arbol={arbol} herramientas={herramientas} /> : <Ligero />}
      </div>
    </div>
  )
}
