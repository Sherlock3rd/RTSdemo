const M=March,$=id=>document.getElementById(id),canvas=$("world"),marks=$("marks"),pen=marks.getContext("2d"),mini=$("mini").getContext("2d");
let view,is3d=true;
try{view=makeScene(canvas);}catch(error){
  console.warn("WebGL 不可用，启用俯视模式",error);is3d=false;
  const next=canvas.cloneNode();canvas.replaceWith(next);view=makeFlat(next);
}
const surface=$("world");
const txt=(id,v)=>{const e=$(id);if(e.textContent!==String(v))e.textContent=v;};
const html=(id,v)=>{const e=$(id);if(e.dataset.prev!==v){e.innerHTML=v;e.dataset.prev=v;}};
const make=(id,caption,fn)=>{const b=document.createElement("button");b.innerHTML=caption;b.onclick=fn;$(id).append(b);return b;};
const color=["#83cef6","#e7b96e","#9ad29c","#e9a284"];
const paths=["M12 2L3 6V12Q3 19 12 22Q21 19 21 12V6ZM12 3V20M5 10H19","M4 21L6 15L12 10L7 12L3 10L9 4L10 1L12 4Q20 4 20 16V21ZM9 7H11M6 17H20","M3 3Q21 3 21 21ZM3 21L18 6M12 6H18V12","M4 20V10L12 3L20 10V20ZM2 12L12 3L22 12M10 20V14H14V20"];
const icon=r=>'<svg viewBox="0 0 24 24" fill="none" stroke="'+color[r]+'" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[r]+'"/></svg>';
const names=["一队","二队","三队"];
const clock=t=>String(Math.floor(t/600)).padStart(2,"0")+":"+String(Math.floor(t/10)%60).padStart(2,"0");
const choice=q=>q.role===3?M.works[q.mode]:M.tactics[q.role][q.mode];
const choices=q=>q.role===3?M.works:M.tactics[q.role];
const star=n=>"★".repeat(n)+"☆".repeat(3-n);
let seed=M.nextSeed(),draft=M.kit(0),scenario=0,s,setup=true,paused=false,speed=1,drag=null,following=false,elapsed=0,last=0,lastDraw=0,picked=0,until=0,sound=false,audio,changed=true;
const ui={selected:0,blend:0,placement:null,cursor:null};
const keys=new Set(),mine=()=>s.players[0],group=()=>mine().groups[ui.selected];
const get=(key)=>{try{return localStorage.getItem("frost3."+key);}catch{return null;}};
function save(key,v){try{localStorage.setItem("frost3."+key,v);}catch{}}
try{const saved=M.restoreTeams(JSON.parse(get("draft9")||get("draft")));if(saved){draft=saved;picked=M.presets.findIndex((_,i)=>JSON.stringify(M.kit(i))===JSON.stringify(saved));}}catch{}
// 工程营演示入口预选第 1 局，保留普通入口的玩家编队。
const presetKey=new URLSearchParams(location.search).get("kit");
const showcase=presetKey==="engineers"||presetKey==="tactics";
if(showcase){picked=presetKey==="tactics"?4:3;draft=M.kit(picked);seed=1;}
function chime(f=420){
  if(!sound||!audio)return;
  const o=audio.createOscillator(),g=audio.createGain();o.type="sine";
  o.frequency.value=f;g.gain.setValueAtTime(.043,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.27);
  o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.3);
}
$("sound").onclick=()=>{if(!audio)audio=new AudioContext();sound=!sound;txt("sound","声音 "+(sound?"开":"关"));chime();};
function flash(text){$("flash").hidden=false;txt("flash",text);until=performance.now()+3100;}
function sum(){return draft.reduce((a,b)=>a+b.count,0);}
function adjust(value){
  M.resizeTeam(draft,ui.selected,value);picked=-1;editor();
}
function split(){
  if(draft.length>=3)return;
  draft.push({count:20,role:[0,1,2].find(r=>!draft.some(v=>v.role===r)),mode:0});
  ui.selected=draft.length-1;adjust(20);
}
function distribute(){M.evenTeams(draft);picked=-1;editor();}
$("even").onclick=distribute;
const presetButtons=M.presets.map(([name],i)=>make("presets",name,()=>{picked=i;draft=M.kit(i);ui.selected=0;editor();}));
const typeButtons=M.roles.map((name,i)=>make("types",icon(i)+name,()=>{const q=draft[ui.selected];if(q.role!==i){q.role=i;q.mode=0;adjust(q.count);}}));
const modeButtons=[0,1,2].map(i=>make("modes","",()=>{draft[ui.selected].mode=i;picked=-1;editor();}));
$("amount").onchange=e=>adjust(e.target.value);
$("amount").onkeydown=e=>{if(e.key==="Enter")e.target.blur();};
$("slider").oninput=e=>adjust(e.target.value);
$("less").onclick=()=>adjust(draft[ui.selected].count-1);
$("more").onclick=()=>adjust(draft[ui.selected].count+1);
$("scenario").onchange=()=>{scenario=$("scenario").selectedIndex;editor();};
function editor(){
  const q=draft[ui.selected],left=60-sum();
  s=M.create(draft,scenario,seed);changed=true;
  geography($("scout").getContext("2d"),true);
  txt("campaign","战局 "+String(seed).padStart(6,"0")+"　·　5 V 5");
  txt("blueStyle","蓝盟 · "+s.teams[0].strategy);
  txt("redStyle","赤盟 · "+s.teams[1].strategy);
  txt("compactMatch",s.teams[0].strategy+"　对阵　"+s.teams[1].strategy);
  const engineers=s.teams[0].groups.filter(g=>g.role===3);
  $("aiWorks").hidden=engineers.some(g=>!g.p.id);
  if(!$("aiWorks").hidden)html("aiWorks","<b>AI 工程</b>"+engineers.sort((a,b)=>a.mode-b.mode)
    .map(g=>"<span>"+g.p.name+" · "+choice(g)[0]+"</span>").join(""));
  txt("used",sum());txt("reserve",left+" 人留营 · 间隔 2.4 秒");
  html("budget",draft.map(v=>'<i style="background:'+color[v.role]+';width:'+v.count/60*100+'%"></i>').join(""));
  presetButtons.forEach((b,i)=>b.className=i===picked?"on":"");
  typeButtons.forEach((b,i)=>b.className=i===q.role?"on":"");
  modeButtons.forEach((b,i)=>{b.hidden=!choices(q)[i];if(b.hidden)return;b.textContent=choices(q)[i][0];b.title=choices(q)[i][1];b.className=i===q.mode?"on":"";});
  $("queue").replaceChildren();
  draft.forEach((v,i)=>{
    const el=document.createElement("div");el.className="q"+(ui.selected===i?" selected":"");
    el.innerHTML='<button class="pick"><b>0'+(i+1)+'</b><strong>'+M.roles[v.role]+'</strong><small>'+choice(v)[0]+'</small><em>'+v.count+' 人</em></button><button aria-label="提前出营">↑</button><button aria-label="延后出营">↓</button><button aria-label="移除队伍">×</button>';
    const [pick,up,down,remove]=el.children;
    pick.onclick=()=>{ui.selected=i;editor();};
    up.disabled=!i;down.disabled=i===draft.length-1;remove.disabled=draft.length===1;
    const swap=j=>{[draft[i],draft[j]]=[draft[j],draft[i]];ui.selected=j;picked=-1;editor();};
    up.onclick=()=>swap(i-1);down.onclick=()=>swap(i+1);
    remove.onclick=()=>{draft.splice(i,1);ui.selected=Math.max(0,i-1);const receiver=draft.find(t=>t.role!==3);
      if(receiver)(draft[ui.selected].role===3?receiver:draft[ui.selected]).count+=v.count;picked=-1;editor();};
    $("queue").append(el);
  });
  if(draft.length<3)make("queue","＋　增编一队",split).className="add";
  const cap=M.sizeLimit(draft,ui.selected);
  for(const id of ["amount","slider"]){$(id).min=20;$(id).max=cap;$(id).value=q.count;$(id).disabled=cap===20;}
  $("less").disabled=q.count<=20;$("more").disabled=q.count>=cap;
  txt("sizeRule",q.role===3?"工程兵固定 20 人":cap===20?"三队各 20 人":"每队至少 20 人");
  $("even").disabled=draft.every(t=>t.role===3)||draft.length===3;
  txt("modeHead",q.role===3?"联盟工程":"交战战法");txt("expense",q.role===3?"开工消耗 "+choice(q)[2]+" 建材":"出征后可切换");
  txt("explain",choice(q)[1]+(q.role===3?"，到场后自动开工。":"。"));
  txt("intel",["按 C 接管同盟。王冠丘连粮仓，或同时夺取南北两翼，可加快得分。","敌军会优先争夺北旗。守住风车坡能赢得战功。","敌方满编步兵南下。留意北线空缺和南线回援时机。"][scenario]);
  txt("missionName",M.plans[scenario]);txt("mission",M.missions[scenario]);txt("stars",star(+get("fiveBest"+scenario)||0));
  txt("previewText",(is3d?"":"俯视模式　·　")+names[ui.selected]+"　·　"+q.count+" 名"+M.roles[q.role]+"　 /　"+choice(q)[0]);
}
function anchor(g){
  if(!g.alive||g.site||s.tick<g.at)return g;
  let x=0,z=0,n=0;
  for(const u of g.units)if(u.out&&u.hp){
    x+=u.x+((u.px??u.x)-u.x)*ui.blend;
    z+=u.z+((u.pz??u.z)-u.z)*ui.blend;n++;
  }
  return n?{x:x/n,z:z/n}:g;
}
const watch=observer(),formation=formationUI(),commandUIState=commandUI(),engineers=supportUI();
function select(i,track=false){
  if(!mine().groups[i])return;
  watch.reset();ui.selected=i;ui.placement=null;following=track;changed=true;
  if(track)view.focus(anchor(group()),Math.max(view.zoom,2.95));
  hud();
}
function start(){
  if(M.validate(draft))return;
  if(!showcase)save("draft9",JSON.stringify(draft));s=M.create(draft,scenario,seed);
  setup=false;paused=false;speed=1;elapsed=0;keys.clear();drag=null;until=0;
  $("game").classList.remove("setup");view.reset(false);
  $("mine").replaceChildren();
  for(const g of mine().groups){
    const b=make("mine","",()=>select(g.j));b.ondblclick=()=>select(g.j,true);
  }
  ui.pointer=null;
  commandUIState.panel(false);select(0);chime(523);flash("右键敌军攻击 · 右键空地行军 · M 强制选地");
}
$("start").onclick=()=>start();
function reroll(){seed=M.nextSeed(s.teams.map(t=>t.strategy).join());}
$("reroll").onclick=()=>{reroll();editor();};
$("rematch").onclick=()=>{$("finish").close();reroll();start();};
$("intelToggle").onclick=()=>{
  const book=$("logBook");book.hidden=!book.hidden;$("intelToggle").setAttribute("aria-expanded",!book.hidden);txt("intelToggle",book.hidden?"战报 ▾":"收起 ▴");hud();
};
function openDraft(){
  setup=true;ui.selected=0;ui.placement=null;following=false;keys.clear();drag=null;
  $("game").classList.add("setup");view.reset(true);editor();
  pen.clearRect(0,0,innerWidth,innerHeight);
}
let wasPaused=false;
function show(id){
  wasPaused=paused;paused=true;keys.clear();$(id).showModal();if(!setup)hud();
}
function restore(){paused=wasPaused;if(!setup)hud();}
$("help").onclick=()=>show("instructions");
$("instructions").onclose=restore;
$("leave").onclick=()=>show("confirm");
$("back").onclick=()=>{$("confirm").close();restore();};
$("confirm").oncancel=restore;
$("exit").onclick=()=>{$("confirm").close();reroll();openDraft();};
$("replan").onclick=()=>{$("finish").close();reroll();openDraft();};
$("retry").onclick=()=>{$("finish").close();start();};
$("finish").oncancel=e=>e.preventDefault();
const board=[0,1,2,3,4].map(i=>make("allies","",()=>{
  const p=s.players[i],r=M.front.respond(s,p),v=r.g||p.groups.find(g=>g.alive)||p.groups[0];watch.stop();following=false;view.focus(anchor(v),2.15);changed=true;
  flash(p.name+" · "+p.profile.title+" · "+r.text+" · "+choice(v)[0]);
}));
const flags=M.lanes.map((v,i)=>make("objectives",v,()=>{if(ui.placement==="target")return issueTarget(s.flags[i]);view.focus(s.flags[i],2.1);watch.stop();following=false;changed=true;}));
$("builds").onclick=e=>{
  const button=e.target.closest("button");
  if(!button)return;
  const b=s.buildings[Number(button.dataset.build)];
  if(M.supply(s,b)){
    flash(M.boosts[b.kind]+" · 持续 12 秒　−30 建材");chime(620);hud();
  }
};
const requests=M.lanes.map((v,i)=>make("rally",v,()=>{
  if(M.focus(s,i)){chime(640);flash("指挥已响应 · 集结"+v);hud();}
}));
const actions=[0,1,2].map(k=>make("actions","",()=>{
  const g=group();
  if(g.role===3){
    if(g.site)return engineers.issue(g,k);
    if(M.project(s,g,k)){flash("已选择"+M.works[k][0]+" · 随指挥开工，也可移动指定位置");}
  }else if(M.tactic(s,g,k)){flash(names[g.j]+" · "+choice(g)[0]+"　"+choice(g)[1]);}
  chime(390+60*k);hud();
}));
function choose(mode){
  commandUIState.panel(false);watch.reset();following=false;
  ui.cursor=null;ui.placement=ui.placement===mode?null:mode;until=0;changed=true;hud();mark();
}
function issueTarget(obj,unit=null){
  if(!M.target(s,group(),obj,unit)){flash(M.AI.guard(group())?"请点敌军或据点设防":"请点敌军士兵或据点 · Esc 取消");return;}
  ui.placement=null;flash(names[ui.selected]+" · "+group().job+" "+obj.name);hud();chime();
}
$("cancelAim").onclick=()=>{ui.placement=null;until=0;hud();};
$("aim").onclick=()=>choose("target");
$("move").onclick=()=>choose("move");
$("auto").onclick=()=>{if(group().site){if(M.support.order(s,group(),"自动")){ui.placement=null;flash("工程已交回 AI");hud();}return;}if(M.resume(s,group())){ui.placement=null;flash("已恢复跟令 · "+M.lanes[group().lane]);hud();}};
$("play").onclick=()=>{paused=!paused;hud();};
$("speed").onclick=()=>{speed=speed===1?2:speed===2?4:speed===4?.5:1;hud();};
$("step").onclick=()=>{paused=true;for(let i=0;i<5;i++)M.step(s);ui.blend=0;changed=true;hud();};
$("fit").onclick=()=>{watch.stop();following=false;view.reset(false);changed=true;hud();};
$("in").onclick=()=>{view.magnify(1.42);changed=true;};
$("out").onclick=()=>{view.magnify(.71);changed=true;};
$("follow").onclick=()=>select(ui.selected,!following);
$("mini").onclick=e=>{
  const b=$("mini").getBoundingClientRect();
  view.focus({x:(e.clientX-b.left)/b.width*210-105,z:(e.clientY-b.top)/b.height*130-65},Math.max(2,view.zoom));
  watch.stop();following=false;changed=true;hud();
};
function finish(){
  paused=true;
  const stars=s.stars.filter(Boolean).length;
  save("fiveBest"+scenario,Math.max(stars,+get("fiveBest"+scenario)||0));
  txt("result",s.winner===0?"蓝盟胜利":s.winner===1?"赤盟胜利":"势均力敌");
  txt("medals",star(stars));
  const own=mine(),t=s.teams[0];
  html("report","<p>"+clock(s.tick)+"　"+s.reason+" · "+M.plans[scenario]+"</p>"+
    s.teams.map((a,i)=>'<div class="row '+(i?"red":"blue")+'"><b>'+(i?"赤盟":"蓝盟")+'</b><b>'+Math.floor(a.score/10)+' 分</b><span>'+a.alive+' 人存活</span></div>').join("")+
    "<p>战局 "+s.seed+"　"+s.teams.map(t=>t.strategy).join(" / ")+"</p><p>我方派出 "+own.units.length+" 人，剩余 "+own.groups.reduce((r,g)=>r+g.alive,0)+" 人存活。我的工程队投入 "+own.cost+" 建材，救起 "+own.saved+" 人次。全盟补给消耗 "+t.supplyCost+" 建材，派出救护 "+t.dispatches+" 次，送回 "+t.evacuated+" 人次，治愈 "+t.recovered+" 人次。</p>"+
    "<p>伤兵车送回 "+s.buildings.filter(b=>!b.side).reduce((n,b)=>n+b.cartSaved,0)+" 人次，塔下安抚 "+s.buildings.filter(b=>!b.side).reduce((n,b)=>n+b.calmed,0)+" 人次，投石车重部署 "+s.buildings.filter(b=>!b.side).reduce((n,b)=>n+b.relocations,0)+" 次。</p>"+
    "<p>本盟占领据点 "+t.taken+" 次。设施造成 "+Math.round(s.buildings.filter(b=>!b.side).reduce((v,b)=>v+b.dealt,0))+" 点伤害。</p>"+
    "<p>本人队伍累计溃逃 "+own.groups.reduce((n,v)=>n+v.panicCount,0)+" 人次 · 全队崩溃 "+own.groups.reduce((n,v)=>n+v.breaks,0)+" 次 · 恢复 "+own.groups.reduce((n,v)=>n+v.rallies,0)+" 次</p>"+
    ["赢得会战",M.missions[scenario],"十人同时守旗或本人医疗站救起五人"].map((v,i)=>'<div>'+(s.stars[i]?"★ ":"☆ ")+v+'</div>').join(""));
  $("finish").showModal();chime(s.winner===0?784:247);
}
function hud(){
  if(setup)return;
  watch.render();changed=true;
  const team=s.teams[0],g=group();formation.update(g);
  txt("clock",clock(s.tick));txt("play",paused?"继续":"暂停");txt("speed",speed+"×");
  txt("follow",following?"退出":"跟拍");
  for(const t of s.teams){
    txt("score"+t.side,Math.min(M.limit,Math.floor(t.score/10)));
    txt("force"+t.side,(t.side?"赤盟":"蓝盟")+" · "+(t.alive??t.units.length)+" 人");
    $("bar"+t.side).style.width=Math.min(100,t.score/(M.limit*10)*100)+"%";
  }
  for(const f of s.flags){
    flags[f.id].className=["blue","red"][f.owner]||"";
    flags[f.id].title=f.counts.join(" 对 ")+" · "+M.front.perks[f.id]+(ui.placement==="target"?" · 争守":" · 点击定位");
  }
  const replies=commandUIState.update(team);
  txt("questStatus","先得 180 分 · "+(s.stars[1]?"★ 目标达成":scenario?(scenario===1?"北旗 ":"南旗 ")+Math.floor(s.quest/10)+"/20 秒":"控旗 "+s.flags.filter(f=>f.owner===0).length+"/3"));
  for(const p of team.players){
    const n=p.groups.reduce((v,g)=>v+g.alive,0);
    const reply=replies[p.n];
    const leader=reply.g||p.groups[0];
    const msg='<div class="row"><b>'+p.name+(p.id?"":" · 我")+'</b><em>'+p.profile.title+'</em><small>'+n+' 人</small></div><div class="row"><small>'+(reply.main?"◆ 主攻":reply.g?choice(leader)[0]:"自主")+'</small><small>'+reply.text+'</small></div>';
    board[p.n].title=p.groups.map(v=>M.roles[v.role]+" · "+choice(v)[0]).join(" / ");
    const b=board[p.n];if(b.dataset.prev!==msg){b.innerHTML=msg;b.dataset.prev=msg;}
  }
  txt("stock",team.stock+"　+"+team.incomeRate+"/秒");
  const cd=Math.max(0,Math.ceil((team.supplyReady-s.tick)/10));
  const ownSites=s.buildings.filter(v=>!v.side);
  html("builds",ownSites.map(v=>{
    const left=Math.ceil((v.boostUntil-s.tick)/10);
    const status=v.disabled?"抢修中":v.stage?v.stage:!v.done?Math.floor(v.progress*100)+"%":v.kind&&!v.hands?"停用":left>0?"补给 "+left+"s":M.boosts[v.kind];
    return '<button class="row '+(left>0?"on":"")+'" data-build="'+v.id+'" title="'+M.lanes[v.g.lane]+' · 耐久 '+v.hp+'/'+M.front.specs[v.kind].hp+' · '+M.works[v.kind][1]+' · 累计伤害 '+Math.round(v.dealt)+' · '+M.boosts[v.kind]+' 12 秒" '+(!v.done||v.stage||v.disabled||v.kind&&!v.hands||cd||team.stock<30?"disabled":"")+'><span>'+M.works[v.kind][0]+(v.kind===0?" +"+v.saved:"")+'</span><span>'+status+'</span></button>';
  }).join("")||"工程队尚未开工");
  txt("materialHint",ownSites.length?(cd?"补给冷却 "+cd+" 秒":"点设施补给 · 30 建材 / 12 秒"):"");
  const delay=Math.max(0,Math.ceil(((team.assist?.ready||0)-s.tick)/10));txt("cool",team.direct?"领主指挥中":delay?delay+" 秒":"可用");
  for(const b of requests)b.disabled=!!(team.direct||delay);
  if(!$("logBook").hidden)html("opponents",s.teams[1].players.map(p=>'<div class="row"><b>'+p.name+'</b><span>'+p.profile.title+'</span><small>'+choice(p.groups[0])[0]+'</small></div>').join(""));
  html("news",s.log.slice(0,4).map(l=>"<div><b>"+clock(l.tick)+"</b>"+l.text+"</div>").join(""));
  for(const v of mine().groups){
    const b=$("mine").children[v.j];b.className=v===g?"on":"";
    const label='<div class="row">'+icon(v.role)+'<b>'+(v.j+1)+"　"+M.roles[v.role]+'</b></div><div class="row"><span>'+v.alive+"/"+v.count+'</span><em>'+(v.manual?"手动":"AI")+'</em></div><small>'+
       (s.tick<v.at?"出营 "+((v.at-s.tick)/10).toFixed(1)+"s":v.broken?"溃退":v.regroup?"整队":v.role===3?v.phase:v.scattered?"溃散 · "+choice(v)[0]:choice(v)[0])+"</small>"+formation.bar(v);
    if(b.dataset.prev!==label){b.innerHTML=label;b.dataset.prev=label;}
  }
  txt("orderTitle",names[g.j]+" · "+(g.role===3?"联盟工程":"交战战法"));
  txt("orderState",g.broken?"击溃 · 无法下令":g.regroup?"暂时收拢":g.guardPoint?"守区 · 半径15":g.site?"驻地 · "+M.lanes[g.lane]:g.manual?g.enemy?"追击 · "+g.enemy.name:g.node?"争守 · "+g.node.name:"定点行军":"跟令 · "+M.lanes[g.lane]);
  for(const [i,b] of actions.entries()){
    b.hidden=!choices(g)[i];if(b.hidden)continue;b.textContent=choices(g)[i][0];b.className=g.mode===i?"on":"";
    b.disabled=!!(g.broken||g.regroup||!g.alive||g.site);b.title=choices(g)[i][1]+(g.role===3?" · "+M.works[i][2]+" 建材":"");
  }
  txt("detail",g.site?(g.site.done?choice(g)[1]:Math.floor(g.site.progress*100)+"% · 到场工程兵持续施工"):formation.detail(g)+(g.role===3?" · "+choice(g)[2]+" 建材":""));
  const blocked=!!(g.site||!g.alive||g.broken||g.regroup);
  $("auto").disabled=blocked||!g.manual;$("move").disabled=blocked;$("aim").disabled=blocked||g.role===3;
  $("workInfo").hidden=!g.site;
  if(g.site)engineers.controls(g);
  if($("move").disabled)ui.placement=null;
  $("move").className=ui.placement==="move"?"on":"";
  $("aim").className=ui.placement==="target"?"on":"";
  $("objectives").classList.toggle("targeting",ui.placement==="target");
  $("prompt").hidden=!ui.placement;
  $("game").dataset.input=ui.placement||"";
  if(ui.placement){
    const target=ui.placement==="target";
    txt("verb",names[g.j]+" · "+(target?"选择目标":$("moveName").textContent));
    txt("instruction",target?(M.AI.guard(g)?"点敌人或旗圈设防":"点红圈追击，点金色旗圈争守"):g.site?.kind===0?"点击救援范围内的地面，优先救援附近伤员":g.site?.kind===2?"选择新位置，车组将随车绕行":g.role===3?"在绿色范围内选择建设点":g.guardPoint?"点击地面设置护卫中心":"点击地面驻留，自动绕开山脊和湖泊");
  }
  $("flash").hidden=!!ui.placement&&performance.now()>=until;
  surface.style.cursor=ui.placement?"crosshair":"grab";
  if(performance.now()>=until)txt("flash",paused?"暂停中 · 可调整战术或单步观察":
    g.site&&g.mode===0?"医疗站 · 已派 "+team.dispatches+" 次　送回 "+team.evacuated+" 人　治愈 "+team.recovered+" 人":g.manual?"独立行动 · Z 交回 AI":"右键攻击 / 行军 · M 强制选地");
  if(s.winner!==null&&!$("finish").open)finish();
}
const hitBoxes=[];
function pickAt(e){
  const q=hitBoxes.find(b=>Math.abs(e.clientX-b.x)<b.w&&Math.abs(e.clientY-b.y)<13);
  if(q)return q.g;
  const p=view.world(e.clientX,e.clientY);let best=3,chosen=null;
  for(const u of mine().units)if(u.out&&u.hp&&M.dist(p,u)<best){chosen=u.g;best=M.dist(p,u);}
  return chosen;
}
surface.oncontextmenu=e=>e.preventDefault();
surface.onpointerleave=()=>{ui.pointer=null;changed=true;};
surface.onpointerdown=e=>{
  if(setup||!e.isPrimary)return;
  surface.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,rot:e.button===2,used:false,btn:e.button};
};
surface.onpointermove=e=>{
  if(setup||!e.isPrimary)return;
  ui.pointer=e.pointerType==="touch"?null:{clientX:e.clientX,clientY:e.clientY};
  ui.cursor=view.world(e.clientX,e.clientY);
  if(!drag){changed=true;return;}
  let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.used&&Math.hypot(dx,dy)<5)return;
  drag.used=true;drag.x=e.clientX;drag.y=e.clientY;watch.stop();following=false;
  if(drag.rot)view.rotate(-dx*.005,dy*.004);else view.pan(dx,dy);
  changed=true;
};
surface.onpointerup=e=>{
  if(setup||!drag||!e.isPrimary)return;
  const d=drag;drag=null;if(d.used||d.btn===1)return;
  if((d.rot||ui.placement==="target")&&ui.placement!=="move"&&group().role!==3){
    const unit=snapEnemy(e);
    if(unit)return issueTarget(unit.g,unit);
    if(ui.placement==="target"){
      const at=view.world(e.clientX,e.clientY);
      return issueTarget(commandUIState.pick(e)||pickEnemyRing(e)||s.flags.find(f=>M.dist(f,at)<10.6));
    }
  }
  if(d.rot||ui.placement){
    const p=view.world(e.clientX,e.clientY);
    if(M.terrain.at(p)){flash(M.terrain.at(p).name+"不可通行 · 请点另一侧可走地面");hud();return;}
    if(Math.abs(p.x)>99||Math.abs(p.z)>60){flash("请在战场范围内选择落点");return;}
    if(group().site)return engineers.point(group(),p);
    if(group().role===3&&M.front.invalid(s,group(),p)){flash(M.front.invalid(s,group(),p));return;}
    if(M.manual(s,group(),p)){flash(group().role===3?"已选址 · 人手到场且建材足够时开工":names[ui.selected]+" 已接令 · Z 恢复跟令");chime();}
    else flash(group().site?"已开工，工程队留在设施值守":"这支队伍暂时无法移动");
    ui.placement=null;hud();return;
  }
  const building=engineers.pick(e);if(building)return select(building.j);
  const u=watch.pick(e);
  if(u){
    if(!u.g.p.id)select(u.g.j);
    watch.inspect(u);
  }else{
    const g=pickAt(e);if(g)select(g.j);else watch.inspect(null);
  }
};
surface.onpointercancel=()=>drag=null;
surface.ondblclick=e=>{if(!setup){const u=watch.pick(e);if(u)watch.inspect(u,true);else{const g=pickAt(e);if(g)select(g.j,true);}}};
surface.onwheel=e=>{if(setup)return;e.preventDefault();view.magnify(e.deltaY>0?.84:1.19,e);watch.stop();following=false;changed=true;};
window.onkeydown=e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||document.querySelector("dialog[open]")||setup)return;
  const k=e.key.toLowerCase();if(k===" ")e.preventDefault();if(e.repeat)return;
  if("wasdqe".split("").includes(k))keys.add(k);
  if(k===" ")$("play").click();
  else if(["1","2","3"].includes(k))select(+k-1);
  else if(k==="r")$("regroup").click();
  else if(k==="n")$("lords").click();
  else if(k==="c")$("commandToggle").click();
  else if(k==="b")$("inspect").click();
  else if(k==="0")$("fit").click();
  else if(k==="z")$("auto").click();
  else if(k==="t")$("aim").click();
  else if(k==="m")$("move").click();
  else if(k==="escape"){commandUIState.panel(false);if(!ui.placement)watch.inspect(null);ui.placement=null;until=0;hud();}
};
window.onkeyup=e=>keys.delete(e.key.toLowerCase());
window.onblur=()=>{keys.clear();drag=null;};
function resize(){
  view.resize();marks.width=innerWidth;marks.height=innerHeight;changed=true;
}
window.addEventListener("resize",resize);
function label(p,text,col="#fff2ce",bg="#142632ed"){
  pen.font="bold 12px Microsoft YaHei,sans-serif";
  const r=pen.measureText(text).width/2+7;
  pen.fillStyle=bg;pen.strokeStyle=col;pen.lineWidth=1;
  pen.beginPath();pen.roundRect(p.x-r,p.y-11,2*r,22,4);pen.fill();pen.stroke();
  pen.textAlign="center";pen.textBaseline="middle";pen.fillStyle=col;pen.fillText(text,p.x,p.y);
  return r;
}
function line(a,b,color,dash=true){
  const x=view.screen(a,.22),y=view.screen(b,.22);
  pen.setLineDash(dash?[6,5]:[]);pen.strokeStyle=color;pen.lineWidth=2;pen.beginPath();pen.moveTo(x.x,x.y);pen.lineTo(y.x,y.y);pen.stroke();pen.setLineDash([]);
}
function mark(){
  pen.clearRect(0,0,marks.width,marks.height);hitBoxes.length=0;
  if(setup)return;
  const g=group();
  if(g.alive&&s.tick>=g.at&&view.zoom>1.35&&!watch.individual){
    pen.strokeStyle="#ffcf66";pen.lineWidth=1.6;
    for(const u of g.units)if(u.out&&u.hp){
      const a=view.screen({x:u.x+(u.px-u.x)*ui.blend,z:u.z+(u.pz-u.z)*ui.blend},u.role===1?2.65:1.96);
      pen.beginPath();pen.moveTo(a.x-3,a.y);pen.lineTo(a.x,a.y+2.5);pen.lineTo(a.x+3,a.y);pen.stroke();
    }
  }
  commandUIState.draw();formation.draw(g);
  for(const b of s.buildings)if(!b.side&&b.kind===0)for(const u of b.g.units)if(u.job){
    line(u,u.job.stage==="拖带"?b:u.job.v,"#13845b");
    const v=view.screen(u,2.2);pen.fillStyle="#106445";pen.fillRect(v.x-6,v.y-6,12,12);
    pen.fillStyle="#fff";pen.fillRect(v.x-4,v.y-1,8,2);pen.fillRect(v.x-1,v.y-4,2,8);
  }
  orderPreview(g);
  const busy=ui.placement==="target"?enemyRings().map(v=>({...ringCenter(v),w:22*view.zoom,h:11*view.zoom+14})):[];
  function badge(p,str,col,entity=null){
    if(p.x<0||p.x>innerWidth||p.y<60||p.y>innerHeight-90)return;
    const y=p.y;
    const offsets=[0,26,-26,52,-52,78,-78,104,-104];
    const slot=offsets.find(off=>y+off>55&&y+off<innerHeight-134&&!busy.some(b=>Math.abs(b.x-p.x)<b.w+str.length*6+10&&Math.abs(b.y-y-off)<(b.h||25)));
    if(slot===undefined)return;
    p.y=y+slot;
    if(slot&&(entity||ui.placement==="target"||str.startsWith("投石车")||str.startsWith("医疗站")||str.startsWith("防御塔"))){
      pen.beginPath();pen.moveTo(p.x,y);pen.lineTo(p.x,p.y);pen.strokeStyle=col;pen.lineWidth=1;pen.stroke();
    }
    const w=label(p,str,col);busy.push({...p,w});
    if(entity)hitBoxes.push({...p,w,g:entity});return w;
  }
  commandUIState.posts(badge);
  for(const v of mine().groups)if(v.alive&&s.tick>=v.at&&!watch.individual){
    const p=view.screen(anchor(v),3.2);p.y+=31;
    badge(p,(watch.showNames?"霜狼 ":"")+(v.j+1)+" "+M.roles[v.role]+"　"+v.alive,v===g?"#ffce70":"#9edfff",v);
  }
  engineers.draw(badge);
  const hover=pointedEnemy(g);
  watch.draw(busy,hover);
  previewAttack(g,hover);
  geography(mini,false);
  const locate=q=>({x:q.x*440/210+220,y:q.z*272/130+136});
  for(const f of s.nodes){
    const p=locate(f);mini.strokeStyle=["#66d2ff","#ff887d"][f.owner]||"#ffe6a1";
    mini.lineWidth=3;mini.beginPath();mini.arc(p.x,p.y,f.side===undefined?22:13,0,7);mini.stroke();
    if(f===M.front.directive(s,s.teams[0]).at){mini.strokeStyle="#ffdf82";mini.lineWidth=5;mini.beginPath();mini.arc(p.x,p.y,28,0,7);mini.stroke();}
  }
  for(const u of s.units)if(u.hp&&u.out){
    const p=locate(u);mini.fillStyle=u.g.p.id===0?"#ffdd6e":u.side?"#df483f":"#1555a7";mini.fillRect(p.x-2,p.y-2,5,5);
  }
  mini.beginPath();mini.strokeStyle="#fff2cc";mini.lineWidth=3;
  for(const [x,y] of [[0,0],[innerWidth,0],[innerWidth,innerHeight],[0,innerHeight]]){
    const p=locate(view.world(x,y));mini.lineTo(p.x,p.y);
  }
  mini.closePath();mini.stroke();
}
function frame(now){
  const ms=Math.min(300,Math.max(0,now-last));last=now;
  if(!setup){
    const dx=+keys.has("d")-keys.has("a"),dz=+keys.has("s")-keys.has("w"),rot=+keys.has("e")-keys.has("q");
    if(dx||dz){view.pan(-dx*ms*.53,-dz*ms*.53);watch.stop();following=false;changed=true;}
    if(rot){view.rotate(rot*ms*.00145);changed=true;}
    if(!paused){
      elapsed+=ms*speed;
      if(elapsed>=100){
        while(elapsed>=100){M.step(s);elapsed-=100;}
        hud();
      }
    }
    ui.blend=s.tick&&!paused?1-elapsed/100:0;
    watch.follow();if(following){
      view.focus(anchor(group()));
    }
    if(until&&until<now){until=0;hud();}
  }
  if(changed||(!paused&&!setup)||setup&&now-lastDraw>65){
    view.draw(s,ui,now);mark();lastDraw=now;changed=false;
  }
  requestAnimationFrame(frame);
}
resize();openDraft();requestAnimationFrame(frame);
