// Un archivo grande llega en pedazos y aquí se vuelve a armar. Así ninguna puerta de
// entrada (nginx, Cloudflare) lo rechaza por su tamaño: ninguna petición pesa más
// que un pedazo. Los pedazos van a una carpeta temporal que se borra al terminar.
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "fs/promises"
import { tmpdir } from "os"
import { join } from "path"

export const MB_PARTE = 8
const RAIZ = join(tmpdir(), "hetna-subidas")
const UN_DIA = 24 * 3600_000

/** Guarda el pedazo. Con el último devuelve el archivo completo; antes, null. */
export async function recibirParte(d: { subida: string; parte: number; total: number; bytes: number; buffer: Buffer }, maxBytes: number): Promise<Buffer | null> {
  const { parte, total, bytes } = d
  if (!/^[0-9a-f-]{16,40}$/.test(d.subida) || ![parte, total, bytes].every(Number.isInteger) || parte < 0 || parte >= total || bytes < 1) throw new Error("La subida llegó incompleta. Vuelve a intentar.")
  if (bytes > maxBytes || total > Math.ceil(maxBytes / (MB_PARTE * 1024 * 1024))) throw new Error(`El archivo es demasiado grande. Máximo ${Math.round(maxBytes / 1048576)} MB.`)
  const dir = join(RAIZ, d.subida)
  if (parte === 0) await limpiarViejas()
  await mkdir(dir, { recursive: true })
  // Primero con otro nombre: un pedazo a medio escribir nunca cuenta como recibido
  const ruta = join(dir, String(parte))
  await writeFile(`${ruta}.tmp`, d.buffer)
  await rename(`${ruta}.tmp`, ruta)
  if (parte < total - 1) return null
  try {
    const partes: Buffer[] = []
    for (let i = 0; i < total; i++) partes.push(await readFile(join(dir, String(i))))
    const todo = Buffer.concat(partes)
    if (todo.length !== bytes) throw new Error("tamaño distinto")
    return todo
  } catch {
    throw new Error("Se perdió una parte del archivo en el camino. Toca «Reintentar».")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

/** Lo que quedó a medias hace más de un día. */
async function limpiarViejas() {
  for (const n of await readdir(RAIZ).catch(() => [] as string[])) {
    const s = await stat(join(RAIZ, n)).catch(() => null)
    if (s && Date.now() - s.mtimeMs > UN_DIA) await rm(join(RAIZ, n), { recursive: true, force: true }).catch(() => null)
  }
}
