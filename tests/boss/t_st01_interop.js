// ST-01: browser integration tests and optional true fixed-step 60fps capture.
const {setup}=require('./bt');
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
  const capture=process.env.BK_ST01_VIDEO==='1';
  const o=await setup({w:960,h:540});
  const {page,ev}=o;
  const dir=path.join(__dirname,'shots','st01-frames');
  if(capture)fs.mkdirSync(dir,{recursive:true});
  let n=0;
  const snap=()=>ev(()=>BKST01.snapshot());
  const key=async k=>page.keyboard.press(k);
  const click=async()=>{await page.mouse.down({button:'left'});await page.mouse.up({button:'left'});};
  const check=async(label,fn,expected)=>{const v=await ev(fn);assert.deepEqual(v,expected,label);console.log('OK '+label);};
  async function frames(count,turn=0){
    if(!capture){await page.waitForTimeout(Math.max(100,Math.min(1500,count*1000/60)));return;}
    for(let i=0;i<count;i++){
      await ev(turn=>{yaw+=turn;animate();},turn);
      await page.screenshot({path:path.join(dir,String(++n).padStart(5,'0')+'.png'),timeout:15000});
    }
  }
  try{
    await key('KeyH');
    assert(await o.waitFor(()=>STG.area==='safe'&&!STG.fade,15000),'safe room loaded');
    await check('two researchers and extra observation room',()=>[STG.L.st01.actors.length,STG.def.spaces.some(s=>s.id==='st01-booth'),STG.def.windows.filter(w=>w.axis==='z'&&w.at===7).length],[2,true,1]);
    await ev(()=>{playerPos.set(STG.L.X(0),0,STG.L.Z(3.0));yaw=0;pitch=0;});
    if(capture){await ev(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(100);await ev(()=>{clock.getDelta=()=>1/60;});await frames(18);await frames(36,Math.PI/36);}
    else await ev(()=>{yaw=Math.PI;});
    await page.keyboard.down('KeyW');await frames(32);await page.keyboard.up('KeyW');
    // Test may run at low actual fps; position deterministically in prompt range if needed.
    if(!capture)await ev(()=>{playerPos.set(STG.L.X(0),0,STG.L.Z(5.15));yaw=Math.PI;});
    await frames(20);
    await check('F prompt',()=>STG.pick&&STG.pick.label,'聞く');
    await key('KeyF');await frames(30);
    await check('conversation starts at A line 1',()=>[BKST01.snapshot().mode,BKST01.snapshot().line,BKST01.snapshot().shot],['talk',0,'A']);
    await check('movement and attack locked',()=>[stageLocksMove(),stageBlocksMouse(),stageBlocksLook()],[true,true,true]);
    const before=await ev(()=>playerPos.toArray());
    await page.keyboard.down('KeyW');await frames(25);await page.keyboard.up('KeyW');
    await check('player stays in place',()=>playerPos.toArray(),before);
    await click();await frames(60);
    await check('left click goes to B',()=>[BKST01.snapshot().line,BKST01.snapshot().shot],[1,'B']);
    await key('Escape');await frames(30);
    await check('Escape resets conversation, opens shutter',()=>[BKST01.snapshot().mode,BKST01.snapshot().line,BKST01.snapshot().done,BKST01.snapshot().shutter],['idle',0,false,3.68]);
    await check('normal UI restored',()=>document.body.classList.contains('st01-active'),false);
    await key('KeyF');await frames(20);
    await check('restart is line 1',()=>[BKST01.snapshot().mode,BKST01.snapshot().line],['talk',0]);
    const lines=await ev(()=>BKST01.lines);
    for(let i=0;i<lines.length;i++){
      await check('line '+(i+1),()=>[BKST01.snapshot().line,document.querySelector('#st01-line').textContent],[i,lines[i][1]]);
      // Subtitle hold: 60 unique simulation frames per second, enough to read each line.
      await frames(capture?Math.max(105,Math.ceil(lines[i][1].length/17*60)):8);
      await click();
    }
    await check('ending look at player',()=>BKST01.snapshot().mode,'look');
    if(!capture){await page.waitForTimeout(100);
    await key('Escape');await frames(25);
    await check('ending can be interrupted',()=>[BKST01.snapshot().mode,BKST01.snapshot().done],['idle',false]);
    // Second full run only for the non-recording test. For capture, restart then complete quickly.
    await key('KeyF');await frames(12);
    for(let i=0;i<lines.length;i++){await click();if(capture&&i===0)await frames(15);}
    } if(capture){await frames(50);await frames(24);await frames(65);}else await page.waitForTimeout(2200);
    await check('shutter closes and game resumes',()=>[BKST01.snapshot().mode,BKST01.snapshot().done,BKST01.snapshot().shutter,document.body.classList.contains('st01-active')],['idle',true,1.8,false]);
    await check('normal movement unlocked',()=>stageLocksMove(),false);
    await check('no prompt after completion',()=>STG.pick&&STG.pick.label,null);
    await ev(()=>{playerPos.set(STG.L.X(-5.2),0,STG.L.Z(0));yaw=Math.PI/2;pitch=0;});
    await frames(capture?10:20);
    await check('existing reception still works',()=>STG.pick&&STG.pick.label,'会話する');
    await key('KeyF');await frames(capture?10:20);
    await check('existing reception dialog opens',()=>!!STG.dialog,true);
    // Normal F interaction must still select a stage and leave the safe room after completing ST-01.
    await key('KeyF');
    assert(await o.waitFor(()=>STG.selected==='1-1'&&!STG.dialog,6000),'reception selects 1-1 after ST-01');
    console.log('OK reception stage choice after ST-01');
    await ev(()=>{playerPos.set(STG.L.X(0),0,STG.L.Z(-5.4));yaw=0;pitch=0;});
    assert(await o.waitFor(()=>STG.pick&&STG.pick.label==='試験区画へ進む',6000),'stage door prompt');
    await key('KeyF');
    assert(await o.waitFor(()=>STG.area==='1-1'&&!STG.fade,15000),'stage entered after ST-01');
    console.log('OK stage 1-1 entry after ST-01');
    await check('conversation state reset on leaving safe room',()=>[BKST01.snapshot().mode,BKST01.snapshot().done,document.body.classList.contains('st01-active')],['idle',false,false]);
    await key('KeyG');await o.wait(500);
    await key('KeyH');
    assert(await o.waitFor(()=>STG.area==='safe'&&!STG.fade,15000),'safe room can be reentered after G');
    await ev(()=>{playerPos.set(STG.L.X(0),0,STG.L.Z(5.15));yaw=Math.PI;pitch=0;});
    assert(await o.waitFor(()=>STG.pick&&STG.pick.label==='聞く',6000),'ST-01 eligible again on return');
    await key('KeyF');
    assert(await o.waitFor(()=>BKST01.snapshot().mode==='talk',4000),'ST-01 can start again on return');
    await key('Escape');
    await o.waitFor(()=>BKST01.snapshot().mode==='idle',4000);
    console.log('OK safe room return and ST-01 replay/interrupt');
    assert.deepEqual(o.errors,[],'browser errors');
    console.log('ST-01 checks passed; captured '+n+' unique 1/60s frames');
  }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
