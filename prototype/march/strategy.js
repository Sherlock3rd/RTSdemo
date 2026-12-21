// 每局固定的性格与编制；仅在复核时用局势和偏好重新评估，读取界面不消耗随机数。
function createStrategy(dist){
  const temper=["突击","坚守","游击","策应","迂回"];
  const styles=["中路强攻","争夺双翼","袭扰粮道","稳守反击"];
  function rng(seed){
    let state=seed>>>0;
    return n=>{
      state=(state+0x6D2B79F5)>>>0;
      let x=Math.imul(state^state>>>15,state|1);
      x^=x+Math.imul(x^x>>>7,x|61);
      return Math.floor(((x^x>>>14)>>>0)/4294967296*n);
    };
  }
  function shuffle(a,r){
    for(let i=a.length-1;i>0;i--){const j=r(i+1);[a[j],a[i]]=[a[i],a[j]];}
    return a;
  }
  function setup(seed,side,coverEngineering=false){
    const r=rng(seed^Math.imul(side+1,0x19bd42));
    // 玩家未派工程队时，盟友的步弓编制改用带医疗站的均衡队。
    // 保留另两名领主的防御塔和投石车，不增兵、不额外抽取随机数。
    const style=r(4),wing=2*r(2),pool=shuffle([!side&&coverEngineering?0:1,2,3,4],r);
    const roles=shuffle([0,1,2,3,4],r);
    return {style,strategy:styles[style],wing,profiles:roles.map((type,n)=>({
      type,title:!side&&!n?"领主":temper[type],lineup:n?pool[n-1]:0,
      flank:r(2),bias:Array.from({length:5},()=>r(10)),variant:r(2)
    }))};
  }
  function tactic(p,role){
    return [[1,1,2],[2,2,0],[1,0,1],[0,2,0],[p.flank?1:0,p.flank?1:0,1]][p.type][role];
  }
  function lineup(team,n,roster,scenario){
    const p=team.profiles[n];
    if(team.side&&scenario===2&&!n)return [[0,60,0]];
    return roster[p.lineup].map(([role,count,mode],i)=>{
      const amount=p.lineup===1?(i?20:40):p.lineup===2&&p.variant?(i?25:35):count;
      return [role,amount,role===3?mode:tactic(p,role)];
    });
  }
  function mode(g,s,node){
    const p=g.p.profile,k=tactic(p,g.role);
    if(s.tick===0)return k;
    const enemies=s.teams[1-g.side].groups.filter(v=>v.alive&&v.role<3&&dist(v,node)<23);
    if(g.role===2&&enemies.some(v=>dist(v,g)<6))return 2;
    if(node.owner===g.side&&p.type!==2)return [2,2,0][g.role];
    if(g.role===1&&enemies.some(v=>v.role===2))return 1;
    if(g.role===0&&enemies.some(v=>v.role===1))return 0;
    return k;
  }
  function priority(s,t,f){
    const id=f.id,home=3+t.side,foe=1-t.side;
    const tilt=[
      [1,13,1,1,-5],
      [t.wing===0?20:10,0,t.wing===2?20:10,-4,0],
      [4,0,4,3,31],
      [0,4,0,27,1]
    ][t.style][id<3?id:id===home?3:4];
    const pushed=f.counts[foe]>f.counts[t.side];
    return (s.tick===0?tilt:tilt*.47)+t.profiles[0].bias[id]*.65+(pushed&&id===home?15:0);
  }
  function available(p){
    return p.groups.some(g=>g.role!==3&&g.alive&&!g.manual&&!(g.guardPoint&&!p.id)&&!g.broken&&!g.regroup);
  }
  function assign(s,t,main){
    const home=3+t.side,enemy=4-t.side,ours=s.flags[home];
    const safe=ours.owner===t.side&&!ours.counts[1-t.side];
    const jobs=[main,main];
    if(main!==home&&(!safe||t.style===3))jobs.push(home);
    const alternatives=[
      [1,0,2,enemy],[t.wing,2-t.wing,1,enemy],[enemy,1,t.wing,2-t.wing],[1,2-t.wing,t.wing,enemy]
    ][t.style];
    for(const id of alternatives)if(jobs.length<5&&!jobs.includes(id))jobs.push(id);
    const idle=t.players.slice(),tasks=[];
    for(const lane of jobs){
      const f=s.flags[lane];
      let best,high=-Infinity;
      for(const p of idle){
        const pref=p.profile,lead=p.groups.find(g=>g.alive&&g.role!==3)||p.groups[0];
        const flank=lane===0||lane===2;
        const taste=[lane===main?21:0,lane===home?28:0,flank?21:0,lane===1?18:0,lane===enemy?26:flank?12:0][pref.type];
        let value=taste+pref.bias[lane]-(dist(lead,f)*.41)+(lead.role===1&&(flank||lane===enemy)?12:0);
        if(!p.id&&lane===main)value+=80;
        if(!available(p)&&lane===main)value-=200;
        if(lead.lane===lane&&s.tick>0)value+=6;
        if(value>high){high=value;best=p;}
      }
      tasks[best.n]=lane;idle.splice(idle.indexOf(best),1);
    }
    return tasks;
  }
  return {setup,lineup,mode,priority,assign,available};
}
if(typeof module!=="undefined")module.exports=createStrategy;
