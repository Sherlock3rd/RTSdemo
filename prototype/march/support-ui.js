// 战场与操作栏共用工程状态。补给仍由联盟建材栏单独触发。
function supportUI(){
  const hit=[],S=M.support,F=M.front;
  const canPoint=b=>b?.done&&!b.disabled&&(b.kind===0||b.kind===2&&(!b.stage||["收起","转移"].includes(b.stage)));
  const verb=b=>b.kind===0?"聚焦":"转移";
  const commands=b=>b.kind===0?["聚焦救援","自动救援"]:b.kind===1?[]:
    !b.stage?["拆解","一键转场","AI 机动"]:b.stage==="收起"?["移动","原地部署","AI 机动"]:
    b.stage==="转移"?["改目的地","AI 机动"]:["AI 机动"];
  function issue(g,k){
    const b=g.site,op=commands(b)[k];
    if(["一键转场","移动","改目的地","聚焦救援"].includes(op))return choose("move");
    ui.placement=null;
    const name=op==="拆解"?op:op==="原地部署"?"部署":"自动";
    if(S.order(s,g,name))flash(name==="自动"?"工程已交回 AI":op+"中 · 由在岗人数决定速度");
    else flash("当前位置不可部署，请选择可建区域");
    hud();
  }
  function point(g,p){
    const b=g.site,error=S.invalid(s,b,p);
    if(error){flash(error);return;}
    if(!S.order(s,g,verb(b),p)){flash("当前无法下令");return;}
    ui.placement=null;
    flash(b.kind===0?"优先救援金圈内的伤员":b.stayPacked?"已收起 · 抵达后选择原地部署":"转场已确认 · 到位后自动部署");
    chime();hud();
  }
  function status(b){
    if(b.disabled)return "瘫痪 · 修至 40% 重启";
    if(!b.done)return "施工 "+Math.floor(b.progress*100)+"% · "+b.hands+" 人";
    if(!b.kind)return (!b.onDuty?"等待到岗":b.safe?"安全治疗":"受威胁")+" · 站内 "+b.staff+" / 外勤 "+b.field;
    if(b.kind===1&&!b.garrison)return "无人驻塔 · 暂停守备";
    if(b.kind===1)return "驻塔 "+b.garrison+" 人 · "+(b.safe?"可重整":"交战中");
    if(b.stage==="部署"||b.stage==="拆解"){
      const limit=b.stage==="部署"?F.specs[2].work:F.specs[2].pack;
      return b.stage+" "+Math.floor(b.work/limit*100)+"% · "+(b.hands?Math.ceil((limit-b.work)/b.hands/10)+" 秒":"等待人手");
    }
    const rate=Math.round(100*S.efficiency(b));
    return (b.stage||"装填 "+Math.min(100,Math.round(100*b.load))+"%")+" · "+b.hands+" 人 / "+rate+"%";
  }
  function controls(g){
    const b=g.site,c=F.specs[b.kind],ops=commands(b);
    txt("orderTitle",names[g.j]+" · "+M.works[g.mode][0]);
    txt("orderState",b.manual?"自主操作":"AI 保障");
    txt("pressure","耐久 "+b.hp+"/"+c.hp+"　"+status(b));
    txt("moveName",b.kind===0?"优先区":b.kind===2?"转场":"驻守");
    txt("moveHint",b.kind===0?"救援 / 聚焦":b.kind===2?"移动 / 部署":"塔内值守");
    $("move").disabled=!canPoint(b)||!g.alive||!!g.regroup||!!g.broken;
    $("auto").disabled=!b.manual||b.disabled||!!g.broken||!!g.regroup||!g.alive;
    $("regroup").disabled=true;
    const protection=b.escorts.map(q=>q.g.p.name+"·"+q.escort.job).join(" ");
    const jobs=b.g.units.filter(u=>u.job).map(u=>u.job);
    const carts=jobs.filter(v=>v.cart);
    const headline=b.kind===0?"医疗站 · "+(b.manual?"指定区域":"自动救援"):b.kind===1?"防御塔 · 驻守":"投石车 · "+S.phase(b);
    const note=b.kind===0?"单人 "+(jobs.length-carts.length)+"　推车 "+carts.length+"　车载 "+carts.reduce((n,v)=>n+v.cargo.length,0):
      b.kind===1?"守备 "+F.range(s,b)+"　"+(!b.garrison?"等待驻军":b.safe?"溃兵恢复士气":"敌军在场"):
      "行速 "+(S.efficiency(b)*c.speed).toFixed(1)+"　装填 "+(b.hands?((b.boostUntil>s.tick?38:68)/10/S.efficiency(b)).toFixed(1)+" 秒":"停止");
    html("workInfo","<b>"+headline+"</b><div>"+(b.done&&!b.disabled?note:status(b))+"</div><small>"+(protection||"")+"</small>");
    const detail=b.kind===0?"治愈 "+b.saved+" · 车送 "+b.cartSaved+" · 范围治疗 "+b.healed:
      b.kind===1?"射程 "+F.range(s,b)+" · 命中 "+b.hits+" · 安抚 "+b.calmed+" 人次":
      "射程 14–74 · 发射 "+b.shots+" · 命中 "+b.hits;
    txt("detail",!b.done?"等待到场施工 · "+b.hands+" 人":detail);
    actions.forEach((btn,i)=>{
      btn.hidden=!ops[i];if(btn.hidden)return;
      btn.textContent=ops[i];btn.title=ops[i];
      const auto=ops[i].includes("AI")||ops[i]==="自动救援";
      btn.className=auto&&!b.manual||i===0&&b.kind===0&&b.manual?"on":"";
      btn.disabled=!!(!b.done||g.broken||g.regroup||!g.alive||b.disabled||auto&&!b.manual);
    });
  }
  function ranges(b){
    const cursor=ui.placement&&ui.cursor;
    const color=b.safe?"#07704d":"#b54528";
    if(b.kind===0){
      formation.zone(b,42,"#19765c","#1a704316");formation.zone(b,15,color,b.safe?"#49ffa833":"#ff593320");
      const p=cursor||b.focus;
      if(p){
        const error=S.invalid(s,b,p);
        formation.zone(p,12,error?"#b74027":"#f2bc3b","#fff28639");
        label(view.screen(p,.2),error||"优先救援 · 12",error?"#ff9685":"#ffdb7d");
      }
    }else if(b.kind===1)formation.zone(b,F.range(s,b),color,b.safe?"#49ffa833":"#ff593320");
    else{
      const p=cursor||b.target||b;
      if(cursor){
        pen.beginPath();for(const src of F.supplies(s,b.side))formation.shape(src,src.r);
        pen.fillStyle="#07865935";pen.fill();
        for(const f of s.flags)formation.zone(f,12,"#95443588","#bb33281c");
      }
      formation.zone(p,74,"#245cac","#3179aa14");formation.zone(p,14,"#ae572d","#ee683628");
      if(b.target&&!cursor)pathLine(b,b.target,"#8bffff");
      if(cursor)label(view.screen(p,.4),S.invalid(s,b,p)||"可转移 · 14–74","#ffe099");
    }
    if(!cursor)for(const q of b.escorts)line(q.actual,q.escort.at,"#0e6c72",true);
  }
  function draw(badge){
    hit.length=0;
    const selected=group().site;
    const bars=[];
    for(const b of s.buildings){
      const q=view.screen(b,b.kind===1?9:5.7),own=b.g.p.id===0;
      if(b===selected){
        const pos=view.screen(b,.2);
        pen.strokeStyle="#ffec9e";pen.lineWidth=2.5;pen.beginPath();
        pen.ellipse(pos.x,pos.y,24*view.zoom,14*view.zoom,0,0,7);pen.stroke();
      }
      const col=b.disabled?"#ff8b63":b.side?"#ff977b":own?"#ffe195":"#8eeac8";
      const name=M.works[b.kind][0];
      const caption=name+" "+(b.disabled?"瘫痪":!b.done?Math.floor(b.progress*100)+"%":b.stage||b.hp);
      const w=badge(q,caption,col);
      const p=view.screen(b,b.kind===1?3:1.2);
      bars.push({b,x:q.x,y:q.y+11,w:w||25});
      if(own){hit.push({...q,w:w||25,g:b.g});hit.push({...p,w:17,g:b.g});}
    }
    for(const {b,x,y,w} of bars){
      pen.fillStyle="#152326";pen.fillRect(x-w,y,2*w,6);
      const ratio=b.hp/F.specs[b.kind].hp;
      pen.fillStyle=ratio<.3?"#fb664d":b.side?"#ff8465":"#66efb2";pen.fillRect(x-w+1,y+1,(w*2-2)*ratio,4);
    }
    for(const u of s.units)if(u.out&&u.hp&&(u.sheltered===s.tick||s.tick-u.treated<5)){
      const p=view.screen(u,2.2);pen.fillStyle=u.flee?"#ffe395":"#74ffc3";pen.font="bold 15px sans-serif";
      pen.strokeStyle="#164735";pen.lineWidth=2;
      pen.strokeText(u.flee?"↑":"+",p.x,p.y);pen.fillText(u.flee?"↑":"+",p.x,p.y);
    }
    for(const u of s.units)if(u.job?.cart&&(u.job.b===selected||view.zoom>1.5)){
      const p=view.screen(u,2.8);label(p,"车 "+u.job.cargo.length+"/3","#9efacf");
    }
  }
  function pick(e){return hit.find(v=>Math.abs(v.x-e.clientX)<v.w&&Math.abs(v.y-e.clientY)<18)?.g;}
  return {controls,point,issue,canPoint,ranges,draw,pick,status};
}
