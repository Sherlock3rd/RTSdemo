function formationUI(){
  $("regroup").onclick=()=>{
    if(M.AI.regroup(s,group())){ui.placement=null;flash("后撤收拢 8 秒 · 暂停争旗");hud();}
  };
  const wavering=g=>g.units.filter(u=>u.hp&&!u.flee&&u.morale<45).length;
  function bar(v){
    const low=wavering(v);
    const col=v.broken||v.breakTime||v.morale<=25?"#ff806b":low||v.fleeing||v.morale<45?"#ffce6b":"#7ddaaa";
    const state=!v.alive?"无兵":v.broken?"溃退":v.breakTime?"将溃":v.regroup?"整队":v.fleeing?v.fleeing+"逃":low?low+"动摇":v.morale<45?"动摇":"稳定";
    return '<span class="spirit"><i style="background:'+col+';width:'+v.morale+'%"></i></span><span class="stat" style="color:'+col+'"><span>士气 '+Math.round(v.morale)+'</span><span>'+state+'</span></span>';
  }
  function detail(g){
    if(g.scattered)return "阵型已散 · M 选地撤出，脱战 6 秒自动重整";
    if(g.formAt)return "正在整理阵型 · 保持跑程，触敌后短时加速";
    if(g.burst>s.tick)return (M.AI.charge(g)?"冲锋中":"突击中")+" · 加速剩余 "+((g.burst-s.tick)/10).toFixed(1)+" 秒";
    if((M.AI.charge(g)||!g.role&&g.mode===1||g.role===2&&g.mode===2)&&g.burstReady>s.tick)
      return "下次加速还需 "+((g.burstReady-s.tick)/10).toFixed(1)+" 秒 · "+choice(g)[1];
    if(g.volley)return "列阵齐射 · "+(g.fireNow?"放箭！":"下一轮 "+((g.volley-s.tick)/10).toFixed(1)+" 秒");
    return choice(g)[1];
  }
  function update(g){
    const delay=Math.max(0,Math.ceil((g.rallyAt-s.tick)/10));
    $("regroup").disabled=g.scattered||!g.alive||g.broken||delay>0||s.tick<g.at;
    txt("regroup",g.broken?"溃退中":g.scattered?"脱战重整":g.regroup?"整队 "+Math.ceil((g.regroup-s.tick)/10)+"s":delay?"整队 "+delay+"s":"整队 R");
    txt("moveName",g.guardPoint?"定防区":g.role===3?"选址":"行军");
    txt("moveHint",g.guardPoint?"拦截 / 回防":g.role===3?"建设 / 值守":"地面 / 驻留");
    const cause=g.morale<=22?"士气低迷":"多数脱离";
    const left=g.broken?Math.ceil((g.broken+100-s.tick)/10):0;
    const state=!g.alive?"失去行动":g.broken?g.breakCause+" · "+(left>0?"溃退至少 "+left+"s":g.morale<45?"等待士气恢复":"等待脱险"):
      g.breakTime?cause+" · 将溃 "+((20-g.breakTime)/10).toFixed(1)+"s":
      g.scattered?g.reason+" · 溃散 · "+(g.quiet?"重整 "+((60-g.quiet)/10).toFixed(1)+"s":"需脱战 6s"):
      M.AI.formation(s,g)+(g.volley?" "+Math.max(0,(g.volley-s.tick)/10).toFixed(1)+"s":g.strain?" · 受创 "+Math.round(g.strain*100)+"%":"");
    $("pressure").style.color=g.broken||g.scattered||g.breakTime?"#ff937d":wavering(g)||g.fleeing?"#ffce6b":"";
    txt("pressure",state+(g.broken?"":"　动摇 "+wavering(g))+" · 逃 "+g.fleeing+"　6秒倒地 "+g.recent+" · 背击压力 "+g.rear);
    if(g.role!==3&&g.units.some(u=>u.hp&&u.out&&u.wooded))$("pressure").append("　林地 · 箭伤 −25%"+(g.role===1?" · 骑速 −30%":""));
    if(g.role===3&&!g.site&&g.alive&&!g.broken&&!g.regroup)
      txt("pressure","选址 M · 费用 "+M.works[g.mode][2]+" · 营地 40 / 己方据点 27 内");
  }
  function shape(a,r){
    for(let i=0;i<=64;i++){
      const angle=i*Math.PI/32,p=view.screen({x:a.x+r*Math.cos(angle),z:a.z+r*Math.sin(angle)},.15);
      if(i)pen.lineTo(p.x,p.y);else pen.moveTo(p.x,p.y);
    }
    pen.closePath();
  }
  function zone(a,r,color="#1274bb",fill="#156dba20"){
    pen.beginPath();shape(a,r);
    pen.fillStyle=fill;pen.fill();pen.strokeStyle=color;pen.lineWidth=2;pen.stroke();
  }
  function draw(g){
    if(!g.alive)return;
    pen.save();
    if(g.guardPoint){
      const a=ui.placement==="move"&&ui.cursor?ui.cursor:g.guardPoint;
      zone(a,M.AI.radius);label(view.screen(a,1),"防区 · 15","#93e8ff");
    }
    if(g.manual&&!g.guardPoint&&g.role!==3){
      const at=view.screen(g.goal,.22);pen.strokeStyle=g.enemy?"#bb3221":g.node?"#94630f":"#0b6da4";pen.lineWidth=3;
      pen.beginPath();pen.arc(at.x,at.y,g.enemy?19:11,0,7);pen.stroke();
      if(g.enemy)label({x:at.x,y:at.y-30},"锁定 "+g.enemy.name,"#ffa497");
    }
    if(g.broken||g.regroup)line(anchor(g),g.broken?g.home:g.gather,"#ad4633");
    else if(g.site?.done)engineers.ranges(g.site);
    else if(g.role===3){
      const b=g.site,a=b||ui.placement&&ui.cursor||g.goal;
      const error=b?"":M.front.invalid(s,g,a);
      if(ui.placement){
        const sources=M.front.supplies(s,0);pen.beginPath();
        for(const v of sources)shape(v,v.r);
        pen.fillStyle="#07865938";pen.fill();
        for(const f of s.nodes)if(sources.some(v=>M.dist(v,f)<v.r+12))zone(f,12,"#b9504288","#bb33281c");
        for(const v of s.buildings)zone(v,7,"#b9504288","#bb33281c");
      }
      const r=b?M.front.range(s,b):M.front.specs[g.mode].radius;
      zone(a,r,error?"#b83828":"#097757",error?"#ff4a3418":"#13896618");
      if(g.mode===0)zone(a,M.front.specs[0].safe,"#10755b","#52f99c20");
      if(g.mode===2)zone(a,M.front.specs[2].min,"#cc6b2c","#e470281c");
      if(!b&&!ui.placement)pathLine(anchor(g),a,"#156ba9");
      label(view.screen(a,.2),error||((ui.placement?"可建 · ":"")+"范围 "+(g.mode===2?"14–":g.mode===0?"治疗 15 · 救援 ":"")+r),error?"#ff9685":"#a4ffdb");
    }else if(g.manual&&!g.guardPoint&&!ui.placement)pathLine(anchor(g),g.goal,g.enemy?"#c13b2b":g.node?"#94630f":"#106498");
    for(const v of s.groups)if(v.alive&&s.tick>=v.at&&v.role!==3&&(v.scattered||v.burst>s.tick||v.formAt)){
      const p=view.screen(anchor(v),2);
      pen.beginPath();pen.ellipse(p.x,p.y,26*view.zoom,13*view.zoom,0,0,7);
      pen.strokeStyle=v.scattered?"#e45c39":"#ffe272";pen.lineWidth=2;
      pen.setLineDash(v.scattered?[4,5]:[]);pen.stroke();pen.setLineDash([]);
    }
    for(const u of s.units)if(u.out&&u.hp&&(u.flee||u.backHit>0)){
      const p=view.screen(u,u.role===1?2.6:2);
      if(p.x<0||p.x>innerWidth||p.y<45||p.y>innerHeight-90)continue;
      if(u.flee){
        pen.strokeStyle="#6e3a35";pen.lineWidth=1;
        pen.fillStyle="#fff";pen.fillRect(p.x,p.y-8,8,5);pen.strokeRect(p.x,p.y-8,8,5);pen.fillRect(p.x,p.y-6,1.5,10);
      }else if(u.backHit>0){
        pen.fillStyle="#b42d14";pen.font="bold 13px sans-serif";pen.fillText("!",p.x,p.y-7);
      }
    }
    pen.restore();
  }
  return {bar,detail,update,draw,zone,shape};
}
