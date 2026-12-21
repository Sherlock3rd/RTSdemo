// 战场观察器只读取当前模拟。在近景显示士兵归属和真实生命值。
function observer(){
  let unit=null,mode=0,tracking=false;
  let pointer=null;
  surface.addEventListener("pointermove",e=>{
    if(e.pointerType==="mouse"&&!e.buttons){
      pointer={clientX:e.clientX,clientY:e.clientY};changed=true;
    }else pointer=null;
  });
  const clear=()=>{pointer=null;changed=true;};
  surface.addEventListener("pointerleave",clear);
  surface.addEventListener("pointerdown",clear);
  const tags=[],modes=["自动","逐人","隐藏"];
  function inspect(u,follow=false){
    unit=u;
    tracking=!!u&&follow;
    if(tracking){following=false;view.focus(u,Math.max(9,view.zoom));}
    hud();
  }
  function jump(delta){
    const list=unit.g.units;
    inspect(list[(unit.i+delta+list.length)%list.length],tracking);
  }
  $("lords").onclick=()=>{
    mode=(mode+1)%3;txt("lords","领主 · "+modes[mode]);changed=true;
    flash(["远景按领主合并 · 放大后逐人显示","全员名牌 · 滚轮放大看清个人","领主名隐藏 · N 恢复"][mode]);
  };
  $("inspect").onclick=()=>inspect(unit?null:group().units.find(v=>v.hp&&v.target)||group().units.find(v=>v.hp)||group().units[0],!unit);
  $("prev").onclick=()=>jump(-1);
  $("next").onclick=()=>jump(1);
  $("lock").onclick=()=>inspect(unit,!tracking);
  $("dismiss").onclick=()=>inspect(null);
  const uid=u=>u.g.p.name+" "+(u.g.j+1)+"队 #"+(u.i+1);
  function render(){
    $("observer").hidden=!unit;
    $("fieldBoard").classList.toggle("watching",!!unit);
    $("inspect").classList.toggle("on",!!unit);
    if(!unit)return;
    const u=unit,b=u.brain;
    txt("who",uid(u));$("who").className=u.side?"red":"blue";
    txt("personal","近友 "+u.support+" · 敌 "+u.foes+" · "+u.stressor+"　士气 "+Math.round(u.morale)+(u.flee?" · 溃逃":u.morale<45?" · 动摇":"")+(u.rearUntil>s.tick?(u.shock===2?" · 背冲":" · 背击"):""));
    txt("vital",M.roles[u.role]+" · "+choice(u.g)[0]+"　"+u.hp+"/"+M.maxHp[u.role]);
    $("vital").style.setProperty("--hp",100*u.hp/M.maxHp[u.role]+"%");
    html("nodes",M.branches.map((v,i)=>'<span class="'+(i===b.branch?"active":"")+'">'+v+'</span>').join(""));
    txt("leaf",(M.branches[b.branch]||"出营")+" › "+u.state);
    txt("why",b.reason+(u.hindered?" · 减速":"")+(u.protected?" · 受保护":""));
    const t=u.job?.v||u.target||u.carrier;
    txt("target",t?"→ "+uid(t)+" "+M.roles[t.role]:"任务 · "+M.lanes[u.g.lane]);
    txt("trace",b.trace.slice(0,3).reverse().map(v=>v.state).join(" → ")||"尚未出营");
    txt("lock",tracking?"停止跟拍":"跟拍此人");
  }
  function stop(){tracking=false;txt("lock","跟拍此人");}
  function project(u,h){
    return view.screen({x:u.x+((u.px??u.x)-u.x)*ui.blend,z:u.z+((u.pz??u.z)-u.z)*ui.blend},h);
  }
  function pick(e){
    const tag=tags.findLast(t=>Math.abs(e.clientX-t.x)<t.r&&Math.abs(e.clientY-t.y)<8);
    if(tag)return tag.u;
    let found=null,nearest=innerWidth<=760?18:12;
    for(const u of s.units)if(u.out&&(u.hp||u.until>s.tick)&&!u.healing){
      const a=project(u,0),b=project(u,!u.hp?.25:u.role===1?2.2:1.6);
      const d=Math.hypot(e.clientX-a.x,e.clientY-M.clamp(e.clientY,b.y,a.y));
      if(d<nearest){nearest=d;found=u;}
    }
    return found;
  }
  function nameplate(u,pt,full){
    const {x,y}=pt;
    if(x<0||x>innerWidth||y<45||y>innerHeight-88)return;
    const r=full?16:13;
    const col=u.flee?"#fff":u.morale<45?"#fcb967":!u.g.p.id?"#ffde83":u.side?"#ffad99":"#a7e4ff";
    pen.fillStyle=u.side?"#512122e8":"#0e2942e8";pen.fillRect(x-r,y-7,2*r,14);
    pen.fillStyle=col;pen.fillText(u.g.p.name,x,y);
    if(full){pen.fillStyle=u.hp<M.maxHp[u.role]*.3?"#ff7853":"#79e3af";pen.fillRect(x-r,y+6,2*r*u.hp/M.maxHp[u.role],2);}
    tags.push({x,y,r,u});
  }
  function draw(busy,attackHover){
    tags.length=0;
    pen.save();
    pen.font="bold 11px Microsoft YaHei,sans-serif";
    pen.textAlign="center";pen.textBaseline="middle";
    if(mode===1||mode===0&&view.zoom>=4.4){
      for(const u of s.units)if(u.out&&u.hp&&u!==unit){
        nameplate(u,project(u,u.role===1?2.44:1.83),true);
      }
    }else if(!mode){
      for(const p of s.players){
        if(!p.id)continue;
        // 每个领主在每条有兵的战线上各保留一块名牌。
        const lanes=new Set();
        for(const g of p.groups){
          if(!g.alive||g.at>s.tick||lanes.has(g.lane))continue;
          const u=g.units.find(v=>v.hp&&v.out);if(!u)continue;
          const a=view.screen(anchor(g),2.6);
          if(a.x<0||a.x>innerWidth||a.y<45||a.y>innerHeight-88)continue;
          const pt={x:a.x+(p.side?1:-1)*33,y:a.y-8};
          const shift=[0,-19,19,-38,38,-57,57].find(k=>busy.every(b=>Math.abs(b.x-pt.x)>b.w+16||Math.abs(b.y-pt.y-k)>20));
          if(shift===undefined)continue;
          pt.y+=shift;
          pen.strokeStyle=p.side?"#9a3635aa":"#193e66aa";pen.lineWidth=1;
          pen.beginPath();pen.moveTo(a.x,a.y);pen.lineTo(pt.x,pt.y);pen.stroke();
          nameplate(u,pt,false);lanes.add(g.lane);busy.push({...pt,w:13});
        }
      }
    }
    if(unit&&unit.out&&(unit.hp||unit.until>s.tick)){
      const u=unit,a=project(u,.5),target=u.job?.v||u.target;
      if(target){
        line(u,target,u.job?"#0b9c6e":"#bf432e");
        const t=project(target,.4);
        pen.strokeStyle=u.job?"#65ffc7":"#ff7250";pen.lineWidth=2;
        pen.beginPath();pen.arc(t.x,t.y,Math.max(7,view.zoom*3.8),0,7);pen.stroke();
      }
      pen.strokeStyle="#ffdf66";pen.lineWidth=2;
      pen.beginPath();pen.arc(a.x,a.y,Math.max(9,view.zoom*4.8),0,7);pen.stroke();
      const h=project(u,u.role===1?2.5:1.95);
      label({x:h.x,y:h.y-12},uid(u)+" · "+u.state,"#ffde83");
    }
    if(!attackHover&&pointer&&!ui.placement&&!drag&&mode!==2){
      const v=pick(pointer);
      if(v&&v!==unit){
        const a=project(v,.35);
        pen.strokeStyle=v.side?"#cf4222":"#2574ab";pen.lineWidth=2;
        pen.beginPath();pen.arc(a.x,a.y,Math.max(6,view.zoom*3),0,7);pen.stroke();
        label({x:March.clamp(pointer.clientX,110,innerWidth-110),y:Math.max(80,pointer.clientY-35)},
          uid(v)+" · "+March.roles[v.role]+" · "+v.state,v.side?"#ffaf90":"#b1e8ff");
      }
    }
    pen.restore();
  }
  return {inspect,render,pick,draw,stop,reset(){unit=null;tracking=false;pointer=null;tags.length=0;},
    follow(){if(tracking&&unit){if(!unit.hp&&unit.until<=s.tick)stop();else view.focus({x:unit.x+((unit.px??unit.x)-unit.x)*ui.blend,z:unit.z+((unit.pz??unit.z)-unit.z)*ui.blend});}},
    get active(){return unit!==null;},get showNames(){return mode!==2;},get individual(){return mode===1||mode===0&&view.zoom>=4.4;}};
}
