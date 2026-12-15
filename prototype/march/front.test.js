const {test}=require("node:test"),a=require("node:assert/strict"),M=require("./model"),F=M.front;
const fixture=(list,scenario)=>M.create(list,scenario,2);
const run=(s,t)=>{while(s.tick<t&&s.winner===null)M.step(s);};
test("五处中立点，守满六秒形成联动，失去人数优势即断分",()=>{
  const s=fixture(),t=s.teams[0];
  a.equal(s.nodes.length,5);a.ok(s.nodes.every(f=>f.owner===-1));
  for(const f of s.flags)Object.assign(f,{value:78,owner:0});
  for(s.tick=1;s.tick<60;s.tick++)F.settle(s);
  a.equal(t.rate,2.5);a.equal(t.incomeRate,8);
  F.settle(s);a.equal(t.link,1.5);a.equal(t.rate,4);
  const v=s.teams[1].units[0];Object.assign(v,{out:true,x:0,z:0});s.tick++;F.settle(s);
  a.equal(t.rate,3);a.equal(t.incomeRate,7);a.equal(s.flags[1].held,0);
  Object.assign(v,{x:s.flags[0].x,z:s.flags[0].z});s.tick++;F.settle(s);
  a.equal(t.rate,2);a.equal(t.link,0);
});
test("三十秒复核，主攻锁定六十秒，手动与护卫不被覆盖",()=>{
  const s=fixture(M.kit(4)),t=s.teams[0],g=s.groups[0],c=s.groups[1];
  run(s,299);a.equal(t.calls,1);run(s,300);a.equal(t.calls,2);
  a.ok(M.tactic(s,c,2));const guard={...c.guardPoint};
  a.ok(M.manual(s,g,{x:-15,z:11}));a.ok(M.order(s,2,"push"));
  const ally=t.players.slice(1).find(p=>F.respond(s,p).main);a.ok(ally);a.equal(F.respond(s,ally).g.node,s.flags[2]);
  a.equal(F.directive(s,t).at,s.flags[2]);a.ok(!M.focus(s,0));
  run(s,899);a.equal(t.priority,2);a.ok(t.direct);
  a.deepEqual(c.guardPoint,guard);a.deepEqual(g.goal,{x:-15,z:11});
  run(s,900);a.equal(t.direct,null);a.ok(M.focus(s,0));
});
test("追击跟踪在场敌人，失去目标即停，空地不算目标",()=>{
  const s=fixture(),g=s.groups[0],foe=s.teams[1].groups[0];run(s,10);
  for(const obj of [g,{x:0,z:0},s.players[2].groups[0]])a.ok(!M.target(s,g,obj));
  a.ok(!M.target(s,s.groups[2],foe));a.ok(M.target(s,g,foe));
  const x=g.goal.x;run(s,20);a.notEqual(g.goal.x,x);a.equal(g.enemy,foe);
  foe.units.forEach(u=>u.hp=0);M.step(s);a.equal(g.enemy,null);a.ok(g.manual);
  a.ok(M.target(s,g,s.flags[1]));a.equal(g.node,s.flags[1]);
  a.ok(M.manual(s,g,{x:22,z:7}));a.equal(g.node,null);a.equal(g.enemy,null);
});
test("林带半转对称，林内弓箭伤害降低四分之一",()=>{
  for(const [x,z] of M.woods)a.ok(M.inWood({x:-x,z:-z}));
  const s=fixture([{role:0,count:20,mode:1}]),[u,v]=s.teams[0].units;
  for(const [i,unit] of [u,v].entries()){
    Object.assign(unit,{x:-23,z:i?-17:0,out:true});
    s.shots.push({end:1,target:unit,slow:false});
  }
  M.step(s);a.equal(u.hp,M.maxHp[0]-12);a.equal(v.hp,M.maxHp[0]-9);
});
test("选址拒绝旗圈、敌后和重叠，己方旗能拓展建设范围",()=>{
  const s=fixture(M.kit(3)),g=s.groups[0];
  for(const p of [{x:0,z:-20},{x:-32,z:0},{x:70,z:0},{x:17,z:4}])a.ok(!M.manual(s,g,p));
  a.equal(s.teams[0].spent,0);s.flags[1].owner=0;
  a.ok(M.manual(s,g,{x:0,z:-20}));a.ok(M.manual(s,g,{x:17,z:4}));a.ok(M.manual(s,g,{x:-57,z:4}));
  run(s,180);a.ok(g.site?.done);a.equal(g.p.cost,50);
  a.match(F.invalid(s,s.groups[1],g.site),/间距/);
});
test("投石车有最短及最远射程，落点延时结算，移动可躲避，边缘伤害衰减",()=>{
  const s=fixture(),b={side:0,kind:2,x:0,z:0,shots:0,hits:0};
  const [v,w]=s.teams[1].units;
  Object.assign(v,{out:true,x:13,z:0});Object.assign(w,{out:true,x:75,z:0});
  F.fire(s,b);a.equal(b.shots,0);v.x=14;F.fire(s,b);
  a.equal(b.shots,1);a.equal(s.fx[0].end,18);a.equal(v.damage,0);
  v.x=25;F.impact(s,s.fx[0]);a.equal(v.damage,0);
  v.x=14;w.x=19;F.impact(s,s.fx[0]);a.equal(v.damage,27);a.ok(w.damage>0&&w.damage<27);
});
test("工事受袭停用，撤敌五秒后抢修，未到四成不能重新工作",()=>{
  const s=fixture(M.kit(3)),g=s.groups[1],b={x:0,z:0,g,kind:1,side:0,hp:F.specs[1].hp};
  for(const u of g.units)Object.assign(u,{out:true,x:0,z:0});
  const raiders=s.teams[1].units.slice(0,8);
  for(const u of raiders)Object.assign(u,{out:true,x:3,z:0});
  for(s.tick=10;s.tick<=200;s.tick+=10)F.service(s,b);
  a.ok(b.disabled);a.equal(b.hp,0);
  for(const u of raiders)u.x=40;
  s.tick=240;a.ok(!F.service(s,b));a.equal(b.hp,0);
  for(s.tick=250;s.tick<=390;s.tick+=10)a.ok(!F.service(s,b));
  a.ok(F.service(s,b));a.equal(b.hp,320);
  for(const u of g.units)u.flee=410;
  a.ok(!F.service(s,b));a.equal(b.hands,0);
});
