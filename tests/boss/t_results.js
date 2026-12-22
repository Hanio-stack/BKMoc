// Game over/clear: fixed frame stepping; start positions and mission flags are controlled fixtures.
const {open}=require('./h'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const o=await open({w:960,h:540,query:'?harvest=tentacle'}),{page}=o;let n=0;
 const ev=(f,a)=>page.evaluate(f,a),tap=k=>page.keyboard.press(k);
 const check=(label,v,detail)=>{assert.ok(v,label+' '+JSON.stringify(detail));console.log('PASS '+label,detail??'');n++};
 const step=n=>ev(n=>{for(let i=0;i<n;i++)animate();},n);
 const stateInfo=()=>ev(()=>({area:STG.area,dead:STG.dead,hp:player.hp,r:BKResult.snapshot(),lock:locked(),xp:UPG.save.xp,loss:UPG.lastDeathLoss,overlay:startOverlay.classList.contains('hidden'),done:STG.prog?.done}));
 const shots=path.join(__dirname,'shots','results');fs.mkdirSync(shots,{recursive:true});
 const shot=name=>page.screenshot({path:path.join(shots,name+'.png')});
 const ids=()=>ev(()=>Object.values(BK_STAGES).filter(d=>d.kind==='stage'&&d.id.match(/1[-_]?[12]/)).map(d=>d.id));
 const enter=async id=>{await ev(id=>stageEnterArea(id),id);await step(3)};
 const goal=async (done=true)=>{await ev(done=>{
   const d=STG.def;if(done)for(const m of d.missions)STG.prog.done[m.id]=true;
   placePlayer(d.goal.x,d.goal.z+.68,0);player.hp=73;player.invuln=10;
   player.arms.LEFT=makeArmState(ARM.TENTACLE,{hp:63});player.arms.RIGHT=makeArmState(ARM.GUN,{lost:true,hp:0});
   player.skill=makeBodySkill(SKILL.SPEED);player.skill.used=true;updateArmVisuals();
 },done);await step(3)};
 try{
  await ev(()=>{window.requestAnimationFrame=()=>0;clock.getDelta=()=>1/60;BKUpg.reset();});
  const [id1,id2]=await ids();console.log('ids',id1,id2);assert.ok(id1&&id2);
  await enter(id1);await ev(()=>{BKUpg.grant(100);STG.prog.done[STG.def.missions[0].id]=true;player.hp=1;player.invuln=0;});
  await shot('before-death');await ev(()=>damagePlayer(100));await step(2);
  let d=await stateInfo();check('戦闘ダメージで死亡処理開始',d.hp===0&&d.r?.kind==='death',d);
  check('XP減少一回のみ',d.xp===80&&d.loss===20,d);await step(30);await shot('fade');
  const opacity=await ev(()=>+document.querySelector('.bk-result-shade').style.opacity);check('徐々に暗転',opacity>0&&opacity<1,opacity);
  await step(180);d=await stateInfo();check('自動リスポーンせず選択画面',d.hp===0&&d.r?.ready&&d.overlay&&!d.lock&&d.xp===80,d);await shot('game-over');
  const p0=await ev(()=>playerPos.toArray());await page.keyboard.down('KeyD');await step(120);await page.keyboard.up('KeyD');
  check('死亡後は移動せずXP二重減少なし',JSON.stringify(p0)===JSON.stringify(await ev(()=>playerPos.toArray()))&&(await stateInfo()).xp===80);
  await tap('KeyW');await tap('KeyF');await step(35);d=await stateInfo();check('Fでリトライしチェックポイント保持',d.area===id1&&d.hp>0&&!d.r&&d.lock&&Object.values(d.done).some(Boolean),d);
  await ev(()=>{player.hp=1;player.invuln=0;damagePlayer(100)});await step(100);
  await tap('KeyS');await tap('Enter');await step(35);d=await stateInfo();check('死亡メニューでセーフルームへ戻る',d.area==='safe'&&d.hp>0&&!d.r,d);
  await enter(id2);await goal(false);await tap('KeyF');await step(2);check('未達成状態ではゴールからクリア不可',!(await stateInfo()).r);
  await ev(()=>{BKUpg.grant(125);});await step(60);await goal(true);check('ゴールのFプロンプト',await ev(()=>STG.pick?.label)==='ステージをクリアする',await ev(()=>STG.pick?.label));
  await tap('KeyF');await step(2);d=await stateInfo();check('Fでクリア画面、身体スナップショット',d.r?.kind==='clear'&&d.r.body.hp===73&&d.r.body.arms.LEFT.kind==='tentacle'&&d.r.body.arms.RIGHT.lost&&d.r.body.skill.used&&d.r.xp===125,d.r);
  await step(85);await shot('clear-count-start');const x0=await ev(()=>document.querySelector('#bkResultXp').textContent);
  await step(35);await shot('clear-counting');const x1=await ev(()=>document.querySelector('#bkResultXp').textContent);check('XPカウントアップ途中',+x1>+x0&&+x1<125,[x0,x1]);
  await step(120);await shot('clear-final');check('最終XPとタイムは確定値',await ev(()=>document.querySelector('#bkResultXp').textContent)==='125'&&await ev(()=>document.querySelector('#bkResultTime').textContent)!=='00:00.00');
  const fits=()=>ev(()=>{const p=document.querySelector('.bk-result-panel'),a=document.querySelector('.bk-result-help').getBoundingClientRect();return a.bottom<=innerHeight&&a.top>=0&&p.scrollHeight<=p.clientHeight+1&&p.scrollWidth<=p.clientWidth+1;});
  check('クリア画面の全要素が画面内',await fits());
  check('身体表示は左右腕の種類のみ',await ev(()=>{const a=[...document.querySelectorAll('.bk-result-body-data>div')].map(e=>e.textContent);return a.length===2&&a[0]==='右腕欠損'&&a[1]==='左腕触手腕'}));
  check('キャラクター表示は画面高の半分以上',await ev(()=>document.querySelector('.bk-result-body canvas').getBoundingClientRect().height>=innerHeight*.5));
  for(const [width,height] of [[1280,720],[390,844],[640,360]]){await page.setViewportSize({width,height});check('クリア画面 '+width+'x'+height+' で全要素が画面内',await fits());}
  await page.setViewportSize({width:960,height:540});
  check('メニュー中にXP・タイムは増えない',await ev(()=>BKResult.snapshot().xp)===125&&await ev(()=>UPG.save.xp)===d.xp);
  await page.click('[data-result=safe]');await step(35);d=await stateInfo();check('クリアからボタンでセーフルームへ戻る',d.area==='safe'&&d.hp>0&&!d.r,d);
  await enter(id1);await ev(()=>{stageForceHead(playerPos.x,playerPos.z,.3);player.hp=0;});await step(100);d=await stateInfo();check('頭部出血死もゲームオーバー',d.r?.kind==='death'&&d.r.ready&&d.hp===0,d);
  await tap('KeyF');await step(35);check('頭モード死亡から身体で復帰',await ev(()=>state===S.HUMAN&&!headDead&&player.hp>0&&!BKResult.active()));
  await ev(()=>stageKillPlayer('test'));await step(100);check('粉砕機の圧壊死亡',await ev(()=>BKResult.snapshot()?.kind==='death'&&STG.crushed));await tap('KeyF');await step(35);
  check('圧壊リトライ後の状態クリア',await ev(()=>!STG.crushed&&player.hp>0&&!BKResult.active()));
  // Actual conveyor collision (not a forced death): deterministic body near the crusher.
  await enter(id1);await ev(()=>{STG.prog.done.A=STG.prog.done.B=true;STG.prog.opened.dA=STG.prog.opened.dB=true;syncGimmickVisuals();
    const ln=STG.L.conv.lanes[0],c=makeBeltCorpse(ln,ln.kIn-ln.dir*4,{arms:armsFrom(['fist','fist'])});
    stageForceHead(ln.x+1.3,c.belt.z,.3);yaw=Math.PI/2;});await step(4);await tap('KeyF');await step(90);
  check('実入力で搬送体に接着し運ばれる',await ev(()=>state===S.STRAPPED));
  await step(280);check('1-1の粉砕機で実際に死亡',await ev(()=>STG.crushed&&BKResult.snapshot()?.ready));
  await tap('KeyF');await step(35);check('粉砕機からB達成チェックポイントへ復帰',await ev(()=>!STG.crushed&&player.hp===100&&Math.abs(playerPos.x-STG.L.X(-2))<.1&&Math.abs(playerPos.z-STG.L.Z(-76))<.1));
  await tap('Shift+KeyT');await step(2);await ev(()=>{const r=labTrapRect(LAB_TRAPS.pit);playerPos.set((r.x0+r.x1)/2,0,r.z1+.9);yaw=0;pitch=-.3;});
  await page.keyboard.down('KeyW');await step(30);await page.keyboard.up('KeyW');await step(100);
  check('実歩行で落下→死亡画面',await ev(()=>BKResult.snapshot()?.kind==='death'&&BKResult.snapshot().ready&&playerPos.y<-2&&LAB_TRAPS.playerFall.t>0));await shot('pit-game-over');
  await page.click('[data-result=retry]');await step(35);check('検証室のリトライ',await ev(()=>LAB.active&&!LAB_TRAPS.playerFall&&player.hp===100&&!BKResult.active()&&flashTimer===0&&ui.flash.style.opacity==='0'));
  await enter(id1);await goal(true);await ev(()=>{player.arms.LEFT=makeArmState(ARM.FIST,{bomb:{armed:false,fuse:5}});player.arms.RIGHT=makeArmState(ARM.GUN);player.skill=makeBodySkill(SKILL.ASURA);updateArmVisuals();});
  await tap('KeyZ');await step(80);await tap('KeyF');await step(90);
  check('阿修羅追加4本と爆弾腕もクリア時に保持',await ev(()=>BKResult.snapshot()?.body?.extra.length===4&&!!BKResult.snapshot().body.arms.LEFT.bomb));
  await shot('clear-asura');
  await tap('KeyF');await step(35);
  await enter(id1);await goal(true);await ev(()=>{stageForceHead(playerPos.x,playerPos.z,.3);});await step(12);await tap('KeyF');await step(90);
  check('頭だけでクリアしても身体なしと表示',await ev(()=>BKResult.snapshot()?.body?.head&&document.querySelector('.bk-result-body-data').textContent.includes('なし')));
  await shot('clear-head-only');
  await tap('KeyF');await step(35);
  await tap('KeyV');await step(2);await ev(()=>{DEMO.phase='CLEAR';playerPos.z=demoEndZ()+1;});await step(100);check('旧ウェーブデモのゴールでもクリア',await ev(()=>BKResult.snapshot()?.kind==='clear'));await tap('KeyG');await step(2);
  check('Gでデバッグリセット、結果UIを閉じる',await ev(()=>!BKResult.active()&&locked()&&!DEMO.active));
  await enter(id1);await ev(()=>{clock.getDelta=()=>.2;BKResult.beginRun(STG.def.label);});await step(5);await ev(()=>BKResult.start('clear'));
  check('低FPSでも実時間でクリアタイム計測',await ev(()=>Math.abs(BKResult.snapshot().elapsed-1)<1e-6));
  check('JSエラーなし',o.errors.length===0,o.errors);console.log('TOTAL',n);
 }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
