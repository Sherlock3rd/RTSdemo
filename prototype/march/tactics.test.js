const {test}=require("node:test"),a=require("node:assert/strict"),M=require("./model"),AI=M.AI;
// 固定靶场。只让被测队执行行动，避免其他队改变接触时刻。
function field(role,mode,x=12){
  const s=M.create([{role,mode,count:20}],0,2),g=s.groups[0],red=s.teams[1].groups[0];
  for(const group of s.groups)if(group!==g)group.at=9999;
  for(const q of g.sections){
    Object.assign(q,{x:0,z:g.sections.length>1?q.id*6-3:0});
    for(const u of q.units)Object.assign(u,M.pose(g,u),{out:true});
  }
  Object.assign(g,{x:0,z:0});
  red.mode=1;
  const v=red.units[0];
  Object.assign(v,{x,z:0,out:true});
  a.ok(M.target(s,g,red,v));
  const run=n=>{while(n--)M.step(s);};
  return {s,g,red,v,run};
}
test("常规接敌、列队冲锋、背冲击飞与阵型溃散分开判定",()=>{
  const hit=rear=>{
    const {s,g,v,run}=field(1,1);
    a.equal(AI.formation(s,g),"常规行军");
    v.facing=v.face=rear?0:Math.PI;
    run(6);a.ok(g.formAt);a.equal(g.burst,0);
    for(let i=0;i<32&&!v.flight;i++)run(1);
    a.ok(v.flight);a.equal(g.runs,1);
    const damage=v.taken,x=v.x;
    a.equal(v.g.scattered,rear);a.ok(!v.g.broken);
    v.g.at=s.tick;v.g.broken=false;
    run(4);a.ok(v.x>x+1);a.ok(v.height>1);
    return damage;
  };
  a.ok(hit(true)>hit(false));
});
test("盾阵抵消各类伤害，溃散中切战法与整队均不能跳过脱战计时",()=>{
  const {s,g,v,run}=field(0,0,9);
  run(1);a.equal(AI.pace(g,s.tick),.4);
  for(const u of g.units)s.shots.push({x:u.x,z:u.z,target:u,end:s.tick+1,damage:140});
  run(1);a.ok(g.units.every(u=>u.taken===70));
  a.ok(g.scattered&&!g.broken);a.equal(AI.pace(g,s.tick),1);a.ok(!AI.regroup(s,g));
  M.tactic(s,g,1);M.tactic(s,g,0);a.ok(g.scattered&&!AI.shield(g));
  v.x=45;run(30);a.equal(g.quiet,30);
  Object.assign(v,{x:g.units[0].x+2,z:g.units[0].z});run(1);a.equal(g.quiet,0);
  v.x=60;M.manual(s,g,{x:0,z:0});run(59);a.ok(g.scattered);
  run(1);a.equal(g.reformed,1);a.ok(!g.scattered);
});
test("弓阵首轮需准备，齐射同轮高伤，散射分选目标，换剑只近战",()=>{
  for(const k of [0,1,2]){
    const {s,g,red,run}=field(2,k);
    for(const [i,u] of red.units.entries())Object.assign(u,{out:true,x:12+i%4,z:i%7-3});
    M.target(s,g,s.flags[1]);
    const ticks=new Set(),ids=new Set();let peak=0;
    for(let t=0;t<48;t++){
      run(1);const fresh=s.shots.filter(p=>p.start===s.tick);
      if(fresh.length)ticks.add(s.tick);
      peak=Math.max(peak,fresh.length);
      for(const p of fresh){ids.add(p.target.id);a.equal(p.damage,k?12:24);}
    }
    if(!k){a.deepEqual([...ticks],[13,43]);a.ok(peak>=15);}
    if(k===1){a.ok(ticks.size>=8);a.ok(peak<10&&ids.size>=4);}
    if(k===2){a.equal(ticks.size,0);a.ok(g.units.some(u=>u.attack>0));}
  }
});
test("步兵分队巡逻、入侵拦截、目标出圈回防",()=>{
  const {s,g,v,run}=field(0,2);
  a.ok(M.manual(s,g,{x:0,z:0}));v.x=30;run(1);
  const [q,w]=g.sections,old=q.post;run(20);
  a.ok(M.dist(old,q.post)>1&&M.dist(q.post,w.post)>10);
  v.x=10;run(1);a.ok(g.sections.every(p=>p.task==="拦截"));
  v.x=16;run(1);a.ok(g.sections.every(p=>!p.enemy));
});
test("步兵突击在目标区提速，背刺增伤且不触发骑兵撞飞",()=>{
  const {s,g,v,run}=field(0,1);run(1);a.ok(AI.pace(g,s.tick)>1);
  v.facing=0;AI.impact(s,g.units[0],v,13);a.equal(v.backHit,26);a.ok(!v.kick);
});

test("右键投影吸附排除友军、伤员、溃逃者和驻塔人员，强制点地不显示攻击",()=>{
  const fs=require("node:fs"),vm=require("node:vm");
  const {s,g,red}=field(1,1);
  const view={zoom:1,screen:p=>({x:p.x*5+250,y:p.z*5+150})};
  const ui={blend:0,pointer:{clientX:250,clientY:150}};
  const api=vm.runInNewContext(fs.readFileSync(require.resolve("./map-ui"),"utf8")+
    "\n({snapEnemy,pointedEnemy})",{s,M,ui,view,drag:null});
  const [down,flee,inside,far,near]=red.units;
  for(const u of [down,flee,inside,far,near])Object.assign(u,{out:true,x:0,z:0});
  down.hp=0;flee.flee=1;inside.out=false;far.x=2.5;near.x=1.6;
  a.equal(api.pointedEnemy(g),near);a.equal(api.snapEnemy(ui.pointer),near);
  ui.placement="move";a.equal(api.pointedEnemy(g),null);
  ui.placement=null;view.zoom=3;ui.pointer.clientX=220;
  a.equal(api.snapEnemy(ui.pointer),null);
  near.px=-6;ui.blend=1;a.equal(api.snapEnemy(ui.pointer),near);
});
