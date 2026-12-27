// Ronda 17 (sam): «Abrir el estudio →» parecía no hacer nada; el estudio tarda
// en cargar y no se veía ningún cambio. Ahora se ve que está abriendo.
import { TS } from "@/i18n/TS"

export default function Cargando() {
  return (
    <div role="status" className="grid min-h-[60vh] place-items-center bg-[#0F1826] text-white/80">
      <p className="text-[15px] font-semibold"><TS>Abriendo el estudio…</TS></p>
    </div>
  )
}
