'use strict';
// Presentation and local validation only; no changes to objectives, stage layout or navigation.
window.BKQuality = (() => {
  const session={schema:1,started:new Date().toISOString(),seconds:0,headSeconds:0,stationarySeconds:0,deaths:0,grafts:0,possessions:0,armUse:{},rooms:{},events:[]};
  let prevRoom='',prevGas=null,prevCorpse=false,beat=0,deathReason=null,deathLatched=false,comparison=null,oldMode=harvestLegacy,noticeT=0,diag=new Set(),lastPos=null;
  const info=document.createElement('div');info.id='bkArmInfo';info.hidden=true;document.body.appendChild(info);
  const notice=document.createElement('div');notice.id='bkCheckpointNotice';notice.hidden=true;document.body.appendChild(notice);
  const event=(type,value)=>{if(session.events.length<20000)session.events.push({t:+session.seconds.toFixed(3),type,value});};
  const pulse=(el,kind='warn')=>{if(!el)return;el.classList.remove('bk-warn','bk-good','bk-miss');void el.offsetWidth;el.classList.add('bk-'+kind);};
  function tone(freq,volume=.035,duration=.11){
    try{if(!audioCtx||audioCtx.state!=='running')return;
      const osc=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime;
      osc.frequency.setValueAtTime(freq,t);osc.frequency.exponentialRampToValueAtTime(freq*.7,t+duration);
      g.gain.setValueAtTime(volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);
      osc.connect(g).connect(audioCtx.destination);osc.start();osc.stop(t+duration);
    }catch(_){}
  }
  function feedback(kind){
    const match=/^(?:GRAFT|RACK|NO ARM|BLOCKED) ([LR])(?: |$)/.exec(kind);const side=match?(match[1]==='L'?'LEFT':'RIGHT'):null;
    if(kind.startsWith('NO ARM')){pulse(hudCircle[side||'LEFT'].el);tone(120);}
    else if(kind==='NO RESOURCE'){pulse(ui.resPips);tone(145);}
    else if(kind.startsWith('GUARD')||kind.startsWith('BLOCKED')){pulse(hudCircle.CORE.el,'good');tone(190);}
    else if(kind==='JUST DODGE!'){pulse(ui.resPips,'good');tone(550);}
    else if(kind==='WHIFF'||kind==='MISS'){pulse(document.getElementById('crosshair'),'miss');tone(100,.025,.08);}
    else if(kind.startsWith('GRAFT ')||kind.startsWith('RACK ')){session.grafts++;event('graft',kind);if(side)pulse(hudCircle[side].el,'good');}
    else if(kind==='NEW BODY'||kind.startsWith('OLD BODY')){session.possessions++;event('possession',kind);pulse(hudCircle.CORE.el,'good');}
    else if(kind.startsWith('YOU DIED')||kind.startsWith('YOU DOWN')){if(!STG.area)death();}
  }
  function armUse(side){const a=player.arms[side];if(a&&!a.lost){const k=a.wrist?a.wrist:a.kind;session.armUse[k]=(session.armUse[k]||0)+1;}}
  function targetInfo(){
    if(!selectedTarget||!(state===S.RISING||state===S.RISE_IN||state===S.RISE_OUT)||risingBlend<=.25){info.hidden=true;return;}
    const t=selectedTarget;let a=null;
    if(t.kind==='part'&&t.entry.key!=='HEAD'){const d=t.entry.pivot?.userData; a=d?.armState||(d?.kind?{...d,hp:CONFIG.armMaxHp}:null);}
    else if(t.kind==='corpseArm')a=t.corpse.arms[t.key];
    else if(t.kind==='groundArm')a=t.part.armState;
    else if(t.kind==='rackArm')a={kind:t.slot.kind,hp:CONFIG.armMaxHp};
    else if(t.kind==='harvestArm')a=t.graft.armState||{kind:t.graft.kind,hp:CONFIG.armMaxHp};
    else if(t.kind==='bossEat')a=t.enemy.eat?.armState;
    if(!a||a.lost||!a.kind||!t.el){info.hidden=true;return;}
    const kinds={fist:'通常腕',gun:'銃腕',tentacle:'触手腕'};
    const hp=Number.isFinite(a.hp)?Math.max(0,a.hp/CONFIG.armMaxHp):null;
    const details=[kinds[a.kind]||a.kind,a.bomb?'爆弾':null,a.wrist?'手首装備':null,a.purged?'パージ済':null,hp===null?null:hp>.65?'状態：良':hp>.3?'状態：中':'状態：低'];
    info.textContent=details.filter(Boolean).join(' / ');
    info.style.left=t.el.style.left;info.style.top=t.el.style.top;info.hidden=false;
  }
  function update(dt){
    if(!Number.isFinite(dt)||dt<0)return;
    session.seconds+=dt;
    const head=state===S.HEAD, gas=head&&stageBleedPaused(), corpse=head&&!!findCorpseNearby();
    if(head)session.headSeconds+=dt;
    if(lastPos&&Math.hypot(lastPos[0]-playerPos.x,lastPos[1]-playerPos.z)<.006)session.stationarySeconds+=dt;
    lastPos=[playerPos.x,playerPos.z];
    const loc=STG.L?.spaces.find(s=>s.type!=='view'&&playerPos.x>=s.x0&&playerPos.x<=s.x1&&playerPos.z>=s.z0&&playerPos.z<=s.z1);
    const room=(STG.area|| (LAB.active?'lab':'hub'))+'/'+(loc?.id||'outside');
    if(room!==prevRoom){session.rooms[room]=(session.rooms[room]||0)+1;event('room',room);prevRoom=room;}
    if(player.hp>0){deathLatched=false;deathReason=null;}
    const core=hudCircle.CORE.el;core.classList.toggle('bk-coagulated',gas);core.classList.toggle('bk-head-danger',head&&!gas&&!headDead);core.classList.toggle('bk-corpse-ready',corpse);
    core.style.setProperty('--bk-beat',Math.max(.33,player.hp/CONFIG.playerMaxHp*1.3)+'s');
    if(head&&gas!==prevGas){pulse(core,gas?'good':'warn');tone(gas?440:170);}
    if(corpse&&!prevCorpse){pulse(core,'good');tone(410);}
    if(head&&!gas&&!headDead){beat+=dt;if(beat>=Math.max(.33,player.hp/CONFIG.playerMaxHp*1.3)){beat=0;tone(75,.025,.13);}}
    else beat=0;
    prevGas=gas;prevCorpse=corpse;
    for(const side of ['LEFT','RIGHT'])hudCircle[side].el.classList.toggle('bk-durability',!player.arms[side].lost&&player.arms[side].hp<=CONFIG.armHitCost);
    targetInfo();
    if(noticeT>0){noticeT-=dt;if(noticeT<=0)notice.hidden=true;}
  }
  function death(reason){
    if(deathLatched)return;deathLatched=true;
    const why=reason||deathReason||(state===S.HEAD?'頭部への損傷':'戦闘による体力喪失');
    session.deaths++;event('death',why);notice.textContent='死亡：'+why;notice.hidden=false;noticeT=4;
  }
  function clearNotice(){notice.hidden=true;noticeT=0;}
  function checkpoint(cp,done,objective){notice.textContent='チェックポイントに復帰　達成済み '+done+' 件\n'+objective;notice.hidden=false;noticeT=4;event('checkpoint',{done,objective});deathLatched=false;}
  function diagnostic(key){const k=(STG.area||'hub')+':'+key;if(!diag.has(k)){diag.add(k);event('diagnostic',k);console.warn('[BK recovery]',k);}}
  function endComparison(){
    if(!comparison)return;for(const k of Object.keys(comparison.original))CONFIG[k]=comparison.original[k];
    harvestLegacy=oldMode;event('comparison-end',comparison.mode);comparison=null;
  }
  function startComparison(mode){
    endComparison();oldMode=harvestLegacy;const desired=mode==='legacy';
    const key=document.getElementById('bkComparisonParam').value;
    let seed=124812;const originalRandom=Math.random;
    try{Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296;};startLab();}
    finally{Math.random=originalRandom;}
    // Parameter A/B holds the recovery method constant, changing just one value.
    harvestLegacy=key?oldMode:desired;
    const original={};if(key&&['hitstopNormal','headBleedDuration'].includes(key)){original[key]=CONFIG[key];if(!desired)CONFIG[key]*=1.3;}
    comparison={mode,seed:124812,original,parameter:key||null};event('comparison-start',{mode,seed:124812,parameter:key||null,values:Object.fromEntries(Object.keys(original).map(k=>[k,CONFIG[k]]))});
    notice.textContent='比較検証：'+(key?(desired?'基準 A':'変更 B')+' / '+key:(desired?'従来':'新回収演出'));notice.hidden=false;noticeT=3;
  }
  function download(format){
    const snapshot=JSON.parse(JSON.stringify(session));
    const esc=x=>'"'+String(typeof x==='object'?JSON.stringify(x):x).replaceAll('"','""')+'"';
    const content=format==='json'?JSON.stringify(snapshot,null,2):['t,type,value',...[['summary','summary',Object.fromEntries(Object.entries(snapshot).filter(([k])=>k!=='events'))],...snapshot.events.map(e=>[e.t,e.type,e.value])].map(row=>row.map(esc).join(','))].join('\n');
    const url=URL.createObjectURL(new Blob([content],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='BK-playtest-'+Date.now()+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  for(const f of ['Json','Csv'])document.getElementById('bkExport'+f)?.addEventListener('click',e=>{e.stopPropagation();download(f.toLowerCase());});
  const selector=document.getElementById('bkComparisonParam');
  selector?.addEventListener('click',e=>e.stopPropagation());
  selector?.addEventListener('change',()=>{document.querySelector('[data-bk-start=compare-legacy]').textContent=selector.value?'基準 A':'従来';document.querySelector('[data-bk-start=compare-tentacle]').textContent=selector.value?'変更 B':'新回収演出';});
  return {feedback,update,death,clearNotice,checkpoint,diagnostic,event,armUse,startComparison,endComparison,setDeathReason:r=>deathReason=r,snapshot:()=>JSON.parse(JSON.stringify(session)),comparison:()=>comparison?{...comparison}:null};
})();
window.BKBoot?.init();
