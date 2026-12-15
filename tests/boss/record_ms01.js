// MS-01 browser walkthrough: walk via normal movement input, aim, F, kick, shoot.
// No teleport, damage injection, invulnerability, forced progression or debug arm swaps.
const {setup}=require('./bt');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const route=process.argv[2]||'normal';
(async()=>{
 const o=await setup({w:960,h:540,recordVideo:true});
 console.log('ROUTE',route);
 const {page,ev,wait}=o;
 const video=page.video();
 const output=path.join(__dirname,'shots','ms01-'+route+'.webm');
 const check=async(fn,msg,arg,ms=45000)=>{if(!await o.waitFor(fn,ms,arg)){console.log('TIMEOUT',msg,await ev(()=>({area:STG.area,flags:STG.prog?.flags,done:STG.prog?.done,subtitle:document.getElementById('subtitle').textContent,subtitleT,queue:subtitleQueue.length,pos:STG.L?[playerPos.x-STG.L.ox,playerPos.z-STG.L.oz]:null,hp:player.hp,state,enc:STG.enc&&Object.fromEntries(Object.entries(STG.enc).map(([k,v])=>[k,{state:v.state,wave:v.wave,pending:v.pending.length,enemies:v.enemies.length}]))})));throw Error(msg);}};
 const key=async(k,ms=220)=>{await page.keyboard.press(k);await wait(ms);};
 // Plan on the actual stage collision map. Follow waypoints by W using real game movement.
 async function walk(tx,tz,radius=.6){
   const result=await ev(async({tx,tz,radius})=>{
     const L=STG.L, x=playerPos.x-L.ox,z=playerPos.z-L.oz;
     const step=.5, sx=Math.round(x/step),sz=Math.round(z/step),ix=Math.round(tx/step),iz=Math.round(tz/step);
     const ok=(a,b)=>stageWalkable(L.X(a*step),L.Z(b*step),state===S.HEAD);
     const id=(a,b)=>a+','+b;
     const q=[], seen=new Map();
     // nearest collision-valid grid cell to current player position
     for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
       const a=sx+dx,b=sz+dz;if(Math.hypot(a*step-x,b*step-z)>.8||!ok(a,b))continue;
       q.push([a,b]);seen.set(id(a,b),null);
     }
     let end=null;
     for(let j=0;j<q.length&&j<100000;j++){
       const [a,b]=q[j];
       if(Math.hypot(a*step-tx,b*step-tz)<=radius){end=[a,b];break;}
       for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
         const A=a+da,B=b+db,k=id(A,B);
         if(seen.has(k)||!ok(A,B)||(da&&db&&(!ok(a+da,b)||!ok(a,b+db))))continue;
         seen.set(k,[a,b]);q.push([A,B]);
       }
     }
     if(!end)return {ok:false,why:'no path',from:[x,z],to:[tx,tz]};
     const full=[];while(end){full.push(end);end=seen.get(id(...end));}full.reverse();
     // Retain turns and the destination. Actual movement still goes through confinePlayer.
     const pts=full.filter((p,i)=>i===0||i===full.length-1||(full[i-1][0]-p[0]!==p[0]-full[i+1][0]||full[i-1][1]-p[1]!==p[1]-full[i+1][1]));
     return await new Promise(resolve=>{
       let j=0,start=performance.now(),last=start;
       const timer=setInterval(()=>{
         if(STG.L!==L||state!==S.HUMAN||player.hp<=0){clearInterval(timer);keys.KeyW=false;resolve({ok:false,why:'area/state changed'});return;}
         if(performance.now()-start>120000){clearInterval(timer);keys.KeyW=false;resolve({ok:false,why:'movement timeout',at:[playerPos.x-L.ox,playerPos.z-L.oz],target:pts[j]});return;}
         const p=pts[j];if(!p){clearInterval(timer);keys.KeyW=false;resolve({ok:true});return;}
         const dx=L.X(p[0]*step)-playerPos.x,dz=L.Z(p[1]*step)-playerPos.z;
         if(Math.hypot(dx,dz)<.27){j++;keys.KeyW=false;return;}
         yaw=Math.atan2(-dx,-dz);pitch=0;keys.KeyW=true;
       },25);
     });
   },{tx,tz,radius});
   assert(result.ok,JSON.stringify(result)); console.log('WALK',tx,tz); await wait(180);
 }
 async function face(x,z,y=1.3){const pos=await ev(([x,z,y])=>({x:STG.L.X(x),z:STG.L.Z(z),y}),[x,z,y]);await o.lookAt(pos);await wait(200);}
 async function use(label,delay=600){
   const p=await ev(label=>{const c=stageCandidates().filter(c=>c.label===label).sort((a,b)=>a.pos.distanceTo(playerPos)-b.pos.distanceTo(playerPos))[0];return c?{x:c.pos.x-STG.L.ox,z:c.pos.z-STG.L.oz,y:c.pos.y,r:c.range}:null},label);
   assert(p,'candidate absent: '+label);
   await walk(p.x,p.z,Math.min(1.65,p.r-.3));await face(p.x,p.z,p.y);
   await check(label=>STG.pick&&STG.pick.label===label,'prompt: '+label,label);
   await key('KeyF',delay); console.log('INTERACT',label);
 }
 async function quiet(ms=120000){
   // Give the authored radio scene time to play. Do not fast-forward or overwrite it.
   await check(()=>subtitleQueue.length===0&&subtitleT<=0,'subtitle queue did not finish',null,ms);
 }
 async function shootArena(id){
   await check(id=>STG.enc[id].state==='active','arena did not start',id,30000);
   const dual=await ev(()=>player.arms.LEFT.kind===ARM.GUN&&!player.arms.LEFT.lost);
   if(dual)await page.mouse.down({button:'left'});
   await page.mouse.down({button:'right'});
   try{
     const t0=Date.now();let lastLog=0;
     while(Date.now()-t0<170000){
       const s=await ev(id=>{
         if(STG.enc[id].state==='cleared')return {done:true};
         if(state!==S.HUMAN||player.hp<=0||STG.fade)return {dead:true};
         const en=STG.enc[id].enemies.filter(e=>e.state!==E.DEAD).sort((a,b)=>a.group.position.distanceTo(playerPos)-b.group.position.distanceTo(playerPos))[0];
         if(!en){keys.KeyS=false;return {};}
         const p=en.group.position,dx=p.x-playerPos.x,dz=p.z-playerPos.z,d=Math.hypot(dx,dz);
         yaw=Math.atan2(-dx,-dz);pitch=Math.atan2(1.3-(playerPos.y+EYE),d);
         // Back up if a clear space exists. Real gun damage and enemy AI remain enabled.
         const bx=playerPos.x-dx/(d||1)*1.2,bz=playerPos.z-dz/(d||1)*1.2;
         keys.KeyS=d<9&&stageWalkable(bx,bz,false);
         keys.KeyW=d>17&&stageWalkable(playerPos.x+dx/d,playerPos.z+dz/d,false);
         const rx=-dz/(d||1),rz=dx/(d||1),right=stageWalkable(playerPos.x+rx*1.2,playerPos.z+rz*1.2,false),left=stageWalkable(playerPos.x-rx*1.2,playerPos.z-rz*1.2,false);
         keys.KeyD=d<12&&right;keys.KeyA=d<12&&!right&&left;
         return {hp:player.hp,dist:d,dodge:d<3&&player.resource>=1&&player.dodgeT<=0&&en.state===E.WINDUP,arms:['LEFT','RIGHT'].map(side=>({side,kind:player.arms[side].kind,hp:player.arms[side].hp,lost:player.arms[side].lost,extra:asuraArms.filter(a=>a.side===side&&!a.st.lost).length})),enemies:STG.enc[id].enemies.filter(e=>e.state!==E.DEAD).map(e=>({hp:e.hp,state:e.state}))};
       },id);
       if(s.done)break;
       assert(!s.dead,'player died during '+id);
       if(Date.now()-lastLog>5000){console.log('COMBAT',id,JSON.stringify(s));lastLog=Date.now();}
       if(s.dodge){await key('ShiftLeft',100);}
       // A destroyed main arm no longer responds to held fire; click to fire remaining Asura arms.
       for(const arm of s.arms||[]){if(!arm.lost||!arm.extra)continue;const button=arm.side==='LEFT'?'left':'right';await page.mouse.up({button});await page.mouse.down({button});}
       await wait(100);
     }
   }finally{await page.mouse.up({button:'right'});if(dual)await page.mouse.up({button:'left'});await ev(()=>{keys.KeyW=keys.KeyS=keys.KeyA=keys.KeyD=false;});}
   await check(id=>STG.enc[id].state==='cleared','combat not cleared '+id,id,15000);
 }
 try{
   await key('KeyH');await check(()=>STG.area==='safe'&&!STG.fade,'safe entry');
   await use('会話する');
   const labels=await ev(()=>STG.dialog.spec.choices.map(c=>c.label));
   const index=labels.indexOf('MS-01 初任務（試遊）');assert(index>=0,'stage not selectable');
   for(let i=0;i<index;i++)await key('KeyS',130);
   await key('KeyF');await use('試験区画へ進む');
   await check(()=>STG.area==='ms-01'&&!STG.fade,'MS-01 entry');
   await use('金庫の鍵を受け取る');await quiet();
   await walk(0,-5.4);await quiet();
   await face(0,-7);await key('Space',800);
   await check(()=>STG.prog.flags.crateGone,'kick did not move crate');
   await quiet();
   if(route==='wall'){
     await walk(8,-28.5);await face(8,-30);await key('Space',1200);
     await check(()=>STG.prog.flags.wallGone&&STG.prog.done.keys,'wall shortcut');
     await quiet();
     await walk(8,-48,0.35);
   }else{
     await use('金庫を開けて管理室の鍵を取る');await quiet();
     await use('上から二段目を調べる');await quiet();
     await use('三段目を調べる');await quiet();
     await use('管理室の机から保管室の鍵を取る');
     await use('出口の鍵を取る');await quiet();
     if(route==='intimidate'){
       await use('悪態をつく');await quiet();
       assert(await ev(()=>STG.prog.flags.intimidated),'intimidate flag missing');
     }else{
       await use('メモ保管室の鍵を取る');
       await use('暗証番号のメモを読む');await quiet();
     }
     await use('暗証番号を入力する');
     for(const d of '2714')await key('Digit'+d,160);
     await key('Enter',900);
     await check(()=>STG.prog.done.keys&&STG.L.doors.pinGate.open,'pin gate');
     await walk(0,-48,0.35);
   }
   await check(()=>STG.enc.rookieWave.state==='active'&&STG.enc.rookieWave.pending.length===0&&STG.enc.rookieWave.enemies.length>=4,'all four spawn');
   // Kick a red cylinder using the existing F action. No injected enemy damage in the test.
   if(await ev(()=>STG.L.rookie.objects.blast1.g.visible)){
     await walk(0,-51.5,0.35);await face(0,-53);await key('Space',1400);await check(()=>STG.prog.flags.blast1Gone,'first combat cylinder detonated');
   }
   if(!await ev(()=>STG.enc.rookieWave.state==='cleared'))await shootArena('rookieWave');
   await check(()=>STG.prog.done.fight,'fight completion');
   await check(()=>!doorBlocks(STG.L.doors.combatOut),'first exit door finished opening');
   await quiet();
   await use('搬送装置を起動する');await quiet();
   await use('非常停止を解除する');
   await check(()=>STG.prog.done.transport,'transport completion');
   await walk(0,-100);await quiet();
   // Briefly examine the deliberately abundant supply before continuing.
   await face(-3,-100);await wait(1800);await face(3,-102);await wait(1800);
   // Use the supplied body through the real head/possession controls.
   await walk(4,-101.5,0.35);await face(4,-103,0.8);
   await page.keyboard.down('KeyQ');await check(()=>state===S.RISING,'rising');
   await key('Space',250);await page.keyboard.up('KeyQ');
   await check(()=>state===S.HEAD,'head mode');
   await face(4,-103,0.8);
   await check(()=>STG.pick&&STG.pick.corpse&&STG.pick.corpse.arms.LEFT.kind===ARM.GUN&&STG.pick.corpse.arms.RIGHT.kind===ARM.GUN,'supply body prompt');
   await key('KeyF');await check(()=>state===S.HUMAN&&!possess&&player.arms.LEFT.kind===ARM.GUN&&player.arms.RIGHT.kind===ARM.GUN,'possess supply body');
   await walk(0,-120,0.35);await key('KeyZ',650);await shootArena('rookieFinal');
   await check(()=>allMissionsDone(),'all missions done');
   await check(()=>!doorBlocks(STG.L.doors.finalOut),'final exit door finished opening');
   await use('セーフルームへ戻る');
   await check(()=>STG.area==='safe'&&!STG.fade,'safe return');
   await quiet(120000);
   assert.deepEqual(o.errors,[],'browser errors');
   console.log('PASS: full '+route+' walkthrough, safe-to-safe, actual player movement and interactions.');
 }finally{
   await o.ctx.close();await video.saveAs(output);await o.browser.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});
