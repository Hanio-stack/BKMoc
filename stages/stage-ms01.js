'use strict';
/* MS-01: isolated prototype on the existing BKMoc stage engine. */
(() => {
  const ID='ms-01';
  const R=(id,r,name,h=4)=>({id,type:'room',r,name,h,tone:'cold'});
  const C=(id,r)=>({id,type:'corridor',r,tone:'cold'});
  const D=(id,at,from,to,extra={})=>({id,axis:'x',at,from,to,h:2.6,style:'hatch',...extra});
  const side=(id,at,from,to,extra={})=>({id,axis:'z',at,from,to,h:2.6,style:'hatch',...extra});
  const sign=(x,z,lines,face='s')=>({type:'sign',x,z,y:2.6,face,w:2.5,h:0.6,lines,style:'plate'});
  const def={
    id:ID,label:'MS-01 初任務（試遊）',title:'新人研究員の試験',kind:'stage',selectable:true,speaker:'新人研究員',
    origin:[1800,0,0],fog:{color:0x080b10,near:4,far:44},ambient:{hemi:0.53,dir:0.19},
    spawn:{x:0,z:6,yaw:0,arms:['fist','gun']},
    spaces:[
      R('entry',[-5,5,0,10],'試験受付'),
      {id:'obs1',type:'view',r:[5.6,10,1,9],h:3.5,tone:'cold'},
      C('direct',[-2,2,-15,1]),R('crateAlcove',[1,5,-9,-5],'資材置き場',3),C('detour',[1,9,-4,0]),C('detour2',[6,10,-13,-3]),C('detour3',[1,10,-16,-12]),
      R('hub',[-11,11,-35,-14],'鍵管理区画'),
      C('west',[-17,-10,-21,-17]),R('safeRoom',[-27,-16,-27,-12],'金庫室'),
      C('east',[10,17,-26,-22]),R('office',[16,27,-28,-15],'管理室'),
      C('storeWay',[-15,-10,-32,-28]),R('storage',[-25,-14,-43,-27],'保管室'),
      C('memoWay',[10,17,-33,-29]),R('memo',[16,25,-44,-31],'暗証番号保管室'),
      {id:'obs2',type:'view',r:[-7,-1,-41,-35.6],h:3.5,tone:'cold'},
      C('normal',[-2,2,-43,-34]),C('breach',[6,10,-43,-34]),
      R('combat',[-12,12,-66,-42],'人体活用試験',5.2),
      C('next',[-2,2,-73,-65]),R('transfer',[-8,8,-87,-72],'搬送設備',4.8),
      C('transferWay',[5,9,-93,-83]),C('transferJoin',[0,9,-95,-91]),
      R('supply',[-6,6,-108,-94],'補給区画'),
      C('bossWay',[-2,2,-115,-107]),R('final',[-14,14,-144,-114],'最終試験場',6),
      C('out',[-2,2,-153,-143]),R('exit',[-5,5,-161,-152],'試験終了')
    ],
    windows:[
      {axis:'z',at:5,from:2,to:8,y0:0.9,y1:2.8,style:'glass'},
      {axis:'z',at:5.6,from:2,to:8,y0:0.9,y1:2.8,style:'glass'},
      {axis:'x',at:-35,from:-7,to:-2.5,y0:0.9,y1:2.8,style:'glass'},
      {axis:'x',at:-35.6,from:-7,to:-2.5,y0:0.9,y1:2.8,style:'glass'}
    ],
    researchers:[{x:6.7,z:5,face:'w',pose:'clip',look:true},{x:8.1,z:6.1,face:'w',pose:'clip'},
      {x:-4,z:-37.0,face:'s',pose:'clip',look:true},{x:-5.0,z:-37.0,face:'s',pose:'clip'}],
    doors:[
      side('safeLock',-11,-21,-17),side('officeLock',11,-26,-22),side('storageLock',-11,-32,-28),
      side('memoLock',11,-33,-29),D('keyGate',-35,-2,2),D('pinGate',-39,-2,2),
      D('combatIn',-42,-2,2,{open:true}),D('combatOut',-66,-2,2),
      D('transferGate',-87,5,9),D('finalIn',-114,-2,2,{open:true}),D('finalOut',-144,-2,2),
      D('goal',-161,-2,2,{decor:true,style:'blast'})
    ],
    props:[
      sign(0,0.1,['初任務','人体活用試験'],'s'),sign(-10.9,-19,['金庫室'],'e'),
      sign(10.9,-24,['管理室'],'w'),sign(-10.9,-30,['保管室'],'e'),sign(10.9,-31,['記録保管室'],'w'),
      sign(0,-42.1,['人体活用試験'],'n'),sign(0,-72.1,['搬送設備'],'n'),sign(0,-94.1,['補給区画'],'n'),
      sign(0,-114.1,['最終試験'],'n'),sign(0,-160.9,['試験終了'],'s'),
      {type:'desk',x:8,z:3.2,w:1.4,d:0.7,face:'w',papers:true,solid:false},
      {type:'desk',x:-6,z:-39,w:1.8,d:0.7,face:'s',papers:true,solid:false},
      {type:'machine',x:-24,z:-18,w:2,d:1.2,h:1.6,style:'cabinet',label:'金庫'},
      {type:'desk',x:22,z:-21,w:2.5,d:1,face:'s',papers:true,solid:true},
      {type:'desk',x:22,z:-26,w:2.5,d:1,face:'n',solid:true},
      {type:'shelf',x:-23,z:-38,w:3,d:0.8,h:2,face:'e',solid:true},
      {type:'desk',x:21,z:-40,w:2,d:0.8,face:'s',papers:true,solid:true},
      {type:'machine',x:-3,z:-80,w:3.5,d:2,h:1.5,style:'console',label:'搬送制御盤'},
      {type:'gurney',x:3,z:-82,rot:0},
      {type:'pillar',x:-7,z:-124,w:1.2,d:1.2},{type:'pillar',x:7,z:-132,w:1.2,d:1.2}
    ],
    gas:[[-5,5,0,10],[-6,6,-108,-94]],lights:[
      {x:0,y:3,z:-31,tone:'warm'},{x:8,y:3,z:-34,tone:'red'},
      {x:0,y:4,z:-56,tone:'red'},{x:0,y:4,z:-132,tone:'fire'}],
    corpses:[{x:3,z:-45,arms:['fist','gun']},{x:-4,z:-100,arms:['gun','gun'],skill:'heal'},
      {x:4,z:-103,arms:['tentacle','fist'],skill:'asura'}],
    arms:[{x:-3,z:-98,kind:'gun'},{x:-3,z:-100,kind:'gun'},{x:-3,z:-102,kind:'tentacle'},
      {x:3,z:-98,kind:'gun'},{x:3,z:-100,kind:'fist'},{x:3,z:-102,kind:'tentacle'}],
    encounters:[
      {id:'rookieWave',type:'arena',zone:[-12,12,-66,-42],trigger:[-11,11,-65,-45],cond:'done:keys',doors:['combatIn','combatOut'],
        waves:[[[0,-56,'fist','fist',0],[-2,-56,'fist','fist',0],[2,-56,'fist','gun',0],[-5,-59,'fist','fist',0]]]},
      {id:'rookieFinal',type:'arena',zone:[-14,14,-144,-114],trigger:[-12,12,-142,-117],doors:['finalIn','finalOut'],
        cond:'done:transport',waves:[[[0,-132,'fist','gun',0,{strong:true}],[-6,-135,'gun','fist',0.2],[6,-136,'fist','fist',0.4]],
          [[0,-138,'fist','fist',0,{strong:true}],[-8,-132,'gun','fist',0.5]]]}
    ],
    missions:[{id:'keys',type:'rookie'},{id:'fight',type:'arena',enc:'rookieWave'},{id:'transport',type:'rookie'},
      {id:'final',type:'arena',enc:'rookieFinal'}],
    checkpoints:[{after:null,x:0,z:6,yaw:0,arms:['fist','gun']},{after:'keys',x:0,z:-44,yaw:0,arms:['fist','gun']},
      {after:'fight',x:0,z:-69,yaw:0,arms:['fist','gun']},{after:'transport',x:0,z:-96,yaw:0,arms:['fist','gun']}],
    goal:{door:'goal',x:0,z:-159.5,r:2.6}
  };
  BK_registerStage(def);
  const active=()=>STG.area===ID && !!STG.prog;
  const P=()=>STG.prog;
  const F=()=>P().flags;
  const loc=(x,z,y=1.2)=>new THREE.Vector3(STG.L.X(x),y,STG.L.Z(z));
  const lines=(...rows)=>{if(!rows.length)return;say(rows[0][0],rows[0][1]||2.2);sayQueue(rows.slice(1).map(r=>[r[0],r[1]||2.2]));};
  const n=(t,d)=>['新人研究員：'+t,d], h=(t,d)=>[PLAYER_SPEAKER+'：'+t,d], senior=(t,d)=>['先輩研究員：'+t,d];
  function opened(id){P().opened[id]=true;setDoor(id,true);}
  const mark=(k)=>{F()[k]=true;};
  function box(w,h,d,color){return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color}));}
  function cylinder(){const g=new THREE.Group();const m=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,1.05,14),new THREE.MeshLambertMaterial({color:0x9a2722}));m.position.y=.55;g.add(m);const cap=new THREE.Mesh(new THREE.CylinderGeometry(.1,.12,.23,10),new THREE.MeshLambertMaterial({color:0x454444}));cap.position.y=1.17;g.add(cap);return g;}
  function obj(L,id,x,z,mesh,w,d){mesh.position.set(L.X(x),0,L.Z(z));L.group.add(mesh);return {id,x,z,g:mesh,w,d,vx:0,vz:0};}
  function solid(o){const x=o.g.position.x,z=o.g.position.z;return {x0:x-o.w/2,x1:x+o.w/2,z0:z-o.d/2,z1:z+o.d/2,rookie:o.id};}
  function refresh(L){L.solids=L.solids.filter(o=>!o.rookie);for(const o of Object.values(L.rookie.objects))if(o.g.visible&&o.w){if(o.id==='crate'){const moved=Math.abs(o.g.rotation.y)>1;o.w=moved?.95:3.15;o.d=moved?3.15:.95;}L.solids.push(solid(o));}}
  function keyMesh(color){const g=new THREE.Group();const ring=new THREE.Mesh(new THREE.TorusGeometry(.13,.035,6,16),new THREE.MeshLambertMaterial({color}));ring.position.y=1.12;g.add(ring);let b=box(.06,.3,.045,color);b.position.set(0,.9,0);g.add(b);b=box(.13,.06,.045,color);b.position.set(.05,.8,0);g.add(b);return g;}
  function buildExtras(L){
    if(L.rookie)return;
    const crate=box(3.15,.95,.95,0x7a5734);crate.geometry.translate(0,.475,0);
    for(let i=-1;i<=1;i++){let strip=box(.06,.95,.97,0x4a3826);strip.position.set(i*1.05,.475,0);crate.add(strip);}
    const wall=box(4,2.9,.35,0x797b78);wall.geometry.translate(0,1.45,0);
    const objects={
      crate:obj(L,'crate',0,-7,crate,3.15,.95),
      wall:obj(L,'wall',8,-35.1,wall,4,.35),
      breach:obj(L,'breach',8,-30,cylinder(),.55,.55),
      blast1:obj(L,'blast1',0,-53,cylinder(),.55,.55),
      blast2:obj(L,'blast2',-5,-57,cylinder(),.55,.55),
      blast3:obj(L,'blast3',5,-57,cylinder(),.55,.55)
    };
    const items={start:[3.2,5],safe:[-23,-17],wrong1:[22,-19.7],wrong2:[22,-20.7],office:[22,-24.9],storage:[-22,-36],memoKey:[-3,-25],memo:[21,-38.7]};
    const meshes={};
    for(const [id,[x,z]] of Object.entries(items)){
      if(id.startsWith('wrong'))continue;
      const mesh=id==='memo'?box(.42,.025,.28,0xe2dec8):keyMesh(0xc6a84e);
      mesh.position.set(L.X(x),id==='memo'?1.02:0,L.Z(z));L.group.add(mesh);meshes[id]=mesh;
    }
    const keypad=box(.38,.5,.14,0x373d40);keypad.position.set(L.X(1.65),1.4,L.Z(-38.1));L.group.add(keypad);
    for(let i=0;i<12;i++){const b=box(.065,.055,.045,0xb6b9a4);b.position.set(L.X(1.55+i%3*.1),1.52-Math.floor(i/3)*.1,L.Z(-38.0));L.group.add(b);}
    const cart=box(2.4,.55,1.5,0x565c61);cart.position.set(L.X(2),.55,L.Z(-78));L.group.add(cart);
    L.rookie={objects,meshes,cart,cartT:0,slapT:0};
    refresh(L);
  }
  const baseBuild=buildLevel;buildLevel=function(d){const L=baseBuild(d);if(d.id===ID)buildExtras(L);return L;};
  function syncExtras(){
    const L=STG.L;if(!L.rookie)return;
    for(const o of Object.values(L.rookie.objects)){
      o.g.visible=o.id==='crate'||!F()[o.id+'Gone'];o.g.position.set(L.X(o.id==='crate'&&F().crateGone?3.5:o.x),0,L.Z(o.z));o.g.rotation.y=o.id==='crate'&&F().crateGone?Math.PI/2:0;o.vx=o.vz=0;
    }
    for(const [id,m] of Object.entries(L.rookie.meshes))m.visible=!F()[id];
    L.rookie.cartT=F().transportStarted?3:0;L.rookie.cart.position.z=L.Z(-78+Math.min(3,L.rookie.cartT)*1.5);
    L.rookie.slapT=0;refresh(L);
  }
  const baseSync=syncGimmickVisuals;syncGimmickVisuals=function(){baseSync();if(active())syncExtras();};
  function take(id,door,next){mark(id);if(STG.L.rookie.meshes[id])STG.L.rookie.meshes[id].visible=false;if(door)opened(door);sfx('equip');if(next)lines(n(next));}
  function intro(){take('start','safeLock');lines(n('えー、本試験では、あなたが種々の人体を活用し……所定の地点まで到達できることを確認する、ものであります',5),n('正面の扉の鍵は保管室に、保管室の鍵は管理室にございます',4),h('そっちの鍵は？'),n('管理室の鍵は金庫に。金庫の鍵は、私が今お渡しします',4),h('もう少し省略できんのかね'),n('いや、それでは試験になりませんので'));}
  function intimidate(){if(F().codeKnown||F().keysBypass)return;mark('codeKnown');mark('intimidated');lines(h('おい、君。番号は知ってるんだろう'),n('ええ、まあ……'),h('だったら教えてくれ。こっちもいつまでも大人しくしてるわけにはいかんぞ',3.7),n('いや、それは……'),n('……二、七、一、四です'),senior('何を教えとるんだ、君は！'),n('あっ……すみません'));STG.L.rookie.slapT=12.3;}
  let pin='';
  function pinDialog(){pin='';openDialog({speaker:'暗証番号入力装置',text:'暗証番号を入力：□□□□',choices:[{label:'数字キーで入力・Enterで確定・Backspaceで訂正',act:()=>{}}]});}
  function finishKeys(){if(!P().done.keys)completeMission('keys');}
  const baseKey=stageKeyHook;stageKeyHook=function(e){
    if(active()&&STG.dialog&&STG.dialog.spec.speaker==='暗証番号入力装置'){
      const update=()=>stageUi.dialog.querySelector('.txt').textContent='暗証番号を入力：'+pin+'□'.repeat(4-pin.length);
      if(/^Digit[0-9]$/.test(e.code)||/^Numpad[0-9]$/.test(e.code)){if(pin.length<4)pin+=e.code.slice(-1);update();}
      else if(e.code==='Backspace'){if(pin.length)pin=pin.slice(0,-1);else closeDialog();if(STG.dialog)update();}
      else if(e.code==='Enter'||e.code==='KeyF'){if(pin==='2714'){closeDialog();mark('codeKnown');opened('pinGate');finishKeys();}else{pin='';update();sfx('bonk');}}
      else if(e.code==='Escape')closeDialog();
      return true;
    }return baseKey(e);
  };
  const baseCandidates=stageCandidates;
  stageCandidates=function(){const out=baseCandidates();if(!active()||state!==S.HUMAN)return out;
    const f=F(),L=STG.L,add=(x,z,label,act,range=2.3)=>out.push({pos:loc(x,z),label,act,range});
    if(!f.start)add(3.2,5,'金庫の鍵を受け取る',intro,3);
    if(f.start&&!f.safe&&!f.keysBypass)add(-23,-17,'金庫を開けて管理室の鍵を取る',()=>take('safe','officeLock','管理室へお進みください'));
    if(f.safe&&!f.office&&!f.keysBypass){
      if(!f.wrong1)add(22,-19.7,'上から二段目を調べる',()=>{mark('wrong1');lines(h('ないぞ'),n('……三段目でした'));});
      if(f.wrong1&&!f.wrong2)add(22,-20.7,'三段目を調べる',()=>{mark('wrong2');lines(n('あれ？'),n('少々お待ちください。……すみません、向かいの机です'));});
      add(22,-24.9,'管理室の机から保管室の鍵を取る',()=>take('office','storageLock'));
    }
    if(f.office&&!f.storage&&!f.keysBypass)add(-22,-36,'出口の鍵を取る',()=>{take('storage','keyGate');lines(n('次の扉は暗証番号式になっております。番号を記した用紙が保管室にございます'),h('あそこも鍵がかかってるぞ'),n('はい。そちらの鍵につきましては……'));});
    if(f.storage&&!f.memoKey&&!f.keysBypass&&!f.codeKnown)add(-3,-25,'メモ保管室の鍵を取る',()=>take('memoKey','memoLock'));
    if(f.memoKey&&!f.memo&&!f.keysBypass)add(21,-38.7,'暗証番号のメモを読む',()=>{take('memo');mark('codeKnown');lines(['メモ：暗証番号 2714',4]);});
    if(f.storage&&!f.codeKnown&&!f.keysBypass)add(-4,-34.2,'悪態をつく',intimidate,2.8);
    if(f.storage&&!P().done.keys)add(1.3,-37.7,'暗証番号を入力する',pinDialog,2.1);
    if(P().done.fight&&!f.transportStarted)add(-3,-79,'搬送装置を起動する',()=>{mark('transportStarted');L.rookie.cartT=0;lines(n('そちらの搬送装置を起動していただきます'),n('あっ、逆だ'),h('何？'),n('いや、こちらの話です'),n('……おかしいなあ'),h('どうなってるんだ'),n('昨日は動いたんです'));});
    if(f.transportStarted&&!P().done.transport)add(6.5,-84,'非常停止を解除する',()=>{opened('transferGate');completeMission('transport');},2.6);
    for(const o of Object.values(L.rookie.objects)){
      if(!o.g.visible||o.id==='wall'||(o.id==='crate'&&f.crateGone))continue;
      add(o.g.position.x-L.ox,o.g.position.z-L.oz,o.id==='crate'?'木箱を蹴りどかす':'ガスボンベを蹴る',()=>kickObj(o),2.15);
    }
    return out;
  };
  function kickObj(o){
    if(!o.g.visible)return;
    if(o.id==='crate'){if(F().crateGone)return;mark('crateGone');o.g.position.x=STG.L.X(3.5);o.g.rotation.y=Math.PI/2;refresh(STG.L);sfx('bonk');addShake(.3);lines(n('あっ……あれ、動かせるんですか'));return;}
    const dx=o.g.position.x-playerPos.x,dz=o.g.position.z-playerPos.z,mag=Math.hypot(dx,dz)||1;
    o.vx=dx/mag*11;o.vz=dz/mag*11;
    // The shortcut cylinder is pushed into the marked weak partition by the normal forward kick.
    if(o.id==='breach'){o.vx=(STG.L.X(8)-o.g.position.x)*2;o.vz=-11;}
    sfx('bonk');addShake(.2);
  }
  function blast(o){
    if(!o.g.visible)return;
    mark(o.id+'Gone');o.g.visible=false;o.vx=o.vz=0;refresh(STG.L);
    const pos=o.g.position.clone();pos.y=.55;
    if(o.id==='breach'){
      mark('wallGone');mark('keysBypass');STG.L.rookie.objects.wall.g.visible=false;refresh(STG.L);finishKeys();
      explodeBomb(pos,{});lines(n('……何の音です？'),h('壁が壊れた'),n('壁が？　どこの壁です？'),n('あっ！　まだそちらへ入ってはいけません！'),h('入れたぞ'),n('そういう意味ではないんです！'));
    }else{
      explodeBomb(pos,{});
      for(const en of STG.enemies.slice())if(en.state!==E.DEAD&&en.group.position.distanceTo(pos)<6)applyDamage(en,999);
      if(!F().blastLine){mark('blastLine');lines(n('なお、危険ですので赤い容器には――',1.2),n('……触れないように'));}
    }
  }
  let lastKick=null;
  const baseUpdate=updateStage;updateStage=function(dt,rdt,wdt){
    baseUpdate(dt,rdt,wdt);if(!active()||STG.fade)return;
    const L=STG.L,r=L.rookie,f=F(),x=playerPos.x-L.ox,z=playerPos.z-L.oz;
    if(z<-3&&!f.crateLine){mark('crateLine');sayQueue([n('そちらの通路は現在、通行不能となっております。右手の通路から迂回してください',3.3)]);}
    if(z<-95&&!f.supplyLine){mark('supplyLine');lines(h('随分と用意がいいな'),n('ええ。ご自由にお使いください'),h('この先、何かいるのか？'),n('いえ、それは申し上げられません'),h('そうかい'));}
    if(r.slapT>0){r.slapT-=rdt;const a=L.researchers[3],b=L.researchers[2];if(a&&b){const arm=a.g.children[4];if(r.slapT<.65){const t=Math.max(0,r.slapT)/.65;arm.rotation.z=-Math.sin(t*Math.PI)*1.6;b.head.rotation.z=Math.sin(t*Math.PI)*.46;}if(r.slapT<=0){arm.rotation.z=0;b.head.rotation.z=0;sfx('bonk');}}}
    if(f.transportStarted&&r.cartT<3){r.cartT+=rdt; r.cart.position.z=L.Z(-78+Math.min(3,r.cartT)*1.5);if(r.cartT>=3){sfx('bonk');addShake(.5);}}
    const atk=player.attack;if(atk&&atk.type==='kick'&&atk!==lastKick&&atk.t>=atk.startup){
      lastKick=atk;camera.getWorldDirection(_sv1);const near=(p,range)=>{const dx=p.x-playerPos.x,dz=p.z-playerPos.z,d=Math.hypot(dx,dz);return d<range&&(dx*_sv1.x+dz*_sv1.z)/(d||1)>.48;};
      if(f.storage&&!f.codeKnown&&!f.keysBypass&&near(loc(-4,-34.9),2.2))intimidate();
      else{const o=Object.values(r.objects).filter(o=>o.id!=='wall'&&o.g.visible&&!(o.id==='crate'&&f.crateGone)&&near(o.g.position,2.4)).sort((a,b)=>a.g.position.distanceTo(playerPos)-b.g.position.distanceTo(playerPos))[0];if(o)kickObj(o);}
    }
    for(const o of Object.values(r.objects)){
      if(!o.g.visible||!(o.vx||o.vz))continue;
      const nx=o.g.position.x+o.vx*rdt,nz=o.g.position.z+o.vz*rdt;
      o.g.position.x=nx;o.g.position.z=nz;
      if(o.id==='breach'&&nz<=L.Z(-34.8)){blast(o);continue;}
      if(o.id!=='breach'&&(Math.hypot(nx-L.X(o.x),nz-L.Z(o.z))>3.3||STG.enemies.some(en=>en.state!==E.DEAD&&en.group.position.distanceTo(o.g.position)<1.1))){blast(o);continue;}
    }
    refresh(L);
  };
  const baseStart=startEncounter;startEncounter=function(rt){baseStart(rt);if(active()&&rt.def.id==='rookieWave')lines(n('それでは、最初の被験体を解放します。そちらの人体を活用し、次の被験体に――'),n('あっ！'),n('申し訳ありません。今のは一体ずつの予定でして'),h('見りゃ分かる！'),n('一度、元に戻します！'),n('ああ……そうか'));};
  const baseObjective=stageObjective;stageObjective=function(){
    if(!active())return baseObjective();
    const f=F(),L=STG.L,at=(text,x,z)=>({text,goal:loc(x,z,0)});
    if(!P().done.keys){
      if(!f.start)return at('金庫の鍵を受け取る',3.2,5);
      if(!f.safe)return at('金庫室で管理室の鍵を取る',-23,-17);
      if(!f.office)return at('管理室で保管室の鍵を取る',22,-24.9);
      if(!f.storage)return at('保管室で出口の鍵を取る',-22,-36);
      if(f.codeKnown)return at('暗証番号を入力する',1.3,-37.7);
      if(!f.memoKey)return at('暗証番号のメモを探す（保管室の鍵）',-3,-25);
      return at('暗証番号のメモを探す',21,-38.7);
    }
    if(P().done.fight&&!P().done.transport)return f.transportStarted?at('非常停止を解除して通路を開く',6.5,-84):at('搬送装置を起動する',-3,-79);
    if(allMissionsDone())return at('出口からセーフルームへ戻る',0,-159.5);
    return baseObjective();
  };
  const baseEnter=stageEnterArea;stageEnterArea=function(id,opts){
    const cleared=active()&&id==='safe'&&opts&&opts.fromStage&&allMissionsDone(),wall=cleared&&F().wallGone;
    baseEnter(id,opts);
    if(cleared){const seq=[n('あ、はい……これで試験終了です。お疲れ様でした'),senior('おい、ちょっといいか'),n('あ、はい'),senior('あの鍵は何だい？'),n('えー、あれは段階的に難易度を……'),senior('難易度も何も、鍵を開けてるだけじゃないか'),n('……はい')];if(wall)seq.push(senior('それから、あの壁。修繕の申請は君が出しといてくれよ'),n('……はい'));lines(...seq);}
  };
})();
