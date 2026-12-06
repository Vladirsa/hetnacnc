import { htmlArticulo, htmlSeguro } from "../html-seguro"

describe("HTML del blog", () => {
  it("quita scripts y eventos y deja imágenes https", () => {
    const sucio = `<h2>Hola</h2><img src=x onerror=alert(1)><img src="https://f.hetnacnc.com/a.jpg" alt="pieza" onload="x()"><script>alert(1)</script><p onclick="x">t</p>`
    expect(htmlArticulo(sucio)).toBe(`<h2>Hola</h2><img src="https://f.hetnacnc.com/a.jpg" alt="pieza" loading="lazy"><p>t</p>`)
  })
  it("htmlSeguro sigue sin imágenes", () => {
    expect(htmlSeguro(`<img src="https://a/b.jpg">x`)).toBe("x")
  })
  it("no deja ligas javascript:", () => {
    expect(htmlArticulo(`<a href="jav&#x61;script:alert(1)">x</a>`)).toBe("<a>x</a>")
  })
  it("limpiar dos veces da lo mismo y respeta ligas internas", () => {
    const x = `<p>a &amp; b</p><img src="https://f.hetnacnc.com/a.jpg?w=800&q=80" alt="A & B"><a href="/tienda/x">x</a><a href="https://otro.com">y</a>`
    const una = htmlArticulo(x)
    expect(htmlArticulo(una)).toBe(una)
    expect(una).toContain(`<a href="/tienda/x">x</a>`)
    expect(una).toContain(`rel="nofollow noopener noreferrer"`)
    expect(una).toContain(`?w=800&q=80`)
  })
})
