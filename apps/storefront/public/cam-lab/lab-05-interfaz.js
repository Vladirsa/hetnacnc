'use strict';
const STRAT_DEF=JSON.parse(JSON.stringify(S.strat)); // la estrategia de fábrica, antes de que alguien la cambie
/* =========================================================
   INTERFAZ
   ========================================================= */
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fillSelect(sel,obj,val){sel.innerHTML=Object.entries(obj).map(([k,v])=>`<option value="${esc(k)}">${esc(v.name)}</option>`).join('');if(sel.id==='m_preset'&&SOLO_3_Y_4)[...sel.options].forEach(o=>{const m=obj[o.value];if(m&&m.kin!=='xyz'&&m.kin!=='xyza')o.remove();});if(val)sel.value=val;}
/* Guardia de los campos numéricos. Corre ANTES que el código de cada campo (fase de captura): si lo escrito se sale del
   mínimo o máximo que el propio campo declara, lo lleva al límite y dice por qué. Así ningún campo, presente o futuro,
   deja pasar al cálculo un valor imposible. Los campos vacíos no se tocan: en varios, vacío significa «automático». */
function nombreDeCampo(el){
  const l=el.closest('label');let t=el.getAttribute('aria-label')||'';
  if(!t&&l)for(const n of l.childNodes)if(n.nodeType===3&&n.textContent.trim()){t=n.textContent.trim();break;}
  if(!t&&l)t=(l.textContent||'').trim().split('\n')[0];
  return (t||'Ese valor').replace(/\s+/g,' ').replace(/\s*\([^)]*\)\s*$/,'').replace(/[:·]\s*$/,'').slice(0,60); // sin la unidad entre paréntesis del final
}
document.addEventListener('change',e=>{
  const el=e.target;if(!el||el.tagName!=='INPUT'||el.type!=='number'||el.value.trim()==='')return;
  const r=ajustaRango(parseFloat(el.value),el.min===''?null:parseFloat(el.min),el.max===''?null:parseFloat(el.max));if(!r.limite)return;
  el.value=r.v;toast(`${nombreDeCampo(el)}: lo ${r.limite==='min'?'menos':'más'} que se puede poner es ${r.v}. Se dejó en ${r.v}.`);
  el.dispatchEvent(new Event('input',{bubbles:true})); // los campos que responden mientras se escribe vuelven a leer el valor ya corregido
},true);
function bindNum(id,get,set,onChange){const el=$('#'+id);el.value=get();el.addEventListener('change',()=>{const v=parseFloat(el.value);if(!Number.isFinite(v)){el.value=get();return;}set(v);onChange&&onChange();});return el;}
function bindChk(id,get,set,onChange){const el=$('#'+id);el.checked=get();el.addEventListener('change',()=>{set(el.checked);onChange&&onChange();});return el;}
/* Las medidas del plato y del contrapunto son de tu taller, no de un trabajo: se recuerdan en este navegador. */
const SUJ_K='hetna_cam_sujecion',SUJ_CAMPOS=[['m_plaD','plaD',1000],['m_cpA','cpA',500],['m_cpL','cpL',500]];
const conRotativo=m=>m.kin==='xyza'||m.kin==='ab_mixed';
function sujecionRecuerda(m){if(!conRotativo(m))return;let g={};try{g=JSON.parse(localStorage.getItem(SUJ_K)||'{}')||{};}catch(e){}
  for(const [,k,mx] of SUJ_CAMPOS)if(!(+m[k]>0)&&+g[k]>0)m[k]=clamp(+g[k],0,mx);}
function syncMachineUI(){
  const m=S.machine;sujecionRecuerda(m);$('#w_suj').hidden=!conRotativo(m);for(const [id,k] of SUJ_CAMPOS)$('#'+id).value=+m[k]>0?m[k]:'';
  $('#m_kin').value=m.kin;$('#m_ctrl').value=S.post.ctrl;
  ['x','y','z'].forEach(a=>{$(`#m_${a}min`).value=m.lim[a][0];$(`#m_${a}max`).value=m.lim[a][1];});
  const ax=KIN_AXES[m.kin];$('#rotGroup').hidden=!ax.length;
  $('#r1lbl').textContent=$('#r1lbl2').textContent=ax[0]||'A';$('#r2lbl').textContent=$('#r2lbl2').textContent=ax[1]||'B';
  ['#r2a','#r2b','#r2c'].forEach(s=>$(s).hidden=ax.length<2);
  $('#m_r1min').value=m.rot[0][0];$('#m_r1max').value=m.rot[0][1];$('#m_r2min').value=m.rot[1][0];$('#m_r2max').value=m.rot[1][1];
  $('#m_r1inv').checked=m.inv[0];$('#m_r2inv').checked=m.inv[1];$('#m_pivot').value=m.pivot;$('#pivotWrap').hidden=!isHeadKin(m.kin);$('#m_tcp').checked=m.tcp;
  if($('#rotTest')&&$('#rotTest').open)setTimeout(renderRotTest,0);
  $('#rotYWrap').hidden=m.kin!=='xyza';$('#m_rotY').checked=!!m.rotY;$('#m_rotLetter').value=m.rotLetter==='B'?'B':'A';$('#rotLetterWrap').hidden=!m.rotY;syncRadioMach3();
  $('#m_cx').value=m.rc[0];$('#m_cy').value=m.rc[1];$('#m_cz').value=m.rc[2];
  $('#m_rpm').value=m.maxRPM;$('#m_feed').value=m.maxFeed;$('#m_rapid').value=m.rapid;$('#m_spD').value=m.spD===undefined?80:m.spD;$('#m_spL').value=m.spL===undefined?120:m.spL;$('#m_gantryZ').value=+m.gantryZ||0;$('#m_axisH').value=+m.axisH||0;$('#w_axisH').hidden=m.kin!=='xyza'&&m.kin!=='ab_mixed';$('#p_ctrl').value=S.post.ctrl;
}
// «Use Radius for Feedrate» de Mach3: sólo con Mach3 y 4.º eje
function syncRadioMach3(){
  const m=S.machine,ve=S.post.ctrl==='mach3'&&m.kin==='xyza',r=radioMach3();$('#w_radm').hidden=!ve;if(!ve)return;
  $('#m_radon').checked=m.radOn!==false;$('#w_radr').hidden=m.radOn===false;const e=$('#m_radr');if(document.activeElement!==e)e.value=+m.radMach>0?m.radMach:'';e.placeholder=RADIO_MACH3;$('#m_radv').textContent=r;
}
function initMachineUI(){
  $('#m_radon').addEventListener('change',e=>{S.machine.radOn=e.target.checked;syncRadioMach3();refreshPostIfAny();});
  $('#m_radr').addEventListener('change',e=>{const v=parseFloat(e.target.value);S.machine.radMach=Number.isFinite(v)&&v>0?clamp(v,RADIO_MACH3,2000):0;e.target.blur();syncRadioMach3();refreshPostIfAny();});
  fillSelect($('#m_preset'),MACHINES,S.presetKey);fillSelect($('#m_ctrl'),CTRL,S.post.ctrl);fillSelect($('#p_ctrl'),CTRL,S.post.ctrl);
  $('#m_preset').addEventListener('change',e=>{applyPreset(e.target.value);markStale();refreshPostIfAny();});
  $('#m_kin').addEventListener('change',e=>{S.machine.kin=e.target.value;syncMachineUI();markStale();refreshPostIfAny();});
  const ctrlChange=v=>{S.post.ctrl=v;if(g94Rot(v))S.post.inv=false;syncMachineUI();refreshPostIfAny();syncPostUI();refreshProven();};
  $('#m_ctrl').addEventListener('change',e=>ctrlChange(e.target.value));$('#p_ctrl').addEventListener('change',e=>ctrlChange(e.target.value));
  const m=()=>S.machine;
  ['x','y','z'].forEach(a=>{[0,1].forEach(q=>{const el=$(`#m_${a}${q?'max':'min'}`);el.addEventListener('change',()=>{const v=parseFloat(el.value);if(Number.isFinite(v)){m().lim[a][q]=v;refreshPostIfAny();}});});});
  [['m_r1min',0,0],['m_r1max',0,1],['m_r2min',1,0],['m_r2max',1,1]].forEach(([id,a,q])=>{const el=$('#'+id);el.addEventListener('change',()=>{const v=parseFloat(el.value);if(Number.isFinite(v)){m().rot[a][q]=v;markStale();}});});
  $('#m_r1inv').addEventListener('change',e=>{m().inv[0]=e.target.checked;refreshPostIfAny();});$('#m_r2inv').addEventListener('change',e=>{m().inv[1]=e.target.checked;refreshPostIfAny();});
  $('#m_rotY').addEventListener('change',e=>{m().rotY=e.target.checked;$('#rotLetterWrap').hidden=!e.target.checked;refreshPostIfAny();});$('#m_rotLetter').addEventListener('change',e=>{m().rotLetter=e.target.value==='B'?'B':'A';refreshPostIfAny();});
  $('#rotTest').addEventListener('toggle',e=>{if(e.target.open)renderRotTest();});
  $('#rotTestGet').addEventListener('click',()=>{const r=rotTestProgram(S.machine,S.post.ctrl);if(r.error){toast(r.error);return;}const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([r.text],{type:'text/plain'}));a.download=r.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);});
  $('#m_pivot').addEventListener('change',e=>{m().pivot=+e.target.value||0;refreshPostIfAny();});$('#m_tcp').addEventListener('change',e=>{m().tcp=e.target.checked;refreshPostIfAny();syncPostUI();});
  ['cx','cy','cz'].forEach((k,q)=>$('#m_'+k).addEventListener('change',e=>{m().rc[q]=+e.target.value||0;refreshPostIfAny();}));
  $('#m_rpm').addEventListener('change',e=>{m().maxRPM=+e.target.value||24000;updateFeedsUI();refreshPostIfAny();});
  $('#m_feed').addEventListener('change',e=>{m().maxFeed=+e.target.value||5000;updateFeedsUI();refreshPostIfAny();});
  $('#m_rapid').addEventListener('change',e=>{m().rapid=+e.target.value||5000;refreshPostIfAny();});
  [['m_gantryZ','gantryZ',2000],['m_axisH','axisH',1000]].forEach(([id,k,mx])=>$('#'+id).addEventListener('change',e=>{const v=parseFloat(e.target.value);m()[k]=clamp(Number.isFinite(v)?v:0,0,mx);e.target.value=m()[k];renderReport();}));
  SUJ_CAMPOS.forEach(([id,k,mx])=>$('#'+id).addEventListener('change',e=>{const v=parseFloat(e.target.value);m()[k]=clamp(Number.isFinite(v)?v:0,0,mx);e.target.value=m()[k]||'';
    try{localStorage.setItem(SUJ_K,JSON.stringify(Object.fromEntries(SUJ_CAMPOS.map(([,q])=>[q,+m()[q]||0]))));}catch(x){}
    if(S.rawPos&&!sujecionAlDia()){S.partDirty=true;reprep();}}));
  [['m_spD','spD',80,400],['m_spL','spL',120,600]].forEach(([id,k,d,mx])=>$('#'+id).addEventListener('change',e=>{const v=parseFloat(e.target.value);m()[k]=clamp(Number.isFinite(v)?v:d,0,mx);e.target.value=m()[k];buildToolMesh();markStale();}));
  syncMachineUI();
}
function applyPreset(k){S.presetKey=k;S.machine=JSON.parse(JSON.stringify(MACHINES[k]));S.post.ctrl=MACHINES[k].ctrl;S.post.inv=KIN_AXES[S.machine.kin].length>0&&!g94Rot(S.post.ctrl);$('#m_preset').value=k;syncMachineUI();syncPostUI();updateFeedsUI();}
/* Prueba de sentido de giro: se descarga el programa y, por cada eje, el dueño dice si giró como se esperaba */
function renderRotTest(){
  const host=$('#rotTestSteps');if(!host)return;const m=S.machine;const r=rotTestProgram(m,S.post.ctrl);
  if(r.error){host.innerHTML=`<p class="hint">${r.error}</p>`;$('#rotTestGet').disabled=true;return;}
  $('#rotTestGet').disabled=false;
  host.innerHTML=r.steps.map(s=>`<div class="rot-step"><b>Eje ${s.axis}${s.angle?` · ${s.angle>0?'+':''}${s.angle}°`:''}</b><p class="hint">${s.expect}</p>${s.q===undefined?'':`<div class="row"><button type="button" class="btn" data-rot-ok="${s.q}">Giró así ✓</button><button type="button" class="btn" data-rot-inv="${s.q}">Giró al revés</button></div>`}</div>`).join('');
  host.querySelectorAll('[data-rot-ok]').forEach(b=>b.addEventListener('click',()=>toast(`Eje ${KIN_AXES[m.kin][+b.dataset.rotOk]}: correcto, no cambies nada.`)));
  host.querySelectorAll('[data-rot-inv]').forEach(b=>b.addEventListener('click',()=>{const q=+b.dataset.rotInv;m.inv[q]=!m.inv[q];$(q?'#m_r2inv':'#m_r1inv').checked=m.inv[q];refreshPostIfAny();renderRotTest();toast(`Listo: «Invertir» quedó ${m.inv[q]?'marcado':'desmarcado'} en ese eje. Descarga la prueba otra vez y confirma que ya gira bien.`);}));
}
function refreshPostIfAny(){if(S.moves&&!S.busy){refreshPost();}}
/* Velocidad y aceleración de la máquina del usuario: se guardan en su navegador (son de su máquina, no del proyecto). */
function syncDinUI(){const d=S.din||(S.din=dinLeer());for(const k of ['vxy','vz','va','axy','az','aa','tol'])$('#d_'+k).value=d[k];$('#d_k').value=+d.k.toFixed(3);$('#d_cv').value=d.cv?'1':'0';
  const js=S.jobStats;const mil=v=>Math.round(v).toLocaleString('es-MX');
  $('#o_din').textContent=js&&js.total>0?`Con estos datos: ${fmtTime(js.total)}. Sólo distancia ÷ avance daría ${fmtTime(js.totalPapel)}.`+(Math.abs(d.k-1)>0.005?` Incluye tu ajuste de ×${nf(d.k,2)}.`:'')
    +(js.rotPide>0?` Giro: en ${mil(js.rotPide)} tramos el programa pide hasta ${mil(js.rotMax)} °/min y el eje giratorio que tienes capturado da ${mil(js.rotTope)} °/min; ahí tu control lo frena solo y el tiempo de arriba ya lo cuenta. Si tu eje da más, escríbelo arriba.`:'')
    +(js.rot&&js.rotPedido>GIRO_PEDIDO?` El programa aprovecha tu eje giratorio: pide hasta ${mil(js.rotPedido)} °/min.`:''):'Calcula una trayectoria para ver el tiempo.';}
