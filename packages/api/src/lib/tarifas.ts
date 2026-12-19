// Lista de precios y comisiones de HETNA: una sola fuente para los Términos
// para vendedores (storefront, GET /store/hetna-tarifas) y la portada del
// panel del taller (GET /vendor/hetna-tarifas).
//
// Lo que ya vive en el código se lee de ahí (paquetes de créditos, comisión
// del cobro en línea del cotizador, modelo con IA, escaneo) y la comisión de la
// Academia se lee del motor de comisiones de Mercur, así la lista dice lo que
// de verdad se cobra. Los planes de la App y los espacios de publicidad se
// copian de apps/storefront/src/lib/hetna/app-taller.ts y
// apps/storefront/src/lib/publicidad/precios.ts: si cambias uno, cambia aquí.
import type { MedusaContainer } from "@medusajs/framework/types"
import { MercurModules } from "@mercurjs/types"

import { COMISION_TOPE, comisionPct } from "./cotizacion-liga"
import { COMISION_GENERAL_PCT, MESES_FUNDADOR, MESES_NORMAL, PROMO_PCT } from "./comision-promo"
import { CUPO_GB } from "./cloud"
import { PLANES_COTIZADOR } from "./cotizador-suscripciones"
import { PAQUETES } from "./creditos-compra"
import { diasVigencia, escalones } from "./comision-autores"
import { creditosDe, creditosModeloIa, previewsGratisPorMes } from "../workflows/create-escaneo/steps/create-escaneo"

export type FilaTarifa = { concepto: string; precio: string; nota?: string }
export type GrupoTarifas = { id: string; titulo: string; texto?: string; filas: FilaTarifa[] }

const pesos = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }).format(n)

// Los precios salen de lo que de verdad se cobra (PLANES_COTIZADOR), no de una
// copia: así la lista de precios nunca dice otra cosa que el cobro.
const PLANES_APP = [
  { nombre: "Gratis", precio: 0, plan: "gratis" },
  ...(["taller", "pro", "industrial"] as const).map((k) => ({ nombre: PLANES_COTIZADOR[k].nombre, precio: PLANES_COTIZADOR[k].precio, plan: k })),
]

const PUBLICIDAD: [string, number][] = [
  ["Carrusel principal de la portada", 1500],
  ["Banner de promoción", 900],
  ["Franja en la portada", 700],
  ["Banner en herramientas", 500],
  ["Lateral del foro", 400],
  ["Lateral de categorías", 400],
]

async function comisionAcademia(container: MedusaContainer, code: string): Promise<number | null> {
  try {
    const svc = container.resolve(MercurModules.COMMISSION) as any
    const [r] = await svc.listCommissionRates({ code })
    return r && r.is_enabled !== false ? Number(r.value) : null
  } catch {
    return null
  }
}

// Descuento a instructores que escriben en el blog (lib/comision-autores.ts)
function filasAutor(base: number | null): FilaTarifa[] {
  if (base === null) return []
  const dias = diasVigencia()
  return escalones()
    .filter((e) => e.pct < base)
    .map((e) => ({
      concepto: `Venta de un curso, con ${e.articulos} ${e.articulos === 1 ? "artículo" : "artículos o más"} en el blog`,
      precio: `${e.pct}% por venta`,
      nota: `Artículos aprobados por HETNA en los últimos ${dias} días`,
    }))
}

async function comisionGlobal(container: MedusaContainer): Promise<number | null> {
  try {
    const svc = container.resolve(MercurModules.COMMISSION) as any
    const [r] = await svc.listCommissionRates({ is_default: true })
    return r && r.is_enabled !== false ? Number(r.value) : null
  } catch {
    return null
  }
}

