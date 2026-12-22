// ゲームの実際の更新/描画を1/60秒ずつ進め、入力による戦闘を各フレーム収録する。
// 自動照準は収録用。敵AI・HP・攻撃判定は変更しない。
const {open}=require('./h');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const o=await open({query:'?harvest=tentacle',w:960,h:540});
 const {page}=o,ev=(fn,arg)=>page.evaluate(fn,arg);
 const dir=path.join(__dirname,'shots','speed60');fs.mkdirSync(dir,{recursive:true});
 const dry=process.env.BK_DRY==='1';
 let n=0,walking=false,button='left',hits=0;
 try{
  await ev(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(150);
  await ev(()=>{clock.getDelta=()=>1/60;});
  await page.keyboard.press('KeyT');await page.keyboard.press('Digit1');await page.keyboard.press('Digit6');
  await ev(()=>{const en=LAB.enemies[1];playerPos.set(en.home.x,0,en.home.z+3.8);yaw=0;pitch=0;});
  const cdp=await o.ctx.newCDPSession(page);
  async function frame(){
    await ev(()=>animate());n++;
    if(!dry){const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:true,captureBeyondViewport:false});fs.writeFileSync(path.join(dir,String(n).padStart(5,'0')+'.jpg'),Buffer.from(shot.data,'base64'));}
    if(n%60===0)console.log('Captured',n,await ev(()=>({remaining:bodySpeedRemaining,hp:LAB.enemies.slice(1,4).map(e=>e.hp),state:state,attack:player.attack?.type})));
  }
  async function frames(k){for(let i=0;i<k;i++)await frame();}
  async function walk(yes){if(yes===walking)return;walking=yes;await page.keyboard[yes?'down':'up']('KeyW');}
  await frames(45);
  await page.keyboard.press('KeyZ');
  for(let i=0;i<300;i++){
    // 各フレームで最寄りの生存敵を探し、FPSカメラを滑らかに向ける。
    const d=await ev(()=>{
      const alive=LAB.enemies.slice(1,4).filter(en=>en.state!==E.DEAD&&en.hp>0);
      const target=alive.sort((a,b)=>a.group.position.distanceTo(playerPos)-b.group.position.distanceTo(playerPos))[0];
      if(!target||inFinisher())return {walk:false,attack:false};
      const dx=target.group.position.x-playerPos.x,dz=target.group.position.z-playerPos.z;
      const aim=Math.atan2(-dx,-dz);
      const delta=Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw));
      yaw+=Math.max(-.10,Math.min(.10,delta));
      const dist=Math.hypot(dx,dz);
      return {walk:dist>2.05&&Math.abs(delta)<.35,attack:dist<=2.35&&Math.abs(delta)<.25&&canCancelNow()&&player.hp>0};
    });
    await walk(d.walk);
    if(d.attack){await page.mouse.click(480,270,{button});button=button==='left'?'right':'left';hits++;}
    await frame();
  }
  await walk(false);
  await frames(75);
  const result=await ev(()=>({active:bodySpeedActive(),remaining:bodySpeedRemaining,used:player.skill.used,enemies:LAB.enemies.slice(1,4).map(e=>({hp:e.hp,state:e.state})),playerHp:player.hp}));
  if(result.active||!result.used||result.enemies.every(e=>e.hp===100)||o.errors.length)throw Error(JSON.stringify({result,errors:o.errors}));
  console.log(JSON.stringify({frames:n,inputs:hits,result,errors:o.errors}));
 }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
