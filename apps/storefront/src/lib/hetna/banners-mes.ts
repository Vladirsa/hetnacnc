// Los 2 banners del inicio de cada mes (pedido de Vlado, 30 nov 2026). Es el
// calendario del estudio de ganchos (docs/estudio-ganchos-anual.md):
//   banner 1 → clientes: la fecha o la necesidad del mes, con productos reales;
//   banner 2 → talleres y herramientas: afiliarse, el Cotizador, insumos.
// Sólo ofertas que existen (cupón BIENVENIDA, Cotizador 14 días, fundadores,
// 3D gratis al mes, cotizar gratis). Si en el panel de Publicidad hay banners
// vigentes en el espacio «inicio_banners», salen ésos en lugar de estos.
// La foto la pone el inicio con un producto real que coincide con `busqueda`.
import { cuponDelMes, type CuponMes } from "./cupon-mes"

// Pruebas: en apps/storefront, `npx tsx --tsconfig tsconfig.json --test src/lib/hetna/banners-mes.test.ts`

export type BannerMes = {
  etiqueta: string
  titulo: string
  texto: string
  boton: string
  liga: string
  /** Palabra para buscar el producto cuya foto va en el banner (opcional). */
  busqueda?: string
  /** Cupón del mes con sus condiciones (lo pone bannersDelMes en el banner 1). */
  cupon?: CuponMes
  tono: "naranja" | "azul" | "verde" | "rojo" | "morado"
}

const COTIZADOR: BannerMes = {
  etiqueta: "Para talleres CNC",
  titulo: "Cotiza en 2 minutos con tu logo",
  texto: "Prueba el Cotizador 14 días gratis, sin tarjeta.",
  boton: "Empezar gratis",
  liga: "/register?volver=%2Fapi%2Fapp%2Fentrar-cotizador",
  tono: "azul",
}
const FUNDADORES: BannerMes = {
  etiqueta: "Talleres fundadores",
  titulo: "3 meses de Pro gratis",
  texto: "Y el plan Taller a $299 de por vida. Cupo limitado.",
  boton: "Quiero mi lugar",
  liga: "/talleres/fundadores",
  tono: "azul",
}
// La tienda todavía no vende fresas ni brocas (30 nov 2026): el banner invita a
// pedirlas y que los proveedores las coticen (solicitud de suministro), que sí existe.
const HERRAMIENTAS: BannerMes = {
  etiqueta: "Herramientas e insumos",
  titulo: "¿Necesitas fresas o brocas?",
  texto: "Pídelas aquí y los proveedores de HETNA te cotizan. También lámina, MDF y acrílico.",
  boton: "Pedir cotización",
  liga: "/cotizar/suministro",
  tono: "verde",
}
const COTIZA_PIEZA: BannerMes = {
  etiqueta: "Piezas a la medida",
  titulo: "Cotiza gratis tu pieza",
  texto: "Recibe propuestas de talleres de tu zona y elige. Tú no pagas comisión.",
  boton: "Pedir cotización",
  liga: "/cotizar",
  tono: "naranja",
}

