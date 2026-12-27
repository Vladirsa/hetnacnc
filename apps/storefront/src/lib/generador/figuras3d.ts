// Los dibujos de los diseños 2D para usarlos en los modelos 3D (kit.figura). Se baja aparte, sólo
// cuando se arma un modelo que los usa: trae el motor de contornos.
import { type Figura, figura } from "./disenos2d/figuras"
import type { P } from "./vectores"

export const figura3D = (id: string): P[][] => figura(id as Figura, 0, 0, 100) as P[][]
