import { describe, expect, test } from "bun:test"

// El guion que avisa a Bing al desplegar (scripts/indexnow-nuevas.mjs)
// @ts-ignore -- guion .mjs sin tipos, fuera de la tienda
import * as guion from "../../../../../scripts/indexnow-nuevas.mjs"
const { avisar, paginasDe, porAvisar }: any = guion

const S = "https://hetnacnc.com"
const respuesta = (texto: string, ok = true, status = 200) => ({ ok, status, text: async () => texto })
const mapas: Record<string, string> = {
  [`${S}/sitemap.xml`]: `<sitemapindex><sitemap><loc>${S}/sitemaps/a.xml</loc></sitemap><sitemap><loc>${S}/sitemaps/b.xml</loc></sitemap></sitemapindex>`,
  [`${S}/sitemaps/a.xml`]: `<urlset><url><loc>${S}/mx/disenar/letreros</loc></url><url><loc>${S}/mx/foro-cnc/blog/x?a=1&amp;b=2</loc><lastmod>2026-12-20</lastmod></url></urlset>`,
  [`${S}/sitemaps/b.xml`]: `<urlset><url><loc>${S}/mx/talleres</loc></url><url><loc>https://otro.com/x</loc></url></urlset>`,
}
const traer = async (u: string) => (mapas[u] ? respuesta(mapas[u]) : respuesta("", false, 404))

describe("aviso a Bing (IndexNow) de páginas nuevas", () => {
  test("lee el índice de mapas y sus hijos, con la fecha de cada página", async () => {
    expect(await paginasDe(`${S}/sitemap.xml`, traer)).toEqual({
      [`${S}/mx/disenar/letreros`]: "",
      [`${S}/mx/foro-cnc/blog/x?a=1&b=2`]: "2026-12-20",
      [`${S}/mx/talleres`]: "",
      "https://otro.com/x": "",
    })
  })
  test("si un mapa falla, se entera (no avisa a medias)", async () => {
    await expect(paginasDe(`${S}/no-hay.xml`, traer)).rejects.toThrow("404")
  })
  test("la primera vez van todas las del sitio; después sólo las nuevas o con otra fecha", async () => {
    const ahora = await paginasDe(`${S}/sitemap.xml`, traer)
    expect(porAvisar(ahora, {}, S)).toHaveLength(3)
    expect(porAvisar(ahora, ahora, S)).toEqual([])
    const antes = { ...ahora, [`${S}/mx/foro-cnc/blog/x?a=1&b=2`]: "2026-12-01" }
    delete (antes as Record<string, string>)[`${S}/mx/talleres`]
    expect(porAvisar(ahora, antes, S).sort()).toEqual([`${S}/mx/foro-cnc/blog/x?a=1&b=2`, `${S}/mx/talleres`])
  })
  test("manda host, llave y lista; un rechazo cuenta como falla", async () => {
    const pedidos: any[] = []
    const ok = async (u: string, o: any) => { pedidos.push({ u, cuerpo: JSON.parse(o.body), metodo: o.method }); return respuesta("", true, 202) }
    const n = await avisar([`${S}/mx/a`, `${S}/mx/b`], { sitio: S, llave: "abc", destino: "https://prueba.local/indexnow", traer: ok })
    expect(n).toBe(2)
    expect(pedidos).toEqual([{ u: "https://prueba.local/indexnow", metodo: "POST", cuerpo: { host: "hetnacnc.com", key: "abc", keyLocation: `${S}/abc.txt`, urlList: [`${S}/mx/a`, `${S}/mx/b`] } }])
    const mal = async () => respuesta("", false, 403)
    await expect(avisar([`${S}/mx/a`], { sitio: S, llave: "abc", destino: "https://prueba.local/indexnow", traer: mal })).rejects.toThrow("403")
  })
})