function initDinUI(){
  const cambio=()=>{dinGuardar(S.din);refreshPostIfAny();syncDinUI();};
  for(const k of ['vxy','vz','va','axy','az','aa','tol','k'])$('#d_'+k).addEventListener('change',e=>{const v=parseFloat(e.target.value);if(Number.isFinite(v)&&v>0)S.din[k]=v;dinGuardar(S.din);S.din=dinLeer();cambio();});
  $('#d_cv').addEventListener('change',e=>{S.din.cv=e.target.value==='1';cambio();});
  $('#d_calibrar').addEventListener('click',()=>{const real=parseFloat($('#d_real').value),js=S.jobStats;
    if(!js||!(js.totalSinAjuste>0)){toast('Primero calcula la trayectoria del programa que cronometraste');return;}
    if(!Number.isFinite(real)||real<=0){toast('Escribe cuántos minutos tardó de verdad');return;}
    const k=real/js.totalSinAjuste;if(k<0.2||k>5){toast('Ese tiempo queda muy lejos del cálculo: revisa primero las velocidades y aceleraciones');return;}
    S.din.k=+k.toFixed(3);cambio();toast(`Ajuste guardado: ×${nf(S.din.k,2)}. Se aplicará a todos tus tiempos en esta máquina.`);});
  syncDinUI();}
