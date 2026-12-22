// 罠の検証：開始配置を固定し、クリック長押し・マウス移動・W・Q/Fで操作する。
// BK_TRAP_RECORD=1 で実ゲームの固定60fps収録（ケース別にフレームを保存）。
const {open}=require('./h');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const o=await open({w:960,h:540,query:'?harvest=tentacle'}), {page}=o;
 const ev=(f,a)=>page.evaluate(f,a);const tap=k=>page.keyboard.press(k);
 const record=process.env.BK_TRAP_RECORD==='1';
 let capture=false,dir,frame=0,passes=0;
 const cdp=await o.ctx.newCDPSession(page);
 const shots=path.join(__dirname,'shots','traps');fs.mkdirSync(shots,{recursive:true});
 const check=(label,ok,detail)=>{assert.ok(ok,label+' '+JSON.stringify(detail));console.log('PASS '+label,detail??'');passes++;};
 async function shot(name){const r=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:true});fs.writeFileSync(name,Buffer.from(r.data,'base64'));}
 function startRecord(section){capture=record&&['throw-pit','spike','harvest','player'].includes(section);frame=0;dir=path.join(shots,section);fs.mkdirSync(dir,{recursive:true});}
 async function step(n){if(capture){for(let i=0;i<n;i++){await ev(()=>animate());await shot(path.join(dir,String(++frame).padStart(5,'0')+'.jpg'));}}else await ev(n=>{for(let i=0;i<n;i++)animate();},n);}
 const tick=()=>step(1);
 const get=()=>ev(()=>({hp:window.__trapEnemy?.hp,enemyState:window.__trapEnemy?.state,pos:window.__trapEnemy?.group.position.toArray(),hold:tentHold?.phase,pitT:window.__trapEnemy?.pitFallT,
   corpse:corpses.find(c=>c.impaled)?.group.position.toArray(),impaled:corpses.filter(c=>c.impaled).length,player:playerPos.toArray(),playerHp:player.hp,state,arm:player.arms.LEFT.kind,
   fall:LAB_TRAPS.playerFall?.t,neckHidden:corpses.find(c=>c.impaled)?.el.classList.contains('hidden')}));
 async function setup(kind){
  capture=false;await tap('Shift+KeyT');await tap('Digit3');
  await ev(kind=>{
   const spec=LAB_TRAPS[kind],x=LAB.cx+spec.x,z=LAB.cz+spec.z;
   const e=LAB.enemies[kind==='pit'?7:8];window.__trapEnemy=e;
   // 罠から4.6m横の位置。敵は正面4.5m（穴/針の外）に置いて視点を90度振る。
   const px=kind==='pit'?x+4.6:x-4.6;
   playerPos.set(px,0,z);yaw=0;pitch=0;
   e.home.set(px,0,z-4.4);e.group.position.copy(e.home);e.cooldown=99;e.stun=0;setEnemyState(e,E.IDLE);
   // 開始条件の固定のみ。敵HP/攻撃ダメージは変更しない。
   CONFIG.enemyMoveSpeed=0;
  },kind);
  await step(1);
 }
 async function aim(dYaw,dPitch=0){
  await ev(([y,p])=>document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:-y/CONFIG.mouseSensitivity,movementY:-p/CONFIG.mouseSensitivity})),[dYaw,dPitch]);
 }
 async function hold(){
  await page.mouse.down({button:'left'});
  for(let i=0;i<90;i++){await tick();if((await get()).enemyState==='TETHER')break;}
  const q=await get();check('触手の実入力で拘束',q.enemyState==='TETHER'&&q.hp>0,q);
 }
 async function turn(kind){
  // 罠に向けて視点を旋回し、ピットの場合は下へ向けて下ろす。
  const dir=kind==='pit'?1:-1;
  for(let i=0;i<30;i++){await aim(dir*Math.PI/2/30,kind==='pit'?-.37/30:0);await tick();if((await get()).enemyState==='DEAD')break;}
  for(let i=0;i<90&&(await get()).enemyState!=='DEAD';i++)await tick();
 }
 async function throwInto(kind){
  const dir=kind==='pit'?1:-1;
  // 入力で得た速度から投げ先を予測し、罠に届くフレームにボタンを放す。
  for(let i=0;i<28;i++){
   await aim(dir*Math.PI/2/22,kind==='pit'?.10/22:0);await tick();
   const can=await ev(kind=>{
    const e=window.__trapEnemy;if(e.state!==E.TETHER||e.tetherVel.length()<CONFIG.tentThrowMin)return false;
    const v=e.tetherVel.clone().multiplyScalar(CONFIG.tentThrowMul);
    v.y+=CONFIG.tentThrowUp*(.5+Math.min(1,e.tetherVel.length()/CONFIG.tentSwingBoost));clampKnockVel(v);
    const pos=e.group.position.clone(),rect=labTrapRect(LAB_TRAPS[kind]);
    for(let n=0;n<90;n++){
     v.y-=CONFIG.tentThrowGravity/60;v.x*=1-CONFIG.tentThrowDrag/60;v.z*=1-CONFIG.tentThrowDrag/60;
     const from=pos.clone();pos.addScaledVector(v,1/60);
     if(throwBlocked(pos.x,pos.z))return false;
     if(labTrapHit(from,pos,rect,kind==='pit'?-100:-.05,kind==='pit'?.04:LAB_TRAPS.spike.height,kind==='pit'?0:.22)!==null)return true;
     if(pos.y<=0)return false;
    }return false;
   },kind);
   if(can){await page.mouse.up({button:'left'});const f=await get();check('マウスを放して実際に投げた',f.enemyState==='THROWN',f);await step(90);return (await get()).enemyState==='DEAD';}
   if((await get()).enemyState==='DEAD')break;
  }
  await page.mouse.up({button:'left'});return false;
 }
 async function targetArm(){
  // 実際のマウス移動で固定死体の右腕へ照準を合わせる。
  for(let i=0;i<50;i++){
   const info=await ev(()=>{const c=corpses.find(c=>c.impaled),el=c.armEls.RIGHT;return {x:parseFloat(el.style.left),y:parseFloat(el.style.top),hidden:el.classList.contains('hidden'),kind:selectedTarget?.kind,key:selectedTarget?.key};});
   if(!info.hidden&&info.kind==='corpseArm'&&info.key==='RIGHT')return true;
   if(!Number.isFinite(info.x)||!Number.isFinite(info.y))return false;
   await aim(-(info.x-480)*.0019,-(info.y-270)*.0019);await step(2);
  }return false;
 }
 try{
  await ev(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(150);
  await ev(()=>{clock.getDelta=()=>1/60;});
  await setup('pit'); check('検証室に9体と罠区画',await ev(()=>LAB.enemies.length===9&&!labTrapBlocked(LAB.cx,LAB.cz-26,.4)));
  startRecord('pit'); await step(18);await hold();await turn('pit');await page.mouse.up({button:'left'});await step(55);
  let a=await get();console.log('PIT',a);check('落とし穴で撃破し落下、通常死体を作らない',a.hp===0&&a.enemyState==='DEAD'&&a.pitT>0&&a.impaled===0&&await ev(()=>corpses.length===3),a);
  await shot(path.join(shots,'pit-kill.jpg'));capture=false;
  await setup('spike');startRecord('spike');await step(18);await hold();await turn('spike');await page.mouse.up({button:'left'});await step(45);
  let b=await get();console.log('SPIKE',b);await shot(path.join(shots,'spike-kill.jpg'));check('剣山に接触して撃破・死体固定・触手解除',b.hp===0&&b.enemyState==='DEAD'&&b.impaled===1&&!b.hold,b);
  const fixed=b.corpse;
  capture=false;await step(250);
  check('死体は時間で消失・移動しない',(await get()).impaled===1&&JSON.stringify((await get()).corpse)===JSON.stringify(fixed));
  await ev(()=>{const c=corpses.find(c=>c.impaled);playerPos.set(c.group.position.x,0,c.group.position.z+3.1);yaw=0;pitch=-.1;});
  await page.keyboard.down('KeyQ');await step(32);
  check('ハーベスト中は首元の乗っ取りアイコンが出ない',(await get()).neckHidden);
  check('剣山死体の右腕アイコンに実照準',await targetArm());
  startRecord('harvest');await step(10);await page.mouse.click(480,270,{button:'left'});await step(20);
  check('右腕の切断成功、胴体は固定',(await ev(()=>{const c=corpses.find(c=>c.impaled);return !!c&&!c.arms.RIGHT&&c.arms.LEFT&&c.group.parent===scene;})),await get());
  await page.keyboard.up('KeyQ');await step(90);
  check('銃腕が左腕に装着される',(await get()).arm==='gun',await get());
  capture=false;await page.keyboard.down('KeyQ');await step(30);await tap('Space');await page.keyboard.up('KeyQ');await step(15);
  // 補助：通常死体の範囲外、剣山だけが範囲内となる頭の開始位置で F を押す。
  await ev(()=>{const c=corpses.find(c=>c.impaled);for(const o of corpses.slice())if(o!==c)removeCorpse(o);playerPos.set(c.group.position.x,0,c.group.position.z+3);});
  await step(5);await tap('KeyF');await step(10);
  check('頭モードでFを押しても剣山死体は取得不可',(await get()).state==='HEAD'&&(await get()).impaled===1);
  await setup('pit');startRecord('throw-pit');await step(12);await hold();check('放した敵が放物線で穴へ落ちて撃破',await throwInto('pit'),await get());
  await setup('spike');startRecord('throw-spike');await step(12);await hold();check('放した敵も針へ衝突して撃破',await throwInto('spike'),await get());
  await setup('pit');await ev(()=>{const p=labTrapRect(LAB_TRAPS.pit);playerPos.set((p.x0+p.x1)/2,0,p.z1+.9);yaw=0;pitch=-.3;});
  startRecord('player');await step(12);await page.keyboard.down('KeyW');await step(28);await page.keyboard.up('KeyW');await step(45);
  let c=await get();check('プレイヤーが歩いて落とし穴へ入り死亡しカメラが落下',c.playerHp===0&&c.player[1]<-2&&c.fall>0,c);
  capture=false;await setup('pit');
  await ev(()=>{const p=labTrapRect(LAB_TRAPS.pit);playerPos.set((p.x0+p.x1)/2,0,p.z1+1.2);yaw=0;pitch=-.12;});
  await page.keyboard.down('KeyQ');await step(30);await tap('Space');await page.keyboard.up('KeyQ');await step(75);
  check('落下前は頭モードで生存',(await get()).state==='HEAD'&&(await get()).playerHp>0);
  await page.keyboard.down('KeyW');await step(75);await page.keyboard.up('KeyW');await step(40);
  check('頭モードでも穴に落ちれば死亡',(await get()).playerHp===0&&await ev(()=>headDead&&!!LAB_TRAPS.playerFall),await get());
  await tap('Shift+KeyT');await step(1);
  check('再入場で罠/死体/落下状態をリセット',await ev(()=>!LAB_TRAPS.playerFall&&player.hp===100&&playerPos.y===0&&LAB.enemies.length===9&&!corpses.some(c=>c.impaled)));
  await tap('KeyG');await step(1);
  check('ハブへ戻れば罠の判定なし',await ev(()=>!LAB.active&&!LAB_TRAPS.playerFall&&player.hp===100&&corpses.length===3));
  check('JSエラーなし',o.errors.length===0,o.errors); console.log('TOTAL',passes);
 }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
