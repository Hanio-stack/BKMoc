// 実ゲームを1/60秒ずつ進めて各フレームを個別にキャプチャ。補間・重複による60fps化ではない。
// 通常のブラウザテストとは別に、演出確認用の再現シーンを収録する。
const {setup}=require('./bt');
const fs=require('fs'),path=require('path');
(async()=>{
 const o=await setup({query:'?harvest=tentacle',w:960,h:540});
 const {page,ev}=o;
 const dir=path.join(__dirname,'shots','harvest60');fs.mkdirSync(dir,{recursive:true});
 try{
   await o.startBoss();
   await ev(()=>{
     bossSetArm(bossMan,'LEFT',makeArmState(ARM.GUN,{hp:70}));
     bossSetArm(bossMan,'RIGHT',makeArmState(ARM.TENTACLE,{hp:55}));
     bossMan.cooldown=99;bossMan.riseCd=99;bossMan.gunCd=99;applyStun(bossMan,999);
   });
   await o.faceBoss(4);
   // RAFを止め、既存animateを固定ステップで駆動。UI含む実際のページをPNG化。
   await ev(()=>{
      window.__captureRAF=window.requestAnimationFrame;
      window.requestAnimationFrame=()=>0;
   });
   await page.waitForTimeout(120);
   await ev(()=>{clock.getDelta=()=>1/60;});
   let n=0;
   async function frames(count,aim){
      for(let i=0;i<count;i++){
        await ev((aim)=>{
          if(aim){
            let pos;
            if(aim==='floatGun')pos=graftArms.find(g=>g.kind===ARM.GUN&&g.phase==='queued')?.obj.position;
            else if(aim==='floatTentacle')pos=graftArms.find(g=>g.kind===ARM.TENTACLE&&g.phase==='queued')?.obj.position;
            else pos=bossMan.parts[aim]?.getWorldPosition(new THREE.Vector3());
            if(pos){
              const scr=projectToScreen(pos);
              yaw-=Math.max(-0.06,Math.min(0.06,(scr.x-innerWidth/2)*0.0014));
              pitch-=Math.max(-0.06,Math.min(0.06,(scr.y-innerHeight/2)*0.0014));
            }
          }
          animate();
        },aim||null);
        await page.screenshot({path:path.join(dir,String(++n).padStart(5,'0')+'.png'),timeout:10000});
      }
   }
   async function click(btn,expected){
     const got=await ev(()=>selectedTarget?selectedTarget.kind:null);
     if(got!==expected)throw Error('aim mismatch: '+got+' expected '+expected);
     await page.mouse.down({button:btn});await page.mouse.up({button:btn});
   }
   await frames(18);await page.keyboard.down('KeyQ');await frames(24,'LEFT');
   await click('left','part');await frames(32,'LEFT');
   await frames(24,'RIGHT');await click('left','part');await frames(32,'RIGHT');
   await frames(26,'floatGun');await click('right','harvestArm');await frames(35,'floatGun');
   await frames(24,'floatTentacle');await click('right','harvestArm');await frames(32,'floatTentacle');
   await frames(24,'floatGun');await click('left','harvestArm');await frames(30,'floatGun');
   await page.keyboard.up('KeyQ');await frames(65);
   const end=await ev(()=>[state,player.arms.LEFT.kind,player.arms.RIGHT.kind,graftArms.length]);
   if(end[0]!=='HUMAN'||end[1]!=='gun'||end[2]!=='tentacle'||end[3]!==0)throw Error('capture end '+JSON.stringify(end));
   if(o.errors.length)throw Error(o.errors.join('\n'));
   console.log('Captured '+n+' individual 1/60s frames; state='+JSON.stringify(end));
 }finally{await o.browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
