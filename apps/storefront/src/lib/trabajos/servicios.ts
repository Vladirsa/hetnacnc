// Los servicios que el cliente puede pedir en una solicitud. Es la misma
// lista para el formulario y para los filtros del tablero de trabajos: el
// backend compara el texto literal contra el perfil de cada taller, así que
// si las dos listas se separan, un filtro deja de encontrar nada.
// Los servicios de oficio (carpintería, herrería…) salen de lib/hetna/oficios.ts.
import { SERVICIOS_OFICIO } from "@/lib/hetna/oficios"

export const SERVICIOS_SOLICITUD: string[] = [
  "Corte CNC",
  "Corte láser",
  "Corte plasma",
  "Grabado",
  "Fresado de madera",
  "Fresado de metal",
  "Maquinado",
  "Impresión 3D",
  "Diseño CAD/CAM",
  ...SERVICIOS_OFICIO,
  "Otro",
]
