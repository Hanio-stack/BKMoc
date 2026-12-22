// 通常入口 T／罠区画 Shift+T から移動せず、実際に照準と Q で触手腕を取得。
const {setup}=require('./bt');
(async()=>{
 const o=await setup();
 const {page,ev}=o;
 try{
  for(const [key,label,z,side,btn] of [['KeyT','通常入口',10.6,'LEFT','left'],['Shift+KeyT','罠区画入口',-20.4,'RIGHT','right']]){
   await page.keyboard.press(key);await o.wait(300);
   o.expect(label+'で触手腕が2本再生成、初期拳腕',await ev(()=>[LAB.active,severedParts.filter(p=>p.lab&&p.armState.kind===ARM.TENTACLE&&p.expireAt===null).length,player.arms.LEFT.kind,player.arms.RIGHT.kind]),[true,2,'fist','fist']);
   const present=await ev(z=>{const p=severedParts.find(p=>p.lab&&p.armState.kind===ARM.TENTACLE&&Math.abs(p.obj.position.z-(LAB.cz+z))<.01);if(!p)return false;p.el.id='labTentacle';return playerPos.distanceTo(p.obj.position)<CONFIG.risingInteractRange;},z);
   o.expect(label+'の正面に取得可能な触手腕',present,true);
   await o.rise();
   o.expect(label+'の床の触手腕へ実照準',await o.aimAtEl('#labTentacle'),true);
   o.expect(label+'の腕情報',await ev(()=>selectedTarget?.kind==='groundArm'&&selectedTarget.part.armState.kind===ARM.TENTACLE&&document.getElementById('bkArmInfo').textContent.includes('触手腕')),true);
   await page.screenshot({path:__dirname+'/shots/lab_tentacle_'+side+'.png'});
   await o.click(btn);
   o.expect(label+'でQ保持中は浮遊・未装着',await o.waitFor(()=>graftArms.some(g=>g.kind===ARM.TENTACLE&&g.phase==='queued'),3000),true);
   await page.keyboard.up('KeyQ');
   o.expect(label+'でFPS復帰すると触手腕を装着',await o.waitFor(side=>state===S.HUMAN&&player.arms[side].kind===ARM.TENTACLE&&!graftArms.length,4000,side),true);
   o.expect(label+'で耐久最大',await ev(side=>player.arms[side].hp===CONFIG.armMaxHp,side),true);
  }
  await page.keyboard.press('KeyG');await o.wait(300);
  o.expect('ハブ帰還で検証室の腕は残らない',await ev(()=>[LAB.active,severedParts.filter(p=>p.lab).length,graftArms.length]),[false,0,0]);
 }catch(e){o.failures++;console.error(e);}
 finally{await o.finish();}
})().catch(e=>{console.error(e);process.exit(1);});
