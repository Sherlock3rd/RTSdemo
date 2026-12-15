// 旗点、指挥与工程使用同一份可达目标，UI 只读模型状态。
function createFront({terrain,strategy,AI,dist,shift,sign,clamp,log,lanes,works}){
const hold=60;
const specs=[
  {hp:420,radius:42,safe:15,work:600,interval:22,damage:0,min:0},
  {hp:800,radius:19,safe:19,work:720,interval:22,damage:29,min:0},
  {hp:150,radius:74,work:2400,pack:1000,speed:2.4,interval:68,damage:27,min:14,splash:5.8}
];
const cycle=300,duration=600;
const perks=["与白松林联动 +1/秒","连任一仓 +0.5/秒","与风车坡联动 +1/秒","建材 +1/秒 · 连王冠丘","建材 +1/秒 · 连王冠丘"];
function init(s){
  s.nodes=s.flags;
  for(const f of s.flags)f.held=0;
  for(const t of s.teams){t.taken=0;t.direct=null;t.link=0;t.incomeRate=1;t.rate=0;t.next=0;}
}
function order(s,lane,stance,issue){
  const t=s.teams[0];
  if(s.winner!==null||!Number.isInteger(lane)||!s.flags[lane]||!["push","auto"].includes(stance))return false;
  if(stance!=="auto"&&!t.players.some(strategy.available))return false;
  t.assist=null;t.direct=stance==="auto"?null:{lane,end:s.tick+duration};
  issue(s,t);return true;
}
function plan(s,t){
  const side=t.side,foe=1-side;
  const fixed=t.direct||(t.assist?.end>s.tick?t.assist:null);
  if(fixed)return {lane:fixed.lane,tasks:strategy.assign(s,t,fixed.lane)};
  let lane=1,high=-Infinity;
  for(const f of s.flags){
    const id=f.id,diff=f.counts[foe]-f.counts[side],owned=f.owner===side;
    let value=owned?(diff>0?28:0):f.owner===foe?17:14;
    if(id===1)value+=7;
    else if(id===0||id===2){
      if(s.flags[2-id].owner===side&&!owned)value+=12;
      if(s.flags[2-id].owner===foe&&f.owner===foe)value+=10;
    }else if(id===3+side)value+=f.owner===foe?16:-6;
    else value+=s.flags[1].owner===side?3:-12;
    if(id===t.priority)value+=5;
    if(diff>25)value-=12;
    value+=strategy.priority(s,t,f);
    if(side&&s.scenario&&id===(s.scenario===1?0:2))value+=s.tick<500?48:6;
    if(value>high){high=value;lane=id;}
  }
  return {lane,tasks:strategy.assign(s,t,lane)};
}
function directive(s,t){
  const at=s.flags[t.priority];
  return {at,title:"主攻 · "+at.name};
}
function respond(s,p){
  const t=s.teams[p.side],groups=p.groups.filter(g=>g.role!==3&&g.alive);
  const g=groups.find(g=>!g.manual&&!g.guardPoint&&!g.broken&&!g.regroup&&g.units.some(AI.ready));
  if(!g){
    const v=groups[0]||p.groups.find(g=>g.alive);
    return {text:!v?"失去行动":v.broken?"溃退":v.regroup?"整队":v.role===3?"工程保障":v.guardPoint?"防区留守":v.manual?(v.enemy?"追击 "+v.enemy.p.name:v.node?"争守 "+v.node.name:"定点行军"):"暂时脱离"};
  }
  const arrived=g.units.some(u=>AI.ready(u)&&u.out&&dist(u,g.goal)<9);
  const state=s.tick<g.at?"待命":arrived?"到位":"在途";
  return {g,arrived,main:g.lane===t.priority,text:g.node.name+" · "+state};
}
function capture(s,f){
  f.counts.fill(0);
  for(const u of s.units)if(u.out&&AI.ready(u)&&u.role!==3&&Math.abs(u.x-f.x)<10.6&&dist(u,f)<10.6)f.counts[u.side]++;
  const diff=f.counts[0]-f.counts[1];
  if(diff){
    f.value=clamp(f.value+Math.sign(diff)*Math.min(3,Math.ceil(Math.abs(diff)/8)),-78,78);
    if(f.owner===0&&f.value<=0||f.owner===1&&f.value>=0)f.owner=-1;
    if(Math.abs(f.value)===78&&f.owner!==+(f.value<0)){
      f.owner=+(f.value<0);s.teams[f.owner].taken++;
      log(s,(f.owner?"赤盟":"蓝盟")+" 占领"+f.name,"旗点");
    }
  }
  f.active=f.owner>=0&&f.counts[f.owner]>=f.counts[1-f.owner];
  f.held=f.active?Math.min(hold,f.held+1):0;
}
function settle(s){
  for(const f of s.flags)capture(s,f);
  for(const t of s.teams){
    const owns=i=>s.flags[i].owner===t.side&&s.flags[i].held>=hold;
    t.centerLink=owns(1)&&(owns(3)||owns(4));t.wings=owns(0)&&owns(2);
    const held=s.flags.filter(f=>f.active&&f.owner===t.side);
    t.link=(t.centerLink?.5:0)+(t.wings?1:0);
    t.rate=held.length*.5+t.link;
    t.incomeRate=1+held.length+held.filter(f=>f.id>=3).length;
    if(s.tick%2===0)t.score+=t.rate*2;
  }
}
function supplies(s,side){
  return [...s.teams[side].players.map(p=>({...p.home,r:40})),...s.nodes.filter(p=>p.owner===side).map(p=>({x:p.x,z:p.z,r:27}))];
}
function invalid(s,g,p){
  if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>96||Math.abs(p.z)>57)return "超出战场";
  if(terrain.at(p,1.7))return "避开山脊与水面";
  if(s.nodes.some(v=>dist(v,p)<12))return "离旗点至少 12";
  if(s.buildings.some(v=>v.g!==g&&(dist(v,p)<7||v.target&&dist(v.target,p)<7)))return "设施间距至少 7";
  if(!supplies(s,g.side).some(v=>dist(v,p)<=v.r))return "超出营地或己方据点的建设范围";
  return "";
}
function site(s,g,f,planning=true){
  const dir=sign(g.side),rear=s.flags[3+g.side],enemy=s.teams[1-g.side];
  const preferred=f.id>=3?s.flags[s.teams[g.side].priority]:f;
  const flank=preferred.id===0?-1:preferred.id===2?1:0;
  const positions=g.mode===1?[[16,1],[17,-7],[19,9],[22,16],[21,-17],[33,17],[34,-19],[47,13],[51,-15]]:
    g.mode===0?[[32,-14],[34,14],[37,16],[41,-16],[44,14],[48,-13],[53,15],[57,-17]]:
    [[47,-15],[47,15],[51,8],[55,-5],[53,15],[49,-21],[60,9]];
  // 双塔错开，一座抵近争夺点，另一座接住穿过隘口的退兵。
  const towers=s.teams[g.side].groups.filter(v=>v!==g&&v.role===3&&v.mode===1&&v.alive&&
    (v.site||v.manual||v.orders&&v.p.id<g.p.id)).map(v=>v.site||v.goal);
  if(g.mode===1&&towers.length)positions.push([26,7],[24,-16],[27,12],[28,-18]);
  let best=null,low=Infinity;
  for(const [x,z] of positions){
    const p=shift(s.flags[1],-dir*x,z*dir);
    const error=invalid(s,g,p);
    if(error&&!(planning&&error.startsWith("超出营地")&&dist(p,rear)<=27))continue;
    const risk=enemy.groups.reduce((v,e)=>v+(e.alive&&e.role<3?Math.max(0,26-dist(e,p)):0),0);
    const overlap=g.mode===1&&towers.some(v=>dist(v,p)<11)?22:0;
    const score=x+Math.abs(p.z-16*flank)*.45+risk*(g.mode===0?3:.65)+overlap;
    if(score<low){low=score;best=p;}
  }
  if(best)return best;
  for(let k=0;k<=30;k+=5){
    const p=shift(g.home,dir*(32-k),0);if(!invalid(s,g,p))return p;
  }
  return {...g.home};
}
const range=(s,b)=>specs[b.kind].radius+(b.kind===1&&b.boostUntil>s.tick?5:0);
function service(s,b){
  const team=s.teams[b.side];
  b.hands=b.g.units.filter(u=>AI.ready(u)&&(u.inside===b||u.out&&!u.job&&dist(u,b)<8)).length;
  const safeRadius=b.kind===1?range(s,b):specs[b.kind].safe;
  b.safe=!!safeRadius&&!s.teams[1-b.side].units.some(u=>u.out&&u.hp&&dist(u,b)<=safeRadius);
  if(s.tick%10===0&&b.opened!==s.tick){
    const raiders=s.teams[1-b.side].units.filter(u=>u.role<2&&u.out&&AI.ready(u)&&dist(u,b)<=5).length;
    const max=specs[b.kind].hp;
    if(raiders){
      b.lastRaid=s.tick;
      b.hp=Math.max(0,b.hp-5*Math.min(8,raiders));
      if(!b.hp&&!b.disabled){
        b.disabled=true;
        log(s,b.g.name+" "+works[b.kind][0]+"瘫痪","工程");
      }
    }else if(b.hp<max&&s.tick-(b.lastRaid||0)>=50){
      b.hp=Math.min(max,b.hp+Math.min(b.hands,10)*2);
      if(b.disabled&&b.hp>=max*.4){
        b.disabled=false;log(s,b.g.name+" 完成抢修","工程");
      }
    }
  }
  if(b.disabled)return false;
  return b.hands>0;
}
function fire(s,b){
  const cfg=specs[b.kind],r=range(s,b),targets=s.teams[1-b.side].units;
  let best=null,high=-Infinity;
  for(const u of targets){
    if(!u.out||!u.hp||u.flee||u.g.broken)continue;
    const d=dist(b,u);if(d>r||d<cfg.min||b.kind===1&&terrain.crosses(b,u,true))continue;
    let score=-d;
    if(b.kind===2){
      for(const v of targets)if(v.hp&&v.out&&Math.abs(u.x-v.x)<cfg.splash&&dist(u,v)<cfg.splash)score+=20;
    }
    if(score>high){best=u;high=score;}
  }
  if(!best){b.next=s.tick+6;return;}
  b.shots++;
  const delay=b.kind===1?4:18;
  s.fx.push({kind:b.kind,side:b.side,site:b,fromX:b.x,fromZ:b.z,x:best.x,z:best.z,start:s.tick,end:s.tick+delay});
  if(b.kind===2){b.load=0;b.lastShot=s.tick;b.next=s.tick+1;}
  else b.next=s.tick+cfg.interval;
}
function impact(s,f){
  const b=f.site,cfg=specs[f.kind],r=cfg.splash||2.8;
  const victims=s.teams[1-b.side].units.filter(u=>u.out&&u.hp&&dist(u,f)<=r&&(b.kind!==1||!terrain.crosses(b,u,true))).sort((a,b)=>dist(a,f)-dist(b,f));
  for(const v of victims.slice(0,f.kind===1?1:9)){
    const damage=cfg.damage*(f.kind===1?1:1-.6*dist(v,f)/r);
    v.damage+=damage;b.hits++;
    (v.engineHits??=[]).push({b,damage});
  }
}
return {init,service,order,plan,cycle,duration,perks,respond,directive,settle,invalid,site,supplies,range,fire,impact,specs,hold};
}
if(typeof module!=="undefined")module.exports=createFront;
