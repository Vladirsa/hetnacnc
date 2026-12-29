// Guarda la lista de "Subir diseños" en este navegador (IndexedDB) para seguir
// donde se quedó si se cierra la página o se va la luz. Los datos y los archivos
// van aparte: los datos cambian a cada rato y los archivos pesan.
// Nada sale de la computadora; se borra solo al publicar o quitar cada diseño.
const BASE = "hetna-subir-disenos"
type Par<D, A> = { id: string; datos: D; archivos: A | null }

let abierta: Promise<IDBDatabase> | null = null
const abrir = () =>
  (abierta ??= new Promise((ok, mal) => {
    const r = indexedDB.open(BASE, 1)
    r.onupgradeneeded = () => {
      r.result.createObjectStore("datos")
      r.result.createObjectStore("archivos")
    }
    r.onsuccess = () => ok(r.result)
    r.onerror = () => mal(r.error)
  }))

async function enTienda(tienda: "datos" | "archivos", hacer: (s: IDBObjectStore) => void) {
  const db = await abrir()
  await new Promise<void>((ok, mal) => {
    const t = db.transaction(tienda, "readwrite")
    t.oncomplete = () => ok()
    t.onabort = t.onerror = () => mal(t.error)
    hacer(t.objectStore(tienda))
  })
}

export const guardarDatos = (id: string, datos: unknown) => enTienda("datos", (s) => void s.put(datos, id))
export const guardarArchivos = (id: string, archivos: unknown) => enTienda("archivos", (s) => void (archivos ? s.put(archivos, id) : s.delete(id)))
export async function olvidar(id: string) {
  await enTienda("datos", (s) => void s.delete(id))
  await enTienda("archivos", (s) => void s.delete(id))
}

export async function leerLista<D, A>(): Promise<Par<D, A>[]> {
  const db = await abrir()
  const leer = <T,>(tienda: string) =>
    new Promise<Map<string, T>>((ok, mal) => {
      const m = new Map<string, T>()
      const c = db.transaction(tienda).objectStore(tienda).openCursor()
      c.onsuccess = () => {
        if (!c.result) return ok(m)
        m.set(String(c.result.key), c.result.value as T)
        c.result.continue()
      }
      c.onerror = () => mal(c.error)
    })
  const [datos, archivos] = [await leer<D>("datos"), await leer<A>("archivos")]
  return [...datos].map(([id, d]) => ({ id, datos: d, archivos: archivos.get(id) || null }))
}

let apartada = false // el apartado dura lo que la pestaña, aunque se salga y se vuelva a la pantalla
/** Sólo una pestaña maneja la lista guardada: dos a la vez subirían lo mismo dos veces. */
export function apartarLista(): Promise<boolean> {
  if (apartada || !navigator.locks) return Promise.resolve(true)
  return new Promise((ok) => {
    void navigator.locks.request(BASE, { ifAvailable: true }, (l) => {
      apartada = !!l
      ok(apartada)
      return l ? new Promise<void>(() => {}) : undefined // se suelta al cerrar la pestaña
    })
  })
}
