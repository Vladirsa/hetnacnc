// Ronda 17 (sam): «Abrir el estudio →» parecía no hacer nada; el estudio tarda
// en cargar y no se veía ningún cambio. Ahora se ve que está abriendo.
export default function Cargando() {
  return (
    <div role="status" className="grid min-h-[60vh] place-items-center bg-[#0F1826] text-white/80">
      <p className="text-[15px] font-semibold">Abriendo el estudio…</p>
    </div>
  )
}
