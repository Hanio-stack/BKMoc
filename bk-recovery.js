'use strict';
// Recovery-only reachability. Does not modify objectives, compass or map geometry.
window.BKRecovery = (() => {
  const step=.4, max=40000;
  let cache=null;
  function reach(L, x, z, head, walkable, topology) {
    const ix=Math.round((x-L.ox)/step), iz=Math.round((z-L.oz)/step), key=(a,b)=>a+','+b;
    const id=key(ix,iz);
    if(cache && cache.L===L && cache.head===head && cache.topology===topology && cache.cells.has(id))return cache;
    const cells=new Set(), queue=[];
    const pass=(a,b)=>walkable(L.ox+a*step,L.oz+b*step,head);
    for(let r=0;r<=2&&!queue.length;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){
      if(!pass(ix+a,iz+b))continue;
      const k=key(ix+a,iz+b);if(!cells.has(k)){cells.add(k);queue.push([ix+a,iz+b]);}
    }
    for(let i=0;i<queue.length && queue.length<max;i++){
      const [a,b]=queue[i];
      for(const [da,db] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const q=a+da,t=b+db,k=key(q,t);
        if(cells.has(k)||!pass(q,t)||!walkable(L.ox+(a+da*.5)*step,L.oz+(b+db*.5)*step,head))continue;
        cells.add(k);queue.push([q,t]);
      }
    }
    cache={L,head,topology,cells,complete:queue.length<max&&queue.length>0,
      has(px,pz,tolerance=.55){
        const a=Math.round((px-L.ox)/step),b=Math.round((pz-L.oz)/step);
        const r=Math.ceil(tolerance/step);
        for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
          const tx=L.ox+(a+i)*step,tz=L.oz+(b+j)*step;
          if(Math.hypot(tx-px,tz-pz)<=tolerance && cells.has(key(a+i,b+j)))return true;
        }
        return false;
      }};
    return cache;
  }
  // Static map preflight: disconnected walkable rectangles are warnings, not automatic edits.
  function preflight(def){
    const errors=[],warnings=[],spaces=(def.spaces||[]).filter(s=>s.type!=='view');
    const ids=new Set(), doors=new Set((def.doors||[]).map(d=>d.id));
    for(const s of spaces){
      if(ids.has(s.id))errors.push('空間IDの重複: '+s.id);ids.add(s.id);
      if(!Array.isArray(s.r)||s.r.length!==4||!s.r.every(Number.isFinite)||s.r[0]>=s.r[1]||s.r[2]>=s.r[3])errors.push('不正な空間範囲: '+s.id);
    }
    for(const e of def.encounters||[])for(const d of e.doors||[])if(!doors.has(d))errors.push('未定義の扉: '+d);
    const inside=(p,s)=>p.x>=s.r[0]&&p.x<=s.r[1]&&p.z>=s.r[2]&&p.z<=s.r[3];
    if(!errors.length){
      for(const [name,list] of [['バルブ',def.valves],['腕支給口',def.armSupply],['開始地点',def.spawn?[def.spawn]:[]]]){
        for(const p of list||[])if(Number.isFinite(p.x)&&Number.isFinite(p.z)&&!spaces.some(s=>inside(p,s)))warnings.push(name+'が歩行空間外: '+(p.id||p.name||p.x+','+p.z));
      }
      const seen=new Set(), connected=(a,b)=>a.r[0]<=b.r[1]+.15&&a.r[1]+.15>=b.r[0]&&a.r[2]<=b.r[3]+.15&&a.r[3]+.15>=b.r[2];
      if(spaces.length){const q=[spaces[0]];seen.add(spaces[0]);for(let i=0;i<q.length;i++)for(const s of spaces)if(!seen.has(s)&&connected(q[i],s)){seen.add(s);q.push(s);}}
      for(const s of spaces)if(!seen.has(s))warnings.push('連結未確認（扉・搬送経路などは手動確認）: '+s.id);
    }
    return {errors,warnings};
  }
  return {reach,preflight};
})();