/** Mes 1-12 → [banner de clientes, banner de talleres]. */
export const BANNERS_DEL_ANIO: Record<number, [BannerMes, BannerMes]> = {
  1: [
    { etiqueta: "Año nuevo, proyecto nuevo", titulo: "Arranca el año con tu proyecto", texto: "Letreros, placas y piezas a la medida. Cotiza gratis con talleres de tu zona.", boton: "Cotizar gratis", liga: "/cotizar", busqueda: "placa", tono: "naranja" },
    COTIZADOR,
  ],
  2: [
    { etiqueta: "14 de febrero", titulo: "Regala algo hecho para esa persona", texto: "Regalos personalizados con nombre, corte láser y grabado.", boton: "Ver regalos", liga: "/categories?query=corazon", busqueda: "corazon", tono: "rojo" },
    FUNDADORES,
  ],
  3: [
    { etiqueta: "Primavera", titulo: "Ordena tu taller o tu casa", texto: "Organizadores, repisas y piezas hechas en CNC.", boton: "Ver ideas", liga: "/categories?query=organizador", busqueda: "organizador", tono: "naranja" },
    HERRAMIENTAS,
  ],
  4: [
    { etiqueta: "Día del Niño", titulo: "Juguetes y regalos de madera", texto: "Rompecabezas, juguetes y regalos con nombre hechos en CNC.", boton: "Ver ideas", liga: "/categories?query=juguete", busqueda: "juguete", tono: "morado" },
    { etiqueta: "HETNA 3D Studio", titulo: "De una foto a un modelo 3D", texto: "La primera conversión de cada mes es gratis.", boton: "Probar gratis", liga: "/disenar/imagen-a-3d", tono: "azul" },
  ],
  5: [
    { etiqueta: "10 de mayo", titulo: "Para mamá, algo único", texto: "Regalos personalizados y detalles grabados hechos en CNC.", boton: "Ver regalos", liga: "/categories?query=regalo", busqueda: "regalo", tono: "rojo" },
    { etiqueta: "Mes de la industria", titulo: "Talleres: reciban trabajos de su zona", texto: "Regístrense gratis y coticen las solicitudes de clientes.", boton: "Registrar mi taller", liga: "/talleres/unete", tono: "azul" },
  ],
  6: [
    { etiqueta: "Día del Padre", titulo: "Para papá", texto: "Llaveros, organizadores y regalos grabados.", boton: "Ver regalos", liga: "/categories?query=llavero", busqueda: "llavero", tono: "azul" },
    HERRAMIENTAS,
  ],
  7: [
    { etiqueta: "Vacaciones", titulo: "Diseños listos para cortar", texto: "Descarga DXF y STL al momento y haz tu proyecto en casa o en el taller.", boton: "Ver diseños", liga: "/tienda/disenos-digitales", tono: "verde" },
    COTIZADOR,
  ],
  8: [
    { etiqueta: "Regreso a clases", titulo: "Maquetas y proyectos escolares", texto: "Corte láser e impresión 3D con talleres de tu zona. Cotiza gratis.", boton: "Cotizar mi proyecto", liga: "/cotizar", busqueda: "madera", tono: "morado" },
    FUNDADORES,
  ],
  9: [
    { etiqueta: "Mes patrio", titulo: "Piezas y decoración a la medida", texto: "Letreros, placas y decoración cortada en CNC. Cotiza gratis.", boton: "Cotizar gratis", liga: "/cotizar", busqueda: "placa", tono: "verde" },
    HERRAMIENTAS,
  ],
  10: [
    { etiqueta: "Día de Muertos", titulo: "Para tu altar y tu ofrenda", texto: "Piezas y decoración cortada en láser y router, a la medida.", boton: "Cotizar mi pieza", liga: "/cotizar", tono: "morado" },
    COTIZADOR,
  ],
  11: [
    { etiqueta: "Fin de año", titulo: "Regalos para tu equipo y tus clientes", texto: "Placas, reconocimientos y regalos corporativos grabados.", boton: "Cotizar gratis", liga: "/cotizar", busqueda: "grabado", tono: "naranja" },
    FUNDADORES,
  ],
  12: [
    { etiqueta: "Navidad", titulo: "Regalos de Navidad hechos en CNC", texto: "Adornos y regalos personalizados para esta temporada.", boton: "Ver regalos", liga: "/categories?query=navidad", busqueda: "navidad", tono: "rojo" },
    { etiqueta: "Recomienda y gana", titulo: "$100 por cada amigo", texto: "Comparte tu liga: cuando un amigo hace su primera compra, te damos $100 en compras de $800 o más.", boton: "Ver mi liga", liga: "/user/recomienda", tono: "verde" },
  ],
}

/** Los 2 banners del mes de la fecha dada (hora de México). */
export function bannersDelMes(hoy = new Date()): [BannerMes, BannerMes] {
  const mes = Number(new Date(hoy.getTime() - 6 * 3_600_000).getUTCMonth()) + 1
  const [b1, b2] = BANNERS_DEL_ANIO[mes]
  // El banner de clientes anuncia el cupón real del mes (lo cobra packages/api/src/lib/cupones.ts)
  return [{ ...b1, cupon: cuponDelMes(hoy) }, b2]
}

// Re-exportado para pruebas
export { COTIZA_PIEZA }
