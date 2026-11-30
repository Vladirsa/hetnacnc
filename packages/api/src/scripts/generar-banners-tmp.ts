// Genera YA los 2 banners del inicio de este mes con las fotos de Drive (y
// reemplaza los generados antes). Para probar después de configurar Drive:
//   cd /root/hetnacnc/packages/api && NODE_ENV=production bunx medusa exec ./src/scripts/generar-banners-tmp.ts
import type { ExecArgs } from "@medusajs/framework/types"

import { carpetasDrive, fotosDeDrive, generadorListo, generarBannersMes } from "../lib/publicidad-banners"

export default async function generarBanners({ container }: ExecArgs) {
  if (!generadorListo()) {
    console.log("❌ Falta configurar: PUBLICIDAD_DRIVE_CARPETAS, GOOGLE_SA_EMAIL y GOOGLE_SA_KEY en el .env (o PUBLICIDAD_BANNERS=off).")
    return
  }
  console.log(`Carpetas: ${carpetasDrive().length}`)
  try {
    const fotos = await fotosDeDrive()
    console.log(`Fotos en Drive: ${fotos.length}`)
    const r = await generarBannersMes(container, console, { forzar: true })
    console.log(r.hecho ? `✅ Listo: ${r.piezas} banners de ${r.mes}. Ábrelos en hetnacnc.com/mx (tarda hasta 1 minuto).` : `❌ ${r.motivo}`)
  } catch (e) {
    console.log(`❌ ${(e as Error).message}`)
  }
}
