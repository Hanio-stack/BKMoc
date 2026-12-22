// ゲームの実際の更新/描画を1/60秒ずつ進め、入力による戦闘を各フレーム収録する。
// 自動照準は収録用。敵AI・HP・攻撃判定・耐久値は変更しない。
const {open}=require('./h');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const o=await open({query:'?harvest=tentacle',w:960,h:540});
 const {page}=o,ev=(fn,arg)=>page.evaluate(fn,arg);
 const dir=path.join(__dirname,'shots','speed60');fs.mkdirSync(dir,{recursive:true});
 const dry=process.env.BK_DRY==='1';
 let n=0,walking=false,button='left',inputs=0;
 try{
  await ev(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(150);
  await ev(()=>{clock.getDelta=()=>1/60;});
  await page.keyboard.press('KeyT');await page.keyboard.press('Digit1');await page.keyboard.press('Digit6');
  await page.mouse.move(480,270);
  // 同じ3体区画。開始位置と視点を固定。配列から消えた敵も参照を残して撃破数を検証。
  await ev(()=>{window.__speedTargets=LAB.enemies.slice(1,4);window.__speedTarget=null;
    const en=__speedTargets[0];playerPos.set(en.home.x,0,en.home.z+3.8);yaw=0;pitch=0;});
  const cdp=await o.ctx.newCDPSession(page);
  const status=()=>ev(()=>({remaining:bodySpeedRemaining,hp:__speedTargets.map(e=>e.hp),dead:__speedTargets.filter(e=>e.state===E.DEAD&&e.hp===0).length,arms:['LEFT','RIGHT'].map(s=>player.arms[s].hp),state,attack:player.attack?.type,playerHp:player.hp}));
  async function frame(){
    await ev(()=>animate());n++;
    if(!dry){const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:true,captureBeyondViewport:false});fs.writeFileSync(path.join(dir,String(n).padStart(5,'0')+'.jpg'),Buffer.from(shot.data,'base64'));}
    if(n%60===0)console.log('Captured',n,await status());
  }
  async function frames(k){for(let i=0;i<k;i++)await frame();}
  async function walk(yes){if(yes===walking)return;walking=yes;await page.keyboard[yes?'down':'up']('KeyW');}
  await frames(45);
  const before=await status();
  await page.keyboard.press('KeyZ');
  let killDuring=0;
  for(let i=0;i<300;i++){
    // 生存中の同じ敵を追う。次の敵には前の敵の撃破後に移る。
    const d=await ev(()=>{
      // 回避無敵の敵を殴り続けず、攻撃可能な別の敵を狙う。
      const alive=__speedTargets.filter(en=>en.state!==E.DEAD&&en.hp>0&&en.state!==E.DODGE);
      if(!alive.includes(__speedTarget))__speedTarget=alive.sort((a,b)=>a.group.position.distanceTo(playerPos)-b.group.position.distanceTo(playerPos))[0];
      const target=__speedTarget;
      if(!target||inFinisher())return {walk:false,attack:false};
      const dx=target.group.position.x-playerPos.x,dz=target.group.position.z-playerPos.z;
      const aim=Math.atan2(-dx,-dz);
      const delta=Math.atan2(Math.sin(aim-yaw),Math.cos(aim-yaw));
      // ロック中のマウス移動イベント（視点だけ）
      document.dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:-Math.max(-.12,Math.min(.12,delta))/CONFIG.mouseSensitivity,movementY:0}));
      const dist=Math.hypot(dx,dz);
      const actual=findTargetEnemy(CONFIG.punchRange,CONFIG.punchAngle);
      const clear=actual&&actual.state!==E.DODGE;
      return {walk:dist>(clear?1.75:1.05)&&Math.abs(delta)<.35,
        attack:dist<=2.18&&Math.abs(delta)<.20&&canCancelNow()&&clear&&player.hp>0};
    });
    await walk(d.walk);
    if(d.attack){await page.mouse.down({button});await page.mouse.up({button});button=button==='left'?'right':'left';inputs++;}
    await frame();
    if(i<299)killDuring=(await status()).dead;
  }
  await walk(false);
  const endOfSpeed=await status();
  await frames(90);
  const result=await status();
  if(killDuring<1||result.remaining>0||endOfSpeed.arms.some((v,i)=>v!==before.arms[i])||o.errors.length)throw Error(JSON.stringify({killDuring,before,endOfSpeed,result,errors:o.errors}));
  console.log(JSON.stringify({frames:n,inputs,killDuring,before,endOfSpeed,result,errors:o.errors}));
 }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