/* herramientas */
function renderToolList(){
  // por grupo, en orden alfabético; las que no tienen grupo al final
  const gs=[...new Set(S.tools.map(t=>t.group||''))].sort((a,b)=>a===''?1:b===''?-1:a.localeCompare(b,'es'));
  $('#toolList').innerHTML=gs.map(g=>(gs.length>1?`<div class="grp">${esc(g||'Sin grupo')}</div>`:'')+S.tools.filter(t=>(t.group||'')===g).map(t=>`<button data-id="${t.id}" class="${t.id===S.toolId?'on':''}"><span class="t">T${+t.num||0}</span><span>${esc(t.name)}</span><span class="d">Ø${+t.D||0}</span></button>`).join('')).join('');
}
function syncToolForm(){
  const t=tool();$('#t_name').value=t.name;$('#t_type').value=t.type;$('#t_num').value=t.num;$('#t_D').value=t.D;$('#t_r').value=t.r;$('#t_angle').value=t.angle;$('#t_tipD').value=t.tipD;$('#t_taper').value=t.taper;
  $('#t_rpm').value=t.rpm||'';$('#t_feed').value=t.feed||'';$('#t_plunge').value=t.plunge||'';$('#t_flutes').value=t.flutes;$('#t_fl').value=t.fluteLen;$('#t_so').value=t.stickout;$('#t_shank').value=t.shankD;$('#t_hd').value=t.holderD;$('#t_hl').value=t.holderLen;
  $('#w_r').hidden=t.type!=='bull';$('#w_ang').hidden=!(t.type==='vbit'||t.type==='drill');$('#w_tip').hidden=$('#w_taper').hidden=t.type!=='taperball';
  drawToolSvg();updateFeedsUI();
}
function drawToolSvg(){
  const t=tool();const svg=$('#toolSvg');const hlv=t.holderLen*0.5;const total=t.stickout+hlv;const Rmax=Math.max(t.D,t.shankD,t.holderD)/2;
  const sc=Math.min(148/total,58/Rmax);const cx=96,by=160;const X=d=>+(cx+d*sc).toFixed(1),Y=h=>+(by-h*sc).toFixed(1);
  const prof=[];const n=30;for(let i=-n;i<=n;i++){const d=t.D/2*i/n;prof.push(`${X(d)},${Y(toolH(t,Math.abs(d)))}`);}
  const fl=t.fluteLen,R=t.D/2,sh=t.shankD/2,so=Math.max(t.stickout,fl),hd=t.holderD/2;
  const cutter=`M${X(-R)},${Y(fl)} L${prof.join(' L')} L${X(R)},${Y(fl)} Z`;
  const shank=`M${X(-sh)},${Y(fl)} L${X(-sh)},${Y(so)} L${X(sh)},${Y(so)} L${X(sh)},${Y(fl)} Z`;
  const holder=`M${X(-hd*0.72)},${Y(so)} L${X(-hd)},${Y(so+hlv)} L${X(hd)},${Y(so+hlv)} L${X(hd*0.72)},${Y(so)} Z`;
  const tx=(x,y,s,a='start')=>`<text x="${x}" y="${y}" text-anchor="${a}" style="font:10px 'JetBrains Mono',monospace;fill:var(--ink-2)">${s}</text>`;
  const ln=(x1,y1,x2,y2)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:var(--ink-3);stroke-width:.8"/>`;
  const xr=X(Rmax)+8;
  svg.innerHTML=`<path d="${holder}" style="fill:var(--ink-3);opacity:.4"/>
  <path d="${shank}" style="fill:var(--line);stroke:var(--ink-3);stroke-width:1"/>
  <path d="${cutter}" style="fill:var(--accent-2);stroke:var(--accent);stroke-width:1.3"/>
  <line x1="${cx}" y1="6" x2="${cx}" y2="${by+4}" style="stroke:var(--accent);stroke-dasharray:3 3;stroke-width:.7;opacity:.6"/>
  ${ln(X(-R),by+8,X(R),by+8)}${tx(cx,by+22,'Ø'+t.D,'middle')}
  ${ln(xr,Y(0),xr,Y(fl))}${ln(xr+12,Y(0),xr+12,Y(so))}
  ${tx(xr+18,Y(fl/2)+3,'corte '+fl)}${tx(xr+18,Y(so)+8,'voladizo '+t.stickout)}
  ${tx(xr+18,Y(so+hlv*0.6),'porta Ø'+t.holderD)}`;
}
function initToolUI(){
  renderToolList();syncToolForm();
  $('#toolList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(S.toolId!==+b.dataset.id)avanceAuto('Cambiaste de fresa');S.toolId=+b.dataset.id;renderToolList();syncToolForm();buildToolMesh();markStale();});
  const t=()=>tool();
  const map=[['t_D','D'],['t_r','r'],['t_angle','angle'],['t_tipD','tipD'],['t_taper','taper'],['t_flutes','flutes'],['t_fl','fluteLen'],['t_so','stickout'],['t_shank','shankD'],['t_hd','holderD'],['t_hl','holderLen'],['t_num','num']];
  // avances propios de la fresa: vacío o 0 = se calculan por material
  [['t_rpm','rpm'],['t_feed','feed'],['t_plunge','plunge']].forEach(([id,k])=>$('#'+id).addEventListener('change',e=>{const v=parseFloat(e.target.value);t()[k]=Number.isFinite(v)&&v>0?Math.round(v):0;syncToolForm();markStale();libSave();}));
  map.forEach(([id,k])=>$('#'+id).addEventListener('change',e=>{const v=parseFloat(e.target.value);if(!Number.isFinite(v)||v<0){e.target.value=t()[k];return;}t()[k]=v;if(k==='D'&&t().type==='ball')t().r=v/2;renderToolList();syncToolForm();buildToolMesh();markStale();}));
  $('#t_name').addEventListener('change',e=>{t().name=e.target.value||'Herramienta';renderToolList();});
  $('#t_type').addEventListener('change',e=>{t().type=e.target.value;if(t().type==='ball')t().r=t().D/2;syncToolForm();buildToolMesh();markStale();});
  $('#t_add').addEventListener('click',()=>{avanceAuto('Cambiaste de fresa');const id=Math.max(...S.tools.map(x=>x.id))+1;S.tools.push({...DEFAULT_TOOLS[0],id,num:id,name:'Nueva herramienta',totalLen:0,notes:''});S.toolId=id;renderToolList();syncToolForm();buildToolMesh();markStale();});
  $('#t_dup').addEventListener('click',()=>{const id=Math.max(...S.tools.map(x=>x.id))+1;S.tools.push({...tool(),id,num:id,name:tool().name+' (copia)',bid:undefined,src:undefined,fab:undefined});S.toolId=id;renderToolList();syncToolForm();});
  $('#t_del').addEventListener('click',()=>{if(S.tools.length<2){toast('Debe quedar al menos una herramienta');return;}avanceAuto('Cambiaste de fresa');S.tools=S.tools.filter(x=>x.id!==S.toolId);S.toolId=S.tools[0].id;renderToolList();syncToolForm();buildToolMesh();markStale();});
  fillSelect($('#f_mat'),MATERIALS,S.feeds.mat);
  $('#f_mat').addEventListener('change',e=>{S.feeds.mat=e.target.value;avanceAuto('Cambiaste de material');updateFeedsUI();refreshPostIfAny();});
  $('#f_auto').addEventListener('change',e=>{S.feeds.auto=e.target.checked;updateFeedsUI();refreshPostIfAny();});
  $('#f_vc').addEventListener('change',e=>{S.feeds.vc=+e.target.value||S.feeds.vc;S.feeds.auto=false;updateFeedsUI();refreshPostIfAny();});
  $('#f_fz').addEventListener('change',e=>{S.feeds.fz=+e.target.value||S.feeds.fz;S.feeds.auto=false;updateFeedsUI();refreshPostIfAny();});
  $('#f_deff').addEventListener('change',e=>{S.feeds.deff=e.target.checked;updateFeedsUI();refreshPostIfAny();});
}
/* Un avance escrito a mano vale para la fresa y el material con que se escribió: al cambiar cualquiera de los dos se vuelve al automático. */
function avanceAuto(porque){if(S.feeds.auto)return;S.feeds.auto=true;toast(`${porque}: el avance volvió a automático`);}
function updateFeedsUI(){
  const f=S.feeds,M=MATERIALS[f.mat],t=tool(),ref=cortePorMaterial(t);if(f.auto){f.vc=ref.vc;f.fz=ref.fz;}const fd=feedsCalc();$('#f_auto').checked=!!f.auto;$('#f_vc').value=f.vc;$('#f_fz').value=f.fz;$('#f_mat').value=f.mat;$('#f_deff').checked=f.deff;$('#f_plunge').value=f.plungePct;
  $('#o_rpm').textContent=fd.rpm.toLocaleString('es-MX');$('#o_feed').textContent=fd.feed.toLocaleString('es-MX');$('#o_plunge').textContent=fd.plunge.toLocaleString('es-MX');
  const Dc=diametroDeCorte(t);
  $('#o_matnote').textContent=`Referencia orientativa para ${M.name} con carburo: Vc ${M.vc[0]}–${M.vc[1]} m/min, fz ${ref.fzMin.toFixed(3)}–${ref.fzMax.toFixed(3)} mm para ${t.type==='taperball'?'la punta de':t.type==='vbit'?'un trazo de':''} Ø${nf(Dc,2)}.`.replace(/ {2,}/g,' ')+`  Confirma con el fabricante de tu herramienta.${fd.clampedRPM?` RPM limitadas por el husillo (${S.machine.maxRPM}).`:''}`;
  if(fd.own)$('#o_matnote').textContent=`Esta fresa usa sus avances propios (${(+t.rpm).toLocaleString('es-MX')} rpm y ${(+t.feed).toLocaleString('es-MX')} mm/min, capturados en su ficha). Para volver al cálculo por material, borra esos tres campos.`+(fd.clampedRPM||fd.clampedFeed?' Se recortaron al tope de tu máquina.':'');
  const di=fd.deffInfo;$('#o_deff').textContent=di?`Diámetro efectivo en el contacto: ${nf(di.d0,2)} mm sin inclinación${di.beta>0?` → ${nf(di.d1,2)} mm con ${nf(di.beta,0)}° ${S.strat.kind==='rot4'?'de costado':'de avance'}`:''}. Con bola, la punta gira casi a velocidad cero: inclinarla mejora el acabado.`:'';
  updateScallop();
}
function updateScallop(){
  const t=tool(),s=S.strat.stepover;const {R}=cutterRadii(t);let txt='';
  if((t.type==='ball'||t.type==='taperball')&&R>0&&s<2*R){const h=R-Math.sqrt(R*R-(s/2)**2);txt=`Altura de cresta teórica: ${(h*1000).toFixed(1)} µm (${nf(h,4)} mm) en superficie plana.`;}
  else if(t.type==='flat'||t.type==='bull')txt=`Paso lateral ${Math.round(s/t.D*100)} % del diámetro.`;
  $('#o_scallop').textContent=txt;if(typeof listaPinta==='function')listaPinta();if(typeof syncCostado==='function')syncCostado(); // al cambiar de fresa o de avance
}
/* estrategia */
function syncStratUI(){
  const st=S.strat;$$('#stratCards .card').forEach(c=>c.classList.toggle('on',c.dataset.kind===st.kind));
  const rot=frameOf(st.kind)==='rot',five=st.kind==='top5'||st.kind==='rot5';
  const idx=st.kind==='idx4';$('#w_pattern').hidden=!rot||idx;$('#w_dir').hidden=rot;$('#w_5ax').hidden=!five;$('#w_faces').hidden=!idx;$('#s_faces').value=String(st.faces||4);const pos=st.kind==='pos5';$('#w_pos5').hidden=!pos;$('#s_posCaras').value=String(st.posCaras??4);$('#s_posTilt').value=st.posTilt??45;$('#w_dir').hidden=rot||pos;
  $('#o_pos5').textContent=pos?`Los ejes giratorios se fijan en ${(st.posCaras??4)+1} orientaciones (arriba${st.posCaras?` y ${st.posCaras} lados inclinados ${st.posTilt}°`:''}) y cada una se maquina en 3 ejes: los giros sólo se mueven entre caras, con la herramienta retirada.`:'';
  $('#o_faces').textContent=idx?`La pieza gira ${st.faces>1?'cada '+(360/st.faces).toFixed(st.faces===7||st.faces===9||st.faces===11?1:0)+'°':'una sola vez'} y se queda fija mientras se maquina cada cara en 3 ejes; el eje A no se mueve durante el corte. Cada cara baja hasta el centro de la barra.`:'';
  $$('#s_pattern button').forEach(b=>b.classList.toggle('on',b.dataset.v===st.pattern));
  {const o=$('#o_pattern');if(o)o.textContent={spiral:'Una sola espiral alrededor de la pieza, sin costuras. La mejor para esculturas y formas orgánicas.',rings:'Vueltas completas, una junto a otra a lo largo del eje. Deja limpias las gargantas, filetes y molduras de columnas, balaustres y copas.',lines:'Pasadas rectas a lo largo del eje, girando un poco entre cada una. Útil en piezas con estrías o caras largas.'}[st.pattern]||'';}
  syncExtrasUI();
  const ids={s_stepover:'stepover',s_step:'step',s_allow:'allow',s_lead:'lead',s_tilt:'tilt',s_maxtilt:'maxTilt',s_clear:'clear',s_rsd:'rsd',s_rso:'rso',s_rallow:'rallow',s_safe:'safe'};
  for(const [id,k] of Object.entries(ids))$('#'+id).value=st[k];
  $('#s_avoid').checked=st.avoid;$('#s_smooth').checked=st.smooth;$('#s_skip').checked=st.skip;$('#s_rough').checked=st.rough;
  updateScallop();
}
function initStratUI(){
  $('#stratCards').addEventListener('click',e=>{const c=e.target.closest('.card');if(!c)return;const prevF=frameOf(S.strat.kind);S.strat.kind=c.dataset.kind;if(frameOf(S.strat.kind)!==prevF)S.partDirty=true;
    const kin=S.machine.kin;
    if((S.strat.kind==='rot4'||S.strat.kind==='idx4')&&!['xyza','ab_mixed'].includes(kin))applyPreset('r4');
    if((S.strat.kind==='rot5')&&!['ab_mixed','bc_head'].includes(kin))applyPreset('ab');
    if((S.strat.kind==='top5'||S.strat.kind==='pos5')&&(kin==='xyz'||kin==='xyza'))applyPreset('ac');
    syncStratUI();markStale();updateFeedsUI();if(S.rawPos&&S.partDirty)reprep();});
  $('#s_posCaras').addEventListener('change',e=>{S.strat.posCaras=clamp(Math.round(+e.target.value)||0,0,8);syncStratUI();markStale();});
  $('#s_posTilt').addEventListener('change',e=>{S.strat.posTilt=clamp(+e.target.value||45,10,80);e.target.value=S.strat.posTilt;syncStratUI();markStale();});
  $('#s_faces').addEventListener('change',e=>{S.strat.faces=clamp(+e.target.value||4,1,12);syncStratUI();markStale();});
  $('#s_pattern').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.strat.pattern=b.dataset.v;syncStratUI();markStale();});
  const ids={s_stepover:'stepover',s_step:'step',s_allow:'allow',s_lead:'lead',s_tilt:'tilt',s_maxtilt:'maxTilt',s_clear:'clear',s_rsd:'rsd',s_rso:'rso',s_rallow:'rallow',s_safe:'safe'};
  const mins={stepover:0.05,step:0.05,rsd:0.1,rso:0.1,safe:1,maxTilt:0,clear:0};
  for(const [id,k] of Object.entries(ids))$('#'+id).addEventListener('change',e=>{let v=parseFloat(e.target.value);if(!Number.isFinite(v)){e.target.value=S.strat[k];return;}if(k in mins)v=Math.max(mins[k],v);S.strat[k]=v;e.target.value=v;markStale();updateFeedsUI();});
  [['s_avoid','avoid'],['s_smooth','smooth'],['s_skip','skip'],['s_rough','rough']].forEach(([id,k])=>$('#'+id).addEventListener('change',e=>{S.strat[k]=e.target.checked;markStale();}));
  syncStratUI();
}
/* post */
const OUT_DESC={gcode:'Programa listo para tu controlador con la trayectoria calculada.',cps:'Posprocesador para Autodesk Fusion con tu cinemática. Cópialo a la biblioteca de posts de Fusion.',pp:'Posprocesador para Vectric Aspire / VCarve (3 ejes). Guárdalo en la carpeta PostP de Vectric.',json:'Definición completa de máquina, herramienta y post para el motor Hetna en el servidor.'};
/* El programa se arma en el servidor (/api/cam/post), que revisa el plan antes de entregarlo.
   Aquí solo se guarda la vista previa: el arranque del programa y cuántas líneas tiene. */
