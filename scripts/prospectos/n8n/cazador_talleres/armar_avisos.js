// Nodo Code "Armar avisos" del agente Cazador de talleres (Run Once for All Items).
// Entrada: webhook { talleres: [...], plantas: [...], avisos: [...] } de scripts/prospectos/cazar_talleres.py.
// Las plantas grandes son posibles CLIENTES (compran piezas y maquila) y van en su propia sección.
// Sale un item por mensaje de Telegram (hasta 3 talleres o plantas por mensaje).
// El primer mensaje NUNCA se manda solo: llega aquí para que Vladímir decida.
// Sin barras invertidas ni backticks.
const NL = String.fromCharCode(10);
const body = $('Recibir talleres').first().json.body || {};
const orden = (x) => (Array.isArray(x) ? x : []).slice().sort((a, b) => (b.calificacion || 0) - (a.calificacion || 0));
const talleres = orden(body.talleres).map((d) => Object.assign({}, d, { tipo: 'taller' }));
const plantas = orden(body.plantas).map((d) => Object.assign({}, d, { tipo: 'planta' }));
const lista = talleres.concat(plantas);
const esc = (s, tope) => String(s == null ? '' : s).slice(0, tope || 300).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;').split('"').join('&quot;');
const num = (x) => Math.max(0, Math.min(5, Math.round(Number(x) || 0)));
const liga = (u) => (/^https?:[/][/]/i.test(String(u || '')) ? esc(u, 500) : '');
const SENAL_PLANTA = { demanda: '📈 Más producción', dolor: '🔧 Necesita proveedores', parche: '🛒 Busca proveedores', cambio: '🔁 Cambia de proveedor', momento: '🏗 Abre o amplía planta' };
const SENAL = { demanda: '📣 Contrata vendedor', dolor: '😓 Busca clientes', parche: '📢 Anuncia su servicio', cambio: '🔁 Busca otra plataforma', momento: '🚀 Está creciendo' };
// Avisos de la corrida (buscador sin pago, buscadores caídos): se ven aunque no haya resultados.
const avisos = (Array.isArray(body.avisos) ? body.avisos : []).slice(0, 5).map((t) => '⚠️ ' + esc(t, 300)).join(NL);
if (!lista.length) {
  return [{ json: { texto: '🏭 <b>Cazador de talleres</b>' + NL + (avisos ? avisos + NL + 'Ojo: esto pudo limitar la búsqueda de hoy. Arréglalo y la siguiente corrida busca completo.' : 'Hoy no encontré talleres con señales claras. Mañana vuelvo a buscar.') } }];
}
const aTalleres = talleres.filter((d) => d.correo_de_empresa).length;
const aCompradores = plantas.filter((d) => d.correo_de_empresa).length;
const bloques = lista.map((d, i) => {
  const p = d.puntos || {};
  const planta = d.tipo === 'planta';
  const n = planta ? i - talleres.length + 1 : i + 1;
  const titulo = planta && (i === talleres.length) ? '🏗 <b>Plantas grandes: posibles CLIENTES (compran piezas y maquila)</b>' + NL : '';
  return titulo + [
    '<b>' + (planta ? '🏗 ' : '') + n + '. ' + esc(d.taller || d.titulo, 120) + ' · ' + Math.round(Number(d.calificacion) || 0) + '/100</b>',
    [(planta ? SENAL_PLANTA : SENAL)[d.senal] || esc(d.senal, 30), d.servicios ? esc(d.servicios, 150) : '', d.ciudad || d.estado ? '📍 ' + esc([d.ciudad, d.estado].filter(Boolean).join(', '), 100) : '', d.fecha ? esc(d.fecha, 20) : ''].filter(Boolean).join(' · '),
    d.prueba ? '🧾 «' + esc(d.prueba, 220) + '»' : '',
    d.por_que_ahora ? '⏱ ' + esc(d.por_que_ahora, 200) : '',
    (planta ? 'Necesidad ' : 'Dolor ') + num(p.dolor) + ' · Encaje ' + num(p.encaje) + ' · Momento ' + num(p.momento) + ' · Contacto ' + num(p.contacto) + ' · Evidencia ' + num(p.evidencia),
    liga(d.url) ? '🔗 <a href="' + liga(d.url) + '">Ver fuente</a>' + (liga(d.web) ? ' · <a href="' + liga(d.web) + '">Su sitio</a>' : '') : '',
    d.correo_de_empresa ? (planta ? '✉️ Correo de empresa publicado: entra a la campaña de compradores (con liga de baja).' : '✉️ Correo de empresa publicado: entra a la campaña de talleres (con liga de baja).') : (planta ? '✍️ Si te late, escríbele tú a compras o mantenimiento:' : '✍️ Si te late, escríbeles tú por su canal público:'),
    d.correo_de_empresa ? '' : '<code>' + esc(d.mensaje, 900) + '</code>',
    d.cuidado ? '⚠️ ' + esc(d.cuidado, 200) : '',
  ].filter(Boolean).join(NL);
});
// Junta bloques completos hasta ~3,800 caracteres (Telegram corta en 4,096); nunca parte el HTML.
const salida = [];
const cuenta = [
  talleres.length ? talleres.length + (talleres.length === 1 ? ' taller con señal' : ' talleres con señal') : '',
  plantas.length ? '🏗 ' + plantas.length + (plantas.length === 1 ? ' planta (posible cliente)' : ' plantas (posibles clientes)') : '',
  aTalleres ? aTalleres + ' a la campaña de talleres' : '',
  aCompradores ? aCompradores + ' a la de compradores' : '',
].filter(Boolean).join(' · ');
let texto = '🏭 <b>Cazador de talleres</b> · ' + cuenta + NL + 'Revisa la fuente antes de escribir; nada se manda solo.' + (avisos ? NL + avisos : '');
let enMensaje = 0;
for (const b of bloques) {
  if (enMensaje >= 3 || texto.length + b.length > 3800) {
    salida.push({ json: { texto } });
    texto = '';
    enMensaje = 0;
  }
  texto = texto ? texto + NL + NL + b : b;
  enMensaje += 1;
}
if (texto) salida.push({ json: { texto } });
return salida;
