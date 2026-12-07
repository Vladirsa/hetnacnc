import { cadaNumero, marcas, pasoRegla } from "@/lib/hetna/regla-mm"

// Cuadrícula en mm detrás del dibujo, con los números en el margen de arriba y de la izquierda.
// Las coordenadas del SVG ya están en mm; el 0 es la esquina de abajo a la izquierda del dibujo.
export function ReglaMm({ W, H, mar, ancho, alto, claro }: { W: number; H: number; mar: number; ancho: number; alto: number; claro: boolean }) {
  const paso = pasoRegla(Math.max(ancho, alto))
  const mx = marcas(ancho, paso)
  const my = marcas(alto, paso)
  const cada = cadaNumero(Math.max(mx.length, my.length))
  const x0 = mar
  const y0 = H - mar
  // que los números de 4 cifras de la izquierda quepan en el margen
  const cifras = String(Math.max(...my, ...mx)).length
  const fuente = Math.min(mar * 0.34, (mar * 0.62) / (cifras * 0.62))
  const linea = claro ? "#E2DED4" : "#1C2533"
  const fuerte = claro ? "#CFC9BC" : "#2A3648"
  const numero = claro ? "#8A857A" : "#5B6B82"
  const f1 = (n: number) => Math.round(n * 100) / 100
  return (
    <g aria-hidden="true" data-testid="regla-mm">
      <rect x={x0} y={y0 - alto} width={ancho} height={alto} fill="none" stroke={fuerte} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {mx.map((v, i) => (
        <line key={`x${v}`} x1={f1(x0 + v)} y1={f1(y0 - alto - mar * 0.15)} x2={f1(x0 + v)} y2={f1(y0)} stroke={i % cada ? linea : fuerte} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {my.map((v, i) => (
        <line key={`y${v}`} x1={f1(x0 - mar * 0.15)} y1={f1(y0 - v)} x2={f1(x0 + ancho)} y2={f1(y0 - v)} stroke={i % cada ? linea : fuerte} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
      {mx.map((v, i) =>
        i % cada ? null : (
          <text key={`tx${v}`} x={f1(x0 + v)} y={f1(y0 - alto - mar * 0.3)} fontSize={f1(fuente)} textAnchor="middle" fill={numero} fontFamily="ui-monospace, monospace">
            {v}
          </text>
        ),
      )}
      {my.map((v, i) =>
        i % cada ? null : (
          <text key={`ty${v}`} x={f1(x0 - mar * 0.28)} y={f1(y0 - v + fuente * 0.35)} fontSize={f1(fuente)} textAnchor="end" fill={numero} fontFamily="ui-monospace, monospace">
            {v}
          </text>
        ),
      )}
      <text x={f1(W - mar * 0.2)} y={f1(H - mar * 0.25)} fontSize={f1(fuente * 0.9)} textAnchor="end" fill={numero} fontFamily="ui-monospace, monospace">
        mm
      </text>
    </g>
  )
}
