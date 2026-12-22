// 旧回収方式の保存／比較用URL。変更前は通常URLで同じ入力を検証できる。
const {setup}=require('./bt');
(async()=>{
 const o=await setup({query:process.env.BK_HARVEST_LEGACY_BASELINE==='1'?'':'?harvest=legacy'});
 const {page,ev}=o;
 try{
  o.expect('旧方式が有効',await ev(()=>harvestLegacy),true);
  await o.startBoss();
  await ev(()=>{bossSetArm(bossMan,'LEFT',makeArmState(ARM.GUN,{hp:70}));bossMan.cooldown=99;bossMan.riseCd=99;bossMan.gunCd=99;applyStun(bossMan,999);});
  await o.faceBoss(3.7);await o.rise();
  await o.tagTarget('LEFT','legacyL');o.expect('腕に照準',await o.aimAtEl('#legacyL'),true);
  await o.click('left');
  o.expect('旧方式はQ保持中に即吸着し、予約マーカーなし',await o.waitFor(()=>state===S.RISING&&player.arms.LEFT.kind===ARM.GUN&&!graftArms.length&&!document.querySelector('.harvest-arm'),4000),true);
  o.expect('耐久保持',await ev(()=>player.arms.LEFT.hp),70);
  await page.screenshot({path:__dirname+'/shots/harvest_legacy.png'});
  await page.keyboard.up('KeyQ');
  o.expect('旧方式から正常復帰',await o.waitFor(()=>state===S.HUMAN&&!graftArms.length,3000),true);
  await page.keyboard.press('KeyG');await o.wait(250);
  o.expect('旧方式はリセット後も維持、残留なし',await ev(()=>[harvestLegacy,graftArms.length,harvestRetracts.length]),[true,0,0]);
 }catch(e){o.failures++;console.error(e);}
 finally{await o.finish();}
})().catch(e=>{console.error(e);process.exit(1);});
