// Diccionario completo español -> inglés: el de src/i18n/en.ts más los archivos
// de cada fase de la traducción (en-fase*.ts). La metadata (en-meta-*.ts) sólo
// la carga el servidor (diccionario-servidor.ts), salvo en-meta-cliente.ts. Se separan en
// archivos chicos para poder subirlos y revisarlos sin tocar el grande.
// Lo cargan el servidor (i18n/servidor.ts), <T>/useT y el Traductor del navegador.
import { EN_CASOS } from "./en-casos"
import { EN_CERTIFICADOS } from "./en-certificados"
import { EN as EN_BASE, REGLAS as REGLAS_BASE } from "./en"
import { EN_FASE1, REGLAS_FASE1 } from "./en-fase1"
import { EN_US_HERRAMIENTAS, REGLAS_US_HERRAMIENTAS } from "./en-us-herramientas"
import { EN_META_CLIENTE } from "./en-meta-cliente"
import { EN_FASE2_A } from "./en-fase2-a"
import { EN_FASE2_B } from "./en-fase2-b"
import { EN_FASE2_C } from "./en-fase2-c"
import { EN_FASE2_D } from "./en-fase2-d"
import { EN_FASE2_E } from "./en-fase2-e"
import { EN_FASE3, REGLAS_FASE3 } from "./en-fase3"
import { EN_FASE4_A } from "./en-fase4-a"
import { EN_FASE4_B } from "./en-fase4-b"
import { EN_ASISTENTE, REGLAS_ASISTENTE } from "./en-asistente"
import { EN_FASE4_C } from "./en-fase4-c"
import { EN_FASE4_D } from "./en-fase4-d"
import { EN_FASE4_E } from "./en-fase4-e"
import { EN_FASE4_F, REGLAS_FASE4_F } from "./en-fase4-f"
import { EN_NAVIDAD, REGLAS_NAVIDAD } from "./en-navidad"
import { EN_ARMADOS, REGLAS_ARMADOS } from "./en-armados"
import { EN_SAN_VALENTIN, REGLAS_SAN_VALENTIN } from "./en-san-valentin"
import { EN_GENERADORES, REGLAS_GENERADORES } from "./en-generadores"
import { EN_DECORACION, REGLAS_DECORACION } from "./en-decoracion"
import { EN_CAJAS, REGLAS_CAJAS } from "./en-cajas"
import { EN_ESTUDIO, REGLAS_ESTUDIO } from "./en-estudio"
import { REGLAS_HERRAMIENTAS } from "./en-herramientas"
import { EN_LIBROS } from "./en-libros"
import { EN_REVISOR, REGLAS_REVISOR } from "./en-revisor"
import { EN_MIS_MATERIALES, REGLAS_MIS_MATERIALES } from "./en-mis-materiales"
import { EN_PROMO } from "./en-promo"
import { EN_ANUAL } from "./en-anual"
import { EN_OFERTAS } from "./en-ofertas"
import { EN_BLOQUES, REGLAS_BLOQUES } from "./en-bloques"
import { EN_MASCOTAS } from "./en-mascotas"
import { EN_TROFEOS } from "./en-trofeos"
import { EN_ESCRITORIO_REGALOS } from "./en-escritorio-regalos"
import { EN_JUEGOS_AUTO_HOGAR_3D } from "./en-juegos-auto-hogar-3d"
import { EN_UTILES_JUGUETES_3D } from "./en-utiles-juguetes-3d"
import { EN_LENTES_COCINA, REGLAS_LENTES_COCINA } from "./en-lentes-cocina"
import { EN_CELULAR_DRON, REGLAS_CELULAR_DRON } from "./en-celular-dron"
import { EN_DISENOS2D, REGLAS_DISENOS2D } from "./en-disenos2d"
import { EN_DISENOS2D_AVISOS } from "./en-disenos2d-avisos"

export const EN: Record<string, string> = {
  ...EN_BLOQUES,
  ...EN_ASISTENTE,
  ...EN_MASCOTAS,
  ...EN_TROFEOS,
  ...EN_ESCRITORIO_REGALOS,
  ...EN_JUEGOS_AUTO_HOGAR_3D,
  ...EN_UTILES_JUGUETES_3D,
  ...EN_LENTES_COCINA,
  ...EN_DISENOS2D,
  ...EN_DISENOS2D_AVISOS,
  ...EN_CELULAR_DRON,
  ...EN_FASE1,
  ...EN_META_CLIENTE,
  ...EN_FASE2_A,
  ...EN_FASE2_B,
  ...EN_FASE2_C,
  ...EN_FASE2_D,
  ...EN_FASE2_E,
  ...EN_FASE3,
  ...EN_CASOS,
  ...EN_CERTIFICADOS,
  ...EN_FASE4_A,
  ...EN_FASE4_B,
  ...EN_FASE4_C,
  ...EN_FASE4_D,
  ...EN_FASE4_E,
  ...EN_FASE4_F,
  ...EN_ESTUDIO,
  ...EN_CAJAS,
  ...EN_DECORACION,
  ...EN_GENERADORES,
  ...EN_ARMADOS, ...EN_SAN_VALENTIN, ...EN_NAVIDAD,
  ...EN_PROMO,
  ...EN_ANUAL,
  ...EN_OFERTAS,
  ...EN_LIBROS,
  ...EN_REVISOR,
  ...EN_MIS_MATERIALES,
  ...EN_US_HERRAMIENTAS,
  // Lo de en.ts manda si una frase está en los dos
  ...EN_BASE,
}

export const REGLAS: [RegExp, string][] = [...REGLAS_US_HERRAMIENTAS, ...REGLAS_CELULAR_DRON, ...REGLAS_LENTES_COCINA, ...REGLAS_CAJAS, ...REGLAS_DECORACION, ...REGLAS_GENERADORES, ...REGLAS_BASE, ...REGLAS_FASE1, ...REGLAS_FASE3, ...REGLAS_FASE4_F, ...REGLAS_ESTUDIO, ...REGLAS_ARMADOS, ...REGLAS_SAN_VALENTIN, ...REGLAS_NAVIDAD, ...REGLAS_HERRAMIENTAS, ...REGLAS_REVISOR, ...REGLAS_MIS_MATERIALES, ...REGLAS_DISENOS2D, ...REGLAS_BLOQUES, ...REGLAS_ASISTENTE]
