// Miniatura 1280×720 con letras enormes: node miniatura.js <carpeta de la grabación>
// Usa un recorte real de la herramienta como imagen principal.
const { chromium } = require("playwright")
const fs = require("fs")
const path = require("path")
const G = path.resolve(process.argv[2])
const { mini } = JSON.parse(fs.readFileSync(path.join(G, "escenas.json"), "utf8"))
const b64 = (f) => fs.readFileSync(f).toString("base64")
const fuente = (n) => b64(path.resolve(__dirname, "../../packages/api/assets/fonts", n))
const TEMAS = { naranja: ["#FF6A1A", "#142033", "#FFFFFF", "#142033"], marino: ["#142033", "#FF6A1A", "#FFFFFF", "#FFC629"], amarillo: ["#FFC629", "#142033", "#142033", "#D43F00"] }
const [fondo, franja, letra, resalte] = TEMAS[mini.tema || "marino"]
const heroe = path.join(G, "heroe.png")
const d = fs.readFileSync(heroe)
const prop = d.readUInt32BE(16) / d.readUInt32BE(20) // ancho y alto del PNG
const an = Math.min(690, 560 * prop)
const al = an / prop
const html = `<style>
@font-face{font-family:A;src:url(data:font/ttf;base64,${fuente("Anton-Regular.ttf")})}
@font-face{font-family:B;src:url(data:font/ttf;base64,${fuente("Archivo-900.ttf")})}
*{margin:0;box-sizing:border-box}body{width:1280px;height:720px;background:${fondo};overflow:hidden;position:relative}
.franja{position:absolute;right:-120px;top:-80px;width:640px;height:900px;background:${franja};transform:skewX(-9deg)}
.foto{position:absolute;right:28px;top:${Math.max(40, 330 - al / 2)}px;width:${an}px;border:10px solid #fff;border-radius:26px;box-shadow:0 26px 60px #0009;transform:rotate(2.5deg);overflow:hidden;background:#fff}
.foto img{display:block;width:100%}
.txt{position:absolute;left:44px;top:0;height:720px;width:760px;display:flex;flex-direction:column;justify-content:center;font-family:A;text-transform:uppercase;line-height:1.04;color:${letra};z-index:2}
.txt div{white-space:nowrap;transform-origin:left;width:max-content;-webkit-text-stroke:18px ${fondo};paint-order:stroke fill}
.txt .r{color:${resalte}}
.ins{position:absolute;right:20px;bottom:20px;z-index:3;font:900 50px B;background:#12A150;color:#fff;padding:8px 30px 12px;border-radius:18px;border:7px solid #fff;transform:rotate(-4deg);text-transform:uppercase}
</style><div class=franja></div><div class=foto><img src="data:image/png;base64,${b64(heroe)}"></div>
<div class=txt>${mini.texto.map((t, i) => `<div class="${i === mini.resalta ? "r" : ""}">${t}</div>`).join("")}</div>${mini.insignia ? `<div class=ins>${mini.insignia}</div>` : ""}
<script>document.fonts.ready.then(()=>{const D=[...document.querySelectorAll('.txt div')];const max=D.length>2?205:285;for(const d of D){let s=max;d.style.fontSize=s+'px';while(d.offsetWidth>${mini.ancho || 640}&&s>60)d.style.fontSize=--s+'px'}document.title='ok'})</script>`
;(async () => {
  const b = await chromium.launch()
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 })
  await p.setContent(html)
  await p.waitForFunction(() => document.title === "ok")
  await p.screenshot({ path: path.join(G, "miniatura.png") })
  await b.close()
  const p2 = await (await chromium.launch()).newPage({ viewport: { width: 1280, height: 720 } })
  await p2.setContent(`<body style="margin:0"><img style="width:1280px;display:block" src="data:image/png;base64,${b64(path.join(G, "miniatura.png"))}">`)
  await p2.waitForTimeout(150)
  await p2.screenshot({ path: path.join(G, "miniatura.jpg"), type: "jpeg", quality: 90 })
  await p2.context().browser().close()
  console.log("miniatura", path.basename(G), Math.round(fs.statSync(path.join(G, "miniatura.jpg")).size / 1024) + " KB")
})().catch((e) => { console.error("ERROR", e.message.split("\n")[0]); process.exit(1) })
