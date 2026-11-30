"use client"

import { T } from "@/components/hetna/i18n/Idioma"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"

// "También te puede servir": después de una descarga (junto al café) se ofrecen los
// servicios de HETNA que generan ingresos: el Cotizador, el diseñador de muebles, las
// licitaciones (fabricar o ganar trabajos), el CAM, la IA 3D, la Academia, los planos y
// vender en HETNA. Pedido del dueño (28 nov 2026). Se eligen según de dónde viene la
// descarga y rotan por día, para que no sea siempre lo mismo.
export type OrigenDescarga = "diseno" | "herramienta" | "plano"

type Oferta = { id: string; emoji: string; titulo: string; texto: string; ruta: string; boton: string }

export const OFERTAS: Record<string, Oferta> = {
  fabricar: { id: "fabricar", emoji: "🏭", titulo: "¿Quieres que te lo fabriquen?", texto: "Sube tu archivo y recibe propuestas de talleres CNC verificados. Pagas dentro de HETNA, protegido.", ruta: "/cotizar", boton: "Pedir cotizaciones" },
  trabajos: { id: "trabajos", emoji: "🔧", titulo: "¿Tienes taller? Gana trabajos", texto: "Clientes de todo México publican lo que necesitan fabricar. Envía tu propuesta y cobra dentro de HETNA.", ruta: "/trabajos", boton: "Ver trabajos" },
  cotizador: { id: "cotizador", emoji: "📲", titulo: "HETNA Cotizador para tu taller", texto: "Cotiza en segundos con tus costos y manda el PDF con tu logo por WhatsApp. Empieza gratis.", ruta: "/servicios/cotizador-cnc", boton: "Conocer el Cotizador" },
  muebles: { id: "muebles", emoji: "🪚", titulo: "Diseñador de muebles", texto: "Diseña cocinas, closets y libreros y saca el despiece con las medidas de cada tabla para cortar.", ruta: "/cam/muebles?modo=avanzado", boton: "Diseñar un mueble" },
  cam: { id: "cam", emoji: "⚙️", titulo: "CAM Studio: del dibujo al G-code", texto: "Sube tu DXF o STL, simula el corte y descarga el programa para tu router, láser o torno.", ruta: "/herramientas-cnc", boton: "Abrir el CAM" },
  ia3d: { id: "ia3d", emoji: "📸", titulo: "Foto a modelo 3D con IA", texto: "Convierte la foto de una figura o pieza en un STL con textura en minutos.", ruta: "/disenar/imagen-a-3d", boton: "Probar con una foto" },
  academia: { id: "academia", emoji: "🎓", titulo: "Aprende CNC con cursos", texto: "Cursos y guías de router, láser, CAM y cómo cotizar trabajos, hechos por talleres.", ruta: "/aprendizaje-cnc", boton: "Ver cursos" },
  planos: { id: "planos", emoji: "📐", titulo: "Planos de muebles para taller", texto: "Planos con medidas y DXF listos para cortar: cocinas, closets, mesas y más.", ruta: "/planos", boton: "Ver planos" },
  vender: { id: "vender", emoji: "💸", titulo: "Vende tus diseños y servicios", texto: "Publica gratis y paga sólo 1 % de comisión tus primeros meses. Tu tienda en HETNA en minutos.", ruta: "/talleres/unete", boton: "Abrir mi tienda" },
}

const POR_ORIGEN: Record<OrigenDescarga, string[]> = {
  diseno: ["fabricar", "cotizador", "trabajos", "vender", "cam", "academia"],
  herramienta: ["fabricar", "cam", "cotizador", "muebles", "ia3d", "vender"],
  plano: ["muebles", "fabricar", "cotizador", "trabajos", "academia"],
}

/** Las ofertas para este origen: la primera siempre (la más útil) y otras que rotan por día. */
export function ofertasPara(origen: OrigenDescarga, cuantas = 3, hoy = new Date()): Oferta[] {
  const lista = POR_ORIGEN[origen] || POR_ORIGEN.diseno
  const resto = lista.slice(1)
  const dia = Math.floor(hoy.getTime() / 86_400_000)
  const giradas = resto.map((_, i) => resto[(i + dia) % resto.length])
  return [lista[0], ...giradas].slice(0, cuantas).map((id) => OFERTAS[id])
}

export function OfertasHetna({ origen = "diseno", cuantas = 3, compacta = false }: { origen?: OrigenDescarga; cuantas?: number; compacta?: boolean }) {
  const ofertas = ofertasPara(origen, cuantas)
  if (compacta) {
    // Una línea por oferta (para el banner de los estudios)
    return (
      <div className="mt-3 border-t border-white/10 pt-3">
        <p className="m-0 mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-[#8A97AB]"><T>También te puede servir</T></p>
        <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
          {ofertas.map((o) => (
            <li key={o.id}>
              <LocalizedClientLink href={o.ruta} className="text-[13.5px] text-[#F5B37A] hover:text-white hover:underline">
                <span aria-hidden="true">{o.emoji}</span> <T>{o.titulo}</T> →
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </div>
    )
  }
  return (
    <section aria-label="También te puede servir" className="rounded-[16px] border border-white/10 bg-[#12161D] p-4">
      <p className="m-0 text-[16px] font-bold text-white"><T>También te puede servir</T></p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {ofertas.map((o) => (
          <div key={o.id} className="flex flex-col rounded-[12px] border border-white/10 bg-white/[0.03] p-3">
            <span className="text-[22px] leading-none" aria-hidden="true">{o.emoji}</span>
            <p className="m-0 mt-2 text-[14px] font-bold text-white"><T>{o.titulo}</T></p>
            <p className="m-0 mt-1 flex-1 text-[12.5px] leading-relaxed text-[#C9D2E0]"><T>{o.texto}</T></p>
            <LocalizedClientLink
              href={o.ruta}
              className="mt-3 inline-block rounded-[9px] border border-[#C2560A]/70 px-3 py-1.5 text-center text-[13px] font-semibold text-[#F5B37A] hover:bg-[#C2560A] hover:text-white"
            >
              <T>{o.boton}</T>
            </LocalizedClientLink>
          </div>
        ))}
      </div>
    </section>
  )
}