function genJSON(){
  const m=S.machine,c=S.post,tl=tool(),fd=feedsCalc();
  return JSON.stringify({generator:'Hetna CAM Lab',version:1,date:new Date().toISOString(),
    controller:{id:c.ctrl,dialect:dialOf(c.ctrl),name:CTRL[c.ctrl].name,tcp:useTCP(),inverseTime:c.inv,decimals:c.dec,lineNumbers:c.lines,coolant:refrigerante(),program:c.prog},
    machine:{kinematics:m.kin,rotaryAlongY:m.kin==='xyza'&&!!m.rotY,axes:['X','Y','Z',...(m.kin==='xyza'&&m.rotY?[m.rotLetter==='B'?'B':'A']:KIN_AXES[m.kin])],travel:m.lim,rotary:KIN_AXES[m.kin].map((a,q)=>({axis:a,range:m.rot[q],continuous:m.rot[q][1]-m.rot[q][0]>=720,inverted:m.inv[q]})),
      pivotToSpindleNose:m.pivot,rotationCenter:m.rc,maxRPM:m.maxRPM,maxFeed:m.maxFeed,rapid:m.rapid},
    tool:{number:tl.num,name:tl.name,type:tl.type,diameter:tl.D,cornerRadius:tl.r,flutes:tl.flutes,fluteLength:tl.fluteLen,stickout:tl.stickout,shankDiameter:tl.shankD,holder:{diameter:tl.holderD,length:tl.holderLen}},
    cutting:{material:MATERIALS[S.feeds.mat].name,vc:S.feeds.vc,fz:S.feeds.fz,rpm:fd.rpm,feed:fd.feed,plunge:fd.plunge},
    strategy:S.strat},null,2);
}
const outKind=()=>S.post.out==='cps'||S.post.out==='pp'?S.post.out:'gcode';
const outExt=()=>S.post.out==='cps'?'cps':S.post.out==='pp'?'pp':S.post.out==='json'?'json':extOf(S.post.ctrl);
/* Un archivo por fresa. `parteG` es la fresa elegida en «Archivo» (0 = todo el trabajo en un solo programa).
   Las partes van en el orden en que la trayectoria usa cada fresa: 01 desbaste, 02 acabado, 03 repaso… */
let parteG=0;
function partesDelTrabajo(){
  if(!S.moves||S.stale)return[];const vistos=[];for(const q of S.moves)if(q.tid!==undefined&&!vistos.includes(q.tid))vistos.push(q.tid);
  if(vistos.length<2)return[];const st=S.strat;
  return vistos.map((tid,i)=>{const t=toolById(tid);const rol=st.rough&&st.roughTool===tid?'Desbaste':st.detail&&st.detailTool===tid?'Repaso':tid===S.toolId?'Acabado':'Fresa';
    return{tid,n:String(i+1).padStart(2,'0'),rol,nombre:`${String(i+1).padStart(2,'0')} · ${rol} · T${+t.num||0} ${t.name}`};});
}
function syncPartes(){
  const sel=$('#g_parte'),w=$('#w_parte');if(!sel||!w)return;const ps=S.post.out==='gcode'?partesDelTrabajo():[];
  if(parteG&&!ps.some(p=>p.tid===parteG))parteG=0;
  w.hidden=!ps.length;if(!ps.length)return;
  sel.innerHTML='<option value="0">Todo el trabajo en un solo archivo (con pausa para cambiar de fresa)</option>'+ps.map(p=>`<option value="${p.tid}">${esc(p.nombre)}</option>`).join('');
  sel.value=String(parteG);
}
async function packJob(clase,descargar){
  const m=S.machine,rot=KIN_AXES[m.kin].length,mv=clase==='gcode'?S.moves:[],n=mv.length;
  // fresas que usa el trabajo: la del acabado primero; cada movimiento lleva el índice de la suya
  const tls=[tool()],ix=new Map([[tool().id,0]]);
  for(const q of mv)if(q.tid!==undefined&&!ix.has(q.tid)&&tls.length<8){ix.set(q.tid,tls.length);tls.push(toolById(q.tid));}
  const soloFresa=clase==='gcode'&&parteG&&ix.has(parteG)?ix.get(parteG):undefined;
  const head=new TextEncoder().encode(JSON.stringify({clase,descargar,n,rot,soloFresa,estado:{machine:{...m,rotVel:giroDelPrograma()},tool:tool(),tools:tls,feeds:S.feeds,strat:{kind:S.strat.kind,stepover:S.strat.stepover,lead:S.strat.lead,costado:S.strat.costado},post:S.post,stock:S.stock,zero:S.zero,partName:S.partName}}));
  const P=new Float32Array(n*3),A=new Float64Array(n*rot),T=new Uint8Array(n);
  for(let i=0;i<n;i++){const q=mv[i];P[i*3]=q.p[0];P[i*3+1]=q.p[1];P[i*3+2]=q.p[2];for(let k=0;k<rot;k++)A[i*rot+k]=q.ang[k];T[i]=(q.t==='R'?0:q.t==='P'?1:2)|(q.kfail?4:0)|((ix.get(q.tid)||0)<<3);}
  const raw=new Blob([new Uint32Array([head.length]),head,P,A,T]);
  return new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob();
}
async function askPost(clase,descargar){
  const r=await fetch('/api/cam/post',{method:'POST',headers:{'Content-Type':'application/octet-stream','X-Hetna-Pais':PAIS_LAB},body:await packJob(clase,descargar)});
  const d=await r.json().catch(()=>({}));
  if(!r.ok&&!d.candado&&!d.mensaje)d.mensaje=r.status===413?'El trabajo es demasiado grande para posprocesarlo. Sube el paso lateral o simplifica la pieza.':'No se pudo armar el programa (error '+r.status+').';
  return d;
}
/* Mapa movimiento → línea del archivo (llega comprimido en pares [salto, cuántos]). Con él la simulación dice en qué
   línea va y «Ir a la línea» lleva la fresa al punto donde la máquina se detuvo. */
