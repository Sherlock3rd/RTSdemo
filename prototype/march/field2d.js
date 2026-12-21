// 同一套模拟在无 WebGL 的浏览器中以俯视棋盘呈现。
function makeFlat(canvas){
  const ctx=canvas.getContext("2d"),clamp=March.clamp;
  let width,height,cx=0,cz=0,yaw=0,zoom=1,k,menu=true;
  function update(){k=menu?Math.min(width/(width<761?34:width<980?72:width<1170?55:44),height/32):Math.min(width/(width<700?124:210),height/130)*zoom;}
  function resize(){width=canvas.width=canvas.clientWidth;height=canvas.height=canvas.clientHeight;update();}
  function screen(o,h=0){
    const a=o.x-cx,b=o.z-cz,c=Math.cos(yaw),d=Math.sin(yaw);
    return {x:width/2+k*(c*a-d*b),y:height/2+k*(d*a+c*b-h*.6)};
  }
  function world(x,y){
    const a=(x-width/2)/k,b=(y-height/2)/k,c=Math.cos(yaw),d=Math.sin(yaw);
    return {x:cx+c*a+d*b,z:cz+c*b-d*a};
  }
  function focus(o,v=zoom){cx=clamp(o.x,-99,99);cz=clamp(o.z,-60,60);zoom=clamp(v,.82,11);update();}
  function reset(v=false){menu=v;cx=cz=yaw=0;zoom=1;update();}
  function rotate(v){yaw+=v;}
  function pan(x,y){focus(world(width/2-x,height/2-y));}
  function magnify(v,e){
    const before=e&&world(e.clientX,e.clientY);
    focus({x:cx,z:cz},zoom*v);
    if(before){const after=world(e.clientX,e.clientY);focus({x:cx+before.x-after.x,z:cz+before.z-after.z});}
  }
  const colors=["#1665ad","#c63c38","#bc8b39"];
  function disc(x,z,r,color,stroke=null){
    ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
    if(stroke){ctx.lineWidth=Math.max(.09,1/k);ctx.strokeStyle=stroke;ctx.stroke();}
  }
  function box(x,z,w,h,col){ctx.fillStyle=col;ctx.fillRect(x-w/2,z-h/2,w,h);}
  function person(x,z,r,side,chosen,angle){
    ctx.save();ctx.translate(x,z);ctx.rotate(angle);
    if(chosen)disc(0,0,.71,"#ffd75d","#ac7929");
    if(r===1)box(0,0,1.65,.71,"#674026");
    disc(0,0,.5,colors[side],"#203b49");
    disc(.05,0,.26,["#adc8d1","#efc680","#a6e4ad","#fc934a"][r]);
    if(r===0)box(.44,0,.13,.7,"#eee0ba");
    if(r===2){ctx.beginPath();ctx.arc(.14,0,.53,-1.2,1.2);ctx.strokeStyle="#503222";ctx.lineWidth=.12;ctx.stroke();}
    if(r===3)box(.38,0,.25,.32,"#714e2c");
    ctx.restore();
  }
  function draw(s,ui){
    box(width/2,height/2,width,height,"#96b5bf");
    ctx.save();ctx.translate(width/2,height/2);ctx.scale(k,k);ctx.rotate(yaw);ctx.translate(-cx,-cz);
    box(0,0,214,136,"#bec87f");
    for(let i=0;i<180;i++){
      const x=(i*67%208)-104,z=(i%2?1:-1)*(55+(i*41%14));
      disc(x,z,1.4,"#456566");disc(x-.15,z-.35,1.12,"#c4d8d7");
    }
    ctx.strokeStyle="#c4ac76";ctx.lineWidth=1.8;
    for(const d of [-1,1]){
      for(const [x,z,X,Z] of March.roads){
        ctx.beginPath();ctx.moveTo(d*x,d*z);ctx.lineTo(d*X,d*Z);ctx.stroke();
      }
      for(let j=0;j<13;j++)box(42*d+j*.78,-12*d,.76,8,j%2?"#c9a54b":"#e2bf67");
      for(const z of [0,-37,37,18,-19])disc(d*87,z,2,d<0?colors[0]:colors[1],"#eee9c9");
    }
    disc(0,0,7.7,"#c6b380","#8f7355");
    for(const [x,z,rx,rz] of March.woods){
      ctx.fillStyle="#718e50";ctx.beginPath();ctx.ellipse(x,z,rx,rz,0,0,Math.PI*2);ctx.fill();
      for(let i=0;i<16;i++){
        const r=Math.sqrt(i/18);
        disc(x+rx*r*Math.cos(i*2.4),z+rz*r*Math.sin(i*2.4),1.05,i%2?"#356447":"#548052");
      }
    }
    for(const {x,z,w,h,water} of March.terrain.blocks){
      box(x,z,w*2+.52,h*2+.52,water?"#e3c988":"#574b3d");
      box(x,z,w*2,h*2,water?"#4399ae":"#847c72");
      if(water){
        for(let i=0;i<12;i++)box(x+w*Math.sin(i)*.8,z-h*.87+i*.76,1.34,.18,"#93d6d2");
      }else for(let i=-Math.max(w,h)+1;i<Math.max(w,h);i+=2){
        const a=x+(w>h?i:0),b=z+(w<h?i:0);
        disc(a,b,2.25,"#675f53");disc(a-.36,b-.53,1.76,"#b5ac96");
      }
    }
    for(const f of s.flags){
      const col=colors[f.owner]||colors[2];disc(f.x,f.z,10.6,col+"33",col);
      disc(f.x,f.z,1.35,col,"#fff");
    }
    if(menu){
      const mob=width<=760;
      ctx.translate((mob?0:width<1050?.103:.045)*width/k,(mob?-.31:.044)*height/k);
      for(const g of s.players[0].groups){
        const n=Math.ceil(Math.sqrt(g.count*1.8));
        for(const u of g.units)person((u.i%n-(n-1)/2)*1.54,(Math.floor(u.i/n)-(Math.ceil(g.count/n)-1)/2)*1.32+(g.j-(s.players[0].groups.length-1)/2)*7,g.role,0,g.j===ui.selected,1.1);
      }
    }else{
      for(const b of s.buildings){
        disc(b.x,b.z,2.6,b.disabled?"#66584a":colors[b.side],"white");ctx.fillStyle="#fff";ctx.font="bold 2.8px sans-serif";ctx.textAlign="center";ctx.fillText(b.stage?"▰":["+","▲","◆"][b.kind],b.x,b.z+.9);
      }
      for(const u of s.units)if(u.out){
        if(u.job?.cart){box(u.x-1,u.z,2.8,1.9,"#fcf4d6");box(u.x-1,u.z,.36,1.6,"#148357");box(u.x-1,u.z,1.6,.36,"#148357");}
        if(u.loaded||u.healing)continue;
        if(u.hp){
          if(u.height)disc(u.x,u.z,.65,"#38362e");
          person(u.x,u.z-(u.height||0),u.role===2&&u.g.mode===2?0:u.role,u.side,!u.g.p.id&&u.g.j===ui.selected,u.face);
        }
        else if(!u.healing&&u.until>s.tick)disc(u.x,u.z,.4,"#8b969e");
      }
      for(const f of s.fx)disc(f.x,f.z,f.kind===2?5.8:f.kind===1?2.8:2,f.site?"#eb96265a":"#49ca8fbc");
      for(const b of s.shots){
        const t=(s.tick-b.start)/(b.end-b.start);
        disc(b.x+(b.target.x-b.x)*t,b.z+(b.target.z-b.z)*t,.22,"#f19417");
      }
      if(ui.cursor&&ui.placement)disc(ui.cursor.x,ui.cursor.z,2.6,"#ffc64288");
    }
    ctx.restore();
  }
  resize();
  return {draw,resize,world,screen,rotate,pan,focus,reset,magnify,get zoom(){return zoom;},get yaw(){return yaw;}};
}
