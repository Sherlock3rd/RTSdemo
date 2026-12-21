// 自制几何体，顶点色 + 平面法线。静态场景与各职业分别合批。
function makeModels(T){
  const geometries=new Map(),ink=0x273445,wood=0x824828,oak=0xae7142,gold=0xffcc58,snow=0x9d4d34;
  const coat=[0x1568c1,0xcb3429],accent=[0x62d4ff,0xff9872],dark=[0x113d85,0x842327];
  let xyz=[],rgb=[];
  function part(g,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    const v=new T.Vector3(),m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz));
    const pos=g.attributes.position,idx=g.index?.array,shade=new T.Color(color);
    for(let i=0;i<(idx?idx.length:pos.count);i++){
      v.fromBufferAttribute(pos,idx?idx[i]:i);v.set(v.x*w,v.y*h,v.z*d).applyMatrix4(m);
      xyz.push(x+v.x,y+v.y,z+v.z);rgb.push(shade.r,shade.g,shade.b);
    }
  }
  const boxG=new T.BoxGeometry(),stoneG=new T.DodecahedronGeometry(.5);
  const box=(...a)=>part(boxG,...a),rock=(...a)=>part(stoneG,...a);
  function tube(k,x,y,z,r1,r2,h,n=6,rx=0,ry=0,rz=0){
    const ratio=r2?r1/r2:0,key=n+"-"+ratio;
    if(!geometries.has(key))geometries.set(key,new T.CylinderGeometry(ratio,1,1,n));
    part(geometries.get(key),k,x,y,z,r2,h,r2,rx,ry,rz);
  }
  function bake(fn){
    xyz=[];rgb=[];fn();
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    g.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    g.computeVertexNormals();g.computeBoundingSphere();return g;
  }
  function soldier(side,role,pose){
    const blue=coat[side],trim=accent[side],navy=dark[side],horse=role===1,engineer=role===3;
    const cloth=engineer?0xe3a54b:blue,skin=0xf0b889,steel=0x8fa9be;
    const h=horse?.64:0,step=pose===1?.11:pose===2?-.11:0;
    if(horse){
      const brown=side?0x743822:0xa55b35;
      box(brown,0,.68,0,1.1,.47,.49);
      box(navy,-.08,.73,0,.63,.5,.55);box(gold,-.08,.51,0,.63,.06,.56);
      box(brown,.46,.96,0,.32,.65,.38,0,0,-.35);
      box(ink,.28,1,0,.12,.64,.26,0,0,-.35);
      box(brown,.72,1.22,0,.55,.3,.35,0,0,-.22);
      box(0x382420,.93,1.16,0,.19,.23,.37,0,0,-.22);box(0xf9da8a,.72,1.23,0,.055,.32,.36);
      for(const d of [-1,1]){
        box(brown,.54,1.42,d*.115,.1,.19,.08,0,0,.2);
        box(ink,.65,1.27,d*.179,.06,.065,.02);
        for(const e of [-1,1]){
          box(brown,e*.39+step*d*e,.32,d*.156,.156,.64,.15,0,0,step*e*d*2);
          box(ink,e*.39+step*d*e*1.42,.08,d*.156,.169,.15,.17);
        }
      }
      box(0x382420,-.64,.56,0,.19,.67,.2,0,0,-.48);
    }
    for(const d of [-1,1]){
      box(ink,step*d,h+.27,d*(horse?.29:.114),.17,.43,.155,0,0,step*d*2);
      box(0x412d27,.046+step*d,h+.106,d*(horse?.29:.114),.246,.17,.172);
    }
    tube(cloth,0,h+.585,0,.208,.30,.54,6);
    box(navy,-.197,h+.605,0,.12,.64,.47,0,0,-.18);
    box(trim,-.234,h+.34,0,.09,.087,.48,0,0,-.18);
    tube(0x60361f,0,h+.545,0,.271,.277,.094,6);
    box(gold,.24,h+.55,0,.052,.082,.12);
    for(const e of [-1,1]){
      box(cloth,.018,h+.766,e*.272,.246,.25,.19,0,0,.12);
      box(0x583a28,.115,h+.664,e*.285,.15,.28,.155,0,0,.65);
      box(skin,.216,h+.616,e*.28,.148,.14,.147);
    }
    box(skin,.01,h+1.017,0,.358,.36,.356);
    box(0x59341d,-.124,h+1.04,0,.194,.36,.377);
    box(0xf0ab76,.207,h+.99,0,.061,.065,.054);
    for(const e of [-1,1])box(0x272430,.194,h+1.043,e*.089,.024,.042,.032);
    if(role===0||horse){
      tube(ink,0,h+1.148,0,.251,.265,.086,8);
      tube(steel,0,h+1.245,0,.132,.281,.169,8);
      box(horse?gold:trim,0,h+1.334,0,.236,.07,.09);
      if(horse){box(blue,-.083,h+1.49,0,.282,.236,.12,0,0,.29);box(trim,-.23,h+1.538,0,.24,.112,.114);}
      else{
        box(navy,.241,.601,.355,.18,.59,.45,0,.39,.08);
        box(blue,.33,.6,.335,.055,.514,.37,0,.39,.08);
        box(gold,.36,.6,.328,.06,.392,.057,0,.39,.08);
        box(gold,.36,.65,.328,.06,.058,.294,0,.39,.08);
      }
    }else if(role===2||role===4){
      tube(navy,-.054,h+1.132,0,.16,.31,.32,6);
      tube(blue,-.117,h+1.34,0,0,.19,.15,6);
      if(role===4){
        box(gold,.39,.67,-.35,.08,.32,.08);
        box(steel,.82,.83,-.35,1,.105,.065,0,0,.37);
      }else{
      box(oak,.32,.67,-.35,.059,.58,.044);
      for(const e of [-1,1])box(oak,.249,.67+e*.334,-.35,.048,.207,.05,0,0,e*.72);
      box(0xe7d4a9,.186,.67,-.35,.019,.84,.02);
      }
      box(wood,-.315,.828,.12,.154,.6,.154,0,0,.31);
    }else{
      tube(0xed9832,0,1.21,0,.12,.258,.198,7);
      tube(0x75472d,0,1.138,0,.322,.322,.064,8);
      box(blue,-.31,.727,0,.241,.43,.433);box(gold,-.34,.793,0,.236,.062,.444);
      box(oak,.223,.738,-.32,.058,.509,.06,0,0,-.24);
      box(steel,.275,.988,-.32,.326,.15,.147);
    }
  }
  function pine(){
    tube(wood,0,.84,0,.18,.29,1.64,6);
    for(let i=0;i<3;i++){
      const y=1.97+i*1.13,r=1.58-i*.267;
      tube([0x22484c,0x265457,0x357068][i],0,y,0,0,r,2.6,7,0,i*.3);
      tube(i===2?0x769a57:0x4d7848,0,y+.29,0,0,r*.89,2.34,7,0,i*.3);
    }
  }
  function tent(side){
    const a=coat[side];
    tube(0xe4d2a7,0,1.05,0,1.63,2.12,2.1,8);
    tube(a,0,.26,0,2.08,2.15,.44,8);
    tube(0xf4e8cd,0,2.99,0,.11,2.09,2.1,8);
    tube(a,0,3.51,0,.12,1,1.12,8);
    box(ink,0,.88,1.856,1.04,1.76,.12);
    box(wood,0,4.44,0,.098,1.68,.098);box(a,.621,4.89,0,1.16,.62,.08);
    for(const e of [-1,1])box(wood,e*.64,1,1.795,.15,2.27,.114,0,0,e*.12);
  }
  function cottage(){
    box(0xac7147,0,1.18,0,4.7,2.36,3.5);
    box(0x72503f,0,.33,0,4.9,.66,3.66);
    for(let i=-2;i<=2;i++)box(wood,i*1.12,1.19,1.79,.116,2.36,.116);
    for(const e of [-1,1]){
      box(0x664032,0,3,e*1.1,5.3,.32,2.86,e*.625);
      box(snow,0,3.207,e*1.1,5.48,.226,2.94,e*.625);
      box(0x432b27,e*1.6,1.39,1.813,.73,.9,.11);
      box(0xffcf72,e*1.6,1.414,1.881,.545,.69,.042);
    }
    box(wood,0,.955,1.81,.98,1.91,.1);box(0x7b4b38,1.33,3.97,-.64,.66,1.76,.65);box(snow,1.33,4.89,-.64,.77,.19,.78);
  }
  function facility(side,kind){
    const a=coat[side];
    if(kind===0){
      tent(side);
      box(0xf0ffe4,0,2.61,1.75,1.46,1.46,.17);
      box(0x148357,0,2.61,1.86,.37,1.05,.12);box(0x148357,0,2.61,1.86,1.05,.37,.12);
    }else if(kind===1){
      tube(0x999383,0,1.94,0,1.4,1.85,3.88,8);
      tube(wood,0,3.76,0,1.88,1.83,.53,8);tube(0xb5af9f,0,4.62,0,1.68,1.65,1.25,8);
      for(let i=0;i<8;i++)box(ink,1.54*Math.cos(i*.785),4.55,1.54*Math.sin(i*.785),.34,.6,.35);
      tube(a,0,6.13,0,.13,2,2.09,8);tube(gold,0,7.26,0,.04,.21,.52,6);
    }else{
      // 以高举的石块与领主色旗帜区分展开状态。
      wagon(side,false);
      box(a,0,2.05,0,2.1,1.25,1.7);
      box(gold,0,2.63,0,2.23,.16,1.81);
      rock(0x695f57,.42,3.43,0,1.85,1.74,1.8);
      box(wood,-1.8,2.1,0,.14,3.6,.14);
      box(a,-1.22,3.62,0,1.13,.8,.1);
    }
  }
  function wagon(side,medical){
    const body=medical?0xffefcc:coat[side];
    box(wood,0,.7,0,3.82,.46,2.1);
    for(const d of [-1,1]){
      box(body,0,1.18,d*1.02,3.83,.79,.13);
      for(const x of [-1.25,1.25]){
        tube(ink,x,.55,d*1.15,.57,.57,.23,10,Math.PI/2);
        tube(oak,x,.55,d*1.15,.37,.37,.29,9,Math.PI/2);
      }
      if(medical){
        box(0x188557,0,1.18,d*1.11,.23,.73,.07);
        box(0x188557,0,1.18,d*1.11,.73,.23,.07);
      }
    }
    for(const d of [-1,1])box(oak,d*1.86,1.1,0,.16,.79,2);
    if(!medical)box(0xc9a76a,0,1.57,0,3.5,.34,1.85);
  }
  return {bake,box,rock,tube,soldier,pine,tent,cottage,facility,wagon,coat,accent,dark};
}
