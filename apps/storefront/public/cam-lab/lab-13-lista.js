'use strict';
/* =====================================================================
   Lista de trayectorias: desbaste, acabado y repaso, cada una con su fresa, sus datos y su tiempo.
   No guarda nada propio: enseña y mueve los mismos ajustes de siempre (S.strat y S.toolId).
   `tiemposPorTrayectoria` no toca la pantalla: se prueba en src/lib/cam/lab-lista.test.ts
   ===================================================================== */
/* Minutos de cada trayectoria. Un traslado cuenta para la que va a empezar; lo del final, para la última. */
function tiemposPorTrayectoria(moves,fin,det){
  const T={des:0,fin:0,det:0,otra:0},de=m=>m.rough?'des':m.tid===fin?'fin':m.tid===det?'det':'otra';let k=null;
  for(let i=moves.length-1;i>=0&&!k;i--)if(moves[i].t!=='R')k=de(moves[i]);if(!k)return T;
  for(let i=moves.length-1;i>0;i--){if(moves[i].t!=='R')k=de(moves[i]);T[k]+=moves[i].cum-moves[i-1].cum;}
  T[k]+=moves[0].cum||0;return T;
}
const LISTA={sel:'fin',ops:[['des','Desbaste'],['fin','Acabado'],['det','Repaso de restos']],mv:null,t:null};
const listaFresa=t=>t?`T${+t.num||0} ${t.name}`:'';
function listaPinta(){
  const cont=$('#ops');if(!cont||!cont.children.length)return;
  const st=S.strat,puede={des:true,fin:true,det:st.kind==='top3'||st.kind==='rot4'},va={des:!!st.rough,fin:true,det:puede.det&&!!st.detail};
  const t={des:st.roughTool&&st.roughTool!==S.toolId?toolById(st.roughTool):tool(),fin:tool(),det:st.detailTool?S.tools.find(x=>x.id===st.detailTool):null};
  if(!puede[LISTA.sel])LISTA.sel='fin';
  const hay=!!(S.moves&&S.jobStats)&&!S.stale;if(hay&&(LISTA.mv!==S.moves||LISTA.js!==S.jobStats)){LISTA.mv=S.moves;LISTA.js=S.jobStats;LISTA.t=tiemposPorTrayectoria(S.moves,S.toolId,st.detail?st.detailTool:0);}
  for(const [k] of LISTA.ops){const f=cont.querySelector(`[data-k=${k}]`),fd=t[k]?feedsCalc(t[k]):null;f.hidden=!puede[k];f.classList.toggle('on',k===LISTA.sel);f.classList.toggle('fuera',!va[k]);
    f.querySelector('input').checked=va[k];f.querySelector('button').setAttribute('aria-pressed',String(k===LISTA.sel));
    f.querySelector('span').textContent=!va[k]?'No incluido':!t[k]?'Elige su fresa':`${listaFresa(t[k])} · ${Math.round(fd.feed).toLocaleString('es-MX')} mm/min`;
    f.querySelector('time').textContent=va[k]&&hay&&LISTA.t[k]>0?fmtTime(LISTA.t[k]):'';}
  $$('.pane[data-pane=strat] [data-op]').forEach(e=>e.classList.toggle('opfuera',e.dataset.op!==LISTA.sel));
  const nota=$('#op_nota'),caja=$(LISTA.sel==='det'?'#w_detail':'#w_rough');if(LISTA.sel!=='fin'&&nota.parentElement!==caja)caja.insertBefore(nota,caja.children[1]);nota.hidden=LISTA.sel==='fin'||va[LISTA.sel];
  const s=$('#op_ftool'),op=S.tools.map(x=>`<option value="${x.id}">${esc(listaFresa(x))}</option>`).join('');if(LISTA.op!==op){LISTA.op=op;s.innerHTML=op;}s.value=String(S.toolId);
}
(function(){
  if(typeof document==='undefined'||!document.querySelector||!$('#ops'))return;
  $('#ops').innerHTML=LISTA.ops.map(([k,n])=>`<div class="op" data-k="${k}"><label><input type="checkbox" aria-label="Incluir: ${n}"${k==='fin'?' checked disabled title="El acabado siempre va"':''}></label><button type="button"><b>${n}</b><span></span></button><time></time></div>`).join('');
  $('#ops').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;LISTA.sel=b.closest('.op').dataset.k;listaPinta();});
  $('#ops').addEventListener('change',e=>{const k=e.target.closest('.op').dataset.k,real=$(k==='des'?'#s_rough':'#s_detail');LISTA.sel=k;if(real.checked!==e.target.checked)real.click();listaPinta();});
  $('#op_ftool').addEventListener('change',e=>{const b=$(`#toolList button[data-id="${e.target.value}"]`);if(b)b.click();listaPinta();});
  new MutationObserver(listaPinta).observe($('#jobState'),{childList:true,characterData:true,subtree:true,attributes:true});
  $('.pane[data-pane=strat]').addEventListener('change',()=>setTimeout(listaPinta,0));listaPinta();
})();
