const {test}=require("node:test"),a=require("node:assert/strict"),M=require("./model"),AI=M.AI;
const fixture=(list,scenario)=>M.create(list,scenario,2);
const note=(s,u,branch,state)=>{u.state=state;};
const run=(s,t)=>{while(s.tick<t&&s.winner===null)M.step(s);};
function loss(count,age=0){
  const s=fixture(M.kit(4)),g=s.groups[1];
  s.tick=100;
  for(const u of g.units)u.out=true;
  for(const u of g.units.slice(0,count)){
    u.hp=0;u.until=240;g.alive--;g.losses.push({u,tick:s.tick-age});
  }
  return {s,g};
}
test("游击同刻分选不同队伍，独立接战与回撤",()=>{
  const s=fixture([{count:20,role:1,mode:0}]),g=s.groups[0];
  const [front,wing]=g.sections,foes=s.teams[1].groups.filter(v=>!v.at).slice(0,2);
  for(const [i,q] of g.sections.entries()){
    Object.assign(q,{x:-60,z:i*12});
    for(const u of q.units)Object.assign(u,{out:true,x:-60,z:i*12});
    Object.assign(foes[i].units[0],{x:-59+i*9,z:i*12,out:true});
  }
  M.step(s);a.equal(front.enemy.g,foes[0]);a.equal(wing.enemy.g,foes[1]);
  run(s,7);a.equal(front.task,"回撤");a.equal(wing.task,"袭扰");
  a.ok(front.units.some(u=>u.attack>0&&u.x<-60));a.ok(wing.actual.x>-60);
  a.deepEqual(g.sections.flatMap(q=>q.units),g.units);
  for(const count of [20,30,40,60]){
    const t=fixture([{count,role:0,mode:0}]);
    a.equal(t.groups[0].sections.length,Math.min(4,count/10));
  }
});
test("冲阵在正面接敌前才触发短加速，持续与冷却独立，切换命令打断",()=>{
  const s=fixture([{count:20,role:1,mode:1}]),g=s.groups[0],q=g.sections[0],v=s.teams[1].units[0];
  const start={x:q.x,z:q.z};
  a.equal(g.sections.length,1);s.tick=1;AI.move(s,g);
  a.ok(Math.abs(M.dist(start,q)-7.6*.55*.1)<.0001);a.equal(g.burst,0);
  Object.assign(v,{out:true,x:q.actual.x+8,z:q.actual.z});
  s.tick=q.next;AI.move(s,g);
  a.equal(q.task,"整理阵型");a.equal(g.burst,0);s.tick+=10;AI.move(s,g);
  a.equal(q.task,"冲锋");a.equal(g.burst,s.tick+23);a.equal(g.burstReady,s.tick+115);
  M.tactic(s,g,0);a.equal(g.burst,0);a.equal(g.sections.length,2);
});
test("护卫只派一组驱离，出圈停追，另一组留守，改令解除防区",()=>{
  const s=fixture([{count:20,role:1,mode:2}]),g=s.groups[0],v=s.teams[1].units[0];
  M.manual(s,g,{x:0,z:0});
  for(const u of g.units){u.out=true;u.x=0;u.z=u.section.id?4.5:-4.5;}
  for(const q of g.sections){q.x=0;q.z=q.units[0].z;}
  Object.assign(v,{out:true,x:12,z:-4});
  s.tick=5;AI.move(s,g);
  const [q,b]=g.sections;
  a.equal(q.enemy,v);a.equal(q.task,"驱离");a.equal(b.task,"巡逻");
  AI.impact(s,q.units[0],v,10);a.ok(v.repel.x>0);a.equal(v.untilRepel,19);
  for(const u of q.units)u.x=11;
  v.x=16;AI.move(s,g);a.equal(q.enemy,null);a.equal(q.task,"回哨");a.deepEqual(q.goal,q.post);
  M.tactic(s,g,0);a.equal(g.guardPoint,null);
});
test("盾阵前后均减伤，普通背击不触发冲锋，朝向不会瞬间调头",()=>{
  function hit(x,z,stride){
    const s=fixture([{count:20,role:1,mode:1}]),u=s.units[0],v=s.teams[1].units[0];
    v.g.mode=0;v.g.x=v.g.z=0;v.g.goal={x:0,z:0};
    for(const t of [u,v]){t.x=t.section.x=0;t.z=t.section.z=0;t.out=true;}
    u.x=x;u.z=z;u.stride=stride;u.target=v;v.target=u;
    M.step(s);return [M.maxHp[0]-v.hp,v.shock];
  }
  a.deepEqual(hit(-1,0,0),[11,0]);a.deepEqual(hit(0,1,0),[12,0]);
  a.deepEqual(hit(1,0,0),[14,1]);a.deepEqual(hit(1,0,8),[14,1]);
});
function isolate({friends=0,losses=0,age=0}={}){
  const {s,g}=loss(losses,age),u=g.units[9],v=s.teams[1].units[0];
  Object.assign(v,{x:-2,z:0,out:true});
  for(const t of g.units){
    t.x=60;t.z=0;
    if(!t.hp){t.x=3;t.hit=s.tick-age;}
  }
  for(const t of g.units.slice(10,10+friends))t.x=4;
  Object.assign(u,{x:0,z:0,resolve:0,hp:M.maxHp[1]/2,hit:s.tick,rearUntil:140,shock:2});
  function advance(n){
    for(let i=0;i<n;i++){
      s.tick++;AI.survey(s);AI.morale(s,g,note);
    }
  }
  return {s,g,u,v,advance};
}
test("附近友军减缓个人压力，身边刚倒地比同量旧伤更危险，背击刷新不叠层",()=>{
  const alone=isolate({losses:4}),help=isolate({losses:4,friends:5}),old=isolate({losses:4,age:65});
  for(const c of [alone,help,old])c.advance(20);
  a.ok(alone.u.stress>help.u.stress*1.8);a.ok(alone.u.stress>old.u.stress);
  a.equal(help.u.support,5);a.equal(old.g.recent,0);
  const {s,g,u}=alone;
  for(let i=0;i<3;i++)AI.impact(s,{g:{},role:1,stride:8,x:-2,z:0},u,1);
  alone.advance(1);a.equal(g.rear,2);a.equal(u.rearUntil,160);
});
test("单人过线先脱离、其他组继续，战术不洗掉压力，脱险恢复",()=>{
  const {s,g,u,v,advance}=isolate({losses:4});u.stress=99;
  advance(5);a.equal(g.fleeing,1);a.ok(u.flee);a.ok(AI.ready(g.units[15]));
  a.ok(u.escape);a.ok(M.tactic(s,g,2));a.ok(u.flee);a.equal(g.losses.length,4);
  v.x=30;advance(45);a.ok(u.flee);advance(55);a.equal(u.flee,0);a.ok(AI.ready(u));
});
test("整队崩溃需要持续危机，无法争旗改令，近敌阻断重整",()=>{
  const {s,g}=loss(0);
  for(const u of g.units.slice(0,14)){u.flee=100;u.stress=90;}
  run(s,119);a.equal(g.broken,false);run(s,120);a.equal(g.broken,120);
  a.equal(g.fleeing,20);a.ok(AI.ready(s.groups[0].units[0]));
  a.ok(!M.tactic(s,g,0)&&!M.manual(s,g,s.flags[1])&&!AI.regroup(s,g));
  for(const u of g.units)u.x=u.z=0;
  M.step(s);a.equal(s.flags[1].counts[0],0);
  const v=s.teams[1].units[0];v.x=v.z=0;
  for(let t=122;t<=225;t++){s.tick=t;AI.survey(s);AI.morale(s,g,note);}
  a.ok(g.broken);v.x=40;
  for(let t=226;t<=320;t++){s.tick=t;AI.survey(s);AI.morale(s,g,note);}
  a.equal(g.broken,false);a.equal(g.fleeing,0);a.equal(g.rallies,1);a.ok(M.resume(s,g));
});
test("整队暂停争旗、出手及改令，8 秒后重新受控，冷却期间不能重按",()=>{
  const s=fixture(),g=s.groups[0];run(s,20);
  const u=g.units[0],hp=u.hp;u.x=u.z=0;
  a.ok(AI.regroup(s,g));a.ok(!AI.regroup(s,g));M.step(s);
  a.equal(s.flags[1].counts[0],0);a.equal(u.state,"整队");a.ok(!M.tactic(s,g,1));
  run(s,100);a.equal(u.hp,hp);a.ok(M.tactic(s,g,1));a.ok(!AI.regroup(s,g));
  a.equal(g.rallyAt,320);
});

test("南林驰援第一队从动摇到部分逃离再到全队击溃，提前整队有效",()=>{
  for(const order of [0,538,698]){
    const s=M.create(M.kit(),2,1),g=s.groups[0];run(s,538);
    a.ok(g.units.some(u=>u.hp&&u.morale<45));
    if(order===538)a.ok(AI.regroup(s,g));
    if(order!==538){
      run(s,698);a.ok(g.fleeing>0&&g.fleeing<g.alive&&!g.broken);
      a.ok(g.scattered);if(order===698)a.ok(!AI.regroup(s,g));
    }
    run(s,740);a.equal(g.breaks,order===538?0:1);
    if(!order){run(s,820);a.equal(g.rallies,1);a.ok(g.scattered);}
  }
});