function unpackLineMap(mapa,n){
  if(!Array.isArray(mapa)||!n)return null;const out=new Int32Array(n);let i=0,l=-1;
  for(let q=0;q+1<mapa.length;q+=2){const d=mapa[q]|0;for(let c=mapa[q+1]|0;c>0&&i<n;c--){l+=d;out[i++]=l;}}
  return i===n?out:null;
}
// línea del archivo (1 = primera) → tiempo de simulación; null si no hay mapa
function timeOfLine(line){
  const lo=S.gcode&&S.gcode.lineOf;if(!lo||!S.moves||lo.length!==S.moves.length)return null;
  const want=Math.max(0,Math.min(S.gcode.total,line|0)-1);let a=0,b=lo.length-1;
  while(a<b){const m=(a+b)>>1;if(lo[m]<want)a=m+1;else b=m;} // primer movimiento que termina en esa línea o después
  return S.moves[a].cum;
}
function gotoLine(line){const t=timeOfLine(line);if(t===null)return false;setPlaying(false);if(t<SIM.t-1e-9)resetStockCut();SIM.t=t;stockSolid(true);return true;} // igual que mover la barra: hacia atrás se rehace el material
let previewSeq=0,previewTimer=0;
function askPreview(){
  clearTimeout(previewTimer);const clase=outKind();if(S.post.out==='json'||(clase==='gcode'&&(!S.moves||S.stale)))return;
  const seq=++previewSeq;
  previewTimer=setTimeout(async()=>{
    let d;try{d=await askPost(clase,false);}catch(e){d={mensaje:'No se pudo conectar para armar el programa. Revisa tu conexión.'};}
    if(seq!==previewSeq)return;
    const o=d.ok?{vista:d.vista,total:d.total,kb:d.kb,lineOf:unpackLineMap(d.mapa,S.moves?S.moves.length:0)}:{error:d.mensaje||'No se pudo armar el programa.',vista:'',total:0,kb:0};
    if(clase==='gcode')S.gcode=o;else S.outs[clase]=o;
    refreshOutputs();if(clase==='gcode'&&S.moves&&!S.stale)renderReport();
  },350);
}
function refreshOutputs(){
  syncPartes();
  const ta=$('#outText'),k=S.post.out;$('#outDesc').textContent=OUT_DESC[k];$$('#outTabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===k));
  if(k==='json'){const t=genJSON();ta.value=t;$('#outSize').textContent=`${(t.length/1024).toFixed(1)} KB`;return;}
  const o=k==='gcode'?S.gcode:(S.outs||{})[k];
  if(k==='gcode'&&(!S.moves||S.stale)){ta.value='(Calcula una trayectoria para generar el G-code)';$('#outSize').textContent='';return;}
  if(!o){ta.value='Armando el programa…';$('#outSize').textContent='';return;}
  if(o.error){ta.value=o.error;$('#outSize').textContent='';return;}
  const rest=o.total-o.vista.split('\n').length;
  ta.value=o.vista+(rest>0?`\n… y ${rest.toLocaleString('es-MX')} líneas más. El programa completo se entrega al descargar.`:'');
  $('#outSize').textContent=`${o.kb.toLocaleString('es-MX')} KB · ${o.total.toLocaleString('es-MX')} líneas`;
}
/* Descargar o copiar: el servidor entrega el programa completo si el plan lo incluye. */
const PLANES_URL=PAIS_LAB+'/servicios/cotizador-cnc#planes';
// Al entrar, de regreso a esta misma página (antes mandaba a /mx/cam/lab)
function paginaActual(){try{const l=window.top.location;return l.pathname+l.search;}catch(e){return location.pathname;}}
function showGate(d){
  const el=$('#o_gate');if(!d){el.hidden=true;el.innerHTML='';return;}
  el.hidden=false;el.textContent=d.mensaje||'No se pudo entregar el programa.';
  // qué plan lo abre, cuánto cuesta y qué trae (lo manda el servidor con el precio de la página de planes)
  const of=(d.codigo==='plan'||d.codigo==='cupo')?d.oferta:null;
  if(of&&of.nombre){const b=document.createElement('div');b.style.cssText='margin:8px 0;padding:8px 10px;border:1px solid var(--accent);border-radius:8px';const t=document.createElement('b');t.textContent=`Plan ${of.nombre} · ${of.precio} ${of.nota||''}`;const p=document.createElement('div');p.style.cssText='font-size:12.5px;margin-top:4px';p.textContent=(of.anual?of.anual+'. ':'')+(of.incluye||'');b.appendChild(t);b.appendChild(p);el.appendChild(b);}
  const link=d.codigo==='sesion'?[PAIS_LAB+'/login?volver='+encodeURIComponent(paginaActual()),'Entrar o crear mi cuenta gratis']:(d.codigo==='plan'||d.codigo==='cupo')?[PLANES_URL,of&&of.nombre?'Ver el plan '+of.nombre:'Ver los planes']:null;
  if(link){const a=document.createElement('a');a.href=link[0];a.target='_top';a.className='btn sm primary';a.style.marginLeft='8px';a.textContent=link[1];el.appendChild(a);}
}
async function refreshCupo(){
  const el=$('#o_cupo');let d;try{d=await(await fetch('/api/cam/cupo',{cache:'no-store'})).json();}catch(e){el.textContent='';return;}
  const st=d&&d.estado;if(!st){el.textContent='';return;}
  const multi=KIN_AXES[S.machine.kin].length>0,c=st.basico;
  if(multi&&!st.multieje)el.textContent=`Calcular y simular es libre. Los programas de 4 y 5 ejes se descargan con el plan Industrial${d.sesion?` (tu plan es ${st.plan_nombre})`:''}.`;
  else if(!d.sesion)el.textContent=`Calcular y simular es libre. Necesitas una cuenta gratis para descargar o copiar el programa: ${c.limite} programas gratis al mes en 2D y 3D.`;
  else if(multi||c.restantes===null)el.textContent=`Plan ${st.plan_nombre}: descargas sin límite.`;
  else el.textContent=`Plan ${st.plan_nombre}: te quedan ${c.restantes} de ${c.limite} programas este mes.`;
}
async function deliverOutput(copy){
  const k=S.post.out,pz=(S.partName||'hetna').replace(/\.[^.]+$/,''),pt=k==='gcode'&&parteG?partesDelTrabajo().find(p=>p.tid===parteG):null;
  const name=(pt?`${pt.n}_${pt.rol}_`:'')+pz+'.'+outExt(),q=comoEsta();showGate(null);let text;
  if(k==='json')text=genJSON();
  else{
    if(k==='gcode'&&(!S.moves||S.stale)){toast('Calcula la trayectoria primero');return;}
    if(S.busy)return;$$('#btnCopy,#btnDl').forEach(b=>b.disabled=true);
    let d;try{d=await askPost(outKind(),true);}catch(e){d={mensaje:'No se pudo conectar. Revisa tu conexión e intenta de nuevo.'};}
    $$('#btnCopy,#btnDl').forEach(b=>b.disabled=false);refreshCupo();
    // Ronda 9 (Sam): «Copiar» sin cuenta no avisaba nada; ahora sale un aviso y se enseña el candado
    if(!d.ok||!d.texto){showGate(d);toast(d.codigo==='sesion'?'Entra a tu cuenta gratis para copiar o descargar':(d.mensaje||'No se pudo entregar el programa.'));try{$('#o_gate').scrollIntoView({block:'nearest',behavior:'smooth'});}catch(e){}return;}
    text=d.texto;
  }
  if(copy){try{await navigator.clipboard.writeText(text);toast('Copiado al portapapeles');}catch(err){toast('Tu navegador no dejó copiar: usa Descargar');}return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500);borradorGuarda();trabajoASalvo(q);
  if(k==='gcode')askVerify();
}
function syncPostUI(){
  const c=S.post,m=S.machine,ctrl=CTRL[c.ctrl];$('#p_cool').value=c.cool;$('#p_dec').value=c.dec;$('#p_dwell').value=c.dwell===undefined?3:c.dwell;$('#p_dwellWrap').hidden=!ctrl.dwell;$('#p_prog').value=c.prog;$('#p_lines').checked=c.lines;$('#p_inv').checked=c.inv;
  const axes=KIN_AXES[m.kin];let note='';
  if(!axes.length)note='Trabajo de 3 ejes: salida XYZ estándar.';
  else if(useTCP())note=`${ctrl.name} con TCP: el programa lleva coordenadas de pieza y el control compensa la rotación (${{fanuc:'G43.4',haas:'G234',siemens:'TRAORI',heidenhain:'M128',linuxcnc:'cinemática TCP de LinuxCNC, p. ej. xyzac-trt-kins'}[dialOf(c.ctrl)]||'TCP'}).`;
  else note=`${ctrl.name} sin TCP: el post calcula las coordenadas de máquina con ${isHeadKin(m.kin)?'la longitud de pivote':'el centro de giro'}. El G-code vale solo para esta herramienta y voladizo.`;
  if(axes.length>ctrl.maxAxes-3)note+=' Este controlador no maneja ese número de ejes en su versión estándar.';
  if(ctrl.note)note+=' '+ctrl.note;
  if(ctrl.base)note+=' Perfil inicial para este control: córrelo en vacío y dinos cómo te fue con "Probé este programa".';
  $('#postNote').textContent=note;$('#postNote').className='note'+(axes.length>ctrl.maxAxes-3?' warn':'');
}
function initPostUI(){
  syncPostUI();
  $('#p_cool').addEventListener('change',e=>{S.post.cool=e.target.value;refreshPostIfAny();refreshOutputs();});
  $('#p_dwell').addEventListener('change',e=>{const v=parseFloat(e.target.value);S.post.dwell=clamp(Number.isFinite(v)?v:3,0,30);e.target.value=S.post.dwell;refreshPostIfAny();refreshOutputs();});
  $('#p_dec').addEventListener('change',e=>{S.post.dec=clamp(parseInt(e.target.value)||3,1,5);e.target.value=S.post.dec;refreshPostIfAny();refreshOutputs();});
  $('#p_prog').addEventListener('change',e=>{S.post.prog=parseInt(e.target.value)||1000;refreshPostIfAny();refreshOutputs();});
  $('#p_lines').addEventListener('change',e=>{S.post.lines=e.target.checked;refreshPostIfAny();refreshOutputs();});
  $('#p_inv').addEventListener('change',e=>{S.post.inv=e.target.checked;refreshPostIfAny();refreshOutputs();});
  $('#outTabs').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.post.out=b.dataset.v;showGate(null);refreshOutputs();askPreview();});
  $('#btnCopy').addEventListener('click',()=>deliverOutput(true));$('#btnDl').addEventListener('click',()=>deliverOutput(false));
  refreshCupo();
}
/* pestañas y vista */
function showTab(k){
  // en escritorio hay dos paneles con sus pestañas (Trabajo y Trayectorias): cambiar una no mueve la del otro lado
  const pest=$$('.steps button').find(b=>b.dataset.tab===k);if(!pest)return;const lado=pest.closest('.side,.tray'),botones=[...lado.querySelectorAll('.steps button')];
  const antes=(botones.find(b=>b.classList.contains('on'))||{dataset:{}}).dataset.tab;
  botones.forEach(b=>{const on=b===pest;b.classList.toggle('on',on);b.setAttribute('aria-selected',on?'true':'false');});lado.querySelectorAll('.pane').forEach(p=>p.hidden=p.dataset.pane!==k);
  // al cambiar de paso el panel empieza arriba: se quedaba a media página del paso anterior y no se veía por dónde empezar
  if(antes!==k){const P=lado.querySelector('.panes');if(P)P.scrollTop=0;}
  if(k==='post'){refreshOutputs();askPreview();refreshCupo();refreshProven();}}
function initChrome(){
  $$('.steps button').forEach(b=>b.addEventListener('click',()=>showTab(b.dataset.tab)));
  $('#btnGoPost').addEventListener('click',()=>{showTab('post');S.post.out='gcode';refreshOutputs();askPreview();
    // En celular el panel queda abajo del visor 3D: sin esto el botón "no hacía nada" (prueba con 20 celulares, dic 2026)
    // Ronda 4: llevaba al formulario de servicio de pago; ahora va directo al código
    {const c=document.querySelector('#outText');const p=(c&&c.closest('.codebox'))||document.querySelector('.pane[data-pane="post"]');if(p)requestAnimationFrame(()=>p.scrollIntoView({behavior:'smooth',block:'center'}));}});
  $('#btnCompute').addEventListener('click',compute);$('#btnCompute2').addEventListener('click',compute);
  // ?ver=comparar abre el laboratorio con el mapa de colores encendido (sirve para mandar la liga a soporte)
  if(QS.get('ver')==='comparar'){VIS.compare=true;VIS.path=false;$$('#viewToggles button').forEach(b=>b.classList.toggle('on',!!VIS[b.dataset.v]));}
  $('#viewToggles').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=b.dataset.v;VIS[k]=!VIS[k];b.classList.toggle('on',VIS[k]);applyVisibility();});
  $$('[data-cam]').forEach(b=>b.addEventListener('click',()=>fitView(b.dataset.cam)));
  $('#simPlay').addEventListener('click',()=>{if(!S.moves)return;if(SIM.t>=simTotal())SIM.t=0,resetStockCut();setPlaying(!SIM.playing);});
  $('#simReset').addEventListener('click',()=>{setPlaying(false);SIM.t=0;resetStockCut();});
  {const b=$('#simCalc');if(b)b.addEventListener('click',()=>compute());} // barra de simulación sin trayectoria
  // «Cancelar» en el letrero de cálculo: la estrategia se corta en su siguiente pausa (décimas de segundo)
  $('#busyCancel').addEventListener('click',cancelaCalculo);
  $('#simEnd').addEventListener('click',async()=>{if(!S.moves||SIM.alFinal)return;setPlaying(false);stockSolid(true);SIM.t=simTotal();setBusy('Simulando remoción de material…',0);const pose=poseAt(SIM.t);let guard=0;
    SIM.alFinal=true; // mientras llega al final la pantalla se redibuja unas cuantas veces por segundo: el tiempo se va en cortar, no en dibujar
    try{while(!advanceCut(pose.i,pose.f,240)&&guard++<20000){setBusy('Simulando remoción de material…',SIM.cutIdx/S.moves.length);await tick();}}finally{SIM.alFinal=false;setBusy(null);}});
  // calidad del material simulado: se guarda en este navegador
  {const sq=$('#simCal');if(sq){sq.value=SIMQ.q;sq.addEventListener('change',()=>{simCalidad(sq.value);sq.blur();});}}
  // «Ir a la línea»: el número que marca el control o el editor de texto cuando el programa se detiene
  const gl=$('#simLine');const irLinea=()=>{const v=parseInt(String(gl.value).replace(/[^0-9]/g,''),10);if(!v)return;gl.classList.toggle('bad',!gotoLine(v));};
  gl.addEventListener('change',irLinea);gl.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();irLinea();gl.blur();}});
  // clic en una línea de la vista previa: la simulación salta a ese punto
  $('#outText').addEventListener('click',e=>{if(S.post.out!=='gcode'||!S.gcode||!S.gcode.vista)return;const ta=e.target;if(ta.selectionStart!==ta.selectionEnd)return;
    const ln=ta.value.slice(0,ta.selectionStart).split('\n').length;if(ln<=S.gcode.vista.split('\n').length&&gotoLine(ln))gl.value=ln;});
  const sc=$('#simScrub');sc.addEventListener('pointerdown',()=>SIM.scrubbing=true);sc.addEventListener('pointerup',()=>SIM.scrubbing=false);
  sc.addEventListener('input',()=>{if(!S.moves)return;const t=sc.value/1000*simTotal();if(t<SIM.t-1e-9){resetStockCut();}SIM.t=t;stockSolid(true);});
  $('#simSpeed').addEventListener('change',e=>SIM.mult=+e.target.value);
  // archivos
  const fi=$('#fileIn'),drop=$('#drop');fi.addEventListener('change',()=>{if(fi.files[0])loadFile(fi.files[0]);fi.value='';});
  drop.addEventListener('dragover',()=>drop.classList.add('over'));['dragleave','drop'].forEach(t=>drop.addEventListener(t,()=>drop.classList.remove('over'))); // el archivo lo recibe initMontar, en toda la pantalla
  $('#samples').addEventListener('click',e=>{const b=e.target.closest('[data-sample]');if(b)loadSample(b.dataset.sample);});
  $$('[data-rot]').forEach(b=>b.addEventListener('click',()=>montarCambio(()=>{if(b.dataset.rot==='reset'){S.rotSeq=[];S.scale=1;S.scl=[1,1,1];}else ponGiro(b.dataset.rot);})));
  $('#p_units').addEventListener('change',e=>{const v=+e.target.value;montarCambio(()=>{S.units=v;});});
  $('#p_scale').addEventListener('change',e=>{const v=Math.max(0.001,+e.target.value||1);montarCambio(()=>{S.scale=v;});});
}
async function reprep(){if(S.busy)return;S.busy=true;try{await preparePart();S.partDirty=false;S.moves=null;S.gcode=null;buildPathObjects();markStale();$('#kpis').innerHTML='';$('#droTable').innerHTML=''; // las coordenadas de la trayectoria anterior ya no valen
renderIssues([{sev:'info',title:'Pieza actualizada',cause:'Pulsa Calcular trayectoria para generar el programa.',fix:''}]);}finally{setBusy(null);S.busy=false;}}

