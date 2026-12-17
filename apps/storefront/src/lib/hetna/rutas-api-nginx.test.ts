import { describe, expect, it } from "bun:test"
import { readdirSync, readFileSync, statSync } from "fs"
import { join } from "path"

// Cada carpeta de src/app/api tiene que estar en la regla de nginx que la manda
// a la tienda (infra/nginx/hetna-api-tienda.conf). Si falta, en producción cae
// en el backend y contesta "Cannot POST" (así pasó con /api/asistente-paso).
const API = join(import.meta.dir, "../../app/api")
const CONF = join(import.meta.dir, "../../../../../infra/nginx/hetna-api-tienda.conf")

describe("rutas /api de la tienda en nginx", () => {
  it("la regla incluye todas las carpetas de src/app/api", () => {
    const carpetas = readdirSync(API).filter((n) => statSync(join(API, n)).isDirectory())
    const regla = readFileSync(CONF, "utf8").match(/location ~ \^\/api\/\(([^)]+)\)/)
    expect(regla).not.toBeNull()
    const enNginx = new Set(regla![1].split("|"))
    expect(carpetas.filter((c) => !enNginx.has(c))).toEqual([])
  })
})
