// 山脊挡通行与直射，湖泊仅挡通行。地图、预览和模拟共用同一碰撞轮廓。
function createTerrain(dist){
  const blocks=[];
  for(const [cx,cz,w,h,water] of [[-27,-5,3,7.5,false],[-8,19,3.4,6,false],[-45,21,8,3.5,false],[-42,-35,9,5,true]]){
    for(const d of [1,-1])blocks.push({x:cx*d,z:cz*d,w,h,water,name:water?"湖泊":"山脊"});
  }
  function at(p,pad=0){
    for(const b of blocks)if(Math.abs(p.x-b.x)<b.w+pad&&Math.abs(p.z-b.z)<b.h+pad)return b;
    return null;
  }
  function project(p,b,pad=.05){
    const x=p.x-b.x,z=p.z-b.z;
    if(b.w-Math.abs(x)<b.h-Math.abs(z))p.x=b.x+(x<0?-1:1)*(b.w+pad);
    else p.z=b.z+(z<0?-1:1)*(b.h+pad);
    return p;
  }
  function open(p){const b=at(p);return b?project({x:p.x,z:p.z},b,.32):p;}
  // 线段与矩形分离轴检测。移动路径和射线都检查整段。
  function crosses(a,p,ray=false){
    const dx=p.x-a.x,dz=p.z-a.z,x=Math.abs(dx),z=Math.abs(dz),mx=(p.x+a.x)/2,mz=(p.z+a.z)/2;
    for(const b of blocks){
      if(ray&&b.water)continue;
      if(Math.abs(b.x-mx)>=b.w+x/2||Math.abs(b.z-mz)>=b.h+z/2)continue;
      if(Math.abs((b.x-a.x)*dz-(b.z-a.z)*dx)<b.w*z+b.h*x)return true;
    }
    return false;
  }
  const corners=[];
  for(const b of blocks)for(const x of [-1,1])for(const z of [-1,1])
    corners.push({x:b.x+x*(b.w+.72),z:b.z+z*(b.h+.72)});
  // 固定地图只预计算一次拐点之间的最短路。
  const cost=corners.map(a=>corners.map(b=>crosses(a,b)?Infinity:dist(a,b)));
  const via=cost.map(row=>row.map((_,i)=>i)),n=corners.length;
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const v=cost[i][k]+cost[k][j];
    if(v<cost[i][j]){cost[i][j]=v;via[i][j]=via[i][k];}
  }
  function route(start,end){
    const a=open(start),p=open(end);
    if(!crosses(a,p))return [p];
    const left=[],right=[];
    for(let i=0;i<n;i++){
      const c=corners[i];
      if(!crosses(a,c))left.push([i,dist(a,c)]);
      if(!crosses(c,p))right.push([i,dist(c,p)]);
    }
    let best=Infinity,first,last;
    for(const [i,d] of left)for(const [j,e] of right){
      const length=d+cost[i][j]+e;
      if(length<best){best=length;first=i;last=j;}
    }
    const path=[corners[first]];
    while(first!==last){first=via[first][last];path.push(corners[first]);}
    path.push(p);return path;
  }
  function steer(u,goal){
    const p=open(goal);
    if(!crosses(u,p)){u.detour=null;return p;}
    let path=u.detour;
    if(!path||dist(path[path.length-1],p)>2||crosses(u,path[0])){
      path=u.detour=route(u,p);
    }
    while(path.length>1&&!crosses(u,path[1]))path.shift();
    if(path.length===1||dist(u,path[0])<.16)path=u.detour=route(u,p);
    return path[0];
  }
  function resolve(p){
    const b=at(p);
    if(b)project(p,b);
    if(p.px!==undefined&&crosses({x:p.px,z:p.pz},p)){
      p.x=p.px;p.z=p.pz;
    }
  }
  return {blocks,at,open,crosses,route,steer,resolve};
}
if(typeof module!=="undefined")module.exports=createTerrain;