/* ---------------- Carga de archivos ---------------- */
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('No se pudo cargar '+src));document.head.appendChild(s);});}
async function convertOnServer(file){
  const fd=new FormData();fd.append('file',file,file.name);
  const r=await fetch(HETNA.backend+'/store/cam/convert',{method:'POST',headers:{'x-publishable-api-key':HETNA.key},body:fd});
  const b=await r.json().catch(()=>({}));if(!r.ok)throw new Error(b.message||('Error '+r.status+' al convertir'));
  const bin=atob(b.positions);const u8=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u8[i]=bin.charCodeAt(i);
  return new Float32Array(u8.buffer);
}
async function parseSTEP(buf,ext='step'){
  const base='https://cdn.jsdelivr.net/npm/occt-import-js@0.0.23/dist/';
  if(!window.occtimportjs)await loadScript(base+'occt-import-js.js');
  const occt=await Promise.race([occtimportjs({locateFile:f=>base+f}),new Promise((_,r)=>setTimeout(()=>r(new Error('tiempo agotado')),25000))]);
  const res=(ext==='iges'||ext==='igs')?occt.ReadIgesFile(new Uint8Array(buf),null):occt.ReadStepFile(new Uint8Array(buf),null);if(!res||!res.success||!res.meshes?.length)throw new Error('El STEP no contiene sólidos legibles');
  const out=[];for(const mesh of res.meshes){const p=mesh.attributes.position.array,ix=mesh.index.array;for(let i=0;i<ix.length;i++){out.push(p[ix[i]*3],p[ix[i]*3+1],p[ix[i]*3+2]);}}
  return new Float32Array(out);
}
/* Aviso de «no se pudo abrir»: sale donde está el usuario (junto a «Sube tu modelo 3D» y en un aviso emergente con el
   motivo), y arriba de Verificación SIN borrar los avisos del trabajo que sigue en pantalla. Antes sólo decía «No se pudo
   abrir el archivo» 2 segundos; el motivo quedaba en Verificación, que en celular está 2,700 px más abajo. */
function avisoArchivo(nombre,causa){
  const d=$('#dropErr');$$('#issues li.archivo').forEach(x=>x.remove());
  if(!nombre){if(d){d.hidden=true;d.textContent='';}return;}
  if(d){d.textContent=`No se pudo abrir «${nombre}». ${causa}`;d.hidden=false;}
  const li=document.createElement('li'),b=document.createElement('b'),p=document.createElement('p');li.className='err archivo';b.textContent=`No se pudo abrir «${nombre}»`;p.textContent=causa;li.append(b,p);$('#issues').prepend(li);
  toast(`No se pudo abrir «${nombre}». ${causa}`);
}
/* Un error del navegador («Invalid array length») no le dice nada a quien está frente a la máquina */
function causaDeArchivo(e){
  if(e&&e.name==='Error'&&e.message)return e.message; // los motivos que escribe el propio programa
  if(e&&/^(NotFoundError|NotReadableError|SecurityError|AbortError)$/.test(e.name))return 'El navegador no pudo leer el archivo: quizá se movió, se borró o está abierto en otro programa. Vuelve a elegirlo.';
  return 'El archivo se leyó, pero el programa no pudo prepararlo: puede ser demasiado grande o traer la malla dañada. Simplifícalo o expórtalo de nuevo desde tu programa de diseño.';}
async function loadFile(file,pre){
  if(S.busy)return;const ext=file.name.split('.').pop().toLowerCase();
  avisoArchivo(null);
  setBusy(`Leyendo ${file.name}…`,0.02);
  let antes=null; // la pieza que estaba, por si la nueva falla ya a medio camino
  try{
    let pos;
    if(ext==='stl'){const buf=await file.arrayBuffer();let g;try{g=new THREE.STLLoader().parse(buf);}catch(e){throw new Error('El STL está dañado o incompleto. Expórtalo de nuevo desde tu programa de diseño.');}pos=new Float32Array((g.index?g.toNonIndexed():g).attributes.position.array);}
    else if(ext==='obj'){const txt=await file.text();const grp=new THREE.OBJLoader().parse(txt);grp.updateMatrixWorld(true);const parts=[];let n=0;grp.traverse(o=>{if(o.isMesh){const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);const a=g.attributes.position.array;parts.push(a);n+=a.length;}});pos=new Float32Array(n);let off=0;for(const a of parts){pos.set(a,off);off+=a.length;}}
    else if(['step','stp','iges','igs'].includes(ext)){setBusy('Convirtiendo '+ext.toUpperCase()+' a malla (OpenCascade)…',0.05);
      try{pos=await parseSTEP(await file.arrayBuffer(),ext);}
      catch(e){
        if(!HETNA_ON)throw new Error('No se pudo convertir el archivo en este navegador ('+e.message+'). Exporta la pieza como STL.');
        setBusy('Convirtiendo en el servidor…',0.1);pos=await convertOnServer(file);}
    }
    else if(['dxf','svg','dwg','ai','pdf'].includes(ext))throw new Error('Ese archivo es un dibujo plano, no una pieza 3D. Ábrelo en «Diseñar» y de ahí mándalo a maquinar.');
    else throw new Error('Formato no soportado. Usa STL, OBJ o STEP.');
    if(!pos||pos.length<9)throw new Error('El archivo no contiene triángulos.');
    // antes de aceptarla: ¿es una pieza que se puede maquinar? (un punto, una figura sin espesor o coordenadas dañadas pasaban como «pieza lista»)
    {const e0=pre&&Number(pre.escala),mal=revisaMalla(pos,pre&&(pre.giros||pre.escala)?(Number.isFinite(e0)&&e0>=0.001&&e0<=1000?e0:1):0);if(mal)throw new Error(mal);}
    antes={rawPos:S.rawPos,rawFile:S.rawFile,sampleKey:S.sampleKey,partName:S.partName,rotSeq:S.rotSeq,scale:S.scale,scl:S.scl,units:S.units,nombre:$('#jobName').textContent,pScale:$('#p_scale').value,pUnits:$('#p_units').value};
    if(typeof pruebaSale==='function')pruebaSale(); // la pieza anterior era la de prueba: sus ajustes no son para ésta
    S.rawPos=pos;S.rawFile=file;S.sampleKey=null;S.partName=file.name;S.rotSeq=[];S.scale=1;S.scl=[1,1,1];$('#p_scale').value=1;$('#jobName').textContent=file.name;
    // orientación y tamaño elegidos al importar desde «Nuevo trabajo»: el modelo ya viene en mm
    const preOk=pre&&(pre.giros||pre.escala);if(preOk){S.rotSeq=Array.isArray(pre.giros)?pre.giros.filter(r=>r==='x'||r==='y'||r==='z').slice(0,12):[];const e=Number(pre.escala);if(Number.isFinite(e)&&e>=0.001&&e<=1000){S.scale=e;$('#p_scale').value=+e.toFixed(4);}}
    const sz=[0,1,2].map(c=>{let a=Infinity,b=-Infinity;for(let i=c;i<pos.length;i+=3){if(pos[i]<a)a=pos[i];if(pos[i]>b)b=pos[i];}return b-a;});
    if(preOk){S.units=1;$('#p_units').value='1';}else if(Math.max(...sz)<12){S.units=25.4;$('#p_units').value='25.4';toast('La pieza es muy pequeña: se interpretó en pulgadas');}else{S.units=1;$('#p_units').value='1';}
    S.busy=true;await preparePart();S.busy=false;S.partDirty=false;S.moves=null;S.gcode=null;buildPathObjects();
    antes=null; // ya quedó la pieza nueva
    setBusy(null);montarNueva();trabajoASalvo(); // recién abierta no hay nada que perder: el archivo lo tiene el usuario
    // si la orientación ya se eligió en «Nuevo trabajo» se calcula de una vez; si no, primero se revisa cómo quedó montada
    if(pre){await compute();return;}
    markStale();$('#kpis').innerHTML='';$('#droTable').innerHTML='';renderIssues([{sev:'info',title:'Pieza lista para montar',cause:'Revisa cómo quedó apoyada y su medida en la barra de abajo. Después pulsa Calcular trayectoria.',fix:''}]);
    montarAbrio();
  }catch(e){console.error(e);setBusy(null);S.busy=false;
    if(antes){/* Falló después de empezar a cambiar la pieza: se regresa la anterior. Sin esto quedaba el nombre del archivo
        nuevo con la trayectoria «lista» de la pieza anterior, y se podía descargar el programa equivocado. Se pide
        calcular de nuevo: es lo único seguro después de un intento a medias. */
      Object.assign(S,{rawPos:antes.rawPos,rawFile:antes.rawFile,sampleKey:antes.sampleKey,partName:antes.partName,rotSeq:antes.rotSeq,scale:antes.scale,scl:antes.scl,units:antes.units});
      $('#jobName').textContent=antes.nombre;$('#p_scale').value=antes.pScale;$('#p_units').value=antes.pUnits;
      S.moves=null;S.gcode=null;S.outs={};
      try{S.busy=true;await preparePart();S.partDirty=false;buildPathObjects();}catch(e2){console.error(e2);}finally{setBusy(null);S.busy=false;}
      markStale();$('#kpis').innerHTML='';$('#droTable').innerHTML='';
      renderIssues([{sev:'info',title:'Se quedó tu pieza anterior',cause:'El archivo nuevo no se pudo preparar. Pulsa Calcular trayectoria para seguir con la pieza que ya tenías.',fix:''}]);}
    avisoArchivo(file.name,causaDeArchivo(e));}
}
async function loadSample(k){
  if(S.busy)return;if(typeof pruebaSale==='function')pruebaSale();const sm=SAMPLES[k];S.strat.sector={on:false,a0:-60,a1:60};S.strat.costado=COSTADO_DEF();S.rawPos=sm.fn();S.rawFile=null;S.sampleKey=k;S.partName=sm.name;S.rotSeq=[];S.units=1;S.scale=1;S.scl=[1,1,1];S.stk=STK_DEF();S.sup=SUP_DEF();Object.assign(S.strat,{pat3:'par',ang:0,cutdir:'zig',rpat:'same',rrot:'spiral',roughTool:0});S.strat.area.on=false;$('#p_units').value='1';$('#p_scale').value=1;$('#jobName').textContent=sm.name;
  $('#stk_margin').value=sm.margin??3;
  S.feeds.auto=true;applyPreset(sm.preset);S.toolId=sm.tool;Object.assign(S.strat,sm.strat);renderToolList();syncToolForm();syncStratUI();buildToolMesh();
  $$('#samples .chip').forEach(c=>c.classList.toggle('on',c.dataset.sample===k));
  S.M=null;montarNueva();montarModo(false);await compute();montarPinta();
}

