// Leer y armar ZIP en el navegador, sin librerías: usa el compresor que ya trae
// (CompressionStream). Lo usa "Subir diseños" para sacar los STL de un paquete y
// para juntar en un solo ZIP los formatos de un diseño o una carpeta.

export type EntradaZip = { nombre: string; tam: number; datos: () => Promise<Uint8Array<ArrayBuffer>> }

const pasar = async (b: Blob, t: CompressionStream | DecompressionStream) => new Uint8Array(await new Response(b.stream().pipeThrough(t as unknown as ReadableWritablePair<Uint8Array, Uint8Array>)).arrayBuffer())

/** Lista lo que trae un ZIP. Sólo descomprime lo que se pida con datos(). */
export async function leerZip(archivo: Blob): Promise<EntradaZip[]> {
  const cola = new DataView(await archivo.slice(Math.max(0, archivo.size - 65557)).arrayBuffer())
  let e = cola.byteLength - 22
  while (e >= 0 && cola.getUint32(e, true) !== 0x06054b50) e--
  if (e < 0) throw new Error("El ZIP está incompleto o dañado.")
  const cuantos = cola.getUint16(e + 10, true)
  const tam = cola.getUint32(e + 12, true)
  const ini = cola.getUint32(e + 16, true)
  if (ini === 0xffffffff || ini + tam > archivo.size) throw new Error("El ZIP está dañado o es de un tipo que no puedo abrir.")
  const bytes = await archivo.slice(ini, ini + tam).arrayBuffer()
  const d = new DataView(bytes)
  const salida: EntradaZip[] = []
  for (let k = 0, o = 0; k < cuantos && o + 46 <= d.byteLength && d.getUint32(o, true) === 0x02014b50; k++) {
    const metodo = d.getUint16(o + 10, true)
    const comp = d.getUint32(o + 20, true)
    const real = d.getUint32(o + 24, true)
    const ln = d.getUint16(o + 28, true)
    const donde = d.getUint32(o + 42, true)
    const nombre = new TextDecoder().decode(new Uint8Array(bytes, o + 46, ln))
    o += 46 + ln + d.getUint16(o + 30, true) + d.getUint16(o + 32, true)
    if (nombre.endsWith("/") || nombre.startsWith("__MACOSX")) continue
    salida.push({
      nombre,
      tam: real,
      datos: async () => {
        const c = new DataView(await archivo.slice(donde, donde + 30).arrayBuffer())
        const p = donde + 30 + c.getUint16(26, true) + c.getUint16(28, true)
        const trozo = archivo.slice(p, p + comp)
        if (metodo === 0) return new Uint8Array(await trozo.arrayBuffer())
        if (metodo !== 8) throw new Error(`No puedo abrir «${nombre}»: usa una compresión especial.`)
        return pasar(trozo, new DecompressionStream("deflate-raw"))
      },
    })
  }
  return salida
}

let tabla: Uint32Array | null = null
export function crc32(b: Uint8Array) {
  if (!tabla) {
    tabla = new Uint32Array(256)
    for (let n = 0; n < 256; n++) {
      let c = n
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      tabla[n] = c >>> 0
    }
  }
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = tabla[(c ^ b[i]) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

/** Arma un ZIP. Si dos archivos se llaman igual, al segundo le agrega (2). */
export async function crearZip(archivos: { nombre: string; datos: Blob }[], nombre: string): Promise<File> {
  const partes: BlobPart[] = []
  const indice: BlobPart[] = []
  const usados = new Set<string>()
  let pos = 0
  let tamIndice = 0
  for (const a of archivos) {
    let n = a.nombre
    for (let k = 2; usados.has(n.toLowerCase()); k++) n = a.nombre.replace(/(\.[^.]+)?$/, ` (${k})$1`)
    usados.add(n.toLowerCase())
    const crudo = new Uint8Array(await a.datos.arrayBuffer())
    const crc = crc32(crudo)
    const apretado = await pasar(new Blob([crudo]), new CompressionStream("deflate-raw"))
    const conviene = apretado.length < crudo.length
    const datos = conviene ? apretado : crudo
    const nb = new TextEncoder().encode(n)
    const comun = new DataView(new ArrayBuffer(26))
    comun.setUint16(0, 20, true)
    comun.setUint16(2, 0x0800, true) // nombres con acentos (UTF-8)
    comun.setUint16(4, conviene ? 8 : 0, true)
    comun.setUint16(8, 0x5821, true) // fecha fija: el mismo contenido da el mismo ZIP
    comun.setUint32(10, crc, true)
    comun.setUint32(14, datos.length, true)
    comun.setUint32(18, crudo.length, true)
    comun.setUint16(22, nb.length, true)
    partes.push(new Uint8Array([0x50, 0x4b, 3, 4]), comun.buffer, nb, datos)
    const fin = new DataView(new ArrayBuffer(14))
    fin.setUint32(10, pos, true)
    indice.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0]), comun.buffer, fin.buffer, nb)
    tamIndice += 46 + nb.length
    pos += 30 + nb.length + datos.length
  }
  const cierre = new DataView(new ArrayBuffer(22))
  cierre.setUint32(0, 0x06054b50, true)
  cierre.setUint16(8, archivos.length, true)
  cierre.setUint16(10, archivos.length, true)
  cierre.setUint32(12, tamIndice, true)
  cierre.setUint32(16, pos, true)
  return new File([...partes, ...indice, cierre.buffer], nombre, { type: "application/zip" })
}
