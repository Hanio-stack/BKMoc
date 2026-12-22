'use strict';
// Out-game results. Single latched state; gameplay is frozen while the result owns input.
window.BKResult = (() => {
  const CFG = { fade: 1.4, count: 2.0, retryFade: .45 };
  const root = document.createElement('div');
  root.id = 'bkResult'; root.hidden = true;
  root.innerHTML = '<div class="bk-result-shade"></div><div class="bk-result-panel" role="dialog" aria-modal="true" aria-labelledby="bkResultTitle">' +
    '<div class="bk-result-stage"></div><h1 id="bkResultTitle"></h1>' +
    '<div class="bk-result-clear"><div class="bk-result-body"><div class="bk-result-label">クリア時の身体</div><canvas width="320" height="320"></canvas><div class="bk-result-body-data"></div></div>' +
    '<div class="bk-result-stats"><div class="bk-result-label">クリアタイム</div><div class="bk-result-number" id="bkResultTime">00:00.00</div>' +
    '<div class="bk-result-label">獲得経験値</div><div class="bk-result-number"><span id="bkResultXp">0</span><small> XP</small></div></div></div>' +
    '<div class="bk-result-options"><button type="button" data-result="retry">リトライ</button><button type="button" data-result="safe">セーフルームへ戻る</button></div>' +
    '<div class="bk-result-help">W / S 選択　 F / Enter 決定</div></div>';
  document.body.appendChild(root);
  const q = s => root.querySelector(s);
  const title = q('h1'), panel = q('.bk-result-panel'), shade = q('.bk-result-shade');
  const buttons = [...root.querySelectorAll('button')], canvas = q('canvas');
  let run = null, result = null, pending = null;
  function active() { return !!result; }
  function beginRun(label) { run = { label, elapsed: 0, startXp: UPG.save.totalXp }; }
  function reset() { result = null; pending = null; run = null; UPG.wasDead=false; root.hidden = true; root.classList.remove('ready'); }
  function hide() { result = null; root.hidden = true; root.classList.remove('ready'); }
  function timeText(t) {
    const cs = Math.floor(Math.max(0,t)*100+1e-6);
    const pad = (v,n=2) => String(v).padStart(n,'0');
    return pad(Math.floor(cs/6000))+':'+pad(Math.floor(cs/100)%60)+'.'+pad(cs%100);
  }
  function snapshot() {
    const head = state === S.HEAD;
    return { head, hp: Math.max(0,Math.round(player.hp)), hpMax: CONFIG.playerMaxHp,
      bodyTag: head ? null : player.bodyTag, arms: head ? null : clonePlain(player.arms),
      skill: head ? null : clonePlain(player.skill), resource: player.resource, resMax: player.resMax,
      extra: head ? [] : asuraArms.filter(a=>!a.st.lost&&asuraGrowK(a)>.05).map(a=>({side:a.side,slot:a.slot,st:cloneArmState(a.st)})) };
  }
  const names = { fist:'通常腕', gun:'銃腕', tentacle:'触手腕' };
  function armText(a) {
    if (!a || a.lost) return '欠損';
    return (names[a.kind] || a.kind) + (a.purged ? ' / 手首なし' : '') +
      (a.wrist ? ' / '+(WRIST_ITEMS[a.wrist.id]?.label || a.wrist.id) : '') +
      (a.bomb ? ' / 爆弾' : '') + (a.tag ? ' / No.'+a.tag : '') +
      '  '+Math.max(0,Math.round(a.hp))+'/'+CONFIG.armMaxHp;
  }
  function bodyInfo(s) {
    const el = q('.bk-result-body-data'); el.replaceChildren();
    for(const [k,v] of (s.head ? [['頭部 HP',s.hp+'/'+s.hpMax],['身体','なし']] :
      [['身体 HP',s.hp+'/'+s.hpMax],['左腕',armText(s.arms.LEFT)],['右腕',armText(s.arms.RIGHT)],
       ['体スキル',s.skill ? (SKILL_LABEL[s.skill.kind]||s.skill.kind)+(s.skill.used?' / 使用済':' / 使用可能'):'なし'],
       ['リソース',s.resource+'/'+s.resMax], ...(s.extra.length?[['阿修羅追加腕',s.extra.length+'本']]:[]), ...(s.bodyTag?[['検体番号',s.bodyTag]]:[])])) {
      const row=document.createElement('div'), a=document.createElement('span'), b=document.createElement('span');
      a.textContent=k;b.textContent=v;row.append(a,b);el.append(row);
    }
  }
  // Render one still from the same mock arm models, in an isolated scene; never add it to gameplay.
  function renderBody(s) {
    const preview=new THREE.Scene(); preview.background=new THREE.Color(0x111719);
    const model=new THREE.Group();preview.add(model);
    const light=new THREE.HemisphereLight(0xe6eef0,0x404349,1.45);preview.add(light);
    const key=new THREE.DirectionalLight(0xf6e6cb,1.05);key.position.set(-3,5,4);preview.add(key);
    const rim=new THREE.DirectionalLight(0x7fa7aa,.75);rim.position.set(3,2,-4);preview.add(rim);
    function mesh(g,c,x,y,z) { const m=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);model.add(m);return m; }
    if(!s.head) {
      mesh(new THREE.CylinderGeometry(.32,.28,1.05,12),0x46505c,0,1.05,0);
      for (const x of [-.15,.15]) mesh(new THREE.BoxGeometry(.23,.55,.3),0x303740,x,.28,0);
      for (const [side,x] of [['RIGHT',-.49],['LEFT',.49]]) {
        const a=s.arms[side];
        if (a.lost) { mesh(new THREE.CylinderGeometry(.10,.11,.10,8),COLOR_FLESH,x,1.52,0).rotation.z=Math.PI/2;continue; }
        const arm=buildRackArm(a.kind);
        arm.rotation.z=Math.PI+(x<0?-.13:.13);arm.position.set(x,1.55,0);
        if(a.purged){for(const ch of arm.children.slice(1))arm.remove(ch);arm.scale.y=.65;}
        model.add(arm);
        if(a.wrist||a.bomb||a.tag) {
          const holder=new THREE.Group();holder.position.set(x,1.55,0);model.add(holder);
          const ad=syncArmAddons(holder,a,a.purged?'corpsePurged':'corpse',x<0?-1:1);
          if(ad.bomb)bombVisuals.delete(ad.bomb);
        }
      }
    }
    // Extra arms are captured at the same moment as the main two arms.
    for(const a of s.extra) {
      const x=a.side==='LEFT'?.31:-.31, arm=buildRackArm(a.st.kind);
      arm.position.set(x,1.43,-.04);arm.rotation.z=Math.PI+(x>0?1:-1)*(.75+a.slot*.46);
      arm.scale.setScalar(.78);model.add(arm);
    }
    mesh(new THREE.SphereGeometry(.24,16,12),0xe8e4da,0,s.head?.45:1.87,0);
    if(s.head) for(const side of [-1,1])for(let i=0;i<3;i++){
      const leg=mesh(new THREE.BoxGeometry(.055,.30,.055),0x454b4c,side*.28,.22,(i-1)*.15);
      leg.rotation.z=side*.65;
    }
    // Camera uses the actual framebuffer aspect; crop its central square into the result canvas.
    const w=renderer.domElement.width,h=renderer.domElement.height;const sz=Math.min(w,h);
    const half=s.head?.65:1.24, aspect=w/h, k=aspect<1?1/aspect:1;
    const cam=new THREE.OrthographicCamera(-half*aspect*k,half*aspect*k,half*k,-half*k,.01,20);
    cam.position.set(.65,s.head?.85:1.65,5);cam.lookAt(0,s.head?.38:1.05,0);
    renderer.render(preview,cam);
    canvas.getContext('2d').drawImage(renderer.domElement,(w-sz)/2,(h-sz)/2,sz,sz,0,0,canvas.width,canvas.height);
    // Geometry/materials are generated only for this still. Shared texture assets are not disposed.
    const shared=new Set(Object.values(_bombGeo));
    preview.traverse(o=>{if(o.isMesh){if(!shared.has(o.geometry))o.geometry?.dispose();if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material?.dispose();}});
    renderer.render(scene,camera);
  }
  function select(i) {
    if(!result)return;
    const choices=result.kind==='clear'?[1]:[0,1];result.selected=choices.includes(i)?i:choices[0];
    buttons.forEach((b,j)=>b.classList.toggle('selected',j===result.selected));
  }
  function start(kind) {
    if(result || pending || (kind==='clear' && isPlayerDead()))return false;
    const stage=STG.def?.kind==='stage', label=run?.label || STG.def?.label || (LAB.active?'GIMMICK LAB':DEMO.active?'DEMO STAGE':BOSS.phase!=='IDLE'?'BOSS BATTLE':'COMBAT MOCK');
    const where=stage?'stage':STG.area==='safe'?'safe':LAB.active?'lab':DEMO.active?'demo':BOSS.phase!=='IDLE'?'boss':'hub';
    result={kind,where,label,t:0,selected:0, ready:false, elapsed:run?.elapsed||0,
      xp:Math.max(0,UPG.save.totalXp-(run?.startXp??UPG.save.totalXp)),
      body:kind==='clear'?snapshot():null};
    if(kind==='death'){
      window.BKQuality?.death(STG.crushed?'圧壊':LAB_TRAPS.playerFall?'落とし穴':null);
      if(STG.area)STG.dead=Math.max(STG.dead,.001);
      // Death can be reached via traps/STRAPPED too. Existing loss is latched once.
      if(!UPG.wasDead){upgOnDeath();UPG.wasDead=true;}
    }
    if(STG.busy?.ghost)scene.remove(STG.busy.ghost);
    STG.busy=null;STG.pick=null;STG.fade=null;stageUi.fade.style.opacity='0';closeDialog();stageUi.prompt.classList.add('hidden');
    if(upgBenchOpen())benchClose();
    bkClearHeldInputs();cancelCurrentAction();player.dodgeT=0;player.guard=false;
    clearBodySpeed();cancelArmGrafts();hideTargets();selectedTarget=null;
    root.dataset.kind=kind;root.classList.remove('ready');root.hidden=false;
    shade.style.opacity='0';panel.style.opacity='0';
    q('.bk-result-stage').textContent=label; title.textContent=kind==='death'?'GAME OVER':'STAGE CLEAR';
    q('.bk-result-clear').hidden=kind!=='clear';buttons[0].hidden=kind==='clear';
    q('#bkResultTime').textContent=timeText(0);q('#bkResultXp').textContent='0';
    select(kind==='clear'?1:0);
    if(kind==='clear'){bodyInfo(result.body);renderBody(result.body);}
    return true;
  }
  function detect(rdt) {
    if(result||pending)return;
    if(run&&!STG.fade)run.elapsed+=rdt;
    if(isPlayerDead() || (player.hp<=0&&state!==S.POSSESS))start('death');
    else if(DEMO.active&&DEMO.phase==='CLEAR'&&playerPos.z<=demoEndZ()+1.6)start('clear');
  }
  function clearDeathEffects(){flashTimer=0;flashPower=0;ui.flash.style.opacity='0';window.BKQuality?.clearNotice();}
  function acquireLock() {
    if(locked())return;
    try{const p=renderer.domElement.requestPointerLock();if(p?.catch)p.catch(()=>{});}catch(_){}
  }
  function choose(which) {
    if(!result?.ready||pending)return;
    const r=result;
    if(r.kind==='clear'&&which==='retry')return;
    acquireLock(); // real click or key action; failure falls back to ordinary resume overlay.
    hide();
    // Keep the dark screen while returning/resetting. Pending action runs before gameplay.
    pending={t:0,action:()=>{
      clearDeathEffects();
      if(which==='safe'){
        stageEnterArea('safe',{fromStage:r.where==='stage'||r.kind==='clear',failed:r.kind==='death'});
      }else if(r.where==='stage'){
        respawnAtCheckpoint(false);UPG.wasDead=false;upgClearDrops();
      }else if(r.where==='lab')startLab();
      else if(r.where==='demo')startDemo();
      else if(r.where==='boss')warpToBoss();
      else if(r.where==='safe')stageEnterArea('safe');
      else resetAll();
    }};
    root.hidden=false;root.classList.remove('ready');shade.style.opacity='1';panel.style.opacity='0';
  }
  function tick(rdt) {
    if(pending){
      const p=pending;p.t+=rdt;
      if(p.t>=CFG.retryFade){pending=null;root.hidden=true;p.action();if(!locked())startOverlay.classList.remove('hidden');}
      return true;
    }
    if(!result)return false;
    const r=result;r.t+=rdt;
    // Preserve the actual pit drop during the fade; the rest of the world stays frozen.
    if(r.kind==='death'&&LAB_TRAPS.playerFall&&!r.ready){
      const oldY=playerPos.y;labTrapPlayer(rdt);camera.position.y+=playerPos.y-oldY;renderer.render(scene,camera);
    }
    const f=Math.min(1,r.t/CFG.fade);
    shade.style.opacity=String(f);panel.style.opacity=String(Math.max(0,(f-.62)/.38));
    if(f>=1&&!r.ready){
      r.ready=true;root.classList.add('ready');if(locked())document.exitPointerLock();
      buttons[r.selected].focus({preventScroll:true});
    }
    if(r.kind==='clear'){
      const k=Math.min(1,Math.max(0,(r.t-CFG.fade)/CFG.count));
      const eased=1-Math.pow(1-k,3);
      q('#bkResultTime').textContent=timeText(r.elapsed*eased);
      q('#bkResultXp').textContent=(k>=1?r.xp:Math.floor(r.xp*eased)).toLocaleString('ja-JP');
    }
    return true;
  }
  function key(e) {
    if(!result&&!pending)return false;
    e.preventDefault(); if(e.repeat||pending)return true;
    // Debug mode switching still works (the mock's existing shortcuts), including during fade.
    if(['KeyG','KeyB','KeyV','KeyT','KeyH'].includes(e.code)){
      acquireLock();hide();clearDeathEffects();
      if(e.code==='KeyG')resetAll();
      if(e.code==='KeyB')warpToBoss();
      if(e.code==='KeyV')startDemo();
      if(e.code==='KeyT'){startLab();if(e.shiftKey)playerPos.set(LAB.cx,0,LAB.cz-17.5);}
      if(e.code==='KeyH')stageEnterArea('safe',{failed: true});
      if(!locked())startOverlay.classList.remove('hidden');return true;
    }
    if(!result.ready)return true;
    if(e.code==='KeyW'||e.code==='ArrowUp'||e.code==='KeyA'||e.code==='ArrowLeft')select(0);
    else if(e.code==='KeyS'||e.code==='ArrowDown'||e.code==='KeyD'||e.code==='ArrowRight')select(1);
    else if(['Enter','Space','KeyF'].includes(e.code))choose(result.selected===0?'retry':'safe');
    buttons[result?.selected??1]?.focus({preventScroll:true});
    return true;
  }
  for(const b of buttons){
    b.addEventListener('pointerenter',()=>{if(result?.ready)select(buttons.indexOf(b));});
    b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();choose(b.dataset.result);});
  }
  return {active:()=>active()||!!pending,beginRun,reset,start,tick,detect,key, snapshot:()=>result?clonePlain(result):null};
})();
