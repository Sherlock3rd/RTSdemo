function commandUI(){
  const F=M.front,labels=[];
  let main=1;
  const buttons=M.lanes.map((name,i)=>make("matrix",name,()=>{main=i;preview();}));
  const roster=M.names[0].map(()=>{
    const row=document.createElement("div");$("responders").append(row);return row;
  });
  function preview(){
    if($("commandPanel").hidden)return;
    buttons.forEach((b,i)=>b.classList.toggle("on",main===i));
    const f=s.flags[main];
    txt("pointRule",f.name+" · "+(f.owner<0?"中立":f.owner?"赤盟":"蓝盟")+"　"+F.perks[main]);
    let canIssue=false;
    roster.forEach((row,i)=>{
      const p=s.players[i],r=F.respond(s,p);
      row.className=r.main?"accepted":"";
      const fields=[p.name+(i===0?"（我）":""),r.main?"主攻":r.g?"分守":"自主",r.text];
      for(const [j,v] of fields.entries()){
        const el=row.children[j]||row.appendChild(document.createElement("span"));
        if(el.textContent!==v)el.textContent=v;
      }
      if(M.strategy.available(p))canIssue=true;
    });
    $("issue").disabled=!canIssue;
  }
  function panel(show){
    $("commandPanel").hidden=!show;$("commandToggle").setAttribute("aria-expanded",show);
    txt("commandToggle",show?"收起 C":"指挥 C");changed=true;
    if(show){
      ui.placement=null;
      const t=s.teams[0];main=t.priority;preview();hud();
    }
  }
  $("commandToggle").onclick=()=>panel($("commandPanel").hidden);
  $("closeOrder").onclick=()=>panel(false);
  $("intent").onclick=()=>{
    const pt=F.directive(s,s.teams[0]).at;following=false;watch.stop();view.focus(pt,1.65);changed=true;
  };
  $("release").onclick=()=>issue("auto");
  $("issue").onclick=()=>issue("push");
  function issue(mode){
    if(!M.order(s,main,mode)){preview();return;}
    ui.placement=null;panel(false);watch.stop();following=false;view.reset(false);
    flash((mode==="auto"?"恢复 AI 指挥":"军令已发")+" · "+s.teams[0].order);hud();chime(630);
  }
  function update(t){
    const cmd=F.directive(s,t),left=Math.ceil(((t.direct?.end??t.next)-s.tick)/10);
    const replies=t.players.map(p=>F.respond(s,p)),active=replies.filter(r=>r.main);
    const names=active.map(r=>r.g.p.name).join("、");
    txt("chief",t.direct?"领主":"AI");
    txt("ownStyle","蓝盟 · "+t.strategy);txt("rivalStyle","赤盟 · "+s.teams[1].strategy);
    txt("directive",cmd.title);
    txt("reason",active.length?names+" · "+active.filter(r=>r.arrived).length+"/"+active.length+" 到位":"暂无可调主攻队");
    txt("intent",(t.direct?"领主":"AI")+"  ·  "+cmd.title+(innerWidth>900?"　"+(names||"等待响应"):"")+"　"+left+"s"+(innerWidth>860?t.direct?" 交回":" 复核":""));
    $("intent").title="点击定位主攻目标";
    $("commandBar").classList.toggle("manual",!!t.direct);
    $("release").disabled=!t.direct;
    txt("gains","+"+t.rate+" 分/秒　"+(t.wings&&t.centerLink?"双翼 + 丘仓":t.wings?"双翼联动":t.centerLink?"丘仓联动":"未联动"));
    preview();
    return replies;
  }
  function draw(){
    if(view.zoom>3.8||ui.placement)return;
    const t=s.teams[0],dest=F.directive(s,t).at;
    pen.save();
    for(const p of t.players){
      const {g,main}=F.respond(s,p);
      if(!g)continue;
      const origin=anchor(g),path=M.terrain.route(origin,g.node);
      let last=origin;
      for(const waypoint of path.slice(0,-1)){
        line(last,waypoint,main?"#ffda75":"#97e2ff",!main);last=waypoint;
      }
      const a=view.screen(last,.45),b=view.screen(g.node,.45);
      const d=Math.hypot(b.x-a.x,b.y-a.y);
      if(d<55)continue;
      pen.save();pen.translate(a.x,a.y);pen.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      pen.globalAlpha=main?.97:.75;
      const len=d-32;
      if(!main)pen.setLineDash([7,5]);
      pen.beginPath();pen.moveTo(0,0);pen.lineTo(len,0);
      pen.strokeStyle=main?"#563a18":"#17466d";pen.lineWidth=main?5:3;pen.stroke();
      pen.strokeStyle=main?"#ffdc79":"#a9ecff";pen.lineWidth=main?2.8:1.5;pen.stroke();
      pen.setLineDash([]);pen.fillStyle=pen.strokeStyle;pen.strokeStyle=main?"#694b21":"#17466d";pen.lineWidth=1.5;
      pen.beginPath();pen.moveTo(len+10,0);pen.lineTo(len-4,6);pen.lineTo(len-4,-6);pen.closePath();pen.fill();pen.stroke();pen.restore();
    }
    const p=view.screen(dest,.25);
    pen.beginPath();pen.ellipse(p.x,p.y,35*view.zoom,22*view.zoom,0,0,Math.PI*2);
    pen.strokeStyle="#5f421d";pen.lineWidth=5;pen.stroke();
    pen.strokeStyle="#ffe28a";pen.lineWidth=3;pen.stroke();
    pen.restore();
  }
  function posts(badge){
    labels.length=0;
    const t=s.teams[0];
    for(const f of s.flags){
      const q=view.screen(f,7.9),main=f.id===t.priority;
      const wait=f.active&&f.held<F.hold?" · "+Math.ceil((F.hold-f.held)/10)+"s":"";
      const name=(main?"◆ 主攻 ":"")+f.name+"  "+f.counts.join("/")+wait;
      const w=badge(q,name,main?"#ffdf88":["#91dfff","#ff9a7c"][f.owner]||"#ffdf94");
      if(!w)continue;
      labels.push({...q,w,f});
      pen.fillStyle=f.value<0?"#e35b44":"#47bcff";pen.fillRect(q.x-w,q.y+10,2*w*Math.abs(f.value/78),3);
    }
  }
  function pick(e){
    return labels.find(p=>Math.abs(p.x-e.clientX)<=p.w&&Math.abs(p.y-e.clientY)<=13)?.f;
  }
  return {update,draw,posts,panel,pick};
}
