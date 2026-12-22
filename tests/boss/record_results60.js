// Deterministic 60-frame-per-second proof of result transitions, recorded from real game.
const {open}=require('./h'),fs=require('node:fs'),path=require('node:path');
(async()=>{
 const o=await open({w:960,h:540,query:'?harvest=tentacle'}),{page}=o;
 const cdp=await o.ctx.newCDPSession(page);
 const ev=(f,a)=>page.evaluate(f,a);
 const dir=path.join(__dirname,'shots','results60');fs.mkdirSync(dir,{recursive:true});let i=0;
 const cap=async n=>{for(let v=0;v<n;v++){
  await ev(()=>animate());const s=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:87,fromSurface:true});fs.writeFileSync(path.join(dir,String(++i).padStart(5,'0')+'.jpg'),Buffer.from(s.data,'base64'));
 }};
 try {
  await ev(()=>{window.requestAnimationFrame=()=>0;clock.getDelta=()=>1/60;BKUpg.reset();startLab();const r=labTrapRect(LAB_TRAPS.pit);playerPos.set((r.x0+r.x1)/2,0,r.z1+.9);yaw=0;pitch=-.38;});
  await cap(12);await page.keyboard.down('KeyW');await cap(24);await page.keyboard.up('KeyW');await cap(91);
  if(!await ev(()=>BKResult.snapshot()?.kind==='death'&&BKResult.snapshot().ready))throw Error('pit death missing');
  await cap(48);await page.keyboard.press('KeyF');await cap(34);
  // Clear-stage fixture: existing actual stage, mission/position and elapsed run counter prepared via frames.
  await ev(()=>{stageEnterArea('1-2');for(const m of STG.def.missions)STG.prog.done[m.id]=true;
    player.hp=73;player.arms.LEFT=makeArmState(ARM.TENTACLE,{hp:63});player.arms.RIGHT=makeArmState(ARM.GUN,{hp:42});player.skill=makeBodySkill(SKILL.SPEED);player.skill.used=true;updateArmVisuals();
    // Use actual XP collection path for preview, not a fake displayed number.
    upgGainXp(125,playerPos);BKResult.detect(72.35);const g=STG.def.goal;placePlayer(g.x,g.z+.7,0);});
  await cap(18);await page.keyboard.press('KeyF');await cap(242);
  if(!await ev(()=>BKResult.snapshot()?.ready&&BKResult.snapshot().xp===125))throw Error('clear missing');
  if(o.errors.length)throw Error(o.errors.join('\n'));
  console.log('FRAMES',i);
 }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
