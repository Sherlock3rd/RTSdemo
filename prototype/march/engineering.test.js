const {test}=require("node:test"),a=require("node:assert/strict"),M=require("./model"),S=M.support,F=M.front;
const setup=()=>M.create(M.kit(3),0,3);
function site(kind,n=20){
  const s=setup(),g=s.groups[kind],b={id:0,g,kind,side:0,x:-65,z:0,progress:1,done:true,hands:n,
    hp:F.specs[kind].hp,disabled:false,shots:0,hits:0,dealt:0,saved:0,next:0};
  S.init(b);g.site=b;s.buildings.push(b);Object.assign(g,{x:b.x,z:0});
  g.units.forEach((u,i)=>Object.assign(u,{x:b.x,z:0,out:true,hp:i<n?u.hp:0}));
  const advance=t=>{while(t--){s.tick++;S.service(s,b);}};
  return {s,g,b,advance,ally:s.players[1].units[0],enemy:s.teams[1].units[0]};
}
test("塔施工按实际到场人数累计，造价只扣一次",()=>{
  const work=n=>{
    const s=setup(),g=s.groups[1],p={x:-65,z:0};s.tick=60;
    a.ok(M.manual(s,g,p));Object.assign(g,p);
    g.units.forEach((u,i)=>Object.assign(u,{out:true,x:i<n?-65:-85,z:0}));
    M.step(s);a.equal(g.p.cost,40);a.equal(g.site.hands,n);return g.site.progress;
  };
  a.equal(work(20),2*work(10));
});
test("驻塔不重复出战，半径 19 内有敌即停安抚，失能释放驻军",()=>{
  const {b,ally,enemy,g,advance}=site(1);
  Object.assign(ally,{out:true,x:-61,z:0,flee:5,stress:90});advance(1);
  a.equal(b.garrison,20);a.ok(g.units.every(u=>u.inside===b&&!u.out));a.equal(ally.stress,88.5);
  Object.assign(enemy,{out:true,x:-46,z:0});advance(1);a.equal(ally.stress,88.5);
  enemy.x=-45.9;advance(1);a.equal(ally.stress,87);a.equal(b.calmed,1);
  b.disabled=true;b.hp=0;advance(1);a.equal(b.garrison,0);a.ok(g.units.every(u=>!u.inside&&u.out));
});
test("站内外勤动态平分，15 内敌人打断治疗，外圈友军不回血",()=>{
  const {b,g,ally,enemy,advance}=site(0);
  Object.assign(ally,{out:true,hp:20,x:-50,z:0});advance(10);
  a.deepEqual([ally.hp,b.staff,b.field],[30,10,10]);
  g.units[0].hp=0;Object.assign(enemy,{out:true,x:-50,z:0});advance(10);
  a.deepEqual([ally.hp,b.staff,b.field],[30,10,9]);
  enemy.x=-49.9;advance(10);a.equal(ally.hp,40);
  ally.x=-49.9;advance(10);a.equal(ally.hp,40);
});
test("聚焦区三人先上同一辆车，另派一人拖带圈外伤员，四人均回站",()=>{
  const {s,b,g,advance}=site(0),w=s.players[1].units.slice(0,4);
  w.forEach((u,i)=>Object.assign(u,{out:true,hp:0,x:i?-45+i:-61,z:0,until:140}));
  a.ok(!S.order(s,g,"聚焦",{x:0,z:0}));a.ok(S.order(s,g,"聚焦",{x:-43,z:0}));
  advance(1);a.equal(w[0].carrier,null);a.equal(w[1].carrier.job.pending.length,3);
  a.ok(w.slice(1).every(u=>u.carrier===w[1].carrier));
  advance(149);a.deepEqual([b.trips,b.cartTrips,b.peak,b.cartSaved,s.teams[0].evacuated],[2,1,3,3,4]);
  a.ok(w.every(u=>!u.carrier&&!u.loaded&&u.healing===b));a.ok(S.order(s,g,"自动"));a.equal(b.focus,null);
});
test("投石车 20 人与 10 人的拆解、移动、部署和装填效率为两倍关系，缺员暂停",()=>{
  for(const k of [1,2]){
    const {s,b,g,advance}=site(2,20/k);
    a.ok(S.order(s,g,"拆解"));advance(50*k-1);a.equal(b.stage,"拆解");advance(1);a.equal(b.stage,"收起");
    a.ok(S.order(s,g,"转移",{x:-59,z:0}));advance(10);
    a.ok(Math.abs(b.x+65-2.4/k)<.001);advance(50);a.equal(b.stage,"收起");
    a.ok(S.order(s,g,"部署"));advance(120*k-1);a.equal(b.stage,"部署");advance(1);a.equal(b.stage,null);
    b.load=0;advance(34);a.ok(Math.abs(b.load-.5/k)<.001);
    const load=b.load;for(const u of g.units)u.hp=0;
    advance(10);a.equal(b.load,load);
  }
});
test("实战两军派出护卫，手动转场保留工程队、建材与车体，途中停火",()=>{
  const s=setup(),g=s.groups[2];
  const witnessed=[new Set(),new Set()];
  function observe(){
    M.step(s);
    for(const site of s.buildings)for(const q of site.escorts)
      if(M.dist(q.actual,q.escort.at)<10)witnessed[site.side].add(q.escort.job);
  }
  while(s.tick<420)observe();
  const b=g.site,cost=g.p.cost,shots=b.shots;
  for(const side of [0,1]){
    const jobs=new Set();
    for(const site of s.buildings.filter(v=>v.side===side)){
      for(const q of site.escorts){
        a.ok(q.g.p.id&&q.g.role!==3);a.equal(q.escort.b,site);
        jobs.add(q.escort.job);
      }
    }
    a.deepEqual(jobs,new Set(["护车","守站","护送"]));
  }
  a.ok(!S.order(s,g,"转移",s.flags[1]));a.ok(S.order(s,g,"转移",{x:-63,z:13}));
  while(s.tick<740){
    observe();if(b.stage)a.equal(b.shots,shots);
    a.ok(!M.terrain.at(b));a.ok(M.dist(b,g)<.01);
  }
  for(const actual of witnessed)a.deepEqual(actual,new Set(["护车","守站","护送"]));
  a.equal(g.site,b);a.equal(b.stage,null);a.equal(b.relocations,1);
  a.equal(b.hands,20);a.equal(g.p.cost,cost);a.equal(s.units.length,600);
  a.ok(M.dist(b,{x:-63,z:13})<.2);
});

