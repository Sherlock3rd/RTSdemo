function makeScene(canvas){
  const T=THREE,A=makeModels(T);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:"high-performance",alpha:false});
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,560);
  const bg=0xb4d1db;scene.background=new T.Color(bg);scene.fog=new T.Fog(bg,228,316);
  const mat=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const layer=new T.Group();scene.add(layer);
  const hemi=new T.HemisphereLight(0xf0f8ff,0xb2bdcf,1.73);scene.add(hemi);
  const key=new T.DirectionalLight(0xffe2bd,2.12);key.position.set(-48,82,39);scene.add(key);
  const rim=new T.DirectionalLight(0xc4eaff,.64);rim.position.set(38,28,-70);scene.add(rim);
  let seed=9081;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  const tmp=new T.Object3D(),p=new T.Vector3(),{box,tube,rock,bake}=A;
  const mesh=(geometry,material=mat)=>{const m=new T.Mesh(geometry,material);scene.add(m);return m;};
  const basic=(color,alpha=1)=>new T.MeshBasicMaterial({color,transparent:alpha<1,opacity:alpha,depthWrite:alpha===1});
  const buffer=(geom,material,max)=>{
    const b=new T.InstancedMesh(geom,material,max);
    b.frustumCulled=false;b.count=0;scene.add(b);return b;
  };
  function put(b,x,y,z,r=0,size=1,sy=size,sz=size,rx=0,rz=0){
    tmp.position.set(x,y,z);tmp.rotation.set(rx,r,rz);tmp.scale.set(size,sy,sz);tmp.updateMatrix();
    b.setMatrixAt(b.count++,tmp.matrix);
  }
  const seal=b=>{b.instanceMatrix.needsUpdate=true;};
  const plane=new T.CircleGeometry(1,20).rotateX(-Math.PI/2);
  const shade=basic(0x203b58,.21);
  const worldShadow=buffer(plane,shade,1300);
  function shadow(x,z,size){put(worldShadow,x+size*.32,.049,z-size*.3,.57,size*1.31,1,size*.72);}
  // 低多边形平原，边缘抬成雪线，战区内地面和逻辑坐标一致。
  const ground=new T.BufferGeometry(),pos=[],rgb=[];
  function face(a,b,c,col){
    for(const v of [a,b,c]){pos.push(...v);rgb.push(col.r,col.g,col.b);}
  }
  const nodes=[];
  for(let j=0;j<53;j++){
    const row=[];nodes.push(row);
    for(let i=0;i<67;i++){
      const x=(i-33)*4.5+rand()*3.1,z=(j-26)*4.5+rand()*3.1;
      const ridge=Math.max(0,Math.abs(x)-108,Math.abs(z)-68);
      row.push([x,ridge>0?(rand()*.53+.025)*ridge:-.045-rand()*.057,z]);
      if(i&&j){
        const a=row[i-1],b=nodes[j-1][i-1],d=nodes[j-1][i],e=row[i];
        const base=new T.Color(ridge>0?0x788969:0xadb978).multiplyScalar(.84+rand()*.17);
        face(a,e,b,base);face(b,e,d,base.multiplyScalar(.934+rand()*.11));
      }
    }
  }
  ground.setAttribute("position",new T.Float32BufferAttribute(pos,3));
  ground.setAttribute("color",new T.Float32BufferAttribute(rgb,3));ground.computeVertexNormals();mesh(ground);
  mesh(bake(()=>{
    // 大营向粮仓辐射，中央开阔，绕林可以走外圈。
    for(const d of [-1,1]){
      for(const [x,z,X,Z] of March.roads){
        const n=Math.ceil(Math.hypot(X-x,Z-z)/3);
        for(let i=0;i<n;i++){
          const f=(i+.5)/n;
          if(March.terrain.at({x:d*(x+(X-x)*f),z:d*(z+(Z-z)*f)},.35))continue;
          box(0xc3ac76,d*(x+(X-x)*f),-.017,d*(z+(Z-z)*f),3.3,.049,1.65+rand()*.54,0,-Math.atan2(Z-z,X-x));
        }
      }
      for(let j=0;j<13;j++){
        box(j%2?0xc9a54b:0xe2bf67,42*d+j*.78,.033,-12*d,.75,.07,8);
        rock(j%3?0x9b8562:0xffc85a,d*(48+rand()*5),.1,d*(29+rand()*4),.51+rand(),.45+rand(),1);
      }
    }
    // 王冠丘遗迹，石圈贴地，旗区与道路保持可读。
    for(let j=0;j<28;j++){
      const a=j*Math.PI/14;
      box(j%3?0xb09b74:0xcbb990,7.7*Math.cos(a),.017,7.7*Math.sin(a),.84,.082,1.61,0,-a);
      if(j%7===3){
        const x=12.1*Math.cos(a),z=12.1*Math.sin(a);
        tube(0x917c60,x,.3,z,1.13,1.4,.61,6);
        tube(0xddc598,x,1.37,z,.69,.79,1.7,6);
        tube(0xb59667,x,2.28,z,.91,.92,.39,6);
      }
    }
    for(let i=0;i<850;i++){
      const x=rand()*208-104,z=rand()*130-65;
      if(Math.abs(x)<4)continue;
      if(i%5===0)rock(0x87959b,x,.035,z,.49+rand()*.53,.34,.35+rand()*.4);
      else box(i%2?0x97a155:0xd4d288,x,.021,z,rand()*.9+.12,.025,.24+rand()*.43,0,rand());
    }
    for(let i=0;i<120;i++){
      const x=rand()*208-104,z=rand()*130-65;
      if(Math.abs(x)<5)continue;
      for(let j=0;j<4;j++)box(0xb5a47e,x+.18*j,.167,z,.074,.45+rand()*.35,.085,0,0,(rand()-.5)*.96);
    }
  }));
  // 用与碰撞体对齐的岸线、岩脚和阶梯状岩层标明通行边界。
  mesh(bake(()=>{
    for(const {x,z,w,h,water} of March.terrain.blocks){
      box(water?0xd9c490:0x70624b,x,.034,z,2*w+.7,.11,2*h+.7);
      if(water){
        box(0x61b6b3,x,.1,z,w*2,.046,h*2);
        box(0x3d929e,x,.13,z,w*1.85,.03,h*1.66);
        for(let i=0;i<72;i++){
          const angle=i*Math.PI/36,co=Math.cos(angle),si=Math.sin(angle);
          const edge=Math.min(w/Math.abs(co),h/Math.abs(si));
          const a=x+co*(edge-.25),b=z+si*(edge-.25);
          rock(i%3?0xabac7d:0xcabc92,a,.04,b,1.55+rand()*2,.5+rand()*.6,1.7+rand(),0,angle);
          if(i%3===0)rock(0x718756,a+.4,.27,b-.3,.8+rand(),.89,1.45);
        }
        for(let i=0;i<34;i++)box(i%4?0x65b7b9:0xb1dbca,x+(rand()-.5)*w*1.78,.158,z+(rand()-.5)*h*1.75,.5+rand()*1.8,.02,.14,0,.1);
        for(let i=0;i<44;i++){
          const a=x+(i<32?(rand()-.5)*w*2:(i%2?1:-1)*w),b=z+(i>=32?(rand()-.5)*h*2:(i%2?1:-1)*h);
          rock(0xad9f79,a,.14,b,1.2,.54,.86,0,rand());
          if(i%3===0)for(let j=0;j<3;j++)box(0x638044,a+.23*j,.42,b,.16,.9+rand()*.55,.14,0,0,rand()-.5);
        }
      }else{
        box(0x706858,x,.45,z,2*w,1,2*h);
        for(let i=0;i<46;i++){
          const a=x+(i%2===0?(i%4===0?1:-1)*w:(rand()-.5)*w*2);
          const b=z+(i%2===1?(i%4===1?1:-1)*h:(rand()-.5)*h*2);
          rock(i%3?0x817969:0xa59b79,a,.22,b,.6+rand()*1.8,.46+rand()*1.35,.65+rand()*1.67,0,rand());
        }
        const horiz=w>h,len=Math.max(w,h),radius=Math.min(w,h);
        for(let i=-len+.84;i<len;i+=1.5){
          const a=x+(horiz?i:0),b=z+(horiz?0:i),peak=2.1+rand()*2.5;
          for(const j of [-1,1]){
            const dx=horiz?0:j*radius*.64,dz=horiz?j*radius*.64:0;
            rock(0x887e6e,a+dx,.93,b+dz,3,2+rand()*1.3,3,0,rand());
          }
          rock(0x625e58,a,peak*.36,b,4.5,peak*1.1,4.6,.16,rand());
          rock(i>0?0xaba491:0x9e9787,a,peak*.65,b,4.27,peak*.84,4.2,.13,rand());
          rock(0xc7bc9d,a,peak*.95,b,3.28,.83,3.37,.16,rand());
        }
      }
    }
  }));
  const trees=buffer(bake(A.pine),mat,950);
  for(let i=0;i<460;i++){
    const k=i%4,x=k<2?rand()*222-111:(k===2?-1:1)*(102+rand()*11),z=k<2?(k?-1:1)*(63+rand()*12):rand()*130-65;
    if(Math.abs(x)<5)continue;
    const scale=.57+rand()*1.16;put(trees,x,0,z,rand()*5,scale);shadow(x,z,scale*2.17);
  }
  const patch=buffer(plane,basic(0x66844a,.84),March.woods.length);
  for(const [x,z,rx,rz] of March.woods){
    put(patch,x,.026,z,0,rx,1,rz);
    for(let i=0;i<19;i++){
      const r=Math.sqrt(rand())*.92,t=i*2.4,a=x+rx*r*Math.cos(t),b=z+rz*r*Math.sin(t),size=.39+rand()*.32;
      if(March.terrain.at({x:a,z:b},.5))continue;
      put(trees,a,0,b,t,size);shadow(a,b,size*2);
    }
  }
  seal(patch);
  seal(trees);
  const decor=mat.clone();decor.transparent=true;
  const house=buffer(bake(A.cottage),decor,36);
  for(const [x,z] of [[-54,-48],[54,48],[-74,49],[74,-49]]){
    for(let i=0;i<3;i++){
      const a=x+(i-1)*5.2,b=z+Math.sin(i*3.8)*2.5,k=.74+rand()*.26;
      put(house,a,0,b,rand()-.5,k);shadow(a,b,3.8*k);
    }
  }
  // 两处粮仓的地标与旗圈留出通行空地。
  for(const x of [-42,42]){
    for(const i of [-1,1])put(house,x+4*i,0,Math.sign(x)*16,0,1.04);
  }
  seal(house);
  const sails=mesh(bake(()=>{
    box(0x534337,0,0,0,.6,.6,.52);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      box(0xa37949,Math.cos(a)*1.99,Math.sin(a)*1.99,0,4.25,.15,.14,0,0,a);
      box(0xf4dfaa,Math.cos(a)*2.85,Math.sin(a)*2.85,0,2.6,.86,.14,0,0,a);
    }
  }));sails.position.set(-14,4.4,-47.1);
  mesh(bake(()=>{tube(0xb19873,-14,2.65,-49,.95,1.72,5.3,8);tube(0x824835,-14,6,-49,.03,1.53,1.74,8);}));
  for(let side=0;side<2;side++){
    const d=side?1:-1;
    const camp=buffer(bake(()=>A.tent(side)),mat,18);
    for(const z of [0,-37,37,18,-19])for(let j=0;j<3;j++){
      const x=(j===1?90:86)*d,f=z+(j-1)*4.7;put(camp,x,0,f,-d*.48,j===1?1.18:.91);shadow(x,f,3.6);
    }
    seal(camp);
  }
  seal(worldShadow);
  const models=Array.from({length:24},(_,i)=>buffer(bake(()=>A.soldier(i>=12?1:0,Math.floor(i/3)%4,i%3)),mat,300));
  const shadows=buffer(plane,shade,630),markers=buffer(plane,basic(0xffbd43,.79),60);
  const structure=mat.clone();structure.transparent=true;
  const facilities=Array.from({length:6},(_,i)=>buffer(bake(()=>A.facility(i>=3?1:0,i%3)),structure,10));
  const wagons=[0,1].map(side=>buffer(bake(()=>A.wagon(side,false)),mat,12));
  const ambulance=buffer(bake(()=>A.wagon(0,true)),mat,120);
  const patient=buffer(bake(()=>{box(0xeee7d7,0,0,0,1.65,.46,.5);rock(0xcb9865,.93,.08,0,.55,.55,.52);}),mat,360);
  const floors=buffer(plane,basic(0x795838,.5),16);
  const pennants=March.positions.map(([x,z])=>{
    const flag=mesh(bake(()=>{tube(0x604730,0,3,0,.069,.11,6,6);rock(0xe2b45b,0,6.1,0,.4,.5,.4);}));
    const cloth=mesh(new T.BoxGeometry(2.65,1.64,.082),basic(0xfae6ae));
    const ring=mesh(new T.RingGeometry(10.27,10.55,64).rotateX(-Math.PI/2),basic(0xffe2a3,.92));
    const area=mesh(plane,basic(0xffe2a3,.088));area.scale.set(10.55,1,10.55);

    flag.position.set(x,.1,z);cloth.position.set(x+1.34,5.12,z);
    ring.position.set(x,.109,z);area.position.set(x,.105,z);
    return {flag,cloth,ring,area};
  });
  const fx=buffer(new T.OctahedronGeometry(1),basic(0xffb44a),240);
  const green=buffer(plane,basic(0x22d68c,.77),150),aim=buffer(plane,basic(0xf9a637,.34),50);
  let width=1,height=1,zoom=1,yaw=0,tilt=.89,x=0,z=0,menu=true;
  const ray=new T.Raycaster(),floor=new T.Plane(new T.Vector3(0,1,0),0);
  function update(){
    const aspect=width/height;
    const narrow=width<=760;
    const span=menu?(narrow?Math.max(33,aspect*105):Math.max(width<980?72:width<1170?55:44,aspect*25)):Math.max(narrow?124:March.field.spanX,aspect*131)/zoom;
    const angle=menu?-.57:yaw,elev=menu?.59:tilt;
    const dx=span*(narrow?0:width<1050?.103:.045);
    const dz=span/aspect*(narrow?-.316:.075)/Math.sin(elev);
    const cx=menu?-74-dx*.842+dz*.54:x,cz=menu?-dx*.54-dz*.842:z;
    camera.left=-span/2;camera.right=span/2;camera.top=span/aspect/2;camera.bottom=-camera.top;
    camera.position.set(cx+Math.sin(angle)*Math.cos(elev)*200,Math.sin(elev)*200,cz+Math.cos(angle)*Math.cos(elev)*200);
    camera.lookAt(cx,0,cz);camera.updateProjectionMatrix();camera.updateMatrixWorld();
  }
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));renderer.setSize(width,height,false);update();
  }
  function world(clientX,clientY){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera({x:(clientX-r.left)/width*2-1,y:1-(clientY-r.top)/height*2},camera);
    const hit=ray.ray.intersectPlane(floor,p);return hit?{x:p.x,z:p.z}:{x:0,z:0};
  }
  function screen(o,y=0){
    p.set(o.x,y,o.z).project(camera);return {x:(p.x+1)*width/2,y:(1-p.y)*height/2};
  }
  function focus(o,k=zoom){x=March.clamp(o.x,-99,99);z=March.clamp(o.z,-60,60);zoom=March.clamp(k,.82,11);update();}
  function pan(dx,dy){
    const r=canvas.getBoundingClientRect(),a=world(r.x,r.y),b=world(r.x+dx,r.y+dy);
    focus({x:x+a.x-b.x,z:z+a.z-b.z});
  }
  function rotate(a,h=0){yaw+=a;tilt=March.clamp(tilt+h,.5,1.31);update();}
  function magnify(k,e){
    const a=e&&world(e.clientX,e.clientY);zoom=March.clamp(zoom*k,.82,11);update();
    if(a){const b=world(e.clientX,e.clientY);focus({x:x+a.x-b.x,z:z+a.z-b.z});}
  }
  function reset(setup=false){menu=setup;zoom=1;x=0;z=0;yaw=-.075;tilt=.91;update();}
  resize();
  const swords=Array.from({length:6},(_,i)=>buffer(bake(()=>A.soldier(i>=3?1:0,4,i%3)),mat,300));
  const dynamic=[...swords,...wagons,ambulance,patient,...models,...facilities,shadows,markers,floors,green,aim,fx];
  function person(side,role,x,z,angle,phase,chosen,scale=1,lean=0,height=0){
    const horse=role===1;
    put(role===4?swords[side*3+phase]:models[side*12+role*3+phase],x,.085+height,z,-angle,scale,scale,scale,0,lean);
    put(shadows,x+.19,.097,z-.085,.34,(horse?.99:.61)*scale,1,.4*scale);
    if(chosen)put(markers,x,.105,z,0,.54*scale,1,.54*scale);
  }
  function draw(s,ui,t){
    for(const b of dynamic)b.count=0;
    decor.opacity=menu?1:March.clamp(1.55-zoom*.24,.13,1);
    structure.opacity=March.clamp(1.9-zoom*.23,.18,1);
    const time=menu?t*.001:(s.tick-ui.blend)*.1;
    sails.rotation.z=time*.51;
    for(let i=0;i<s.nodes.length;i++){
      const node=s.nodes[i],set=pennants[i],col=A.coat[node.owner]||0xffd896;
      set.ring.material.opacity=node.active?.96:.78;
      set.area.material.opacity=node.active?.17:.075;
      for(const key of ["cloth","ring","area"])set[key].material.color.setHex(col);
      set.cloth.rotation.y=Math.sin(time*2+i)*.11;
    }
    if(menu){
      for(const [j,g] of s.players[0].groups.entries()){
        const cols=Math.min(g.count,Math.ceil(Math.sqrt(g.count*1.45))),rows=Math.ceil(g.count/cols);
        const count=s.players[0].groups.length;
        const gap=count===1?1.63:count===2?1.48:1.25;
        for(let i=0;i<g.count;i++){
          const a=(i%cols-(cols-1)/2)*gap,b=(Math.floor(i/cols)-(rows-1)/2)*gap*1.23+(j-(count-1)/2)*7.5;
          const dx=a*.84-b*.54,dz=a*.54+b*.84;
          person(0,g.role,-74+dx,dz,1.75+Math.sin(time*.5+i)*.045,0,j===ui.selected,1.11);
        }
      }
    }else{
      for(const u of s.units){
        if(!u.out||!u.hp&&u.until<=s.tick||u.healing||u.loaded&&u.carrier?.job?.cart)continue;
        const blend=ui.blend,xx=u.x+((u.px??u.x)-u.x)*blend,zz=u.z+((u.pz??u.z)-u.z)*blend;
        if(!u.hp){
          put(models[u.side*12+u.role*3],xx,.25,zz,0,.8,.8,.8,Math.PI/2);
          if(u.carrier)put(green,xx,.16,zz,0,.9,1,.9);
          continue;
        }
        const gait=u.moving?1+(Math.floor(time*5+u.i)%2):0;
        const lunge=Math.max(0,1-(s.tick-u.attack)*.36);
        person(u.side,u.role===2&&u.g.mode===2?4:u.role,xx,zz,u.facing,gait,u.g.p.id===0&&u.g.j===ui.selected,1,
          u.flight?-(u.height||0)*.42:-lunge*.21,u.height||0);
        if(u.job?.cart){
          const x=xx-Math.cos(u.face)*1.47,z=zz-Math.sin(u.face)*1.47;
          put(ambulance,x,.02,z,-u.face,.72);
          for(let j=0;j<u.job.cargo.length;j++){
            const off=(j-1)*.42;
            put(patient,x-Math.sin(u.face)*off,.94,z+Math.cos(u.face)*off,-u.face,.72);
          }
        }
        if(u.job)put(green,xx,.18,zz,0,1.17,1,1.17);
        if(s.tick-u.hit<2)put(fx,xx,1.6,zz,0,.25);
      }
      for(const b of s.buildings){
        put(floors,b.x,.12,b.z,0,2.83,1,2.83);
        if(b.stage)put(wagons[b.side],b.x,.08,b.z,b.target?-Math.atan2(b.target.z-b.z,b.target.x-b.x):0);
        else put(facilities[b.side*3+b.kind],b.x,.08,b.z,0,1,b.disabled?.24:Math.max(.08,b.progress),1);
        if(b.done&&b.kind===0)put(green,b.x,.136,b.z,0,2.45,1,2.45);
      }
      for(const v of s.fx){
        if(v.site){
          const t=March.clamp((s.tick-ui.blend-v.start)/(v.end-v.start),0,1);
          const r=v.kind===1?2.8:March.front.specs[2].splash;
          put(aim,v.x,.15,v.z,0,r,1,r);
          put(fx,v.fromX+(v.x-v.fromX)*t,5*(1-t)+t*(1-t)*(v.kind===1?8:41)+.5,v.fromZ+(v.z-v.fromZ)*t,0,.43);
        }
        else put(green,v.x,.18,v.z,0,1.65,1,1.65);
      }
      for(const b of s.shots){
        const f=March.clamp((s.tick-ui.blend-b.start)/(b.end-b.start),0,1);
        put(fx,b.x+(b.target.x-b.x)*f,1+f*(1-f)*14,b.z+(b.target.z-b.z)*f,0,.15,.17,.23);
      }
      if(ui.placement&&ui.cursor)put(aim,ui.cursor.x,.18,ui.cursor.z,0,ui.placement==="move"?2.8:4,1,ui.placement==="move"?2.8:4);
    }
    for(const b of dynamic)seal(b);
    renderer.render(scene,camera);
  }
  return {draw,resize,world,screen,rotate,pan,focus,reset,magnify,get zoom(){return zoom;},get yaw(){return yaw;}};
}
