// Nodo Code "Armar avisos" del agente Cazador de talleres (Run Once for All Items).
// Entrada: webhook { talleres: [...] } de scripts/prospectos/cazar_talleres.py.
// Sale un item por mensaje de Telegram (hasta 3 talleres por mensaje).
// El primer mensaje NUNCA se manda solo: llega aquí para que Vladímir decida.
// Sin barras invertidas ni backticks.
const NL = String.fromCharCode(10);
const body = $('Recibir talleres').first().json.body || {};
const lista = (body.talleres || []).slice().sort((a, b) => (b.calificacion || 0) - (a.calificacion || 0));
const esc = (s) => String(s == null ? '' : s).split('&').join('&amp;').split('<').join('&lt;').split('>').join('&gt;');
const SENAL = { demanda: '📣 Contrata vendedor', dolor: '😓 Busca clientes', parche: '📢 Anuncia su servicio', cambio: '🔁 Busca otra plataforma', momento: '🚀 Está creciendo' };
if (!lista.length) {
  return [{ json: { texto: '🏭 <b>Cazador de talleres</b>' + NL + 'Hoy no encontré talleres con señales claras. Mañana vuelvo a buscar.' } }];
}
const aCampana = lista.filter((d) => d.correo_de_empresa).length;
const bloques = lista.map((d, i) => {
  const p = d.puntos || {};
  return [
    '<b>' + (i + 1) + '. ' + esc(d.taller || d.titulo) + ' · ' + (d.calificacion || 0) + '/100</b>',
    [SENAL[d.senal] || esc(d.senal), d.servicios ? esc(d.servicios) : '', d.ciudad || d.estado ? '📍 ' + esc([d.ciudad, d.estado].filter(Boolean).join(', ')) : '', d.fecha ? esc(d.fecha) : ''].filter(Boolean).join(' · '),
    d.prueba ? '🧾 «' + esc(String(d.prueba).slice(0, 220)) + '»' : '',
    d.por_que_ahora ? '⏱ ' + esc(d.por_que_ahora) : '',
    'Dolor ' + (p.dolor || 0) + ' · Encaje ' + (p.encaje || 0) + ' · Momento ' + (p.momento || 0) + ' · Contacto ' + (p.contacto || 0) + ' · Evidencia ' + (p.evidencia || 0),
    '🔗 <a href="' + esc(d.url) + '">Ver fuente</a>' + (d.web ? ' · <a href="' + esc(d.web) + '">Su sitio</a>' : ''),
    d.correo_de_empresa ? '✉️ Correo de empresa publicado: entra a la campaña de talleres (con liga de baja).' : '✍️ Si te late, escríbeles tú por su canal público:',
    d.correo_de_empresa ? '' : '<code>' + esc(d.mensaje) + '</code>',
    d.cuidado ? '⚠️ ' + esc(d.cuidado) : '',
  ].filter(Boolean).join(NL);
});
const salida = [];
for (let i = 0; i < bloques.length; i += 3) {
  const cabeza = i === 0 ? '🏭 <b>Cazador de talleres · ' + lista.length + ' con señal</b>' + (aCampana ? ' · ' + aCampana + ' a la campaña' : '') + NL + 'Revisa la fuente antes de escribir; nada se manda solo.' + NL + NL : '';
  salida.push({ json: { texto: (cabeza + bloques.slice(i, i + 3).join(NL + NL)).slice(0, 4000) } });
}
return salida;
