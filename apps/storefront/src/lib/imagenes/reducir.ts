// Reduce una foto en el navegador (lado mayor 1280 px, JPEG): sube rápido aun
// con datos móviles y cabe en el límite de la acción del servidor.
export async function reducirFoto(archivo: File): Promise<string> {
  const url = URL.createObjectURL(archivo)
  try {
    const img = await new Promise<HTMLImageElement>((ok, mal) => {
      const i = new window.Image()
      i.onload = () => ok(i)
      i.onerror = () => mal(new Error("No se pudo leer la foto."))
      i.src = url
    })
    for (const [lado, calidad] of [[1280, 0.8], [1024, 0.7], [800, 0.65]] as const) {
      const escala = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight))
      const c = document.createElement("canvas")
      c.width = Math.round(img.naturalWidth * escala)
      c.height = Math.round(img.naturalHeight * escala)
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height)
      const datos = c.toDataURL("image/jpeg", calidad)
      if (datos.length < 900_000) return datos
    }
    throw new Error("La foto es muy pesada.")
  } finally {
    URL.revokeObjectURL(url)
  }
}
