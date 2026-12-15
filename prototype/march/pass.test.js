const {test}=require("node:test"),a=require("node:assert/strict"),M=require("./model");
const T=M.terrain;
function deployment(s){
  return s.teams.map(t=>[t.strategy,t.priority,t.players.map(p=>[p.profile.title,p.lane,p.groups.map(g=>[g.role,g.count,g.mode])])]);
}
test("随机战局避免双方战略相同，同一编号可重现领主、编制、分工和实际行军",()=>{
  const s=M.create(),repeat=M.create(M.kit(),0,s.seed);
  a.notEqual(s.teams[0].style,s.teams[1].style);
  a.deepEqual(deployment(s),deployment(repeat));
  for(let i=0;i<90;i++){M.step(s);M.step(repeat);}
  const positions=v=>v.units.map(u=>[u.x,u.z,u.state]);
  a.deepEqual(positions(s),positions(repeat));
});
test("多局主攻和分守有差异，玩家预设不被改写，AI 兵额合法",()=>{
  const goals=new Set(),orders=new Set(),lineups=new Set(),paths=new Set();
  for(let seed=1;seed<=12;seed++){
    const s=M.create(M.kit(4),0,seed);
    for(const t of s.teams){
      goals.add(t.priority);orders.add(t.players.map(p=>p.lane).join(""));
      a.ok(t.players.filter(p=>p.lane===t.priority).length>=2);
      a.equal(new Set(t.players.map(p=>p.profile.type)).size,5);
      for(const p of t.players){
        a.equal(M.validate(p.groups),"");a.equal(p.units.length,60);
      }
    }
    lineups.add(s.players[1].groups.map(g=>g.role+"-"+g.mode).join());
    for(let i=0;i<45;i++)M.step(s);
    paths.add(s.players[1].groups[0].z.toFixed(1));
    a.deepEqual(s.players[0].groups.map(g=>g.mode),M.kit(4).map(q=>q.mode));
  }
  a.equal(goals.size,5);a.ok(orders.size>=9);a.ok(lineups.size>3);a.ok(paths.size>3);
});
test("大营到五点能走通，山脊和湖泊禁止行军落点与工程，山脊额外阻挡直射",()=>{
  const s=M.create(M.kit(),0,2);
  for(const p of s.players)for(const f of s.flags){
    let from=p.home;
    for(const to of T.route(from,f)){a.ok(!T.crosses(from,to));from=to;}
    a.equal(from,f);
  }
  for(const b of T.blocks){
    a.equal(M.manual(s,s.groups[0],b),false);
    a.match(M.front.invalid(s,s.groups[2],b),/山脊|水面/);
    const x={x:b.x,z:b.z-b.h-1},y={x:b.x,z:b.z+b.h+1};
    a.ok(T.crosses(x,y));a.equal(T.crosses(x,y,true),!b.water);
  }
});
test("同一队二十名实兵绕过湖和山脊，整段无穿越，抵达另一侧驻留",()=>{
  for(const goal of [{x:-21,z:-50},{x:-15,z:-5}]){
    const s=M.create([{role:1,count:20,mode:1}],0,2),g=s.groups[0];
    a.ok(T.crosses(g.home,goal));a.ok(M.manual(s,g,goal));
    for(let i=0;i<310;i++){
      M.step(s);
      for(const u of g.units){
        a.ok(!T.at(u));a.ok(!T.crosses({x:u.px,z:u.pz},u));
      }
    }
    a.ok(g.units.every(u=>M.dist(u,goal)<8));a.ok(g.units.some(u=>u.state==="驻留"));
  }
});
test("山脊隔开弓箭与防御塔，隔水可射击",()=>{
  for(const water of [false,true]){
    const s=M.create(M.kit(),0,2),b=T.blocks.find(t=>t.water===water);
    const from={x:b.x,z:b.z-b.h-1,kind:1,side:0,shots:0},v=s.teams[1].units[0];
    Object.assign(v,{out:true,x:b.x,z:b.z+b.h+1});
    M.front.fire(s,from);a.equal(from.shots,Number(water));
    s.shots.push({...from,target:v,end:1});M.step(s);
    a.equal(v.hp<M.maxHp[v.role],water);
  }
});
