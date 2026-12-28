/** La foto del 3D recortada y chica (unos KB) para la lista de proyectos. Sin foto si no se pudo. */
export async function fotoChica(url: string | null | undefined, ancho = 240, alto = 190): Promise<string | undefined> {
  if (!url?.startsWith("data:image/")) return undefined
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const c = document.createElement("canvas")
    c.width = ancho
    c.height = alto
    const x = c.getContext("2d")
    if (!x || !img.width) return undefined
    x.fillStyle = "#FFFFFF"
    x.fillRect(0, 0, ancho, alto)
    x.imageSmoothingQuality = "high"
    // llena el cuadro sin deformar: recorta lo que sobra a los lados o arriba y abajo
    const k = Math.max(ancho / img.width, alto / img.height)
    x.drawImage(img, (ancho - img.width * k) / 2, (alto - img.height * k) / 2, img.width * k, img.height * k)
    const r = c.toDataURL("image/jpeg", 0.72)
    return r.startsWith("data:image/jpeg") && r.length < 60_000 ? r : undefined
  } catch {
    return undefined
  }
}
