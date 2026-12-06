// «Arma tu paquete»: textos que salen de las mismas reglas que aplica el
// servidor (packages/api/src/lib/paquetes.ts). PROFECO: condiciones, vigencia y
// alcance a la vista, y el ahorro medido contra el precio de hoy.
export type Escalon = { min: number; pct: number }

export function escalonPara(contados: number, escalones: Escalon[]): number {
  let pct = 0
  for (const e of escalones) if (contados >= e.min) pct = e.pct
  return pct
}

export function siguienteEscalon(contados: number, escalones: Escalon[]): { faltan: number; pct: number } | null {
  const e = escalones.find((x) => x.min > contados)
  return e ? { faltan: e.min - contados, pct: e.pct } : null
}

export function textoCondiciones(escalones: Escalon[], minimo: number, talleres = false): string {
  const lista = escalones.map((e) => `${e.pct} % con ${e.min}`).join(", ")
  return (
    `Descuento por paquete en productos de la tienda HETNA CNC: ${lista} productos distintos de $${minimo} o más cada uno. ` +
    (talleres
      ? "En productos de talleres, el descuento es el que cada taller acepta (se indica en el producto, «hasta X %») y nunca más que el del escalón. "
      : "") +
    "Se aplica en el carrito sobre el precio vigente. Cada producto cuenta una vez, sin importar cuántas piezas lleves, y el descuento aplica a todas las piezas de ese producto. " +
    "Los productos ya rebajados cuentan para llegar al escalón pero no reciben descuento extra; servicios, créditos 3D y productos gratis no cuentan. " +
    "Se puede usar junto con los cupones de HETNA. Sin límite de paquetes por cliente. Vigente desde el 1 de diciembre de 2026 y hasta nuevo aviso en esta página."
  )
}
