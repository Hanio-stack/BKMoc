// BK 検証室：落とし穴／剣山。物理シミュレーションではなく既存の投げ・拘束・死体処理を使用。
const LAB_TRAPS = {
  extension: 14,
  pit: { x: -5.5, z: -24.5, w: 4.6, d: 4.6, depth: 6 },
  spike: { x: 5.5, z: -24.5, w: 3.8, d: 3.8, height: 1.5 },
  playerFall: null,
};
function labTrapRect(spec) {
  return { x0: LAB.cx + spec.x - spec.w / 2, x1: LAB.cx + spec.x + spec.w / 2,
           z0: LAB.cz + spec.z - spec.d / 2, z1: LAB.cz + spec.z + spec.d / 2 };
}
function labTrapBounds() {
  return { x0: LAB.cx - LAB.hw, x1: LAB.cx + LAB.hw,
           z0: LAB.cz - LAB.hd - LAB_TRAPS.extension, z1: LAB.cz + LAB.hd };
}
function labTrapInside(r, x, z, margin = 0) {
  return x >= r.x0 - margin && x <= r.x1 + margin && z >= r.z0 - margin && z <= r.z1 + margin;
}
function labTrapBlocked(x, z, margin) {
  const r = labTrapBounds();
  return x < r.x0 + margin || x > r.x1 - margin || z < r.z0 + margin || z > r.z1 - margin;
}
function labTrapFloor(x0, x1, z0, z1, y, mat) {
  if (x1 <= x0 || z1 <= z0) return;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),mat);
  m.rotation.x = -Math.PI/2; m.position.set((x0+x1)/2,y,(z0+z1)/2); scene.add(m);
}
function buildLabTraps() {
  const bounds = labTrapBounds(), p = labTrapRect(LAB_TRAPS.pit), s = labTrapRect(LAB_TRAPS.spike);
  const oldBack = LAB.cz - LAB.hd;
  const mat = new THREE.MeshLambertMaterial({color:0x252a30});
  // 穴の領域に平面を置かず、実際に下が見える四つの床で囲む。
  labTrapFloor(bounds.x0,bounds.x1,bounds.z0,p.z0,.004,mat);
  labTrapFloor(bounds.x0,bounds.x1,p.z1,oldBack,.004,mat);
  labTrapFloor(bounds.x0,p.x0,p.z0,p.z1,.004,mat);
  labTrapFloor(p.x1,bounds.x1,p.z0,p.z1,.004,mat);
  const pitWall = new THREE.MeshLambertMaterial({color:0x1d252b});
  const rim = new THREE.MeshLambertMaterial({color:0xbc8d36});
  function box(w,h,d,x,y,z,m) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); b.position.set(x,y,z);scene.add(b);return b;
  }
  const depth = LAB_TRAPS.pit.depth, pcx=(p.x0+p.x1)/2, pcz=(p.z0+p.z1)/2;
  const pw=p.x1-p.x0,pd=p.z1-p.z0;
  box(.18,depth,pd+.18,p.x0-.09,-depth/2,pcz,pitWall);
  box(.18,depth,pd+.18,p.x1+.09,-depth/2,pcz,pitWall);
  box(pw,depth,.18,pcx,-depth/2,p.z0-.09,pitWall);
  box(pw,depth,.18,pcx,-depth/2,p.z1+.09,pitWall);
  box(pw,.12,pd,pcx,-depth-.06,pcz,new THREE.MeshLambertMaterial({color:0x080b0d}));
  for(const x of [p.x0-.08,p.x1+.08])box(.16,.035,pd+.32,x,.03,pcz,rim);
  for(const z of [p.z0-.08,p.z1+.08])box(pw,.035,.16,pcx,.03,z,rim);
  const scx=(s.x0+s.x1)/2,scz=(s.z0+s.z1)/2;
  const base = new THREE.MeshLambertMaterial({color:0x393b40});
  box(s.x1-s.x0,.18,s.z1-s.z0,scx,.09,scz,base);
  const needle = new THREE.MeshLambertMaterial({color:0xb0bac0,flatShading:true});
  const geo = new THREE.ConeGeometry(.20,LAB_TRAPS.spike.height-.18,5);
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const m=new THREE.Mesh(geo,needle);m.position.set(s.x0+.38+i*(s.x1-s.x0-.76)/4,
      (LAB_TRAPS.spike.height+.18)/2,s.z0+.38+j*(s.z1-s.z0-.76)/4);scene.add(m);
  }
  for(const [x,label,sub] of [[pcx,'PIT','FATAL FALL'],[scx,'SPIKES','IMPALING TRAP']]){
    const sign=makeTextPlane([{text:label,size:72,color:'#f4c66c'},{text:sub,size:36,color:'#d0d9df'}],3.7,1.15,{bg:'#20262b'});
    sign.position.set(x,2.0,bounds.z0+.29);scene.add(sign);
  }
}
function clearLabTraps() { LAB_TRAPS.playerFall = null; }
// 線分対AABB。高速投げでも針の当たり判定を通り抜けない。高さ判定も含む。
function labTrapHit(a,b,rect,loY,hiY,margin=0) {
  let t0=0,t1=1;
  for(const [k,lo,hi] of [['x',rect.x0-margin,rect.x1+margin],['y',loY,hiY],['z',rect.z0-margin,rect.z1+margin]]){
    const d=b[k]-a[k];
    if(Math.abs(d)<1e-8){if(a[k]<lo||a[k]>hi)return null;continue;}
    let u=(lo-a[k])/d,v=(hi-a[k])/d;if(u>v)[u,v]=[v,u];
    t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1)return null;
  }
  return t0;
}
function labTrapEnemy(en, from) {
  if(!LAB.active || !en.lab || en.boss || en.state===E.DEAD || en.state===E.GRABBED)return false;
  const pos=en.group.position, pit=labTrapRect(LAB_TRAPS.pit), spike=labTrapRect(LAB_TRAPS.spike);
  // 穴の上を飛び越すだけでは死亡しない。足が床高さまで下がると落下開始。
  const pitT=labTrapHit(from,pos,pit,-100,0.04);
  // 足元が針の高さより上なら衝突しない。身体の幅も考慮する。
  const spikeT=labTrapHit(from,pos,spike,-.05,LAB_TRAPS.spike.height,.22);
  if(pitT===null && spikeT===null)return false;
  const fell=pitT!==null&&(spikeT===null||pitT<=spikeT);
  const t=fell?pitT:spikeT;
  pos.lerpVectors(from,pos,t);
  if(fell){
    pos.x=THREE.MathUtils.clamp(pos.x,pit.x0+.18,pit.x1-.18);
    pos.z=THREE.MathUtils.clamp(pos.z,pit.z0+.18,pit.z1-.18);
    pos.y=0;
  }else{
    // 接触した針の上に構えを固定。取得判定は死体オブジェクトで管理する。
    pos.x=THREE.MathUtils.clamp(pos.x,spike.x0+.42,spike.x1-.42);
    pos.z=THREE.MathUtils.clamp(pos.z,spike.z0+.42,spike.z1-.42);
  }
  en.hp=0; en.throwVel=null; en.tetherVel.set(0,0,0);
  killEnemy(en,{pit:fell,impaled:!fell});
  if(tentHold?.enemy===en)detachTentacle(); // 死亡状態を変えず、触手のみ片付ける
  return true;
}
function labTrapPoseCorpse(c) {
  // フィジックスは本番で行う。モックは斜めに倒れた胴体を針の中に固定する。
  c.group.position.y=LAB_TRAPS.spike.height-.23;
  // 既存死体は座位（脚が既に水平）なので胴体だけ寝かせ、脚を立てない。
  c.body.rotation.set(-Math.PI/2+.10,0,.05);
  c.group.rotation.z=.06;
  c.group.updateMatrixWorld(true);
}
function labTrapBlood(en) {
  const at=en.group.position.clone();at.y=LAB_TRAPS.spike.height;
  // 衝突点から血のしぶき。既存debrisの重力・寿命処理を再利用する。
  for(let i=0;i<42;i++){
    const sz=.028+Math.random()*.048;
    const obj=new THREE.Mesh(new THREE.SphereGeometry(sz,5,4),
      new THREE.MeshBasicMaterial({color:i%3===0?0x8c1718:0xc63434,transparent:true}));
    obj.position.copy(at).add(new THREE.Vector3((Math.random()-.5)*.35,.04,(Math.random()-.5)*.35));scene.add(obj);
    debris.push({obj,vel:new THREE.Vector3((Math.random()-.5)*5,4+Math.random()*7,(Math.random()-.5)*5),
      spin:new THREE.Vector3(),rest:false,life:.55+Math.random()*.65});
  }
  spawnFleshBurst(at,8,5.0,new THREE.Vector3(0,1,0),.9);
  spawnBloodDecal(at.x,at.z,.90,.9);
}
function labTrapPitXP(en,neck) {
  // 落下で消える身体にXPが取り残されないよう最寄りの縁に出す（通常のXP処理は共通）。
  const p=labTrapRect(LAB_TRAPS.pit), at=neck.clone();
  const edges=[[Math.abs(at.x-p.x0),'x',p.x0-.35],[Math.abs(at.x-p.x1),'x',p.x1+.35],
               [Math.abs(at.z-p.z0),'z',p.z0-.35],[Math.abs(at.z-p.z1),'z',p.z1+.35]];
  edges.sort((a,b)=>a[0]-b[0]);at[edges[0][1]]=edges[0][2];at.y=1.0;
  upgOnEnemyKilled(en,at);
}
function labTrapPlayer(rdt) {
  if(!LAB.active)return;
  if(LAB_TRAPS.playerFall){
    const fall=LAB_TRAPS.playerFall;fall.t+=rdt;
    playerPos.y=-Math.min(LAB_TRAPS.pit.depth-1.4,10*fall.t*fall.t);
    return;
  }
  if(player.hp<=0 || state===S.POSSESS)return;
  const p=labTrapRect(LAB_TRAPS.pit);
  // 頭のジャンプで越える場合は足が着くまで判定しない。
  if(state===S.HEAD&&headH>CONFIG.headRestHeight+.1)return;
  if(!labTrapInside(p,playerPos.x,playerPos.z))return;
  LAB_TRAPS.playerFall={t:0};
  player.hp=0; player.dodgeT=0; player.invuln=0; player.attack=null; player.recoverT=0;
  player.guard=false; clearBodySpeed(); detachTentacle(); cancelArmGrafts();
  window.BKQuality?.setDeathReason('落とし穴');
  if(state===S.HEAD){headDead=true;headVy=0;}
  addShake(.35); doFlash(.45,'#ff3b30'); showFeedback('FALL — [T] RETRY','#ff6b5e',40);
}
