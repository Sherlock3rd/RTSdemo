// 输出固定编制下蓝方工程营表现。距离为小队实际中心到护卫对象的距离。
const M=require("./model");
console.log("seed,winner,seconds,maxGarrison,playerCalmed,alliedTowersCalmed,healing,dispatched,singleDelivered,cartDelivered,cartPeak,recovered,shots,redeployed,guardCarSeconds,guardStationSeconds,escortActiveSeconds,terrainViolations");
for(let seed=1;seed<=8;seed++){
  const s=M.create(M.kit(3),0,seed),t=s.teams[0];
  let n=0,bad=0;
  const near={"护车":0,"守站":0,"护送":0};
  while(s.winner===null){
    M.step(s);
    for(const b of s.buildings){
      if(b.kind===2&&M.terrain.at(b))bad++;
      if(b.side||!b.done)continue;
      n=Math.max(n,b.garrison||0);
      for(const q of b.escorts){
        const {job,at}=q.escort;
        if(job==="护送"&&!at.job)continue;
        if(M.dist(q.actual,at)<10)near[job]++;
      }
    }
  }
  const [med,tower,car]=t.players[0].groups.map(g=>g.site);
  console.log([seed,s.winner,s.tick/10,n,tower.calmed,s.buildings.reduce((v,b)=>v+(b.side?0:b.calmed),0),Math.round(med.healed),med.trips,t.evacuated-med.cartSaved,med.cartSaved,med.peak,med.saved,car.shots,car.relocations,...Object.values(near).map(v=>v/10),bad].join(","));
}
