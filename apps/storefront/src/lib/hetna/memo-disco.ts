// Guarda en disco la copia de una memoria con vigencia (memo-vigencia.ts), 29 dic 2026.
//
// La tienda arranca sin memoria: al publicar, la primera visita a /tienda esperaba
// todo el catálogo (8.7 s medidos en vivo). El ensayo del despliegue deja aquí la
// copia y la tienda nueva empieza con ella. Va dentro de la carpeta de la versión
// (<dist>/cache), así que una versión nunca lee el formato de otra. La antigüedad es
// la de los datos, no la del arranque: valen las mismas vigencias que en memoria.
// Sólo para datos públicos.
import { promises as fs } from "node:fs"
import path from "node:path"

export type Copia<T> = { valor: T; at: number }
export type Disco<T> = { leer: (llave: string) => Promise<Copia<T> | null>; guardar: (llave: string, c: Copia<T>) => Promise<void> }

export function memoEnDisco<T>(nombre: string, carpeta?: string): Disco<T> {
  const ruta = (llave: string) => {
    // Las pruebas y el desarrollo no dejan archivos. La llave viene de la dirección: sólo «mx», «mx|es»…
    if ((!carpeta && process.env.NODE_ENV !== "production") || !/^[a-z]{2}(\|[a-z]{2})?$/.test(llave)) return null
    const base = carpeta ?? path.join(process.cwd(), process.env.NEXT_DIST_DIR || ".next", "cache", "memo")
    return path.join(base, `${nombre}-${llave.replace("|", "-")}.json`)
  }
  return {
    async leer(llave) {
      const origen = ruta(llave)
      if (!origen) return null
      try {
        const c = JSON.parse(await fs.readFile(origen, "utf8")) as Copia<T>
        return typeof c?.at === "number" && c.valor != null ? c : null
      } catch {
        return null
      }
    },
    async guardar(llave, c) {
      const destino = ruta(llave)
      if (!destino) return
      // Se escribe aparte y se renombra: nadie alcanza a leer un archivo a medias
      const temporal = `${destino}.${process.pid}-${Math.random().toString(36).slice(2, 8)}`
      try {
        await fs.mkdir(path.dirname(destino), { recursive: true })
        await fs.writeFile(temporal, JSON.stringify(c))
        await fs.rename(temporal, destino)
      } catch {
        await fs.rm(temporal, { force: true }).catch(() => {})
      }
    },
  }
}