test("同等受袭时车先停，站次之，塔最后停，耐久始终非负",()=>{
  for(const [kind,seconds] of [[2,4],[0,11],[1,20]]){
    const {s,b,advance}=site(kind);
    for(const u of s.teams[1].units.slice(0,8))Object.assign(u,{out:true,x:-62,z:0});
    advance(10*seconds-1);a.ok(b.hp>0&&!b.disabled);
    advance(1);a.ok(b.disabled);a.equal(b.hp,0);
    advance(10);a.equal(b.hp,0);
  }
});
test("推车途中停站会解除车上及待接伤员的占用，不能隔空送达",()=>{
  const {s,g,b,advance}=site(0),w=s.players[1].units.slice(0,3);
  w.forEach((v,i)=>Object.assign(v,{hp:0,until:140,x:-55+3*i,z:0,out:true}));
  advance(21);a.ok(w[0].loaded&&w[2].carrier&&!w[2].loaded);
  b.disabled=true;b.hp=0;advance(1);
  a.ok(w.every(v=>!v.loaded&&!v.carrier&&!v.healing));
  a.ok(g.units.every(u=>!u.job));a.equal(s.teams[0].evacuated,0);
});
test("工程营自动局实测前后双塔、溃兵安抚、随行护送与 AI 主动转场",()=>{
  const s=M.create(M.kit(3),0,2),[station,tower,car]=s.players[0].groups;
  let accompanied=0,forward=false;
  while(s.winner===null){
    M.step(s);
    const b=station.site;
    if(b?.escorts.some(q=>q.escort.job==="护送"&&q.escort.at.job&&M.dist(q.actual,q.escort.at)<10))accompanied++;
    if(car.site?.target&&car.site.target.x>car.site.x+5)forward=true;
  }
  const other=s.buildings.find(b=>!b.side&&b.kind===1&&b!==tower.site);
  a.ok(other&&M.dist(tower.site,other)>=11);
  a.ok(tower.site.x>station.site.x&&tower.site.calmed>0);
  a.ok(accompanied>10&&station.site.cartSaved>0&&station.site.saved>0);
  a.ok(forward&&car.site.relocations>0&&car.site.shots>0);
});

test("无工程编队由三位 AI 队友分别带齐医疗站、防御塔与投石车，不挤占玩家兵额",()=>{
  const partial=[{role:2,count:21,mode:1}],baseline=M.kit();
  for(let seed=1;seed<=12;seed++){
    const scenario=seed%3,normal=M.create(baseline,scenario,seed);
    const roster=t=>t.groups.map(g=>[g.p.id,g.role,g.mode,g.count]);
    for(const list of [M.kit(1),M.kit(2),M.kit(4),partial]){
      const original=structuredClone(list),s=M.create(list,scenario,seed),[blue,red]=s.teams;
      a.deepEqual(s.players[0].groups.map(({role,mode,count})=>({role,mode,count})),original);
      a.deepEqual(list,original);
      const crews=blue.groups.filter(g=>g.role===3);
      a.deepEqual(crews.map(g=>g.mode).sort(),[0,1,2]);
      a.equal(new Set(crews.map(g=>g.p.id)).size,3);
      a.ok(crews.every(g=>g.p.id&&g.count===20));
      for(const p of blue.players.slice(1)){a.equal(M.validate(p.groups),"");a.equal(p.units.length,60);}
      a.deepEqual(roster(red),roster(normal.teams[1]));
      a.equal(blue.stock,160);
    }
    for(const mode of [0,1,2]){
      const s=M.create([{role:3,mode,count:20}],scenario,seed);
      a.deepEqual(roster(s.teams[0]).filter(v=>v[0]),roster(normal.teams[0]).filter(v=>v[0]));
    }
  }
});
test("三军协同开局 AI 用共享建材实际完成三项工程",()=>{
  const s=M.create(M.kit(4),0,1),t=s.teams[0];
  while(s.tick<600)M.step(s);
  const sites=s.buildings.filter(b=>!b.side&&b.done&&b.g.p.id);
  a.deepEqual(sites.map(b=>b.kind).sort(),[0,1,2]);
  a.equal(t.spent,155);a.equal(t.stock,t.initial+t.income-t.spent);
  a.equal(s.players[0].cost,0);a.equal(s.units.length,600);
});
