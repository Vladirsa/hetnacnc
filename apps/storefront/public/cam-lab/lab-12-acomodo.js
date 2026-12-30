'use strict';
/* =====================================================================
   Acomodo de la pantalla. En escritorio: Trabajo a la izquierda (pieza, material, máquina), vista 3D al centro y
   Trayectorias a la derecha (fresa, estrategia, G-code, avisos). En tableta y celular, los seis pasos en un solo panel.
   Los paneles se MUDAN de lugar, no se duplican: los campos y sus valores son siempre los mismos.
   ===================================================================== */
const ACOMODO={dos:null,der:['tool','strat','post']};
function acomoda(dos){
  if(ACOMODO.dos===dos)return;const antes=ACOMODO.dos;ACOMODO.dos=dos;
  const izq=$('.side'),der=$('.tray'),nav=q=>q.querySelector('.steps'),pan=q=>q.querySelector('.panes'),rev=$('.pane[data-pane=rev]'),reporte=$('.report');
  const abiertas=$$('.steps button.on').map(b=>b.dataset.tab),bot=k=>$(`.steps button[data-tab=${k}]`);
  document.body.classList.toggle('dos',dos);der.hidden=!dos;
  if(dos){for(const k of ACOMODO.der){nav(der).insertBefore(bot(k),bot('rev'));pan(der).insertBefore($(`.pane[data-pane=${k}]`),rev);}
    rev.appendChild(reporte);$('.tbtn').append($('#btnCompute'),$('#btnGoPost'));
    showTab(abiertas.find(k=>!ACOMODO.der.includes(k))||'part');showTab(abiertas.find(k=>ACOMODO.der.includes(k))||'strat');}
  else if(antes){for(const k of ACOMODO.der){nav(izq).appendChild(bot(k));pan(izq).appendChild($(`.pane[data-pane=${k}]`));}
    $('#app').appendChild(reporte);$('#btnTheme').after($('#btnCompute'),$('#btnGoPost'));
    showTab(abiertas.find(k=>k!=='rev'&&ACOMODO.der.includes(k))||abiertas.find(k=>k!=='rev')||'part');}
  acomodoResumen();
}
/* Tiempo y avisos, siempre a la vista al pie del panel derecho. */
function acomodoResumen(){
  if(!ACOMODO.dos)return;const n=c=>$$('#issues li.'+c).length,mal=n('err'),ojo=n('warn'),hay=!!(S.moves&&S.jobStats),b=$('.steps button[data-tab=rev]'),t=$('#tsum');
  b.classList.toggle('mal',mal>0);b.classList.toggle('ojo',!mal&&ojo>0);b.firstElementChild.textContent=mal||ojo||'';
  t.classList.toggle('mal',mal>0);t.classList.toggle('ojo',!mal&&(ojo>0||(hay&&S.stale)));t.classList.toggle('bien',hay&&!S.stale&&!mal&&!ojo);
  $('#tsumT').textContent=hay?fmtTime(S.jobStats.total):'—';
  $('#tsumA').textContent=mal?(mal===1?'1 problema por revisar':mal+' problemas por revisar'):!hay?'Sin calcular':S.stale?'Vuelve a calcular':ojo?(ojo===1?'1 aviso por revisar':ojo+' avisos por revisar'):'Sin avisos';
}
/* Al terminar de calcular, si hay algo grave se abre Avisos solo; si no, cada quien sigue donde estaba. */
function acomodoResultado(){if(ACOMODO.dos&&$$('#issues li.err').length)showTab('rev');}
(function(){
  if(typeof document==='undefined'||!document.querySelector||!$('.tray'))return;
  $('#tsum').addEventListener('click',()=>showTab('rev'));
  const m=matchMedia('(min-width:1241px)');acomoda(m.matches);m.addEventListener('change',()=>acomoda(m.matches));
  new MutationObserver(acomodoResumen).observe($('#issues'),{childList:true});new MutationObserver(acomodoResumen).observe($('#jobState'),{childList:true,characterData:true,subtree:true,attributes:true});
})();
