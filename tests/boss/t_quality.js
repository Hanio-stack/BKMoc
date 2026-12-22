// Real browser input route + deterministic supplemental tests. Optional actual frame capture.
const {setup}=require('./bt');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const capture=process.env.BK_QUALITY_VIDEO==='1',o=await setup({w:960,h:540,autoStart:false});
 const {page,ev}=o,dir=path.join(__dirname,'shots','quality-frames');
 let n=0;
 if(capture)fs.mkdirSync(dir,{recursive:true});
 await ev(()=>{window.requestAnimationFrame=()=>0;clock.getDelta=()=>1/60;});
 async function frames(count){
  for(let i=0;i<count;i++){await ev(()=>animate());if(capture)await page.screenshot({path:path.join(dir,String(++n).padStart(5,'0')+'.png'),timeout:15000});}
 }
 const check=async(name,fn,expected)=>{assert.deepEqual(await ev(fn),expected,name);console.log('OK '+name);};
 const turn=async(x,y)=>ev(([x,y])=>document.dispatchEvent(new MouseEvent('mousemove',{movementX:x,movementY:y,bubbles:true})),[x,y]);
 async function walkTo(x,z){
   for(let i=0;i<200;i++){
     const p=await ev(([x,z])=>{const dx=STG.L.X(x)-playerPos.x,dz=STG.L.Z(z)-playerPos.z;let a=Math.atan2(-dx,-dz)-yaw;while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return [Math.hypot(dx,dz),a];},[x,z]);
     if(p[0]<.32){await page.keyboard.up('KeyW');return;}
     if(Math.abs(p[1])>.015)await turn(-p[1]/.0022,0);
     if(i===0)await page.keyboard.down('KeyW');
     await frames(1);
   }
   await page.keyboard.up('KeyW');throw Error('ordinary walking route blocked to '+x+','+z);
 }
 const press=k=>page.keyboard.press(k);
 const unlock=()=>ev(()=>document.exitPointerLock());
 const click=async()=>{await page.mouse.down({button:'left'});await page.mouse.up({button:'left'});};
 try{
  await check('boot menu available',()=>BKBoot.ready&&!document.getElementById('bkStartMenu').hidden,true);
  await frames(capture?60:1);
  await page.click('#startSafe');await frames(110);
  await check('startup menu enters safe',()=>STG.area,'safe');
  // Pointer lock relative mouse event (headless mock); no teleport or forced player state here.
  await turn(-Math.PI/0.0022,0);await frames(3);
  await page.keyboard.down('KeyW');await frames(15);await page.keyboard.up('KeyW');await frames(3);
  // Spawn sits near the optional booth; walk until interaction appears.
  for(let i=0;i<25 && !(await ev(()=>STG.pick?.label==='聞く'));i++){
    await page.keyboard.down('KeyW');await frames(1);await page.keyboard.up('KeyW');
  }
  await check('ordinary walking and aim reaches ST01',()=>STG.pick?.label,'聞く');
  await press('KeyF');await frames(capture?75:3);
  await check('dialogue starts',()=>BKST01.snapshot().mode,'talk');
  for(let i=0;i<BKST01LineCount();i++){await click();await frames(capture?18:1);}
  await frames(100);await check('shutter finish unchanged',()=>[BKST01.snapshot().done,BKST01.snapshot().shutter],[true,1.8]);
  await page.keyboard.down('KeyW');await frames(6);await unlock();const before=await ev(()=>[worldTime,playerPos.toArray(),player.hp]);
  await frames(capture?60:30);
  assert.deepEqual(await ev(()=>[worldTime,playerPos.toArray(),player.hp]),before,'pause freezes all time');
  await check('held movement cleared',()=>!!keys.KeyW,false);
  await page.keyboard.up('KeyW');await page.click('#bkResume');await frames(8);
  await check('resume does not move',()=>playerPos.toArray(),before[1]);
  await ev(()=>window.dispatchEvent(new Event('blur')));const b=await ev(()=>worldTime);await frames(10);assert.equal(await ev(()=>worldTime),b,'blur freezes');
  await ev(()=>window.dispatchEvent(new Event('focus')));await frames(5);
  await walkTo(0,0);await walkTo(-5.05,0);await frames(3);
  await check('walk to receptionist without teleport',()=>STG.pick?.label,'会話する');
  await press('KeyF');await frames(capture?40:3);await press('KeyF');await frames(5);
  await check('select stage through receptionist',()=>STG.selected,'1-1');
  await walkTo(0,0);await walkTo(0,-4.65);await frames(4);
  await check('reach stage door by normal movement',()=>STG.pick?.label,'試験区画へ進む');
  await press('KeyF');await frames(110);
  await check('enter stage 1-1 from startup',()=>STG.area,'1-1');
  // Supplemental death setup: force HP to zero but run real checkpoint flow.
  await ev(()=>{player.hp=0;});await frames(10);
  await check('death reason displayed',()=>document.getElementById('bkCheckpointNotice').textContent.startsWith('死亡：'),true);
  await frames(100);
  await check('game over waits for retry',()=>BKResult.snapshot()?.ready&&player.hp===0,true);
  await press('KeyF');await frames(32);
  await check('checkpoint restored',()=>player.hp>0&&document.getElementById('bkCheckpointNotice').textContent.startsWith('チェックポイントに復帰'),true);
  await unlock();await page.click('[data-bk-start=compare-legacy]');await frames(8);
  const scenario=await ev(()=>({arms:Object.values(player.arms).map(x=>x.kind),en:LAB.enemies.map(e=>[e.group.position.x,e.group.position.z])}));
  await check('legacy comparison remains available',()=>[harvestLegacy,BKQuality.comparison().mode],[true,'legacy']);
  await frames(capture?55:1);
  await unlock();await page.click('[data-bk-start=compare-tentacle]');await frames(8);
  await check('tentacle selection and identical initial setup',()=>[harvestLegacy,BKQuality.comparison().mode],[false,'tentacle']);
  assert.deepEqual(await ev(()=>({arms:Object.values(player.arms).map(x=>x.kind),en:LAB.enemies.map(e=>[e.group.position.x,e.group.position.z])})),scenario);
  await frames(capture?55:1);
  await unlock();await page.selectOption('#bkComparisonParam','hitstopNormal');await page.click('[data-bk-start=compare-tentacle]');await frames(4);
  await check('parameter B changes one value, not recovery mode',()=>[harvestLegacy,Math.round(CONFIG.hitstopNormal*1000)],[false,91]);
  await press('KeyG');await frames(6);
  await check('exit restores tentacle default',()=>[harvestLegacy,BKQuality.comparison()],[false,null]);
  // Normal controls: arm swap, rising, head detachment, gas.
  await ev(()=>damageArm('LEFT',999));await frames(3);await click();
  await check('missing arm warning on correct side',()=>hudCircle.LEFT.el.classList.contains('bk-warn'),true);
  await frames(capture?35:2);
  await press('Digit2');await frames(8);await click();await frames(capture?25:3);
  await press('KeyH');await frames(100);await page.keyboard.down('KeyQ');await frames(65);
  await press('Space');await page.keyboard.up('KeyQ');await frames(65);
  await check('head gas effect',()=>[state,stageBleedPaused(),hudCircle.CORE.el.classList.contains('bk-coagulated')],['HEAD',true,true]);
  await frames(capture?55:1);
  // Supplemental model tests use fixed state and exact simulation steps, not playthrough claims.
  const bleed=await ev(()=>{
    stageStop();state=S.HEAD;headDead=false;
    const step=fps=>{player.hp=100;headBleedT=0;bleedTicks=0;for(let i=0;i<fps;i++)updateHeadBleed(1/fps);return [player.hp,bleedTicks];};
    const a=step(30),b=step(60);resetAll();return [a,b];
  });
  assert.deepEqual(bleed,[[90,4],[90,4]],'30/60 fps bleed ticks');
  const reach=await ev(()=>{
    const L={ox:0,oz:0};const r=BKRecovery.reach(L,0,0,false,(x,z)=>Math.abs(x)<3&&Math.abs(z)<2&&Math.abs(x-1)>.24,'closed');
    return [r.complete,r.has(0,0),r.has(2,0)];
  });assert.deepEqual(reach,[true,true,false]);
  const pre=await ev(()=>BKRecovery.preflight({spaces:[{id:'a',r:[0,2,0,2]},{id:'b',r:[8,9,8,9]}],doors:[],encounters:[{doors:['missing']}]}));assert.equal(pre.errors.length,1);
  await check('local play log contains sessions',()=>BKQuality.snapshot().seconds>0&&BKQuality.snapshot().events.some(e=>e.type==='comparison-start'),true);
  await unlock();await frames(capture?50:1);
  await check('no browser errors',()=>BKBoot.ready,true);
  assert.deepEqual(o.errors,[]);
  console.log('OK quality checks; actual recorded frames='+n);
 }finally{await o.browser.close();}
 function BKST01LineCount(){return 9;}
})().catch(e=>{console.error(e);process.exit(1);});