export async function tarifasHetna(container: MedusaContainer): Promise<{ actualizado: string; grupos: GrupoTarifas[] }> {
  const [cursos, libros, general] = await Promise.all([
    comisionAcademia(container, "cursos"),
    comisionAcademia(container, "libros"),
    comisionGlobal(container),
  ])
  const pct = (n: number | null) => (n === null ? "Según tu panel" : `${n}% por venta`)

  const grupos: GrupoTarifas[] = [
    {
      id: "ventas",
      titulo: "Ventas en la tienda HETNA",
      texto: "Publicar productos es gratis. Sólo se cobra una comisión cuando vendes, sobre el precio del producto (sin envío).",
      filas: [
        { concepto: "Publicar productos", precio: "Gratis" },
        // Comisión de bienvenida (lib/comision-promo.ts): tienda y licitaciones
        { concepto: `Tus primeros ${MESES_NORMAL} meses`, precio: `${PROMO_PCT}% por venta`, nota: `Desde tu alta. Talleres fundadores: ${MESES_FUNDADOR} meses` },
        { concepto: "Después", precio: pct(general), nota: "En toda venta: máquinas, fresas, refacciones, materiales, piezas, servicios y archivos" },
        { concepto: "Cargo del procesador de pago", precio: "Por cuenta del taller", nota: "Desde el 19 de diciembre de 2026 se descuenta de cada venta de la tienda (Stripe o Mercado Pago: un porcentaje más una cuota fija, con IVA). Lo ves en Mi saldo" },
        { concepto: "Licitaciones de fabricación", precio: `${PROMO_PCT}% tus primeros ${MESES_NORMAL} meses (fundadores ${MESES_FUNDADOR}), después ${COMISION_GENERAL_PCT}%`, nota: "Desde el 13 de diciembre de 2026, por usar la plataforma, más la comisión de cobro de Mercado Pago, PayPal o Stripe" },
      ],
    },
    {
      id: "academia",
      titulo: "Academia HETNA: cursos y libros",
      texto: "Publicar es gratis. Sólo se cobra cuando vendes; lo gratis no paga nada.",
      filas: [
        { concepto: "Publicar cursos, libros y PDF", precio: "Gratis" },
        { concepto: "Venta de un curso", precio: pct(cursos), nota: "El resto llega a tu saldo al confirmarse el pago" },
        ...filasAutor(cursos),
        { concepto: "Venta de un libro o PDF", precio: pct(libros), nota: "Entrega automática al comprador" },
        { concepto: "Cursos y libros gratis", precio: "Sin comisión" },
      ],
    },
    {
      id: "cotizador",
      titulo: "App HETNA Cotizador para talleres",
      texto: "Planes mensuales. Incluyen HetNa Cloud (tu nube de clientes, proyectos y piezas). La comisión aplica sólo a los cobros en línea que hagas con la app, con tope por cobro.",
      filas: PLANES_APP.map((p) => ({
        concepto: `Plan ${p.nombre}`,
        precio: p.precio ? `${pesos(p.precio)} al mes` : "$0",
        nota: `HetNa Cloud ${CUPO_GB[p.plan] ?? 1} GB incluido · cobro en línea: ${comisionPct(p.plan)}% (tope ${pesos(COMISION_TOPE)} por cobro)`,
      })),
    },
    {
      id: "cam",
      titulo: "CAM Studio: 2D, 3D y torno CNC",
      texto: "Subir la pieza, calcular y simular es gratis. El plan cuenta los programas (G-code) que descargas en el mes; volver a bajar el mismo no cuenta otra vez.",
      filas: [
        { concepto: "Plan Gratis", precio: "5 programas al mes", nota: "CAM 2D y 3D de 3 ejes" },
        { concepto: "Plan Taller", precio: "2D y 3D sin límite", nota: "Más torno CNC: 30 programas al mes" },
        { concepto: "Plan Pro", precio: "Torno sin límite", nota: "Con grabado 2D y 3D sobre la pieza torneada" },
        { concepto: "Plan Industrial", precio: "Todo sin límite", nota: "Incluye los programas de 4 y 5 ejes" },
      ],
    },
    {
      id: "creditos",
      titulo: "Créditos HETNA",
      texto: "Para las herramientas de paga (modelo con IA y escaneo 3D). No caducan.",
      filas: [
        ...PAQUETES.map((p) => ({ concepto: p.titulo, precio: pesos(p.precio) })),
        {
          concepto: "Imagen a 3D con IA",
          precio: `${previewsGratisPorMes()} gratis al mes`,
          nota: `Después, ${creditosModeloIa()} ${creditosModeloIa() === 1 ? "crédito" : "créditos"} por modelo`,
        },
        { concepto: "Escaneo 3D profesional (medidas reales)", precio: `${creditosDe("scan")} créditos por escaneo` },
      ],
    },
    {
      id: "publicidad",
      titulo: "Publicidad en HETNA",
      texto: "Precio por 30 días. Contratando 3 meses, 10% menos.",
      filas: PUBLICIDAD.map(([c, p]) => ({ concepto: c, precio: `${pesos(p)} / 30 días` })),
    },
  ]

  return { actualizado: new Date().toISOString().slice(0, 10), grupos }
}
