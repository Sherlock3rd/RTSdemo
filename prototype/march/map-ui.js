// 营地沙盘与实战雷达采用相同的世界坐标。
function geography(ctx,preview){
  ctx.save();
  const w=ctx.canvas.width,h=ctx.canvas.height;
  ctx.scale(w/210,h/130);ctx.translate(105,65);
  ctx.fillStyle=preview?"#a9ac78":"#929869";ctx.fillRect(-105,-65,210,130);
  ctx.strokeStyle="#dbbf84";ctx.lineWidth=1.8;
  for(const d of [-1,1])for(const [x,z,a,b] of M.roads){
    ctx.beginPath();ctx.moveTo(d*x,d*z);ctx.lineTo(d*a,d*b);ctx.stroke();
  }
  for(const [x,z,rx,rz] of M.woods){
    ctx.fillStyle="#456443";ctx.beginPath();ctx.ellipse(x,z,rx,rz,0,0,Math.PI*2);ctx.fill();
    if(preview)for(let i=0;i<12;i++){
      const a=x+Math.cos(i*2.4)*rx*Math.sqrt(i/14),b=z+Math.sin(i*2.4)*rz*Math.sqrt(i/14);
      ctx.fillStyle=i%2?"#254e3b":"#60814b";ctx.beginPath();ctx.moveTo(a,b-2);ctx.lineTo(a-1.5,b+1.5);ctx.lineTo(a+1.5,b+1.5);ctx.fill();
    }
  }
  for(const b of M.terrain.blocks){
    ctx.fillStyle=b.water?"#418caa":"#564a43";ctx.strokeStyle=b.water?"#b3ddd6":"#e6d7b3";ctx.lineWidth=.65;
    ctx.beginPath();ctx.roundRect(b.x-b.w,b.z-b.h,b.w*2,b.h*2,1);ctx.fill();ctx.stroke();
    if(!b.water)for(let i=-Math.max(b.w,b.h)+2;i<Math.max(b.w,b.h);i+=3){
      const x=b.x+(b.w>b.h?i:0),z=b.z+(b.h>b.w?i:0);
      ctx.fillStyle="#b8aa8d";ctx.beginPath();ctx.moveTo(x,z-2);ctx.lineTo(x-2,z+1.4);ctx.lineTo(x+2,z+1.4);ctx.fill();
    }
  }
  if(preview){
    for(const p of s.players){
      ctx.fillStyle=p.side?"#ab4232":"#225177";ctx.beginPath();ctx.arc(p.home.x,p.home.z,3.6,0,7);ctx.fill();
      ctx.fillStyle="#fff2cc";ctx.beginPath();ctx.moveTo(p.home.x,p.home.z-2);ctx.lineTo(p.home.x-2,p.home.z+1.5);ctx.lineTo(p.home.x+2,p.home.z+1.5);ctx.fill();
    }
    ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 8px Microsoft YaHei";
    for(const f of s.flags){
      ctx.fillStyle=f.id===s.teams[0].priority?"#ffe094":"#27332a";ctx.beginPath();ctx.roundRect(f.x-15,f.z-6,30,12,1.4);ctx.fill();
      ctx.fillStyle=f.id===s.teams[0].priority?"#332412":"#fff7de";ctx.fillText(f.name,f.x,f.z);
    }
  }
  ctx.restore();
}
function pathLine(a,b,col){
  const pts=M.terrain.route(a,b);
  for(const c of pts){line(a,c,"#122c36",false);line(a,c,col,true);a=c;}
}
function ringCenter(v){
  const a=anchor(v);
  let best=null,d=Infinity;
  for(const u of v.units)if(u.out&&M.AI.ready(u)){
    const gap=M.dist(u,a);
    if(gap<d){best=u;d=gap;}
  }
  return view.screen(best||a,.4);
}
function enemyRings(){
  return s.teams[1].groups.filter(v=>v.alive&&s.tick>=v.at&&v.units.some(u=>u.out&&M.AI.ready(u)));
}
// 只在屏幕空间比较在场敌人。友军和倒地者不会截获攻击指令。
function enemyScreen(u){
  const blend=ui.blend;
  return view.screen({x:u.x+((u.px??u.x)-u.x)*blend,z:u.z+((u.pz??u.z)-u.z)*blend},
    (u.height||0)+(u.role===1?1.1:.65));
}
function snapEnemy(e){
  let best=null,d=Math.min(23,11+view.zoom*3)**2;
  for(const u of s.teams[1].units){
    if(!u.out||!M.AI.ready(u))continue;
    const p=enemyScreen(u);
    const gap=(p.x-e.clientX)**2+(p.y-e.clientY)**2;
    if(gap<d){d=gap;best=u;}
  }
  return best;
}
function pointedEnemy(g){
  if(!ui.pointer||drag||ui.placement==="move"||g.role===3||g.broken||g.regroup||!g.alive)return null;
  return snapEnemy(ui.pointer);
}
function previewAttack(g,u){
  surface.style.cursor=u||ui.placement?"crosshair":"grab";
  if(!u)return;
  const p=enemyScreen(u);
  pen.save();pen.strokeStyle="#ff4c33";pen.lineWidth=3;
  pen.beginPath();pen.arc(p.x,p.y,12,0,Math.PI*2);pen.stroke();
  label({x:M.clamp(p.x,115,innerWidth-115),y:Math.max(80,p.y-32)},(M.AI.guard(g)?"拦截 ":"攻击 ")+u.g.name+" · "+M.roles[u.role]+" · "+u.state,"#ffb19c");
  pen.restore();
}
function pickEnemyRing(e){
  let best=null,d=1;
  for(const v of enemyRings()){
    const p=ringCenter(v),score=((e.clientX-p.x)/(22*view.zoom))**2+((e.clientY-p.y)/(11*view.zoom))**2;
    if(score<d){d=score;best=v;}
  }
  return best;
}
function orderPreview(g){
  if(!ui.placement)return;
  if(ui.placement==="target"){
    for(const f of s.flags)formation.zone(f,10.6,"#ffd778","#ffe18138");
    for(const v of enemyRings()){
      const p=ringCenter(v);
      pen.beginPath();pen.ellipse(p.x,p.y,22*view.zoom,11*view.zoom,0,0,7);
      pen.lineWidth=2;pen.strokeStyle="#a82c19";pen.stroke();
    }
    return;
  }
  if(!ui.cursor)return;
  const b=ui.cursor,block=M.terrain.at(b),p=view.screen(b,.25);
  const error=block?block.name+"不可通行":Math.abs(b.x)>99||Math.abs(b.z)>60?"超出战场":g.site?M.support.invalid(s,g.site,b):g.role===3?M.front.invalid(s,g,b):"";
  if(!error&&g.site?.kind!==0)pathLine(anchor(g),b,"#7bfaff");
  pen.save();pen.translate(p.x,p.y);pen.lineWidth=3;pen.strokeStyle=error?"#bf2b10":"#095c79";
  pen.beginPath();pen.arc(0,0,12,0,Math.PI*2);pen.stroke();
  pen.beginPath();pen.moveTo(-6,-6);pen.lineTo(6,6);pen.moveTo(-6,6);pen.lineTo(6,-6);pen.stroke();pen.restore();
  if(error&&g.role!==3)label({x:p.x,y:p.y-32},error,"#ffac90");
}
