// 霜河谷。纯逻辑层不依赖 DOM、相机或渲染帧率。所有计时使用每秒十步。
const March=(()=>{
const roles=["步兵","骑兵","弓兵","工程兵"],lanes=["风车坡","王冠丘","白松林","西粮仓","东粮仓"];
const roads=[[88,0,42,3],[42,3,0,0],[42,3,9,36],[42,3,-9,-36],[88,37,9,36]];
const positions=[[-9,-36],[0,0],[9,36],[-42,-3],[42,3]];
// 半转对称的疏林带。中路和两侧外圈保留连续开阔地。
const woods=[[-23,-17,10,7],[-22,18,8,9],[-39,38,10,6],[-56,-23,9,6],[-61,15,7,8],[-5,49,8,5]]
  .flatMap(([x,z,rx,rz])=>[[x,z,rx,rz],[-x,-z,rx,rz]]);
function inWood(p){
  for(const w of woods){
    const dx=p.x-w[0];if(Math.abs(dx)>w[2])continue;
    const dz=p.z-w[1];
    if(dx*dx/(w[2]*w[2])+dz*dz/(w[3]*w[3])<=1)return true;
  }
  return false;
}
const tactics=[
 [["盾阵","接敌举盾 · 全伤减半，速度 40%"],["突击","快速突进攻击，背后突击伤害翻倍"],["区域驻守","分队巡逻 · 半径 15 内就近拦截"]],
 [["游击","分组袭扰不同敌队，接战后回撤再攻"],["冲锋","列队后加速，背冲撞飞并击散敌阵"],["区域防守驱离","巡逻防区 · 驱离入侵者，出圈回防"]],
 [["齐射","停步列阵 · 每 3 秒一轮高伤齐射"],["散射","各自瞄准，分散攻击射程内多个目标"],["突击","收弓换剑 · 向目标快速突进近战"]],[]];
const field={x:99,z:60,gap:36,spanX:210,spanZ:130};
const works=[["医疗站","救援 42 · 安全时治疗 15 内友军 · 可聚焦",50],["防御塔","驻守 19 · 安全时恢复溃兵士气",40],["投石车","射程 14–74 · 可拆解、转移与部署",65]];
const names=[["霜狼","鹿鸣","白桦","青岚","银杉"],["赤鸢","獠牙","暮石","夜枭","苍松"]];
const plans=["五点争夺","北线争夺","南林驰援"];
const missions=["同时占领三个据点","守住风车坡累计 20 秒","守住白松林累计 20 秒"];
const roster=[
 [[0,20,0],[2,20,0],[3,20,0]],
 [[0,38,2],[2,22,0]],
 [[1,30,1],[0,30,1]],
 [[2,20,1],[0,20,0],[3,20,1]],
 [[1,20,0],[2,20,2],[3,20,2]]];
const presets=[
 ["均衡队",roster[0]],["单队满编",[[0,60,0]]],["双队机动",[[1,30,0],[2,30,1]]],
 ["工程营",[[3,20,0],[3,20,1],[3,20,2]]],["三军协同",[[0,20,0],[1,20,1],[2,20,0]]]];
const maxHp=[450,378,270,290],speed=[4.6,7.6,4.9,4.7],dt=.1,limit=180;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),dist=(a,b)=>{const x=a.x-b.x,z=a.z-b.z;return Math.sqrt(x*x+z*z);};
// 固定几何输入的精度，避免不同运行时三角函数的末位误差经碰撞迭代放大。
const geom=n=>Math.round(n*1e8)/1e8;
const dot=(x,z)=>({x:clamp(x,-field.x,field.x),z:clamp(z,-field.z,field.z)});
const shift=(p,x,z)=>dot(p.x+x,p.z+z);
const sign=i=>i?-1:1;
const terrain=(typeof module!=="undefined"?require("./terrain.js"):createTerrain)(dist);
const strategy=(typeof module!=="undefined"?require("./strategy.js"):createStrategy)(dist);
const AI=(typeof module!=="undefined"?require("./squads.js"):createFieldAI)({terrain,inWood,dist,dot,shift,sign,clamp,speed,maxHp,log,setPhase,walk,freePatient,find});
const front=(typeof module!=="undefined"?require("./front.js"):createFront)({terrain,strategy,AI,dist,shift,sign,clamp,log,lanes,works});
const support=(typeof module!=="undefined"?require("./support.js"):createSupport)({AI,F:front,dist,terrain,maxHp,sign,shift,walk,decide,log,freePatient,canControl});
const kit=(i=0)=>presets[i][1].map(([role,count,mode])=>({role,count,mode}));
function validate(list){
  if(!Array.isArray(list)||!list.length||list.length>3)return "请选择 1 至 3 支队伍";
  let total=0;
  for(const q of list){
    if(!q||!Number.isInteger(q.count)||q.count<20)return "每支队伍至少 20 人，人数须为整数";
    if(q.role===3&&q.count!==20)return "工程兵固定 20 人";
    if(!Number.isInteger(q.role)||!roles[q.role]||!Number.isInteger(q.mode)||q.mode<0||q.mode>=(q.role===3?works.length:tactics[q.role].length))return "无效的兵种或指令";
    total+=q.count;
  }
  return total>60?"每名玩家最多拥有 60 人":"";
}
// 改编队和迁移旧记录共用兵额约束。新增队先用留营人数，再从末队开始调剂。
function sizeLimit(list,i){return list[i].role===3?20:60-20*(list.length-1);}
function resizeTeam(list,i,value){
  const q=list[i];q.count=clamp(Math.round(Number(value)||20),20,sizeLimit(list,i));
  let excess=list.reduce((n,x)=>n+x.count,0)-60;
  for(let j=list.length-1;j>=0&&excess>0;j--)if(j!==i){
    const take=Math.min(excess,list[j].count-20);
    list[j].count-=take;excess-=take;
  }
}
function restoreTeams(list){
  if(!Array.isArray(list)||!list.length||list.length>3||list.some(v=>!Number.isInteger(v?.count)||v.count<1))return null;
  const result=list.map(({role,count,mode})=>({role,count:role===3?20:Math.max(20,count),mode:role<3&&[3,4,5].includes(mode)?1:mode}));
  resizeTeam(result,0,result[0].count);
  return validate(result)?null:result;
}
function evenTeams(list){
  const free=list.filter(q=>q.role!==3);
  const extra=60-20*list.length;
  list.forEach(q=>q.count=20);
  free.forEach((q,i)=>q.count+=Math.floor(extra/free.length)+Number(i<extra%free.length));
}
function log(s,text,kind="战报"){
  s.log.unshift({tick:s.tick,text,kind});if(s.log.length>35)s.log.pop();
}
function nextSeed(previous=""){
  const start=Math.floor(Math.random()*999999);
  for(let i=0;i<999999;i++){
    const seed=1+(start+i)%999999;
    const a=strategy.setup(seed,0),b=strategy.setup(seed,1);
    if(a.style!==b.style&&a.strategy+","+b.strategy!==previous)return seed;
  }
  return start+1;
}
function create(list=kit(),scenario=0,seed=nextSeed()){
  const error=validate(list);if(error)throw new Error(error);
  const s={tick:0,seed,scenario,quest:0,stars:[false,false,false],winner:null,reason:"",units:[],groups:[],players:[],teams:[],log:[],buildings:[],fx:[],shots:[],
    flags:lanes.map((name,i)=>({name,id:i,x:positions[i][0],z:positions[i][1],owner:-1,value:0,counts:[0,0]}))};
  const coverEngineering=!list.some(q=>q.role===3);
  for(let side=0;side<2;side++){
    const team={side,...strategy.setup(seed,side,coverEngineering),players:[],units:[],groups:[],initial:160,stock:160,income:0,spent:0,score:0,priority:1,issued:-100,
      calls:0,order:"出征",recovered:0,dispatches:0,evacuated:0,assist:null,supplyReady:0,supplyCost:0};
    s.teams.push(team);
    for(let n=0;n<5;n++){
      const lineup=strategy.lineup(team,n,roster,scenario);
      const orders=!side&&!n?list:lineup.map(([role,count,mode])=>({role,count,mode}));
      if(validate(orders))throw Error(validate(orders));
      const p={id:s.players.length,n,side,profile:team.profiles[n],name:names[side][n],groups:[],units:[],lane:[1,0,2,1,0][n],
        reserve:60-orders.reduce((a,q)=>a+q.count,0),cost:0,saved:0,home:dot(-sign(side)*81,[0,-37,37,18,-19][n])};
      team.players.push(p);s.players.push(p);
      for(const [j,q] of orders.entries()){
        const g={id:s.groups.length,p,side,j,role:q.role,mode:q.mode,units:[],count:q.count,
          name:p.name+"·"+(j+1),lane:p.lane,goal:{...p.home},home:{...p.home},...p.home,
          at:j*24,manual:false,phase:"待出营",direction:side?Math.PI:0,alive:q.count,down:0,contact:false,
          site:null,project:null,orders:0,locked:false,target:null,job:"随令",history:[]};
        p.groups.push(g);s.groups.push(g);team.groups.push(g);
        for(let i=0;i<q.count;i++){
          const u={id:s.units.length,i,g,side,role:q.role,hp:maxHp[q.role],state:"待出营",out:false,
            brain:{branch:-1,trace:[],reason:"待命"},slow:0,stride:0,impact:0,...shift(g.home,-sign(side)*((i%8)*1.02+j*3),(Math.floor(i/8)-3)*1.06),face:g.direction,
            target:null,hit:-100,attack:-100,next:0,rest:0,until:0,job:null,carrier:null,healing:null,moving:false,damage:0};
          g.units.push(u);p.units.push(u);team.units.push(u);s.units.push(u);
        }
      }
    }
  }
  front.init(s);for(const t of s.teams)command(s,t);
  for(const g of s.groups)AI.organize(g);
  return s;
}
function setPhase(s,g,label){
  if(g.phase===label)return;
  g.phase=label;g.history.unshift({tick:s.tick,label});if(g.history.length>5)g.history.pop();
}
function command(s,t,only=null){
  if(!only){
    const plan=front.plan(s,t);
    t.priority=plan.lane;t.issued=s.tick;t.calls++;
    t.next=Math.min(t.direct?.end??Infinity,s.tick+front.cycle);
    t.order=front.directive(s,t).title;
    for(const p of t.players)p.lane=plan.tasks[p.n];
  }
  for(const p of t.players){
    if(only&&only.p!==p)continue;
    p.task=p.lane===t.priority?"主攻":s.flags[p.lane].owner===p.side?"驻防":"牵制";
    for(const g of p.groups){
      if(only&&g!==only||g.manual||g.role===3&&g.site)continue;
      if(!only&&(g.guardPoint&&!p.id||g.broken||g.regroup))continue;
      const lane=p.lane,node=s.flags[lane],dir=sign(g.side);
      const dz=((p.n*3+g.j*2)%7-3)*1.45;
      const dx=g.role===2?-7:g.role===1?2:0;
      g.job=p.task;
      if(p.id&&g.role!==3&&g.sections){
        const mode=strategy.mode(g,s,node);
        if(mode!==g.mode){g.mode=mode;AI.organize(g);}
      }
      if(g.lane!==lane||!g.orders||g.node!==node||g.role===3){
        g.node=node;g.dest=null;g.lane=lane;g.orders++;g.lastOrder=s.tick;
        g.goal=g.role===3?front.site(s,g,node):terrain.open(shift(node,dir*dx,dz));
        AI.reset(g);
      }
    }
  }
  if(!only&&!t.side){
    const names=t.players.filter(p=>front.respond(s,p).main).map(p=>p.name);
    log(s,t.order+" · "+(names.join("、")||"等待响应"),"指挥");
  }
}
function focus(s,lane){
  if(s.winner!==null||!s.flags[lane]||s.teams[0].direct)return false;
  const t=s.teams[0];if(t.assist&&s.tick<t.assist.ready)return false;
  t.assist={lane,end:s.tick+300,ready:s.tick+360};command(s,t);
  log(s,"已响应集结 · "+lanes[lane]+"，持续 30 秒","指挥");return true;
}
function canControl(s,g){return s.winner===null&&g&&g.p.id===0&&g.alive>0&&!g.broken&&!g.regroup;}
function manual(s,g,p){
  if(!canControl(s,g)||!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||g.role===3&&g.site)return false;
  if(terrain.at(p)||g.role===3&&front.invalid(s,g,p))return false;
  g.node=null;g.enemy=null;g.mark=null;g.dest=null;g.manual=true;g.job="行军";g.burst=0;g.goal=dot(p.x,p.z);g.orders++;
  g.lane=s.flags.reduce((a,b)=>dist(p,b)<dist(p,a)?b:a).id;
  AI.reset(g);log(s,g.name+" 前往"+lanes[g.lane]+"方向","我方");return true;
}
function enemyCenter(enemy){
  let x=0,z=0,n=0;
  for(const u of enemy.units)if(u.out&&AI.ready(u)){x+=u.x;z+=u.z;n++;}
  return n?dot(x/n,z/n):null;
}
function target(s,g,obj,mark=null){
  if(!canControl(s,g)||g.role===3||!obj)return false;
  const flag=s.flags.includes(obj);
  if(!flag&&(!s.groups.includes(obj)||obj.side===g.side))return false;
  const at=flag?dot(obj.x,obj.z):enemyCenter(obj);if(!at)return false;
  const area=AI.guard(g)&&!flag;
  g.mark=!flag&&mark?.g===obj&&mark.out&&AI.ready(mark)?mark:null;
  g.node=flag?obj:null;g.enemy=flag||area?null:obj;g.goal=g.mark?dot(g.mark.x,g.mark.z):at;g.manual=true;g.dest=null;
  g.lane=flag?obj.id:obj.lane;g.job=area?"拦截":flag?"争守":"追击";g.orders++;g.lastOrder=s.tick;
  AI.reset(g);log(s,g.name+" "+g.job+" "+obj.name,"我方");return true;
}
function resume(s,g){
  if(!canControl(s,g)||g.site)return false;
  g.enemy=null;g.mark=null;g.manual=false;g.guardPoint=null;g.locked=false;g.orders=0;
  command(s,s.teams[0],g);AI.reset(g);return true;
}
function tactic(s,g,k){
  if(!canControl(s,g)||g.role===3||!Number.isInteger(k)||!tactics[g.role][k])return false;
  if(g.mode===k)return true;
  g.mode=k;
  if(AI.guard(g)&&g.enemy){g.enemy=null;g.job="行军";}
  g.dest=null;g.locked=true;g.lastOrder=s.tick;AI.organize(g);
  for(const u of g.units){u.target=null;u.rest=0;}
  log(s,g.name+" · "+tactics[g.role][k][0],"战术");return true;
}
function project(s,g,k,p){
  if(!canControl(s,g)||g.role!==3||g.site||!works[k])return false;
  if(p&&!manual(s,g,p))return false;
  g.mode=k;g.dest=null;
  if(!p&&!g.manual)command(s,s.teams[0],g);return true;
}
function march(s,g){
  if(g.enemy&&!g.regroup&&!g.broken&&g.alive){
    if(g.mark&&(!g.mark.out||!AI.ready(g.mark)))g.mark=null;
    const next=g.mark?dot(g.mark.x,g.mark.z):enemyCenter(g.enemy);
    if(!next){
      const name=g.enemy.name;g.enemy=null;g.job="行军";g.goal=dot(g.x,g.z);
      AI.reset(g);log(s,name+" 已脱离 · 原地待命","我方");
    }else g.goal=next;
  }
  if(!g.manual&&!g.guardPoint&&!g.broken&&!g.regroup&&!g.site&&g.lane!==g.p.lane)command(s,s.teams[g.side],g);
  if(g.site?.done&&g.site.kind===2){g.phase=support.phase(g.site);return;}
  if(g.role!==3||g.regroup||g.broken||!g.alive||s.tick<g.at)return AI.move(s,g);
  const target=terrain.steer(g,g.site||g.goal),d=dist(g,target),step=Math.min(d,speed[g.role]*AI.rate*dt);
  g.dest=target;
  if(d>.1){g.x+=(target.x-g.x)*step/d;g.z+=(target.z-g.z)*step/d;}
  setPhase(s,g,g.site?(g.site.done?support.phase(g.site):"施工"):d<1?"待建":"行军");
  g.sections[0].task=g.phase;
}
function pose(g,u){
  const q=g.role===3?null:u.section;
  const i=q?u.slot:u.i,count=q?q.units.length:g.count,k=g.mode,r=g.role,dir=sign(g.side);
  let cols=Math.ceil(Math.sqrt(count*1.5)),dx=0,dz=0;
  if(!r)cols=k===0?Math.ceil(Math.sqrt(count*3.5)):k===2?Math.ceil(Math.sqrt(count*1.8)):cols;
  if(r===2&&k===0)cols=Math.ceil(Math.sqrt(count*3));
  if(r===1)cols=k===2?Math.ceil(Math.sqrt(count*3)):Math.ceil(Math.sqrt(count));
  const row=Math.floor(i/cols),width=Math.min(cols,count-row*cols);
  dx=((Math.ceil(count/cols)-1)/2-row)*1.13;
  dz=(i%cols-(width-1)/2)*(r===1?1.47:1.13);
  if(!r&&k===1)dx+=1.75-Math.abs(dz)*.78;
  if(r===1&&k===1)dx+=1.4-Math.abs(dz)*.53;
  if(g.scattered){dx+=((u.id*17)%11-5)*.83;dz+=((u.id*7)%13-6)*.87;}
  if(r===3&&g.site){const a=i*2.4;dx=geom(Math.cos(a))*(2+Math.sqrt(i)*.55);dz=geom(Math.sin(a))*(2+Math.sqrt(i)*.55);}
  return shift(q||g,dx*dir,dz);
}
function walk(u,p,v){
  p=terrain.steer(u,p);
  const d=dist(u,p);if(d<.13)return;
  const k=Math.min(1,v*AI.rate*(u.wooded&&u.role===1?.7:1)*(u.hindered?.5:1)*(AI.ready(u)?AI.pace(u.g,u.tick):1)*dt/d);
  u.face=Math.atan2(p.z-u.z,p.x-u.x);u.x+=(p.x-u.x)*k;u.z+=(p.z-u.z)*k;u.moving=true;
}
function find(s,from,side,r,preference=0){
  let best=null,score=Infinity;
  for(const g of s.teams[1-side].groups){
    if(!g.alive)continue;
    for(const v of g.units){
      if(!v.out||!v.hp||Math.abs(v.x-from.x)>r||Math.abs(v.z-from.z)>r)continue;
      const d=(v.x-from.x)**2+(v.z-from.z)**2;if(d>r*r)continue;
      if(from.g?.guardPoint&&(v.flee||dist(v,from.g.guardPoint)>AI.radius))continue;
      let value=d;
      if(preference===1&&v.role!==2)value+=r*r;
      if(preference===3&&v.role!==1)value+=r*r;
      if(preference===2)value=d*.3+v.hp*2;
      if(value<score&&!terrain.crosses(from,v,true)){score=value;best=v;}
    }
  }
  return best;
}
// 优先选择器共享执行代码，每名士兵独立保存目标、计时、命中节点和行动历史。
const branches=["生存","工程","避险","绕行","回阵","交战","追击","岗位"];
function decide(s,u,branch,state,reason){
  const b=u.brain;
  u.state=state;b.branch=branch;b.reason=reason;
  if(b.trace[0]?.state!==state){
    b.trace.unshift({tick:s.tick,state});
    if(b.trace.length>5)b.trace.pop();
  }
}
function atRisk(s,u){
  if(u.untilRepel>s.tick){
    u.target=null;decide(s,u,2,"避让","被骑兵驱离");
    walk(u,shift(u,u.repel.x,u.repel.z),speed[u.role]);return true;
  }
  const q=u.section;
  if(!u.g.scattered&&q.withdraw&&s.tick>=q.retreatAt&&s.tick<q.until){
    u.target=null;decide(s,u,2,"回撤","游击短接后脱离");walk(u,q.withdraw,10.3);return true;
  }
  return false;
}
function acquire(s,u){
  const g=u.g,d=u.radius,q=u.section;
  const valid=v=>v&&v.out&&v.hp&&dist(u,v)<=d&&!terrain.crosses(u,v,true)&&
    (!g.guardPoint||!v.flee&&dist(v,g.guardPoint)<=AI.radius);
  const raiding=g.role===1&&!g.mode&&!g.scattered&&q.task==="袭扰";
  const chosen=raiding?q.enemy?.g:g.enemy;
  let v=null;
  if(chosen){
    if(chosen===g.enemy&&valid(g.mark)&&AI.ready(g.mark))v=g.mark;
    else{
      let min=d;
      for(const other of chosen.units)if(valid(other)&&AI.ready(other)&&dist(u,other)<=min){
        v=other;min=dist(u,v);
      }
    }
  }
  if(!v&&AI.ranged(g)&&(g.mode===1||g.scattered)){
    // 每人独立轮换扫描起点，避免一整排同时瞄准最近的一人。
    const list=s.teams[1-g.side].units;
    if(valid(u.target)&&s.tick<u.next)v=u.target;
    else if(s.tick>=u.next){
      const start=(u.id*71+Math.floor(s.tick/20)*17)%list.length;
      for(let i=0;i<list.length;i++){
        const w=list[(start+i)%list.length];if(valid(w)){v=w;break;}
      }
    }
  }
  if(!v&&valid(u.target))v=u.target;
  if(!v&&((u.id+s.tick)%4===0||g.fireNow||g.burst>s.tick))v=find(s,u,g.side,d);
  u.target=v;u.why=v&&v.g===g.enemy?"指定敌队":raiding?"分组袭扰":AI.ranged(g)?"射程内敌人":"最近威胁";
}
function engage(s,u){
  const g=u.g,r=g.role,k=g.mode,v=u.target,q=u.section;
  if(!v||!v.out||v.flight&&!AI.ranged(g)||dist(u,v)>u.reach||terrain.crosses(u,v,true))return false;
  const gap=dist(u,v),bow=AI.ranged(g),volley=bow&&!k&&!g.scattered&&!q.escort;
  u.face=Math.atan2(v.z-u.z,v.x-u.x);
  if(bow&&!volley&&!u.staggered){u.next=Math.max(u.next,s.tick+u.id%12);u.staggered=true;}
  if(s.tick>=u.next&&(!volley||g.fireNow)){
    const charge=AI.charge(g)&&!g.scattered&&g.burst>s.tick&&u.stride>=4&&u.run!==g.runs;
    u.attack=s.tick;
    if(bow){
      s.shots.push({x:u.x,z:u.z,target:v,side:g.side,start:s.tick,end:s.tick+Math.ceil(gap/3.6),damage:volley?24:12});
      u.next=s.tick+(volley?29:20);
    }else{
      if(charge)u.run=g.runs;
      AI.impact(s,u,v,charge?76:r===1?21:r===2?16:13,charge);
      u.next=s.tick+(r===1?17:12);
      if(r===1&&!k&&!g.scattered&&!q.escort&&!AI.forced(g)&&!q.withdraw){
        const d=gap||1;
        q.withdraw=terrain.open(shift(q.actual,(u.x-v.x)/d*7,(u.z-v.z)/d*7));
        q.retreatAt=s.tick+3;q.until=q.retreatAt+15+q.id*2;
      }
    }
    decide(s,u,5,charge?"撞击":bow?volley?"齐射":"散射":"近战",u.why+" · 已出手");
  }else decide(s,u,5,volley?"待齐射":bow?"搭箭":"对峙",u.why+" · 等待出手");
  return true;
}
function airborne(s,u){
  const f=u.flight;if(!f)return false;
  const age=s.tick-f.t;
  if(age>=8){u.flight=null;u.height=0;return false;}
  const p=age/8,next=shift(u,f.x/8,f.z/8);
  if(!terrain.crosses(u,next)&&!terrain.at(next)){u.x=next.x;u.z=next.z;}
  else f.x=f.z=0;
  u.height=4*p*(1-p)*(f.power*.65);
  u.target=null;decide(s,u,0,"被撞飞","冲锋撞击 · 落地前无法行动");return true;
}
const priority=[
  (s,u)=>{
    if(u.inside){u.out=false;return true;}
    if(u.hp&&s.tick>=u.g.at)return false;
    u.flight=null;u.height=0;
    return true;
  },
  (s,u)=>{
    const g=u.g;u.out=true;if(airborne(s,u)||AI.retreat(s,u,decide))return true;u.post=pose(g,u);u.back=dist(u,u.post);
    if(g.role!==3)return false;
    if(!u.job){
      if(!g.site?.done||g.mode!==0)decide(s,u,1,g.phase,g.site?"驻守联盟设施":"前往施工点");walk(u,u.post,6.4);
    }
    return true;
  },
  (s,u)=>{
    const g=u.g;
    if(!AI.forced(g))return false;
    u.target=null;
    if(dist(u,terrain.open(u.post))>.7||dist(u.section,terrain.open(u.section.goal))>.8){
      decide(s,u,4,"行军","前往指定地点");walk(u,u.post,speed[u.role]*1.32);return true;
    }
    u.radius=u.reach=AI.ranged(g)?22:u.role===1?2.2:1.85;
    acquire(s,u);if(engage(s,u))return true;
    decide(s,u,7,"驻留","保持指定地点");return true;
  },
  atRisk,
  (s,u)=>{
    const g=u.g,q=u.section;
    if(!g.scattered&&(g.formAt||g.guardPoint&&(!q.enemy||dist(u,g.guardPoint)>AI.radius)||g.volley&&!q.escort&&u.back>1.5&&!g.fireNow)){
      u.target=null;decide(s,u,4,q.task,"前往战术位置");
      walk(u,u.post,speed[u.role]*1.32);return true;
    }
    return false;
  },
  (s,u)=>{
    const g=u.g,k=g.mode,r=g.role;
    u.radius=AI.ranged(g)?22:g.scattered?3:g.guardPoint?10:!r&&!k?3:r===1&&!k?19:13;
    u.reach=AI.ranged(g)?22:r===1?2.2:1.85;
    // 受令转场时，让前排走出上一处交火。队形参考点最多超前 6，跟进门槛必须更小。
    const leaving=g.manual||s.tick-g.lastOrder<200&&g.orders>1;
    if(u.back<=(leaving&&dist(u,g.goal)>11?4.5:g.scattered?5:16))return false;
    u.target=null;decide(s,u,4,"跟进","偏离本队岗位");
    walk(u,u.post,speed[r]*1.36);return true;
  },
  (s,u)=>{acquire(s,u);return engage(s,u);},
  (s,u)=>{
    if(!u.target||u.target.flight||AI.ranged(u.g)||u.back>=u.radius)return false;
    decide(s,u,6,u.role===1?"冲出":"追击",u.why+" · 尚未接触");
    walk(u,u.target,u.role===1?10.3:5.9);return true;
  },
  (s,u)=>{
    u.target=null;
    decide(s,u,7,u.back>.6?"调位":"守位",u.g.manual?"执行领主落点":"保持战术阵位");
    walk(u,u.post,speed[u.role]*1.32);
    if(!u.moving)u.face=u.side?Math.PI:0;
    return true;
  }
];
function act(s,u){
  u.tick=s.tick;u.moving=false;
  for(const node of priority)if(node(s,u))break;
  u.stride=u.moving?u.stride+1:0;
}
function build(s,g){
  if(!g.alive||g.broken||g.regroup||s.tick<g.at||!g.units.some(AI.ready))return;
  const team=s.teams[g.side],cost=works[g.mode][2];
  if(!g.site&&dist(g,g.goal)<1){
    const error=front.invalid(s,g,g.goal);
    if(error){
      if(!g.manual)g.goal=front.site(s,g,s.flags[g.lane],false);
      setPhase(s,g,error);return;
    }
    if(!g.units.some(u=>AI.ready(u)&&u.out&&dist(u,g.goal)<8)){setPhase(s,g,"等待人手");return;}
    if(team.stock<cost){setPhase(s,g,"等建材");return;}
    const b={id:s.buildings.length,g,side:g.side,kind:g.mode,x:g.goal.x,z:g.goal.z,progress:0,done:false,next:0,saved:0,shots:0,hits:0,dealt:0,hands:0,hp:front.specs[g.mode].hp,disabled:false};
    support.init(b);g.site=b;s.buildings.push(b);team.stock-=cost;team.spent+=cost;g.p.cost+=cost;
    if(!g.side)log(s,g.name+" 开工 · "+works[g.mode][0]+" −"+cost,"工程");
  }
  const b=g.site;if(!b||b.done)return;
  if(!front.service(s,b))return;
  const hands=b.hands=g.units.filter(u=>AI.ready(u)&&u.out&&dist(u,b)<8).length;
  b.progress=Math.min(1,b.progress+Math.min(hands,20)/front.specs[b.kind].work);
  if(b.progress>=1){
    b.done=true;b.opened=s.tick;b.next=s.tick+1;b.lastMove=s.tick;b.lastShot=s.tick;b.manual=g.manual&&b.kind===2;
    if(!g.side)log(s,works[b.kind][0]+" 启用 · "+lanes[g.lane],"工程");
  }
}
function freePatient(u){
  if(!u.job)return;
  for(const v of [...u.job.cargo,...u.job.pending])if(v.carrier===u){v.carrier=null;v.loaded=false;}
  u.job=null;
}
const boosts=["加派救护","扩大守护","加快支援"];
function supply(s,b){
  const t=s.teams[0];
  if(s.winner!==null||!b||!s.buildings.includes(b)||!b.done||b.stage||b.disabled||b.kind&&!b.hands||b.side||t.stock<30||s.tick<t.supplyReady)return false;
  t.stock-=30;t.spent+=30;t.supplyCost+=30;t.supplyReady=s.tick+200;
  b.boostUntil=s.tick+120;
  if(b.kind!==1)b.next=s.tick;
  log(s,boosts[b.kind]+" · "+lanes[b.g.lane]+" −30","工程");
  return true;
}
function facilities(s){
  for(const b of s.buildings)if(b.done)support.service(s,b);
  s.fx=s.fx.filter(f=>{
    if(s.tick<f.end)return true;
    if(f.site)front.impact(s,f);
    return false;
  });
}
function resolve(s){
  s.shots=s.shots.filter(b=>{
    if(s.tick<b.end)return true;
    if(b.target.hp&&b.target.out&&!terrain.crosses(b,b.target,true)){
      b.target.damage+=(b.damage??12)*(b.target.wooded?.75:1);
    }
    return false;
  });
  for(const g of s.groups){
    g.alive=0;g.down=0;
    for(const u of g.units){
      if(u.hp&&(u.damage||u.backHit)){
        const factor=(u.protected?.74:1)*(AI.shield(g)?.5:1);
        // 短时间集中受击时递减，个体的冲击量逐步消退，避免首轮齐射直接退场。
        const raw=(u.damage+u.backHit)*factor,cap=Math.max(0,maxHp[u.role]*.18-u.impact);
        const amount=Math.min(Math.ceil(maxHp[u.role]*(u.kick?.65:.18)),Math.round(u.kick?raw:Math.min(raw,cap)+Math.max(0,raw-cap)*.15));
        if(u.engineHits?.length){
          for(const h of u.engineHits)h.b.dealt+=Math.min(amount,u.hp)*h.damage*factor/raw;
          u.engineHits.length=0;
        }
        u.taken=Math.min(amount,u.hp);u.impact+=amount;
        if(u.kick){u.flight={...u.kick,t:s.tick};u.kick=null;}
        u.hp=Math.max(0,u.hp-amount);u.hit=s.tick;
        if(!u.hp){
          g.losses.push({u,tick:s.tick});freePatient(u);u.target=null;u.until=s.tick+140;decide(s,u,0,"倒地","等待救援");
        }
      }
      if(!u.hp&&u.healing&&(u.healing.disabled||!u.healing.g.alive)){u.healing=null;u.until=s.tick+100;decide(s,u,0,"倒地","医疗站停用，等待救援");}
      if(!u.hp&&u.healing&&(!u.healing.onDuty||!u.healing.safe))u.until++;
      if(!u.hp&&s.tick>=u.until){
        if(u.healing){
          const b=u.healing;u.healing=null;
          u.hp=Math.round(maxHp[u.role]*.62);u.impact=0;u.returned=s.tick;decide(s,u,0,"归队","治疗完成");u.until=0;u.next=s.tick+8;
          s.teams[u.side].recovered++;b.saved++;b.g.p.saved++;
          s.fx.push({kind:0,x:u.x,z:u.z,start:s.tick,end:s.tick+11});
          if(!u.side&&b.saved<=3)log(s,u.g.name+" 伤员已治愈，返回原队","救护");
        }else decide(s,u,0,"退场","已离场");
      }
      if(u.hp)g.alive++;else if(u.until>s.tick)g.down++;
    }
  }
}
function spread(s){
  // 固定距离分离，避免各队完全叠合。
  const cells=s.cells||(s.cells=new Int32Array(106*66)),next=s.next||(s.next=new Int32Array(s.units.length));cells.fill(-1);
  for(const u of s.units)if(u.out&&u.hp){
    u.x=clamp(u.x,-field.x,field.x);u.z=clamp(u.z,-field.z,field.z);
    const idx=Math.floor((u.z+66)/2)*106+Math.floor((u.x+106)/2);
    for(let row=idx-106;row<=idx+106;row+=106)for(let k=row-1;k<=row+1;k++){
      for(let i=cells[k];i>=0;i=next[i]){
        const v=s.units[i],dx=v.x-u.x,dz=v.z-u.z,len=dx*dx+dz*dz;
        if(len>=.96)continue;
        const d=Math.sqrt(len),scale=(.98-d)*.43/(d||1);
        const x=d?dx*scale:.31,z=dz*scale;
        u.x-=x;u.z-=z;v.x+=x;v.z+=z;
      }
    }
    next[u.id]=cells[idx];cells[idx]=u.id;
  }
}
function settle(s){
  front.settle(s);
  for(const t of s.teams){
    t.alive=t.groups.reduce((n,g)=>n+g.alive,0);
    if(s.tick%10===0){
      const income=t.incomeRate;
      t.stock+=income;t.income+=income;
    }
  }
  const [a,b]=s.teams;
  if(!s.scenario){if(s.flags.filter(f=>f.owner===0).length>=3)s.quest=200;}
  else if(s.flags[s.scenario===1?0:2].owner===0)s.quest=Math.min(200,s.quest+1);
  if(s.quest===200&&!s.stars[1]){s.stars[1]=true;log(s,"完成 · "+missions[s.scenario],"战功");}
  if(!s.stars[2]&&s.players[0].units.filter(u=>u.out&&AI.ready(u)&&s.flags.some(f=>f.owner===0&&dist(f,u)<10.6)).length>=10)s.stars[2]=true;
  if(s.players[0].saved>=5)s.stars[2]=true;
  if(Math.max(a.score,b.score)>=limit*10||s.tick>=3000){
    const delta=a.score-b.score||a.alive-b.alive;s.winner=delta===0?-1:delta>0?0:1;
    s.stars[0]=s.winner===0;
    s.reason=s.tick>=3000?"会战结束":"占旗积分达标";
  }
}
function step(s){
  if(s.winner!==null)return;
  s.tick++;
  for(const t of s.teams){
    const expired=t.direct&&s.tick>=t.direct.end;
    if(expired)t.direct=null;
    if(expired||s.tick>=t.next)command(s,t);
  }
  if(s.tick%10===0)support.escorts(s);
  for(const g of s.groups){g.px=g.x;g.pz=g.z;march(s,g);}
  for(const u of s.units){u.px=u.x;u.pz=u.z;u.wooded=inWood(u);u.damage=0;u.backHit=0;u.taken=0;u.impact=Math.max(0,u.impact-maxHp[u.role]*.013);u.protected=false;u.hindered=u.slow>s.tick;}
  for(const u of s.units){
    act(s,u);
    u.nx=u.x;u.nz=u.z;u.x=u.px;u.z=u.pz;
  }
  for(const u of s.units){u.x=u.nx;u.z=u.nz;}
  for(const g of s.groups)if(g.role===3)build(s,g);
  facilities(s);spread(s);
  for(const u of s.units)if(u.out&&u.hp)terrain.resolve(u);
  resolve(s);
  for(const u of s.units){
    const turn=u.face-u.facing;
    u.facing+=clamp(geom(Math.atan2(Math.sin(turn),Math.cos(turn))),-.22,.22);
  }
  AI.survey(s);
  for(const g of s.groups){AI.morale(s,g,decide);AI.cohesion(s,g);}
  settle(s);
}
return {support,nextSeed,terrain,strategy,field,roads,positions,woods,inWood,sizeLimit,resizeTeam,restoreTeams,evenTeams,AI,front,target,order:(s,lane,stance)=>front.order(s,lane,stance,command),branches,supply,boosts,roles,lanes,tactics,works,names,plans,missions,roster,presets,kit,validate,create,step,manual,resume,tactic,project,focus,pose,dist,dot,clamp,maxHp,limit};
})();
if(typeof module!=="undefined")module.exports=March;
