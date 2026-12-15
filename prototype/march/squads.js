// 小队与个人共用固定步长时钟。小队坐标是队形参考点，态势感知使用真实存活者的中心。
function createFieldAI({terrain,inWood,dist,dot,shift,sign,clamp,speed,maxHp,flank,log,setPhase,walk,freePatient,find}){
const radius=15,rate=.55;
const guard=g=>g.role===1&&g.mode===2;
const charge=g=>g.role===1&&g.mode===4;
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
  if(!prev){g.morale=90;g.losses=[];g.broken=false;g.regroup=0;g.rallyAt=0;g.breakTime=0;g.fleeing=0;g.rear=0;g.recent=0;
    g.breaks=0;g.panicCount=0;g.rallies=0;g.burst=0;g.burstReady=0;
    for(const u of g.units){
      u.stress=0;u.support=0;u.foes=0;u.stressor="平稳";u.morale=90;u.resolve=(u.id*13+8)%17-8;u.flee=0;u.panic=0;u.facing=g.direction;
      u.rearUntil=0;u.shock=0;u.backHit=0;u.calm=0;u.safe=0;
    }
  }
  g.burst=0;
}
function reset(g){
  if(!g.sections)return;
  for(const q of g.sections){
    q.detour=q.enemy=q.focus=q.route=null;q.next=0;q.until=0;q.goal=g.goal;q.task="重派";q.recover=null;q.phase="集结";
    for(const u of q.units){u.target=null;u.detour=null;}
  }
  if(guard(g))g.guardPoint=dot(g.goal.x,g.goal.z);
}
function sense(s,q,range,prefer,area=null){
  let best=null,cost=Infinity;
  for(const v of s.teams[1-q.side].units){
    if(!v.out||!v.hp||v.flee||v.g.broken)continue;
    const x=v.x-q.actual.x,z=v.z-q.actual.z,d=x*x+z*z;
    if(d>range*range||area&&dist(v,area)>radius)continue;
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
  // 一处入侵只派最近的可用哨组，敌人离开即释放目标。
  let best=null,cost=Infinity,target=null;
  for(const q of parts){
    const v=sense(s,q,30,-1,a);
    if(!v)continue;
    const d=dist(q.actual,v)-(q.task==="驱离"?4:0);
    if(d<cost){cost=d;best=q;target=v;}
  }
  parts.forEach((q,i)=>{
    const offset=(i-(parts.length-1)/2)*Math.min(9,18/parts.length);
    const post=shift(a,0,offset);q.post=post;
    if(q===best)assign(q,"驱离","拦截",dot(target.x,target.z),target);
    else assign(q,dist(q.actual,post)>3?"回哨":"留守","防区",post);
  });
}
function path(q,wing){
  const g=q.g,d=sign(g.side),a=g.goal,arch=g.role===2;
  const z=clamp(a.z+wing*(arch?15:19),-56,56);
  const lead=dot(a.x-d*14,z);if((q.x-lead.x)*d>0)lead.x=q.x;
  return {wing,origin:dot(a.x,a.z),idx:0,path:[lead,dot(a.x+d*(arch?5:18),z),shift(a,d*(arch?6:10),arch?wing*12:0)].map(terrain.open)};
}
function think(s,q,parts){
  const g=q.g,dir=sign(g.side),a=g.goal,i=parts.indexOf(q),n=parts.length,r=g.role,k=g.mode;
  const wing=flank(g),ranged=r===2,spot=q.actual;
  const lane=(i-(n-1)/2)*(k===5&&!r?7:5.6);
  const front=parts[0],offset=shift(a,0,lane);
  const prefer=r===1&&k===5?2:k===5?1:-1;
  const v=sense(s,q,ranged?23:prefer===2?18:12,prefer);
  q.focus=null;
  if(q.escort){
    const {at,job}=q.escort;
    const intercept=sense(s,q,ranged?22:11,-1,at);
    const goal=terrain.open(shift(at,dir*(ranged?-4:4),job==="护送"?-3:3));
    return assign(q,job,intercept?"拦截":"护卫",intercept&&!ranged?dot(intercept.x,intercept.z):goal,intercept);
  }
  if(g.manual&&!g.node&&!g.enemy)return assign(q,"行军","行军",offset);
  if(charge(g)){
    if(v&&s.tick>=g.burstReady&&dist(spot,v)>4&&(v.x-spot.x)*dir>0){
      g.burst=s.tick+23;g.burstReady=s.tick+115;
    }
    return assign(q,s.tick<g.burst?"冲阵":v?"接战":"直进","正面",a,v);
  }
  if(wing&&i===1){
    const route=q.route??=path(q,wing);
    if(route.idx<3&&dist(spot,route.path[route.idx])<2.6)route.idx++;
    if(route.idx<3){
      return assign(q,["外绕","穿越","切入"][route.idx],"机动",route.path[route.idx]);
    }
    const target=sense(s,q,16,2);
    return assign(q,target?"夹击":"侧守","合击",target&&!ranged?dot(target.x,target.z):route.path[2],target);
  }
  q.route=null;
  if(ranged&&k===2)q.focus=sense(s,q,21,-1);
  if(i>0&&q.n>=2&&q.wounded>q.n*.45&&v&&s.tick>=(q.reliefAt||0)){
    q.until=s.tick+38;q.reliefAt=s.tick+145;q.recover=shift(spot,-dir*6,0);
  }
  if(q.recover&&s.tick<q.until)return assign(q,"撤换","恢复",q.recover);
  q.recover=null;
  if(ranged&&k===1&&v&&dist(v,spot)<11)return assign(q,"拉开","恢复",shift(spot,-dir*5,0),v);
  if(i===0||n===1){
    const dest=wing?a:offset;
    return assign(q,v?(ranged?"掩护":"牵制"):"接近","正面",dest,v);
  }
  if(!wing&&i===1&&(!r&&k!==0&&k!==5||r===1||ranged&&k!==0)){
    if(front.enemy?.hp&&!front.enemy.flee&&dist(front.actual,spot)<23){
      const side=front.enemy.z>spot.z?-1:1;
      if(q.task!=="侧移"&&q.task!=="夹击"){
        q.turn=shift(front.actual,-dir*2,side*10);q.until=s.tick+45;
      }
      if(q.task!=="夹击"&&dist(q.turn,spot)>2.5&&s.tick<q.until)return assign(q,"侧移","机动",q.turn);
      return assign(q,"夹击","合击",shift(front.enemy,ranged?-dir*12:dir*2,side*3),v||front.enemy);
    }
  }
  if(i>=2){
    const help=parts.slice(0,2).filter(p=>p.enemy?.hp).sort((a,b)=>b.wounded-a.wounded)[0];
    if(help)return assign(q,"增援","支援",shift(help.actual,-dir*(ranged?4:1),i===2?4:-4),v);
    if(!v)return assign(q,"策应","支援",shift(front.actual,-dir*6,i===2?5:-5));
  }
  return assign(q,v?(ranged?"掩护":prefer===1?"截骑":"接敌"):"展开","分进",offset,v);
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
  if(guard(g))patrol(s,g,parts);
  for(const q of parts){
    if(!guard(g)&&(s.tick>=q.next||q.enemy&&!q.enemy.hp)){
      think(s,q,parts);q.next=s.tick+5+(q.id%3);
    }
    if(terrain.at(q))terrain.resolve(q);
    const next=terrain.steer(q,q.goal);
    const d=dist(q,next),step=Math.min(d,speed[g.role]*rate*.1*(g.role===1&&inWood(q.actual)?.7:1)*(s.tick<g.burst?1.65:1));
    // 等实际成员跟上，防止受阻时虚拟路标独自推进。
    if(d>.05&&dist(q,q.actual)<6){
      q.x+=(next.x-q.x)*step/d;q.z+=(next.z-q.z)*step/d;
    }else if(dist(q,q.actual)>=6){q.x+=(q.actual.x-q.x)*.09;q.z+=(q.actual.z-q.z)*.09;terrain.resolve(q);}
  }
  const p=center(g.units,g);g.x=p.x;g.z=p.z;g.dest=g.goal;
  setPhase(s,g,parts.map(q=>q.task).slice(0,2).join("/"));
}
function impact(s,u,v,damage){
  const dx=u.x-v.x,dz=u.z-v.z;
  const angle=(Math.cos(v.facing)*dx+Math.sin(v.facing)*dz)/(Math.sqrt(dx*dx+dz*dz)||1);
  const rear=angle<-.5,shock=rear&&u.role===1&&u.stride>=8;
  if(u.g.guardPoint&&dist(v,u.g.guardPoint)<=radius&&s.tick>=(v.resist||0)){
    v.repel=dot(v.x-u.g.guardPoint.x,v.z-u.g.guardPoint.z);
    v.untilRepel=s.tick+14;v.resist=s.tick+43;
  }
  if(rear){
    v.backHit+=damage*(shock?1.6:1.35);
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
  if(g?.p.id!==0||s.tick<g.at||!g.alive||g.broken||g.regroup||s.tick<g.rallyAt||s.winner!==null)return false;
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
return {survey,organize,reset,guard,charge,move,ready,impact,regroup,retreat,morale,radius,rate};
}
if(typeof module!=="undefined")module.exports=createFieldAI;
