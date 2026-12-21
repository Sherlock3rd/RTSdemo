const {test}=require("node:test"),a=require("node:assert/strict"),M=require("./model");
const fixture=(list,scenario)=>M.create(list,scenario,2);
const run=(s,t)=>{while(s.tick<Math.round(t*10)&&s.winner===null)M.step(s);};
test("上限是每人 60 人，必须有 1 至 3 支单一兵种队伍，允许不派满",()=>{
  for(const bad of [[],M.kit(1).map(v=>({...v,count:61})),[...M.kit(),...M.kit(1)],...[0,1.2,-1].map(count=>[{role:1,count,mode:1}])])
    a.throws(()=>fixture(bad));
  const s=fixture([{role:2,count:33,mode:1}]);a.equal(s.players[0].reserve,27);
  a.equal(s.players.length,10);a.equal(s.units.length,573);
  for(const p of s.players){a.equal(p.units.length+p.reserve,60);a.ok(p.groups.length<=3);}
});
test("队伍至少二十人，工程固定二十，增编、均分和旧记录遵守同一规则",()=>{
  for(const [count,role] of [[19,0],[21,3],[60,3]])a.throws(()=>fixture([{count,role,mode:0}]));
  const d=M.kit(2);M.resizeTeam(d,1,60);a.deepEqual(d.map(q=>q.count),[20,40]);
  M.evenTeams(d);a.deepEqual(d.map(q=>q.count),[30,30]);
  d[0].role=3;M.resizeTeam(d,0,30);a.equal(d[0].count,20);
  M.evenTeams(d);a.deepEqual(d.map(q=>q.count),[20,40]);
  const old=M.kit().map((q,i)=>({...q,count:[28,20,12][i]}));
  a.deepEqual(M.restoreTeams(old),M.kit());
  for(const p of fixture().players)for(const g of p.groups)a.ok(g.role===3?g.count===20:g.count>=20);
});
test("出征顺序生效，队列按间隔抵达，双方各五名玩家，不额外生成指挥官",()=>{
  const s=fixture(M.kit().reverse());a.equal(s.units.length,600);
  const p=s.players[0];run(s,2.3);a.equal(p.units.filter(u=>u.out).length,20);
  run(s,2.4);a.equal(p.units.filter(u=>u.out).length,40);
  run(s,4.8);a.ok(p.units.every(u=>u.out));a.equal(s.teams[1].players.length,5);
});
test("双方统一结算，同一步两名近战成员都受到伤害",()=>{
  const s=fixture(),u=s.teams[0].units[0],v=s.teams[1].units[0];
  v.g.mode=u.g.mode;
  for(const t of [u,v]){t.section.x=t.g.x=t.x=0;t.section.z=t.g.z=t.z=0;t.out=true;}
  u.target=v;v.target=u;M.step(s);a.ok(u.hp<M.maxHp[u.role]);a.equal(u.hp,v.hp);
});
test("指挥集结影响友军任务，个人改令不被强制覆盖，可重新托管",()=>{
  const s=fixture(),g=s.groups[0];
  run(s,5);a.ok(M.manual(s,g,{x:-40,z:-3}));const before={...g.goal};
  a.ok(M.focus(s,2));const ally=s.players.slice(1,5).flatMap(p=>p.groups).find(v=>v.role!==3&&v.lane===2);a.ok(ally);a.equal(s.teams[0].priority,2);
  a.ok(!M.focus(s,0));run(s,15);a.deepEqual(g.goal,before);a.equal(ally.lane,2);
  a.ok(M.resume(s,g));a.equal(g.manual,false);a.equal(g.lane,s.players[0].lane);
  a.ok(!M.manual(s,ally,before));
});
test("步骑弓各三种战术，工程无战术，不得跨兵种下令",()=>{
  for(let role=0;role<4;role++){
    const s=fixture([{role,count:role===3?20:60,mode:0}]),g=s.groups[0];
    for(let k=0;k<3;k++)a.equal(M.tactic(s,g,k),role!==3);
    a.ok(!M.tactic(s,g,3)&&!M.tactic(s,g,5));a.equal(M.project(s,g,0),role===3);
  }
});
test("施工按到场人力推进，联盟建材进出守恒，同一工程不重复收费",()=>{
  const s=fixture(M.kit(3)),p=s.players[0];run(s,10);a.equal(p.cost,0);
  run(s,35);for(const team of s.teams){
    a.equal(team.initial+team.income-team.spent,team.stock);a.ok(team.stock>=0);
    a.equal(team.spent,s.buildings.filter(b=>b.side===team.side).reduce((n,b)=>n+M.works[b.kind][2],0));
  }
  a.ok(p.groups.some(g=>g.site?.done));a.ok(!M.project(s,p.groups.find(g=>g.site),0));
});
test("医疗站派既有工程兵救援，经历接应、拖带、站内治疗再回队",()=>{
  const s=fixture(),t=s.teams[0],stages=new Set();let patient=null;
  for(let i=0;i<700;i++){
    M.step(s);
    for(const u of t.units){
      if(u.job){a.equal(u.role,3);a.equal(u.job.v.carrier,u);stages.add(u.job.stage);}
      if(u.healing){a.equal(u.hp,0);stages.add(u.state);patient??=u;}
    }
    a.equal(s.units.length,600);
  }
  a.ok(patient&&patient.returned>0);a.equal(stages.size,3);a.ok(t.dispatches*3>=t.evacuated&&t.evacuated>=t.recovered&&t.recovered>0);
  const plain=fixture(M.kit(1));run(plain,65);
  a.ok(plain.teams[0].recovered>0);a.equal(plain.players[0].saved,0);
  a.equal(plain.teams[0].players.slice(1).reduce((n,p)=>n+p.saved,0),plain.teams[0].recovered);
});
test("同一编制在不同敌方指挥下出现反转，结算冻结",()=>{
  for(const scenario of [0,2]){
    const s=M.create(M.kit(),scenario,5);run(s,300);a.equal(s.winner,scenario===0?1:0);
    const tick=s.tick;M.step(s);a.equal(s.tick,tick);
  }
});
test("补给只消耗一次，持续十二秒，共享冷却，救援出勤次数增加",()=>{
  const control=fixture(),s=fixture();run(control,55);run(s,38);
  const t=s.teams[0],b=s.buildings.find(v=>v.side===0&&v.kind===0);
  a.ok(!M.supply(s,s.buildings.find(v=>v.side===1)));
  a.ok(M.supply(s,b));a.equal(b.boostUntil,500);a.equal(t.supplyReady,580);
  a.ok(!M.supply(s,s.buildings.find(v=>!v.side&&v.kind===1)));
  run(s,55);a.equal(t.spent,185);a.equal(t.initial+t.income-t.spent,t.stock);
  a.ok(t.dispatches>control.teams[0].dispatches);
  run(s,58);a.equal(M.supply(s,b),t.initial+t.income-185>=30);
});
test("同局五秒集结改变战果，结算仍保留次要战功",()=>{
  const s=fixture(),control=fixture();run(s,5);a.ok(M.focus(s,2));run(s,35);
  a.equal(s.teams[0].issued,350);a.ok(!M.focus(s,0));
  run(s,300);run(control,300);a.equal(control.winner,1);a.equal(s.winner,0);
  a.deepEqual(control.stars,[false,true,true]);a.ok(s.stars[0]);a.ok(!M.focus(s,1));
});
test("战术真正改变阵宽、行进路线、出手时机，工程选址不重置指挥",()=>{
  function single(role,mode){return fixture([{count:36,role,mode}])}
  const width=s=>{
    const g=s.groups[0],z=g.units.map(u=>M.pose(g,u).z);
    return Math.max(...z)-Math.min(...z);
  };
  a.ok(width(single(0,0))>width(single(0,1)));
  const raid=single(1,0),charge=single(1,1);
  a.equal(raid.groups[0].sections.length,4);a.equal(charge.groups[0].sections.length,1);
  const volley=single(2,0),scatter=single(2,1);
  run(volley,42);run(scatter,42);
  const times=s=>new Set(s.groups[0].units.filter(u=>u.attack>0).map(u=>u.attack));
  a.ok(times(volley).size>0);a.ok(times(scatter).size>times(volley).size);
  const s=fixture(),t=s.teams[0];run(s,5);
  a.ok(M.project(s,s.groups[2],2));a.equal(t.issued,0);
  a.ok(M.manual(s,s.groups[0],{x:-8,z:11}));a.ok(M.resume(s,s.groups[0]));a.equal(t.issued,0);
});

