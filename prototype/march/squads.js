// 小队与个人共用固定步长时钟。小队坐标是队形参考点，态势感知使用真实存活者的中心。
function createFieldAI({terrain,inWood,dist,dot,shift,sign,clamp,speed,maxHp,log,setPhase,walk,freePatient,find}){
const radius=15,rate=.55;
const guard=g=>g.role<2&&g.mode===2;
const charge=g=>g.role===1&&g.mode===1;
const ready=u=>u.hp>0&&!u.flee&&!u.g.broken&&!u.g.regroup;
function center(list,base,active=true){
  let x=0,z=0,n=0;
  for(const u of list)if(active?ready(u):u.hp){x+=u.x;z+=u.z;n++;}
  return n?{x:x/n,z:z/n,n}:{x:base.x,z:base.z,n:0};
}
function organize(g){
  const n=g.role===3||charge(g)||g.count<3?1:clamp(Math.ceil(g.count/10),2,4);
  const prev=g.sections;
  g.guardPoint=guard(g)?dot(g.goal.x,g.goal.z):null;
  g.sections=Array.from({length:n},(_,id)=>{
    const people=g.units.slice(Math.floor(g.count*id/n),Math.floor(g.count*(id+1)/n));
    const a=center(people,g,true);
    const q={id,g,units:people,x:a.x,z:a.z,actual:a,n:a.n,task:"待命",phase:"集结",next:0,enemy:null,route:null,goal:g.goal,
      side:g.side,focus:null,lead:null,until:0};
    people.forEach((u,i)=>{u.section=q;u.slot=i;u.target=null;});
    return q;
  });
  if(!prev){g.scattered=false;g.quiet=g.strain=g.disruptions=g.reformed=g.runs=0;g.wounds=[];g.morale=90;g.losses=[];g.broken=false;g.regroup=0;g.rallyAt=0;g.breakTime=0;g.fleeing=0;g.rear=0;g.recent=0;
    g.breaks=0;g.panicCount=0;g.rallies=0;g.burst=0;g.burstReady=0;
    for(const u of g.units){
      u.stress=0;u.support=0;u.foes=0;u.stressor="平稳";u.morale=90;u.resolve=(u.id*13+8)%17-8;u.flee=0;u.panic=0;u.facing=g.direction;
      u.rearUntil=0;u.shock=0;u.backHit=0;u.calm=0;u.safe=0;
    }
  }
  g.burst=g.formAt=g.volley=0;g.active=g.fireNow=false;
}
function reset(g){
  if(!g.sections)return;
  g.formAt=g.burst=g.volley=0;g.fireNow=false;
  for(const q of g.sections){
    q.detour=q.enemy=q.focus=q.route=null;q.next=0;q.until=0;q.goal=g.goal;q.task="重派";q.withdraw=null;q.phase="集结";
    for(const u of q.units){u.target=null;u.detour=null;u.rest=0;}
  }
  if(guard(g))g.guardPoint=dot(g.goal.x,g.goal.z);
}
function sense(s,q,range,prefer,area=null,claimed=null){
  let best=null,cost=Infinity;
  for(const v of s.teams[1-q.side].units){
    if(!v.out||!v.hp||v.flee||v.g.broken)continue;
    const x=v.x-q.actual.x,z=v.z-q.actual.z,d=x*x+z*z;
    if(d>range*range||claimed?.has(v.g)||area&&dist(v,area)>radius)continue;
    const score=d+(q.g.enemy===v.g?-range*range*2:0)+(v===q.enemy?-18:0)+(prefer>=0&&v.role!==prefer?range*range:0);
    if(score<cost){best=v;cost=score;}
  }
  return best;
}
function assign(q,task,phase,goal,enemy=null){
  q.task=task;q.phase=phase;q.goal=goal;q.enemy=enemy;
}
function patrol(s,g,parts){
  const a=g.guardPoint;
  // 骑兵集中一个哨组驱离，步兵按各自的巡逻段就近拦截。
  const notices=parts.map(q=>({q,v:sense(s,q,30,-1,a)})).filter(p=>p.v);
  const cost=p=>dist(p.v,p.q.actual)-(p.q.task==="驱离"?4:0);
  notices.sort((x,y)=>cost(x)-cost(y));
  parts.forEach((q,i)=>{
    const theta=2*Math.PI*i/parts.length+s.tick*(g.role?.036:.019);
    const post=terrain.open(shift(a,Math.round(Math.cos(theta)*70)/10,Math.round(Math.sin(theta)*70)/10));
    q.post=post;
    const v=g.role?(notices[0]?.q===q?notices[0].v:null):notices.find(p=>p.q===q)?.v;
    if(v)assign(q,g.role?"驱离":"拦截","拦截",dot(v.x,v.z),v);
    else assign(q,dist(q.actual,a)>10?"回哨":"巡逻","防区",post);
  });
}
const ranged=g=>g.role===2&&g.mode!==2;
const shield=g=>g.role===0&&g.mode===0&&!g.scattered&&g.active;
const pace=(g,t)=>g.scattered?1:shield(g)?.4:g.burst>t?(charge(g)?1.95:1.6):1;
const forced=g=>g.manual&&!g.node&&!g.enemy&&!g.guardPoint;
function prepare(s,g,parts){
  const t=s.tick;
  const v=parts.map(q=>sense(s,q,ranged(g)?22:16,-1)).find(Boolean);
  const assault=!g.role&&g.mode===1||g.role===2&&g.mode===2;
  const nearGoal=dist(g,g.goal)<14;
  g.active=!!v||nearGoal;g.contact=!!v;
  if(g.scattered||g.regroup||g.broken){
    g.burst=0;g.formAt=0;g.volley=0;return;
  }
  if(assault&&(forced(g)?nearGoal:g.active)&&t>=g.burstReady&&dist(g,g.goal)>3){
    g.burst=t+25;g.burstReady=t+95;
  }
  if(charge(g)){
    const q=parts[0],gap=v&&dist(v,q.actual);
    if(forced(g)||!v||gap<4||t<g.burstReady)g.formAt=0;
    else if(!g.formAt){
      g.formAt=t;q.x=q.actual.x;q.z=q.actual.z;q.next=0;
    }else if(t-g.formAt>=10&&q.units.filter(u=>ready(u)&&dist(u,q.actual)<9).length>=q.n*.6){
      g.formAt=0;g.burst=t+23;g.burstReady=t+115;q.next=0;g.runs++;
    }
  }
  if(ranged(g)&&g.mode===0){
    g.fireNow=false;
    const lines=parts.filter(q=>!q.escort);
    const threat=lines.some(q=>sense(s,q,32,-1)&&q.units.some(u=>ready(u)&&u.out&&find(s,u,g.side,22)));
    if(!threat||forced(g)&&!nearGoal){g.volley=0;return;}
    if(!g.volley){
      g.volley=t+12;
      for(const q of lines){q.x=q.actual.x;q.z=q.actual.z;q.next=0;}
    }
    if(t>=g.volley){
      g.fireNow=true;g.volley=t+30;
    }
  }
}
function think(s,q,parts){
  const g=q.g,dir=sign(g.side),a=g.goal,i=parts.indexOf(q),n=parts.length,r=g.role,k=g.mode;
  const spot=q.actual,offset=terrain.open(shift(a,0,(i-(n-1)/2)*(r===1?8:5.6)));
  const v=sense(s,q,ranged(g)?22:13,-1);
  if(q.escort){
    const {at,job}=q.escort;
    const intercept=sense(s,q,ranged(g)?22:11,-1,at);
    const goal=terrain.open(shift(at,dir*(ranged(g)?-4:4),job==="护送"?-3:3));
    return assign(q,job,intercept?"拦截":"护卫",intercept&&!ranged(g)?dot(intercept.x,intercept.z):goal,intercept);
  }
  if(forced(g))return assign(q,"行军","行军",offset);
  if(g.scattered)return assign(q,"溃散","自卫",offset);
  if(charge(g)){
    if(g.formAt)return assign(q,"整理阵型","列队",dot(q.x,q.z),v);
    return assign(q,s.tick<g.burst?"冲锋":v?"接战":"直进","正面",v?dot(v.x,v.z):a,v);
  }
  if(r===1&&k===0){
    if(q.withdraw&&s.tick<q.retreatAt)return;
    if(q.withdraw&&s.tick<q.until)return assign(q,"回撤","游击",q.withdraw);
    q.withdraw=null;
    const claimed=new Set(parts.filter(p=>p!==q&&p.enemy).map(p=>p.enemy.g));
    const foe=sense(s,q,19,-1,null,claimed)||v;
    if(foe)return assign(q,"袭扰","游击",dot(foe.x,foe.z),foe);
  }
  if(ranged(g)&&!k&&g.volley)return assign(q,"齐射列阵","齐射",dot(q.x,q.z),v);
  if(ranged(g)&&v)return assign(q,"散射","远射",dot(q.x,q.z),v);
  return assign(q,shield(g)?"盾阵":g.burst>s.tick?"突击":v?"接敌":"接近","分进",offset,v);
}
function formation(s,g){
  if(g.broken)return "击溃";
  if(g.scattered)return "溃散阵型";
  if(g.regroup)return "整队";
  if(g.formAt)return "整理阵型";
  if(g.burst>s.tick)return charge(g)?"冲锋":"突击";
  if(shield(g))return "盾阵";
  if(g.volley)return g.fireNow?"放箭":"齐射列阵";
  if(g.guardPoint&&dist(g,g.guardPoint)<18)return g.sections.some(q=>q.enemy)?"拦截":"巡逻";
  if(!forced(g)&&g.contact&&g.role!==3)return g.role===1&&!g.mode?"游击":ranged(g)?g.mode?"散射":"齐射列阵":"接战";
  return "常规行军";
}
function cohesion(s,g){
  if(g.role===3||!g.alive)return;
  const hurt=g.units.reduce((a,u)=>a+(u.taken||0),0);
  if(hurt)g.wounds.push({t:s.tick,hurt});
  while(g.wounds.length&&s.tick-g.wounds[0].t>=40)g.wounds.shift();
  const ratio=g.wounds.reduce((a,v)=>a+v.hurt,0)/(maxHp[g.role]*g.alive);
  g.strain=Math.min(1,ratio/.14);
  if(!g.scattered&&(g.rearCharge||g.strain>=1)){
    g.scattered=true;g.disruptions++;g.reason=g.rearCharge?"背冲":"密集受创";
    g.burst=g.volley=g.formAt=0;g.quiet=0;g.active=false;
    reset(g);log(s,g.name+" "+g.reason+" · 阵型溃散","破阵");
  }
  g.rearCharge=false;
  if(!g.scattered)return;
  const fighting=hurt||g.broken||g.units.some(u=>u.out&&u.hp&&(u.attack===s.tick||find(s,{x:u.x,z:u.z},g.side,7)));
  g.quiet=fighting?0:g.quiet+1;
  if(g.quiet>=60){
    g.scattered=false;g.strain=0;g.wounds=[];g.reformed++;organize(g);
    log(s,g.name+" 脱战重整","阵型");
  }
}
function move(s,g){
  const sections=g.sections;
  for(const q of sections){
    q.actual=center(q.units,q);q.n=q.actual.n;
    q.lead=q.units.find(ready);q.wounded=q.units.filter(u=>ready(u)&&u.hp<maxHp[u.role]*.5).length;
    if(!q.n){q.next=0;q.task=g.broken?"溃退":g.regroup?"收拢":"失联";q.enemy=q.focus=null;q.route=null;}
  }
  if(!g.alive||s.tick<g.at||g.broken||g.regroup){
    setPhase(s,g,!g.alive?"失去行动":s.tick<g.at?"待出营":g.broken?"全队溃退":"重整");return;
  }
  const parts=sections.filter(q=>q.n);
  if(!parts.length){setPhase(s,g,"溃逃");return;}
  prepare(s,g,parts);
  if(guard(g)&&!g.scattered)patrol(s,g,parts);
  for(const q of parts){
    if((!guard(g)||g.scattered)&&(s.tick>=q.next||q.enemy&&!q.enemy.hp||charge(g)||ranged(g)&&!g.mode||q.withdraw)){
      think(s,q,parts);q.next=s.tick+5+(q.id%3);
    }
    if(terrain.at(q))terrain.resolve(q);
    const next=terrain.steer(q,q.goal);
    const d=dist(q,next),step=Math.min(d,speed[g.role]*rate*.1*(g.role===1&&inWood(q.actual)?.7:1)*pace(g,s.tick));
    // 等实际成员跟上，防止受阻时虚拟路标独自推进。
    if(d>.05&&dist(q,q.actual)<6){
      q.x+=(next.x-q.x)*step/d;q.z+=(next.z-q.z)*step/d;
    }else if(dist(q,q.actual)>=6){q.x+=(q.actual.x-q.x)*.09;q.z+=(q.actual.z-q.z)*.09;terrain.resolve(q);}
  }
  const p=center(g.units,g);g.x=p.x;g.z=p.z;g.dest=g.goal;
  setPhase(s,g,parts.map(q=>q.task).slice(0,2).join("/"));
}
function impact(s,u,v,damage,hit=false){
  const dx=u.x-v.x,dz=u.z-v.z;
  const angle=(Math.cos(v.facing)*dx+Math.sin(v.facing)*dz)/(Math.sqrt(dx*dx+dz*dz)||1);
  const rear=angle<-.5,shock=rear&&hit;
  if(hit){
    const length=Math.hypot(dx,dz)||1;
    const kick=rear?5.6:2.6;
    if(!v.kick||v.kick.power<kick)v.kick={power:kick,x:-dx/length*kick,z:-dz/length*kick};
    if(rear)v.g.rearCharge=true;
  }
  if(u.role===1&&!u.g.scattered&&u.g.guardPoint&&dist(v,u.g.guardPoint)<=radius&&s.tick>=(v.resist||0)){
    v.repel=dot(v.x-u.g.guardPoint.x,v.z-u.g.guardPoint.z);
    v.untilRepel=s.tick+14;v.resist=s.tick+43;
  }
  if(rear){
    v.backHit+=damage*(shock?2.1:!u.role&&u.g.mode===1&&!u.g.scattered?2:1.35);
    v.shock=Math.max(v.rearUntil>s.tick?v.shock:0,shock?2:1);v.rearUntil=s.tick+40;
    if(!v.side&&s.tick>=(v.g.lastRear||0)){
      v.g.lastRear=s.tick+90;log(s,v.g.name+(shock?" 遭背冲":" 背后受击"),"士气");
    }
  }else v.damage+=damage*(angle<.5?1.12:1);
}
function flee(s,u){
  if(u.flee)return;
  u.flee=s.tick;u.escape=u.exit;u.cornered=u.trapped;u.target=null;u.rest=0;u.safe=0;freePatient(u);
  u.g.panicCount++;
}
function clear(s,g){
  g.broken=false;g.regroup=0;g.breakTime=0;g.calm=s.tick+55;g.rallies++;
  for(const u of g.units){u.flee=0;u.panic=0;u.calm=s.tick+100;}
  organize(g);
  if(!g.side)log(s,g.name+" 完成重整","士气");
}
function regroup(s,g){
  if(g?.p.id!==0||g.scattered||s.tick<g.at||!g.alive||g.broken||g.regroup||s.tick<g.rallyAt||s.winner!==null)return false;
  g.burst=0;g.regroup=s.tick+80;g.rallyAt=s.tick+300;
  g.gather=shift(center(g.units,g,false),-sign(g.side)*14,0);
  for(const u of g.units){u.target=null;freePatient(u);}
  reset(g);log(s,g.name+" 后撤收拢 8 秒","士气");return true;
}
function retreat(s,u,decide){
  const g=u.g;if(!u.flee&&!g.broken&&!g.regroup)return false;
  u.out=true;u.target=null;
  const fleeing=u.flee||g.broken;
  const early=fleeing&&u.escape&&s.tick-u.flee<25;
  const refuge=fleeing&&u.sheltered>=s.tick-1&&u.refuge?.safe&&!u.refuge.disabled?u.refuge:null;
  const a=refuge|| (early?u.escape:fleeing?g.home:g.gather);
  decide(s,u,0,g.broken?"全队溃退":u.flee?early&&u.cornered?"突围":"个人溃逃":"整队",early?"远离附近威胁":fleeing?"向营地退却，等待安全":"领主下令收拢");
  walk(u,shift(a,u.i%5-2,Math.floor(u.i/5)-Math.floor(g.count/10)),speed[u.role]);
  if(refuge)decide(s,u,0,"塔下重整","安全防御塔恢复士气");
  if(!fleeing)u.face=g.direction;
  return true;
}
// 分摊感知开销，个人每半秒更新一次。使用同步结算后的位置和上一轮可提供支援的人。
function survey(s){
  const grid=new Map();
  for(const u of s.units){
    if(!u.out||!u.hp&&(u.until<=s.tick||u.healing||u.carrier||s.tick-u.hit>=60))continue;
    const id=Math.floor(u.x/9)*64+Math.floor(u.z/9);
    if(!grid.has(id))grid.set(id,[]);
    grid.get(id).push(u);
    u.available=ready(u);u.covering=!u.flee&&!u.g.broken&&!!u.g.regroup;
  }
  s.neighbors=grid;
}
function pressure(s,u){
  const g=u.g,ix=Math.floor(u.x/9),iz=Math.floor(u.z/9);
  let friends=0,foes=0,fallen=0,dx=0,dz=0,angles=0;
  for(let x=ix-1;x<=ix+1;x++)for(let z=iz-1;z<=iz+1;z++){
    const list=s.neighbors.get(x*64+z);if(!list)continue;
    for(const v of list){
      if(u===v)continue;
      const a=v.x-u.x,b=v.z-u.z,d=a*a+b*b;
      if(d>81)continue;
      if(v.side===u.side){
        if(!v.hp)fallen++;
        else if((v.available||v.covering)&&d<49)friends++;
      }else if(v.available&&v.role!==3){
        foes++;dx+=a;dz+=b;
        angles|=1<<((a>0?1:0)+(b>0?2:0));
      }
    }
  }
  const flank=(angles&9)===9||(angles&6)===6,hit=s.tick-u.hit<24;
  const back=u.rearUntil>s.tick?u.shock:0;
  const hurt=1-u.hp/maxHp[u.role],deficit=Math.min(5,Math.max(0,foes-friends-1));
  const trauma=Math.min(3,fallen)*.39+Math.min(1,g.recent/Math.max(6,g.count)*3)*.72;
  const strain=trauma+Math.max(0,hurt-.2)*1.7+deficit*.25+(flank?.68:0)+(hit?.68:0)+back*.8+(foes?.28:0);
  const resistance=(1+Math.min(6,friends)*.27)*(1+u.resolve*.022)*(u.protected?1.18:1);
  const rate=!(foes||hit||back)?-10:u.flee||s.tick<u.calm?-3:
    Math.max(0,strain-1.1)*7.2/resistance-1.85;
  u.stress=clamp(u.stress+rate*.5,0,100);
  u.support=friends;u.foes=foes;
  u.stressor=rate<=0?(foes?"友军支撑":"脱离接触"):back?"背面受击":deficit>=3?"以少敌多":fallen>=2?"身边减员":flank?"两面受敌":hit?"连续受创":"伤势";
  if(foes){
    const d=Math.sqrt(dx*dx+dz*dz)||1;
    u.exit=shift(u,-dx/d*9-sign(g.side)*5,-dz/d*9);
    u.trapped=flank&&friends<2&&foes>=4;
  }else{u.exit=null;u.trapped=false;}
}
function morale(s,g,decide){
  if(s.tick<g.at)return;
  g.losses=g.losses.filter(e=>s.tick-e.tick<60);g.recent=g.losses.length;
  if(!g.alive){g.fleeing=0;g.broken=false;g.regroup=0;g.breakTime=0;g.morale=0;g.rear=0;return;}
  const before=g.fleeing;
  let f=0,safe=0,total=0,rear=0;
  for(const u of g.units){
    if(!u.hp){u.flee=0;u.stress=0;u.panic=0;continue;}
    if(g.broken&&!u.flee)flee(s,u);
    if(u.rearUntil>s.tick)rear+=u.shock;
    if(!u.inside&&(u.id+s.tick)%5===0)pressure(s,u);
    u.morale=clamp(90+u.resolve-u.stress*.9-(1-u.hp/maxHp[u.role])*9,0,100);
    if(u.flee){
      if(s.tick===u.hit)u.safe=0;
      else if((u.id+s.tick)%5===0)u.safe=find(s,{x:u.x,z:u.z},u.side,7)?0:u.safe+5;
      if(u.safe>=30)safe++;
      if(!g.broken&&s.tick-u.flee>=60&&u.safe>=30&&u.morale>=45){
        u.flee=0;u.calm=s.tick+100;
        decide(s,u,0,"归队","脱离威胁，恢复战意");
      }
    }else if(u.stress>=100&&s.tick>=u.calm){
      flee(s,u);decide(s,u,0,u.trapped?"突围":"个人溃逃",u.stressor+"，压力达到极限");
    }
    if(u.flee)f++;
    total+=u.morale;
  }
  g.rear=rear;g.fleeing=f;
  // 队伍指标仅汇总；不再作为所有人的下一轮输入。
  g.morale=clamp(total/g.alive-18*(1-g.alive/g.count),0,100);
  if(g.broken){
    if(s.tick-g.broken>=100&&g.morale>=45&&safe>g.alive/2){clear(s,g);g.fleeing=0;}
    return;
  }
  if(!before&&f&&!g.side)log(s,g.name+" 有人溃逃","士气");
  const crisis=f/g.alive>=.70||g.morale<=22&&f/g.alive>=.4;
  g.breakTime=crisis&&s.tick>=(g.calm||0)?g.breakTime+1:0;
  if(g.breakTime>=20){
    g.breakCause=g.morale<=24?"士气低迷":"多数脱离";
    g.burst=0;g.broken=s.tick;g.regroup=0;g.breaks++;g.fleeing=g.alive;
    for(const u of g.units)if(u.hp){flee(s,u);decide(s,u,0,"全队溃退",g.breakCause);}
    reset(g);log(s,g.name+" 被击溃 · "+g.breakCause,"士气");
  }else if(g.regroup&&s.tick>=g.regroup){
    g.regroup=0;organize(g);if(!g.side)log(s,g.name+" 收拢结束","士气");
  }
}
return {formation,pace,cohesion,ranged,shield,forced,survey,organize,reset,guard,charge,move,ready,impact,regroup,retreat,morale,radius,rate};
}
if(typeof module!=="undefined")module.exports=createFieldAI;