/* ---------------- Pedido a la tienda ---------------- */
const ORDER={service:'cam',busy:false};
function stlFromPositions(pos){
  const n=pos.length/9|0;const buf=new ArrayBuffer(84+50*n);const dv=new DataView(buf);
  dv.setUint32(80,n,true);let o=84;
  for(let t=0;t<n;t++){o+=12;for(let k=0;k<9;k++){dv.setFloat32(o,pos[t*9+k],true);o+=4;}o+=2;}
  return buf;
}
function orderStatus(text,tone){const el=$('#o_status');if(!text){el.hidden=true;return;}el.hidden=false;el.className='note'+(tone==='warn'?' warn':'');el.textContent=text;}
async function sendOrder(){
  if(ORDER.busy||!S.rawPos)return;
  const service=ORDER.service;
  if(service==='cam'&&(!S.moves||S.stale)){orderStatus('Calcula la trayectoria con los parámetros actuales antes de pedir el programa.','warn');return;}
  const email=$('#o_email').value.trim();
  if(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){orderStatus('Revisa el correo: parece incompleto.','warn');return;}
  ORDER.busy=true;$('#btnOrderSend').disabled=true;orderStatus('Enviando tu pieza…');
  try{
    const base=(S.partName||'pieza').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/\.[^.]+$/,'').replace(/[^\w\-]+/g,'_').slice(0,60)||'pieza';
    const modelBlob=S.rawFile||new Blob([stlFromPositions(S.rawPos)],{type:'model/stl'});
    const modelName=S.rawFile?S.rawFile.name:base+'.stl';
    const fd=new FormData();fd.append('model',modelBlob,modelName);
    const res=S.job?.res,s5=res?.stats5;
    const coll=s5?s5.coll:(res?res.choques:0);
    const stats={minutes:+(S.jobStats?.total||0).toFixed(2),points:S.moves?S.moves.filter(m=>m.t==='F').length:0,triangles:S.M?.nT||0,
      collisions:coll|0,adjusted:(s5?s5.adjusted:0)|0,cut_length_m:+((S.jobStats?.lenCut||0)/1000).toFixed(3),gcode_lines:S.gcode?.total||0};
    const payload={service,review:$('#o_review').checked,email:email||null,notes:$('#o_notes').value.trim()||null,model_name:modelName,
      controller:S.post.ctrl,kinematics:S.machine.kin,strategy_kind:S.strat.kind,config:JSON.parse(genJSON()),stats};
    fd.append('payload',JSON.stringify(payload));
    const r=await fetch(HETNA.backend+'/store/cam/jobs',{method:'POST',headers:{'x-publishable-api-key':HETNA.key},body:fd});
    const body=await r.json().catch(()=>({}));
    if(!r.ok)throw new Error(body.message||('Error '+r.status));
    const job=body.job;
    trabajoASalvo();borradorListo(); // la pieza ya está en el servidor
    if(HETNA.embedded){window.parent.postMessage({type:'hetna-cam:job-created',job_id:job.id,access_token:job.access_token,review:payload.review},location.origin);orderStatus('Pieza recibida. Agregando al carrito…');}
    else{orderStatus('Pieza recibida. Folio '+job.id+'. Guarda este número para dar seguimiento.');ORDER.busy=false;$('#btnOrderSend').disabled=false;}
  }catch(e){orderStatus('No se pudo enviar: '+e.message,'warn');ORDER.busy=false;$('#btnOrderSend').disabled=false;}
}
function initOrderUI(){
  if(!HETNA_ON)return;
  $('#orderBox').hidden=false;$('#btnOrder').hidden=false;
  $('#btnOrder').addEventListener('click',()=>{showTab('post');$('#orderBox').scrollIntoView({behavior:'smooth',block:'start'});});
  $('#o_service').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;ORDER.service=b.dataset.v;$$('#o_service button').forEach(x=>x.classList.toggle('on',x===b));});
  $('#btnOrderSend').addEventListener('click',sendOrder);
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin)return;const d=e.data||{};if(d.type!=='hetna-cam:cart-result')return;
    ORDER.busy=false;$('#btnOrderSend').disabled=false;
    if(d.ok)orderStatus('Listo: el servicio está en tu carrito.');else orderStatus('No se pudo agregar al carrito: '+(d.error||'error desconocido'),'warn');
  });
}

/* «Nuevo trabajo» del Diseñador: el modelo 3D llega con el tipo de trabajo y las medidas del material.
   Plano = 3 ejes con el bloque capturado; giratorio = 4.º eje con la barra (diámetro y largo) capturada. */
function aplicarTrabajo(w){
  if(!w||typeof w!=='object')return;
  const n=(v,max)=>{v=Number(v);return Number.isFinite(v)&&v>0&&v<=max?v:0;};
  if(w.tipo==='giratorio'){
    S.strat.kind='rot4';if(!['xyza','ab_mixed'].includes(S.machine.kin))applyPreset('r4');
    const sd=n(w.diametro,2000);S.stk=Object.assign(STK_DEF(),sd?{mode:'manual',sd,sl:n(w.largo,6000),bar:w.cuadrado?'square':'round'}:{});
    toast(sd?`Trabajo giratorio: barra de ${nf(sd,1)} mm`+(n(w.largo,6000)?` × ${nf(n(w.largo,6000),0)} mm`:''):'Trabajo giratorio (4.º eje)');
  }else if(w.tipo==='plano'){
    S.strat.kind='top3';if(S.machine.kin!=='xyz')applyPreset('r3');
    if(S.strat.dos)S.strat.dos.on=!!w.dosCaras;if(w.dosCaras&&S.strat.dos){S.strat.dos.lado='A';toast('Trabajo de frente y reverso: empieza por la cara A');}
    const sx=n(w.ancho,6000),sy=n(w.alto,6000),sz=n(w.espesor,1000);
    S.stk=Object.assign(STK_DEF(),sx&&sy&&sz?{mode:'manual',sx,sy,sz}:{});
    // el bloque es el del usuario: sin margen superior extra, para que un modelo ajustado al espesor quepa
    if(sx&&sy&&sz)$('#stk_top').value=0;
    if(sx&&sy&&sz)toast(`Placa de ${nf(sx,0)} × ${nf(sy,0)} × ${nf(sz,1)} mm`);
  }else return;
  S.partDirty=true;
  try{syncStratUI();if(typeof syncExtrasUI==='function')syncExtrasUI();}catch(e){console.error(e);}
}

/* ---------------- Pieza que manda otra herramienta del sitio (molduras, tallados…) ---------------- */
function initPiezaExterna(){
  if(window.parent===window)return;
  document.body.classList.add('embed');
  window.addEventListener('message',e=>{
    if(e.origin!==location.origin||e.source!==window.parent)return;const d=e.data||{};
    if(d.type!=='hetna-cam:load-file'||!d.datos||!d.nombre)return;
    const file=new File([d.datos],String(d.nombre).slice(0,120),{type:'application/octet-stream'});
    // espera a que termine de cargar la pieza de muestra
    let intentos=0;const t=setInterval(()=>{if(!S.busy||++intentos>80){clearInterval(t);aplicarTrabajo(d.trabajo);loadFile(file,d.trabajo);}},250);
  });
  window.parent.postMessage({type:'hetna-cam:ready'},location.origin);
}

function initPartes(){const sel=$('#g_parte');if(!sel)return;sel.addEventListener('change',()=>{parteG=+sel.value||0;S.gcode=null;refreshOutputs();askPreview();});}

/* ---------------- Plantilla «Escultura en 4 ejes» ----------------
   Deja listo el flujo de taller de una escultura: desbaste con bola de 12 mm y acabado en espiral con bola de 3 mm,
   con las rpm, avances, bajadas y pasos de la tabla del dueño para cada grupo de madera (husillo de 24,000 rpm).
   d = desbaste 12 mm [rpm, avance, bajada, paso radial mm, paso lateral %]; a = acabado 3 mm [rpm, avance, bajada, paso lateral %]. */