test("选敌锁定与强制行军互斥，旧战法存档可恢复，边界可达",()=>{
  const s=fixture(M.kit(4)),g=s.groups[1];run(s,5);
  const u=s.teams[1].units[0];a.ok(M.target(s,g,u.g,u));a.equal(g.mark,u);
  a.ok(M.manual(s,g,{x:-75,z:0}));a.equal(g.mark,null);a.equal(g.enemy,null);
  const old=M.kit(4);old[2].mode=5;a.ok(!M.validate(M.restoreTeams(old)));
  a.deepEqual(M.dot(120,90),{x:99,z:60});a.ok(M.manual(s,g,{x:-94,z:-56}));run(s,34);
  a.ok(g.sections.every(q=>M.dist(q.actual,g.goal)<4));
});
test("同队士兵使用独立记忆、分支和目标，倒地后仍能追查决定",()=>{
  const s=fixture(M.kit(4));run(s,28.1);const g=s.groups[1];
  a.equal(new Set(s.units.map(u=>u.brain)).size,s.units.length);
  a.ok(new Set(g.units.map(u=>u.brain.branch)).size>=3);
  a.ok(new Set(g.units.filter(u=>u.target).map(u=>u.target.id)).size>1);
  for(const u of s.units){
    a.ok(M.branches[u.brain.branch]);a.ok(u.brain.reason);
    a.equal(u.brain.trace[0].state,u.state);
  }
});
test("同为三军协同，第八秒选风车坡或王冠丘可改变战局",()=>{
  for(const lane of [0,1]){
    const s=fixture(M.kit(4));run(s,8);a.ok(M.order(s,lane,"push"));run(s,300);
    a.equal(s.winner,lane===1?0:1);
  }
});
test("均衡队首次受击到倒地的中位数显著高于旧版 3.8 秒",()=>{
  const s=M.create(M.kit(),0,2),first=new Map(),down=new Set(),durations=[];
  while(s.winner===null){
    M.step(s);
    for(const u of s.units){
      if(u.hit===s.tick&&!first.has(u))first.set(u,s.tick);
      if(!u.hp&&!down.has(u)){down.add(u);durations.push(s.tick-first.get(u));}
    }
  }
  durations.sort((a,b)=>a-b);
  a.ok(durations.length>250);
  a.ok(durations[Math.floor(.5*durations.length)]>=150);
  a.ok(durations[Math.floor(.1*durations.length)]>=50);
});
