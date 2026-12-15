// node prototype/march/review.cjs [preset:scenario:action:second:seed ...]  action 1 至 5 依次主攻北、中、南、西、东，second 默认第 8 秒
const M=require("./model");
const cases=process.argv.slice(2);
if(cases[0]==="--strategies"){
  console.log("seed,blueStyle,redStyle,blueGoal,redGoal,blueAssignments,redAssignments,seconds,blueScore,redScore,blueChanges,redChanges,obstacleViolations,facilities");
  for(let seed=1;seed<=20;seed++){
   const s=M.create(M.kit(),0,seed),initial=s.teams.map(t=>t.strategy),goals=s.teams.map(t=>M.lanes[t.priority]),tasks=s.teams.map(t=>t.players.map(p=>p.lane).join("/")),changes=[0,0];
   let bad=0,prior=s.teams.map(t=>t.priority);
   while(s.winner===null){
     M.step(s);for(const t of s.teams){if(t.priority!==prior[t.side])changes[t.side]++;prior[t.side]=t.priority}
     for(const u of s.units)if(u.out&&u.hp&&M.terrain.at(u))bad++;
   }
   console.log([seed,...initial,...goals,...tasks,s.tick/10,...s.teams.map(t=>Math.floor(t.score/10)),...changes,bad,s.buildings.length].join(","))
  }
}else
for(const key of cases.length?cases:[0,1,2,3,4].flatMap(i=>[0,1,2].map(j=>i+":"+j))){
  const [i,j,action,second=8,seed=2]=key.split(":").map(Number),s=M.create(M.kit(i),j,seed);
  const first=new Map(),down=new Set(),partial=new Set(),times=[];
  let linked=0,taken=0;
  while(s.winner===null){
    if(action&&s.tick===second*10)M.order(s,action-1,"push");
    M.step(s);
    if(!linked&&s.teams.some(t=>t.link))linked=s.tick;
    if(!taken&&s.teams.some(t=>t.taken))taken=s.tick;
    for(const g of s.groups)if(!g.broken&&g.fleeing>0&&g.fleeing<g.alive)partial.add(g);
    for(const u of s.units){
      if(u.hit===s.tick&&!first.has(u))first.set(u,s.tick);
      if(!u.hp&&!down.has(u)){down.add(u);times.push(s.tick-first.get(u));}
    }
  }
  times.sort((a,b)=>a-b);
  const sum=k=>s.groups.reduce((n,g)=>n+g[k],0);
  console.log([key,s.tick/10,...s.teams.map(t=>Math.floor(t.score/10)),partial.size,sum("breaks"),sum("rallies"),sum("panicCount"),linked/10,taken/10,times.length,times[times.length>>1]/10,
    ...[0,1,2].map(k=>s.buildings.filter(b=>!b.side&&b.kind===k).map(b=>k?b.shots+"/"+b.hits+"/"+Math.round(b.dealt):b.saved).join("+")||"-")].join(" "));
}