const MADERAS_ESCULTURA={
  mdf:{name:'MDF / aglomerado',mat:'mdf',d:[16000,3800,1200,6,45],a:[18500,3000,1000,10]},
  blanda:{name:'Pino / cedro rojo (madera blanda)',mat:'pino',d:[16500,3200,1000,5,45],a:[19500,2600,900,9]},
  media:{name:'Caoba / nogal (dureza media)',mat:'dura',d:[16000,2600,850,4,40],a:[20000,2200,800,8]},
  dura:{name:'Parota / tzalam / encino (madera dura)',mat:'dura',d:[14500,2000,700,3,35],a:[18000,1800,650,8]},
};
function plantillaEscultura(k){
  const w=MADERAS_ESCULTURA[k];if(!w)return null;
  const poner=(nombre,D,rec)=>{
    let t=S.tools.find(x=>x.name===nombre);
    if(!t){const id=Math.max(0,...S.tools.map(x=>x.id))+1;t={...DEFAULT_TOOLS[0],id,num:id,name:nombre,totalLen:0,notes:'',group:'Escultura'};S.tools.push(t);}
    Object.assign(t,{type:'ball',D,r:D/2,flutes:2,shankD:Math.max(D,6),fluteLen:Math.max(t.fluteLen||0,D*2.5),stickout:Math.max(t.stickout||0,D*4),rpm:rec[0],feed:rec[1],plunge:rec[2]});
    return t;
  };
  const gruesa=poner('Bola 12 mm · desbaste escultura',12,w.d),fina=poner('Bola 3 mm · acabado escultura',3,w.a);
  if(S.machine.kin!=='xyza')applyPreset('r4');
  const antes=frameOf(S.strat.kind);
  Object.assign(S.strat,{kind:'rot4',pattern:'spiral',stepover:+(3*w.a[3]/100).toFixed(2),rough:true,roughTool:gruesa.id,rsd:w.d[3],rso:+(12*w.d[4]/100).toFixed(1),rallow:1.2});
  if(frameOf(S.strat.kind)!==antes)S.partDirty=true;
  S.toolId=fina.id;S.feeds.mat=w.mat;S.feeds.auto=true;
  // Material sobrante en los extremos: la bola de 12 mm sale un radio más allá de la pieza para terminar bien sus caras,
  // y el plato queda a 2 mm del material. Con menos de 12 mm de sobra la bola llegaría al plato o al contrapunto.
  const mg=$('#stk_margin');if(mg&&(+mg.value||0)<12){mg.value=12;S.partDirty=true;}
  return{w,gruesa,fina};
}
/* ---------------- Mis plantillas: los ajustes de la estrategia, para volver a usarlos ---------------- */
const MP_LLAVE='hetna_lab_plantillas_v1',MP_MAX=30;
function mpLeer(){try{const l=JSON.parse(localStorage.getItem(MP_LLAVE)||'[]');return Array.isArray(l)?l.filter(p=>p&&typeof p==='object'&&typeof p.nombre==='string'&&p.strat&&typeof p.strat==='object').slice(0,MP_MAX):[];}catch(e){return[];}}
function mpEscribir(l){try{localStorage.setItem(MP_LLAVE,JSON.stringify(l.slice(0,MP_MAX)));return true;}catch(e){return false;}}
const mpFresa=t=>t?{name:String(t.name||'').slice(0,60),type:t.type,D:t.D}:null;
/* Busca en la lista de fresas de ahora la que se guardó: primero mismo nombre, tipo y diámetro; si no, mismo tipo y diámetro. */
function mpBuscarFresa(f){if(!f)return null;const mismo=t=>t.type===f.type&&Math.abs(t.D-f.D)<=0.011;return S.tools.find(t=>mismo(t)&&t.name===f.name)||S.tools.find(mismo)||null;}
function mpTomar(nombre){return{id:Date.now().toString(36)+Math.random().toString(36).slice(2,6),nombre:String(nombre).trim().slice(0,40),fecha:Date.now(),strat:JSON.parse(JSON.stringify(S.strat)),fresa:mpFresa(tool()),desbaste:mpFresa(S.strat.roughTool?S.tools.find(t=>t.id===S.strat.roughTool):null)};}
/* Aplica una plantilla. Devuelve los avisos (fresas que no se encontraron). */
function mpAplicar(p){const avisos=[];
  if(typeof p.strat.kind==='string'&&/^[\w]{1,12}$/.test(p.strat.kind))S.strat.kind=p.strat.kind;
  projMerge(S.strat,p.strat);
  if(p.strat.area&&typeof p.strat.area==='object')projMerge(S.strat.area,p.strat.area);
  const f=mpBuscarFresa(p.fresa);if(f){if(f.id!==S.toolId)S.feeds.auto=true;S.toolId=f.id;}else if(p.fresa)avisos.push(`no encontré la fresa «${p.fresa.name}» (${nf(p.fresa.D,2)} mm): se queda la que tienes elegida`);
  if(p.desbaste){const r=mpBuscarFresa(p.desbaste);if(r)S.strat.roughTool=r.id;else{S.strat.roughTool=0;avisos.push(`no encontré la fresa de desbaste «${p.desbaste.name}» (${nf(p.desbaste.D,2)} mm): el desbaste usará la misma fresa`);}}else S.strat.roughTool=0;
  S.strat.dos.rt=0; // la fresa de los barrenos de registro se vuelve a elegir sola
  {const d=S.strat.dos,q=dosOf({kind:'top3',dos:Object.assign({},d,{on:true})});for(const k of ['plano','pasa','pa','pg','calle','marco','rd','rp'])d[k]=q[k];d.n=q.n;} // números de dos caras dentro de sus topes
  const necesita=S.strat.kind==='top3'?['xyz']:S.strat.kind==='rot4'?['xyza','ab_mixed']:null;
  if(necesita&&!necesita.includes(S.machine.kin))applyPreset(S.strat.kind==='top3'?'r3':'r4');
  return avisos;}
function mpPintar(){const caja=$('#mp_lista');if(!caja)return;const l=mpLeer();
  caja.innerHTML=l.length?l.map(p=>`<div class="row" data-mp="${esc(p.id)}" style="align-items:center;margin:6px 0"><span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${esc(p.nombre)}</b> <span class="hint" style="display:inline">· ${esc(p.fresa?p.fresa.name:'')}</span></span><button type="button" class="btn" data-mp-ap="${esc(p.id)}">Aplicar</button><button type="button" class="btn" data-mp-del="${esc(p.id)}" aria-label="Borrar la plantilla ${esc(p.nombre)}">Borrar</button></div>`).join(''):'<p class="hint">Todavía no guardas ninguna.</p>';}
function initMisPlantillas(){const caja=$('#mp_lista'),btn=$('#mp_guardar');if(!caja||!btn)return;
  btn.addEventListener('click',()=>{const nombre=$('#mp_nombre').value.trim();if(!nombre){toast('Ponle un nombre a la plantilla');return;}
    const l=mpLeer(),i=l.findIndex(p=>p.nombre.toLowerCase()===nombre.toLowerCase()),nueva=mpTomar(nombre);
    if(i>=0)l[i]=nueva;else{if(l.length>=MP_MAX){toast(`Ya tienes ${MP_MAX} plantillas: borra una para guardar otra`);return;}l.unshift(nueva);}
    if(!mpEscribir(l)){toast('No se pudo guardar: el navegador no deja escribir');return;}
    $('#mp_nombre').value='';mpPintar();toast(i>=0?`Plantilla «${nombre}» actualizada`:`Plantilla «${nombre}» guardada`);});
  caja.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const l=mpLeer();
    if(b.dataset.mpDel){const p=l.find(x=>x.id===b.dataset.mpDel);if(!p)return;mpEscribir(l.filter(x=>x.id!==p.id));mpPintar();toast(`Plantilla «${p.nombre}» borrada`);return;}
    if(b.dataset.mpAp){if(S.busy)return;const p=l.find(x=>x.id===b.dataset.mpAp);if(!p)return;const av=mpAplicar(p);
      renderToolList();syncToolForm();syncStratUI();if(typeof syncExtrasUI==='function')syncExtrasUI();updateFeedsUI();buildToolMesh();S.partDirty=true;markStale();if(S.rawPos)reprep();
      toast(`Plantilla «${p.nombre}» aplicada.`+(av.length?' Ojo: '+av.join('; ')+'.':' Pulsa «Calcular trayectoria».'));}});
  mpPintar();}
function initPlantillas(){
  const sel=$('#pl_madera'),btn=$('#pl_aplicar');if(!sel||!btn)return;
  sel.innerHTML=Object.entries(MADERAS_ESCULTURA).map(([k,v])=>`<option value="${k}">${esc(v.name)}</option>`).join('');sel.value='blanda';
  const nota=()=>{const w=MADERAS_ESCULTURA[sel.value];$('#pl_nota').textContent=`Desbaste con bola de 12 mm: ${w.d[0].toLocaleString('es-MX')} rpm, ${w.d[1].toLocaleString('es-MX')} mm/min, ${w.d[3]} mm por capa y ${w.d[4]} % de paso. Acabado en espiral con bola de 3 mm: ${w.a[0].toLocaleString('es-MX')} rpm, ${w.a[1].toLocaleString('es-MX')} mm/min y ${w.a[3]} % de paso. Sobremedida del desbaste: 1.2 mm.`;};
  sel.addEventListener('change',nota);nota();
  btn.addEventListener('click',()=>{
    if(S.busy)return;const r=plantillaEscultura(sel.value);if(!r)return;
    renderToolList();syncToolForm();syncStratUI();if(typeof syncExtrasUI==='function')syncExtrasUI();updateFeedsUI();buildToolMesh();libSave();markStale();
    if(S.rawPos&&S.partDirty)reprep();
    toast(`Plantilla de escultura lista para ${r.w.name}. El material deja 12 mm de sobra en cada extremo. Revisa las fresas y pulsa «Calcular trayectoria».`);
  });
}

/* ---------------- Sólo 3 y 4 ejes (dic 2026) ----------------
   Decisión del dueño: por ahora el laboratorio se enfoca en 3 ejes y en 4.º eje simultáneo. Los 5 ejes no se borran
   (el motor y sus pruebas siguen ahí): sólo dejan de ofrecerse. Para regresarlos: SOLO_3_Y_4=false. */
const SOLO_3_Y_4=true;
const ES_5_EJES_KIN=k=>k!=='xyz'&&k!=='xyza',ES_5_EJES_EST=k=>k==='top5'||k==='pos5'||k==='rot5';
function ocultar5Ejes(){
  if(!SOLO_3_Y_4)return;
  $$('#stratCards .card').forEach(c=>{if(ES_5_EJES_EST(c.dataset.kind))c.remove();});
  $$('#m_kin option').forEach(o=>{if(ES_5_EJES_KIN(o.value))o.remove();});
  $$('#m_preset option').forEach(o=>{const m=MACHINES[o.value];if(m&&ES_5_EJES_KIN(m.kin))o.remove();});
  $$('#samples [data-sample]').forEach(c=>{const sm=SAMPLES[c.dataset.sample];if(sm&&ES_5_EJES_EST(sm.strat.kind))c.remove();});
}
/* Un proyecto guardado o una liga vieja pueden traer 5 ejes: se pasa a lo más parecido que sí se ofrece.
   Devuelve true si tuvo que cambiar algo (para avisarle a la persona). */
function asegurar3y4(){
  if(!SOLO_3_Y_4)return false;
  let cambio=false;const rot=frameOf(S.strat.kind)==='rot';
  if(ES_5_EJES_EST(S.strat.kind)){S.strat.kind=rot?'rot4':'top3';S.partDirty=true;cambio=true;}
  if(ES_5_EJES_KIN(S.machine.kin)){applyPreset(rot?'r4':'r3');cambio=true;}
  if(cambio)syncStratUI();
  return cambio;
}
/* ---------------- Arranque ---------------- */
function boot(){
  if(!window.THREE||!THREE.OrbitControls){document.body.insertAdjacentHTML('afterbegin','<p style="padding:16px">No se pudo cargar el motor 3D. Revisa tu conexión.</p>');return;}
  libInit();init3D();initChrome();initMachineUI();initDinUI();initToolUI();initStratUI();initPostUI();initOrderUI();initExtrasUI();buildToolMesh();
  initPlantillas();initMisPlantillas();initPartes();initMontar();
  ocultar5Ejes();
  // ?muestra=relief|column|blade (de la página del marco o de la propia): los ejemplos de /laboratorio-cam abren su pieza
  let muestra=null;try{muestra=new URLSearchParams(window.parent.location.search).get('muestra');}catch(e){}
  muestra=muestra||QS.get('muestra');
  // Ronda 9 (Sam): el ejemplo de entrada era de 5 ejes y «Descargar» llevaba directo al plan Industrial.
  // Ahora abre el relieve de 3 ejes, que se descarga con la cuenta gratis.
  loadSample(muestra&&SAMPLES[muestra]&&!(SOLO_3_Y_4&&ES_5_EJES_EST(SAMPLES[muestra].strat.kind))?muestra:'relief');
  // Enlaces fijos del HTML a /mx: al país de la página (en /us no deben saltar a /mx)
  if(PAIS_LAB!=='/mx')document.querySelectorAll('a[href^="/mx/"]').forEach(a=>a.setAttribute('href',PAIS_LAB+a.getAttribute('href').slice(3)));
  initPiezaExterna();
}
