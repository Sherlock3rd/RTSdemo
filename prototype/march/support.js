// 工程调度只使用现有的工程兵与作战小队，不产生新人口。
function createSupport({AI,F,dist,terrain,maxHp,sign,shift,walk,decide,log,freePatient,canControl}){
  const inField=u=>u.out&&AI.ready(u);
  const ready=(s,g)=>canControl(s,g)&&g.role===3&&g.site?.done&&!g.site.disabled;
  const efficiency=b=>Math.min(20,b.hands)/20;
  const phase=b=>b.disabled?"瘫痪":!b.done?"施工":b.stage||["救护","驻塔","已部署"][b.kind];
  function init(b){
    Object.assign(b,{stage:null,target:null,load:1,manual:false,focus:null,staff:0,field:0,healed:0,
      trips:0,cartTrips:0,cartSaved:0,peak:0,relocations:0,calmed:0,escorts:[],lastMove:0,lastShot:0});
  }
  function invalid(s,b,p){
    if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.z))return "无效落点";
    if(!b)return "尚未建成";
    if(b.kind===0)return dist(p,b)>F.range(s,b)?"优先圈中心须在救援范围内":"";
    if(b.kind!==2)return "防御塔固定驻守";
    if(!b.stage&&dist(p,b)<3)return "转移距离至少 3";
    if(s.buildings.some(v=>v!==b&&v.target&&dist(p,v.target)<7))return "已有车组前往这里";
    return F.invalid(s,b.g,p);
  }
  function beginMove(s,b,p){
    b.stayPacked=b.manual&&(b.stage==="收起"||b.stage==="转移"&&b.stayPacked);
    b.target={x:p.x,z:p.z};b.lastMove=s.tick;b.work=0;
    if(!b.stage)b.stage="拆解";
    else b.stage="转移";
    b.detour=null;b.load=0;
    log(s,b.g.name+" 投石车转移","工程");
  }
  function order(s,g,action,p){
    if(!ready(s,g))return false;
    const b=g.site;
    if(action==="自动"&&b.kind!==1){
      b.manual=false;b.focus=null;b.stayPacked=false;g.manual=false;
      if(b.stage==="收起"&&!F.invalid(s,g,b)){b.stage="部署";b.work=0;}
      return true;
    }
    if(b.kind===0&&action==="聚焦"&&!invalid(s,b,p)){
      b.focus={x:p.x,z:p.z};log(s,g.name+" 已指定优先救援区","工程");
    }else if(b.kind===2){
      if(action==="拆解"&&!b.stage){b.stage="拆解";b.work=0;b.load=0;b.target=null;}
      else if(action==="部署"&&b.stage==="收起"&&!F.invalid(s,g,b)){b.stage="部署";b.work=0;}
      else if(action==="转移"&&(!b.stage||b.stage==="收起"||b.stage==="转移")&&!invalid(s,b,p))beginMove(s,b,p);
      else return false;
    }else return false;
    b.manual=true;g.manual=true;return true;
  }
  // 兼顾覆盖人数、太近的威胁和转场空窗。安全时允许向前压一段。
  function consider(s,b){
    if(b.manual||b.stage||s.tick-b.lastMove<380||s.tick%50!==0)return;
    const foes=s.teams[1-b.side].groups.filter(g=>g.role!==3&&g.alive&&s.tick>=g.at);
    const dir=sign(b.side),urgent=foes.some(v=>dist(v,b)<15);
    function value(p){
      let score=0;
      for(const e of foes){
        const d=dist(e,p);
        if(d<17)score-=36;
        else if(d<74)score+=Math.min(22,e.alive)*(d<58?1:.65);
      }
      return score;
    }
    const old=value(b);
    let best=null,high=old+(urgent||s.tick-b.lastShot>140?4:13);
    for(const dx of [12,22,-15,0])for(const dz of [0,-13,13,-24,24]){
      const p=shift(b,dir*dx,dz);
      if(!dx&&!dz||invalid(s,b,p))continue;
      const score=value(p)-dist(b,p)*.18+(dx>0?4:0);
      if(score>high){high=score;best=p;}
    }
    if(best)beginMove(s,b,best);
  }
  function vehicle(s,b){
    const g=b.g,c=F.specs[2];
    consider(s,b);
    if(!b.stage){
      b.load=Math.min(1,b.load+efficiency(b)/(b.boostUntil>s.tick?38:c.interval));
      if(b.load>=1-1e-8&&s.tick>=b.next)F.fire(s,b);
      return;
    }
    if(b.stage==="拆解"||b.stage==="部署"){
      const pack=b.stage==="拆解";
      b.work+=b.hands;
      if(b.work>=(pack?c.pack:c.work)){
        b.work=0;
        if(pack)b.stage=b.target?"转移":"收起";
        else{
          b.stage=null;b.relocations++;b.lastMove=s.tick;b.load=1;b.next=s.tick+1;
          log(s,g.name+" 投石车已部署","工程");
        }
      }
    }else if(b.stage==="转移"){
      const p=terrain.steer(b,b.target),gap=dist(b,p),step=Math.min(gap,c.speed*efficiency(b)/10);
      if(gap>0){b.x+=(p.x-b.x)*step/gap;b.z+=(p.z-b.z)*step/gap;}
      g.x=b.x;g.z=b.z;g.goal={x:b.x,z:b.z};
      if(dist(b,b.target)<.18){
        b.target=null;b.stage=b.stayPacked||F.invalid(s,g,b)?"收起":"部署";b.work=0;
        g.lane=s.flags.reduce((a,f)=>dist(f,b)<dist(a,b)?f:a).id;
      }
    }else if(!b.manual&&b.stage==="收起"){
      if(!F.invalid(s,g,b))b.stage="部署";
      else beginMove(s,b,F.site(s,g,s.flags[g.lane],false));
    }
  }
  function tower(s,b){
    for(const u of b.g.units){
      if(!AI.ready(u)||b.disabled){
        if(u.inside===b){u.out=true;u.inside=null;u.x=b.x;u.z=b.z;}
      }else if(u.out&&dist(u,b)<6){
        u.inside=b;u.out=false;u.x=b.x;u.z=b.z;
        u.target=null;decide(s,u,1,"驻塔","塔内守备");
      }
    }
    b.garrison=b.g.units.filter(u=>u.inside===b).length;
    if(!b.garrison||b.disabled)return;
    const r=F.range(s,b);
    for(const u of s.teams[b.side].units)if(u.out&&u.hp&&dist(u,b)<=r){
      u.protected=true;
      if(b.safe&&(u.flee||u.g.broken)&&u.sheltered!==s.tick){
        u.stress=Math.max(0,u.stress-1.5);u.sheltered=s.tick;u.refuge=b;
        if(u.lastTower!==b||u.ralliedFlee!==u.flee){b.calmed++;u.lastTower=b;u.ralliedFlee=u.flee;}
      }
    }
    if(s.tick>=b.next)F.fire(s,b);
  }
  function staffing(s,b){
    // 保留在途救援者，减员时先缩减空闲外勤，奇数额外一人留站。
    for(const u of b.g.units)if(!inField(u)){u.rescuer=false;freePatient(u);}
    const team=b.g.units.filter(inField),n=Math.floor(team.length/2);
    const busy=team.filter(u=>u.job).sort((a,c)=>c.job.cargo.length-a.job.cargo.length);
    const roles=busy.concat(team.filter(u=>!u.job));
    for(const [i,u] of roles.entries()){
      u.rescuer=i<n;
      if(!u.rescuer&&u.job)freePatient(u);
    }
    b.staff=team.length-n;b.field=n;
    b.onDuty=team.filter(u=>!u.rescuer&&dist(u,b)<8).length;
    for(const u of team)if(!u.job)decide(s,u,1,u.rescuer?"外勤待命":"站内值班",u.rescuer?"等待伤员":"治疗与接收伤员");
  }
  function dispatch(s,b){
    if(s.tick<b.next||!b.onDuty)return;
    b.next=s.tick+(b.boostUntil>s.tick?7:14);
    const worker=b.g.units.find(u=>inField(u)&&u.rescuer&&!u.job&&dist(u,b)<8);
    if(!worker)return;
    const team=s.teams[b.side],range=F.range(s,b);
    const score=v=>dist(b,v)-(b.focus&&dist(v,b.focus)<=12?100:0);
    const candidates=team.units.filter(v=>!v.hp&&v.until>s.tick&&!v.carrier&&!v.healing&&dist(b,v)<=range&&
      v.until-s.tick>dist(worker,v)/.4895).sort((a,c)=>score(a)-score(c));
    if(!candidates.length)return;
    const first=candidates[0],load=[first];
    let eta=dist(worker,first)/.4895;
    for(const v of candidates.slice(1)){
      const extra=dist(load[load.length-1],v)/.4895;
      if(dist(first,v)<=8&&eta+extra<v.until-s.tick){load.push(v);eta+=extra;}
      if(load.length===3)break;
    }
    worker.job={b,v:first,stage:"接应",cart:load.length>1,pending:load,cargo:[]};
    for(const v of load)v.carrier=worker;
    team.dispatches++;b.trips++;if(load.length>1)b.cartTrips++;
  }
  function rescue(s,b,u){
    const job=u.job;
    if(!inField(u)){freePatient(u);return;}
    job.pending=job.pending.filter(v=>{
      if(!v.hp&&v.until>s.tick&&v.carrier===u)return true;
      if(v.carrier===u)v.carrier=null;return false;
    });
    if(job.pending.length){
      const v=job.v=job.pending[0];
      decide(s,u,1,"接应",job.cart?"推车接应伤兵":"单人接应伤兵");walk(u,v,8.9);
      if(dist(u,v)<1.15){
        job.cargo.push(job.pending.shift());v.loaded=true;
        b.peak=Math.max(b.peak,job.cargo.length);
        decide(s,v,0,"转运",job.cart?"伤兵车运回":"单人拖回");
      }
    }
    if(!job.pending.length){
      if(!job.cargo.length){freePatient(u);return;}
      job.stage="拖带";job.v=job.cargo[0];
      decide(s,u,1,job.cart?"推车回站":"拖带","运回 "+job.cargo.length+" 名伤员");
      walk(u,b,job.cart?7:6.2);
    }
    for(const v of job.cargo){
      v.x=u.x;v.z=u.z;v.until=s.tick+140;
    }
    if(job.stage==="拖带"&&dist(u,b)<2.2){
      for(const v of job.cargo){
        v.healing=b;v.until=s.tick+28;decide(s,v,0,"站内治疗","送回医疗站");
        s.teams[b.side].evacuated++;if(job.cart)b.cartSaved++;
      }
      freePatient(u);
    }
  }
  function hospital(s,b){
    staffing(s,b);
    if(!b.manual&&s.tick%30===0){
      const down=s.teams[b.side].units.filter(v=>!v.hp&&!v.carrier&&!v.healing&&v.until>s.tick&&dist(v,b)<=42);
      let best=null,high=0;
      for(const v of down){
        const n=down.filter(w=>dist(v,w)<12).length;
        if(n>high){best=v;high=n;}
      }
      b.focus=best?{x:best.x,z:best.z}:null;
    }
    if(b.safe&&b.onDuty&&s.tick%10===0){
      for(const u of s.teams[b.side].units)if(u.out&&u.hp&&dist(u,b)<=F.specs[0].safe){
        const gain=Math.min(maxHp[u.role]-u.hp,b.onDuty);
        u.hp+=gain;b.healed+=gain;
        if(gain)u.treated=s.tick;
      }
    }
    dispatch(s,b);
    for(const u of b.g.units)if(u.job)rescue(s,b,u);
  }
  function service(s,b){
    const active=F.service(s,b);
    if(b.kind===1){tower(s,b);return;}
    if(b.kind===0){
      if(!b.disabled)hospital(s,b);
      else {b.onDuty=0;for(const u of b.g.units)freePatient(u);}
    }else if(active)vehicle(s,b);
    b.g.phase=phase(b);
  }
  function escorts(s){
    for(const t of s.teams){
      const available=[];
      for(const g of t.groups){
        if(!g.p.id||g.role===3||!g.alive||g.broken||g.regroup||g.manual||g.guardPoint||g.sections.length<2)continue;
        for(const q of g.sections.slice(1))if(q.units.some(AI.ready))available.push(q);
      }
      const tasks=[];
      for(const b of s.buildings)if(b.side===t.side&&b.kind!==1){
        b.escorts=[];if(!b.g.alive)continue;
        if(b.kind===2)tasks.unshift({b,job:"护车",at:b});
        else{
          tasks.push({b,job:"守站",at:b});
          const lead=b.g.units.find(u=>u.job?.cart)||b.g.units.find(u=>u.job);
          tasks.push({b,job:"护送",at:lead||b});
        }
      }
      for(const task of tasks){
        const {b,job,at}=task;
        let best=null,low=Infinity;
        for(const q of available){
          const score=dist(q.actual,at)+(q.g.role===2?10:0)-(job==="护送"&&q.g.role===1?15:0)
            -(q.escort?.b===b&&q.escort.job===job?32:0);
          if(score<low){low=score;best=q;}
        }
        if(!best)continue;
        available.splice(available.indexOf(best),1);
        if(best.escort?.b!==b||best.escort?.job!==job){
          best.route=null;best.next=0;best.detour=null;
          for(const u of best.units)u.target=null;
        }
        best.escort=task;b.escorts.push(best);
      }
      for(const g of t.groups)for(const q of g.sections)if(q.escort&&!q.escort.b.escorts.includes(q)){
        q.escort=null;q.next=0;
      }
    }
  }
  return {init,invalid,order,service,efficiency,phase,escorts,staffing};
}
if(typeof module!=="undefined")module.exports=createSupport;
