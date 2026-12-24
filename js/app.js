const $=s=>document.querySelector(s),money=n=>"$"+Math.round(n).toLocaleString();
let BASE=0;   // the home's value today; setHome() sets it
const PID={};P.forEach((p,j)=>PID[p.id]=j);
const vis=p=>!p.only;
const SIX=["insulation","garageDoor","steelDoor","refinishFloors","stoneVeneer","heatPumps"].reduce((t,i)=>t+P[PID[i]].a,0);
const per=p=>(p.a<0?"−":"")+"$"+Math.abs(p.a/p.c).toFixed(2);
const low=p=>p.a!=null&&p.a<p.c;
const tier=p=>p.c<5000?"lo":p.c<25000?"mid":"hi";
const esc=t=>String(t??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/"/g,"&quot;");

// ---------- the home on show, from /api/home ----------
let HM=null,TODAY=7.15,TODAY_AS="";
const pm=(a,r,y)=>a<=0||y<=0?0:r?a*r/1200/(1-Math.pow(1+r/1200,-y*12)):a/(y*12);
function calc(){const L=HM.L,cur=pm(L.bal,L.rate,L.yrs),nw=pm(L.bal,L.nrate,L.nterm),d=nw-cur,close=L.bal*.025,better=L.bal>0&&d<-1,
  cash=Math.max(0,BASE*.75*.975-L.bal),se=HM.sell,price=se.price==null?BASE:se.price,agent=price*se.pct/100,stamps=price*((se.taxPct??.456)/100),
  net=Math.round((price-agent-stamps-se.legal-L.bal)/1000)*1000,r=HM.rent,before=r.rent-r.empty-r.tax-r.ins-r.up-r.res,pay=r.pay==null?cur:r.pay,keep=Math.round(before-pay);
 return {cur,nw,d,close,better,cash,price,agent,stamps,net,before,pay,keep,be:better?close/-d/12:0}}
const pc=n=>(+n.toFixed(2))+"%",g$=n=>(n<0?"−":"")+money(Math.abs(n)),gs=()=>HM.guess&&!HM.L.ed?" · our guess":"";
const noLoan=()=>HM.L.bal<=0&&!HM.L.ed;
function goal(k){const L=HM.L,c=calc(),tdy=L.nrate===TODAY?"today's ":"";
 if(k==="loan"){if(noLoan())return {name:"Lower my mortgage",hint:"Tell us your loan and we'll check",ans:"Add your loan",tile:"Add your loan",note:"We don't know what you owe yet",cta:"Find lenders →"};
  const ans=c.better?`Save ${money(-c.d)} a month`:"Keep your loan";
  return {name:"Lower my mortgage",hint:c.better?`A new loan at ${pc(L.nrate)} would`:L.rate<=L.nrate?`Your ${pc(L.rate)} rate beats ${tdy}${pc(L.nrate)}`:"A new loan would cost more each month",ans,tile:c.better?`Save ${money(-c.d)} /mo`:ans,note:c.better?`With a new loan at ${pc(L.nrate)}`:L.rate<=L.nrate?`${pc(L.rate)} beats ${tdy}${pc(L.nrate)}`:"A new loan would cost more",cta:"Find lenders →"}}
 if(k==="sell")return {name:"Sell",hint:c.net<0?"You'd still owe about":"You'd walk away with about",ans:money(Math.abs(c.net)),tile:g$(c.net),note:HM.L.bal>0?"You'd walk away with about":"After fees, before any mortgage"};
 return {name:"Rent",hint:"It could rent for about",ans:money(HM.rent.rent)+" a month",tile:money(HM.rent.rent)+" /mo",note:"What it could rent for"}}
const GOAL=new Proxy({},{get:(_,k)=>goal(k)});
let picks=new Set(),page="start",cur=false,listOpen=false,tmr=0,saved=false;
const planKey=()=>"hl-plan-"+(HM?HM.id:"x");
function loadPlan(){picks=new Set();saved=false;try{const o=JSON.parse(localStorage.getItem(planKey())||"[]");if(Array.isArray(o)&&o.length){picks=new Set(o.map(i=>PID[i]).filter(j=>j>=0));saved=picks.size>0}}catch(e){}}
const loanKey=()=>"hl-loan-"+(HM?HM.id:"x");
function saveLoan(){try{if(HM.L.ed)localStorage.setItem(loanKey(),JSON.stringify({bal:HM.L.bal,rate:HM.L.rate,yrs:HM.L.yrs}))}catch(e){}}
function loadLoan(){try{const o=JSON.parse(localStorage.getItem(loanKey())||"null");if(o&&o.bal>0){HM.L.bal=o.bal;HM.L.rate=o.rate;HM.L.yrs=o.yrs;HM.L.ed=true;HM.guess=false}}catch(e){}}
function savePlan(){saved=true;try{localStorage.setItem(planKey(),JSON.stringify([...picks].map(j=>P[j].id)))}catch(e){}}
const sum=k=>P.reduce((s,p,j)=>s+(picks.has(j)?(p[k]||0):0),0),pl=n=>n>1?"s":"";
const planBar=()=>{const n=picks.size;if(dot>=0)return `<span class="two"><b>${esc(P[dot].n)}</b>${money(P[dot].c)}${P[dot].a==null?"":" · "+per(P[dot])+" back per $1"}</span><button class="btn sm" data-act="open" data-j="${dot}">Details →</button>`;return n?`<button class="pb-n" data-act="next" aria-label="See your plan"><b>${n} project${pl(n)}</b>${money(sum("c"))} in ›</button><button class="btn sm q" data-act="save"${saved?" disabled":""}>${saved?"Saved ✓":"Save for later"}</button><button class="btn sm" data-act="pro" data-k="contractors">Find contractors</button>`:`<span class="hint">Tap a project to add it to your plan</span>`};
const worth=()=>picks.size?"Your home would be worth about":"Your home is worth about";

const BIG=`<span class="wm" role="img" aria-label="HomeLowdown"><b>HOME</b><i>LOWDOWN<span class="mw" aria-hidden="true"><span class="mk"></span><span class="l2">LOWDOWN</span></span></i></span>`;
const LOGO=`<button class="lgo" data-act="replay" aria-label="HomeLowdown. Back to the first page"><span class="wm" data-look="step" aria-hidden="true"><b>HOME</b><i>LOWDOWN</i></span></button>`;

// ---------- the drawing of the home on the improvements page ----------
const INK="--paper:#f5f8ff;--ink:#1e4fb5;--A:#0fa89a;--B:#ffc93c";
let hz=0,dot=-1,side="out";
let fw="all",fb="",fs="val",asc=false,from=null;
function art(h){SE=season;IN=side==="in"&&!!INSIDE[h.num];const t=TOP[h.num]||4,body=pa("M6 214H354","gl")+h.fn()+(season==="winter"?FLAKES:"");
 return `<svg viewBox="0 ${t} 360 ${240-t}" role="img" aria-label="A drawing of the ${IN?"inside":"front"} of a ${h.name} house in ${season}"><g class="bg"><circle class="disc" cx="${h.sun[0]}" cy="${h.sun[1]}" r="${h.sun[2]}"/></g><g class="L1">${body}</g><g class="L2">${body}</g>`
 +`<g class="fg"><path class="dim" d="M${h.x1} 217V232M${h.x2} 217V232M${h.x1} 228H${h.x2}M${h.x1-3} 231l6 -6M${h.x2-3} 231l6 -6"/><text ${h.num===5?`x="347" text-anchor="end"`:`x="13"`} y="${t+16.5}">${IN?(ZIN[h.num]?"":"SECTION"):"FRONT ELEVATION"}</text></g></svg>`}
const dotsOf=h=>{const k=SPOT[h.num],z=side==="in"&&ZIN[h.num],
  a=k?k[side]:side==="out"?[["garageDoor",1],["steelDoor",2],["stoneVeneer",3]].map(([id,i])=>[id,...h.dots[i]]):[];
 return a.map(([id,x,y])=>[PID[id],z?z[1]+(x-z[1])*z[0]:x,z?z[2]+(y-z[2])*z[0]:y])};
const house=()=>{const h=H[hz],t=TOP[h.num]||4;return `<div class="c-house hz${side==="in"&&ZIN[h.num]?" in":""}" style="--ar:${f(360/(240-t))}">${art(h)}${dotsOf(h).map(([j,x,y],i)=>`<button class="hs${x>200?" l":""}${picks.has(j)?" on":""}" style="left:${f(x/3.6)}%;top:${f((y-t)/(240-t)*100)}%;--j:${i}" data-act="dot" data-j="${j}" aria-expanded="false" aria-label="${esc(P[j].n)}, costs ${money(P[j].c)}"><i></i><b>${P[j].a==null?money(P[j].c):per(P[j])+" per $1"}</b></button>`).join("")}</div>`};
const seg=()=>`<div class="seg${side==="in"?" in":""}">${[["out","Exterior Projects"],["in","Interior Projects"]].map(([k,t])=>`<button data-act="side" data-k="${k}" aria-pressed="${side===k}">${t}</button>`).join("")}</div>`;
const cost=p=>money(p.c)+(p.r?"*":"");
const val=p=>p.a==null?"—":low(p)?`<span class="lo">${per(p)}</span>*`:per(p);
const row=(j,rank)=>{const p=P[j],on=picks.has(j);return `<div class="e-l${on?" on":""}${!rank&&j===dot?" cur":""}">${rank?`<em>${rank}</em>`:""}<button class="nm" data-act="open" data-j="${j}"><span>${esc(rank?p.n:p.m)}</span></button><i class="ld"></i><small>${cost(p)}</small><b>${val(p)}</b><button class="e-k" data-act="tog" data-j="${j}" aria-pressed="${on}" aria-label="${on?"Remove":"Add"} ${esc(p.n)}">${on?"✓":"+"}</button></div>`};
const back=j=>P[j].a/P[j].c;
const MORE={out:"Roof, windows, siding, deck, solar…",in:"Bathroom, basement, attic, central air…"};
const more=()=>`<span><b>${P.filter(vis).length-shortOf().length} more projects</b><small>${MORE[side]}</small></span><i>Show more</i>`;
const shortOf=()=>SHORT[side];
const pageRows=()=>shortOf().map(i=>PID[i]).sort((x,y)=>back(y)-back(x)).map(j=>row(j)).join("");
const stTop=()=>`<div class="st-top"><button class="bk st-b" data-act="back" hidden>‹ Back</button><span>${esc(HM.addr)}</span><span class="st-r">${LOGO}<button class="st-x" data-act="close" aria-label="Close"></button></span></div>`;
const stL=(a,b)=>`<div class="e-l"><span>${a}</span><i class="ld"></i><b>${b}</b></div>`;
const stHero=(lead,big,first,lo)=>`<div class="st-hero${first?" first":""}"><span>${lead}</span><b><span class="hl${lo?" lo":""}">${big}</span></b></div>`;
const artOut=h=>{const k=side;side="out";const a=art(h);side=k;return a};

function view(){const n=picks.size,add=sum("a");
 if(page==="start")return `<div class="S"><button class="acct" data-act="account" aria-label="Your account">${ME?`<b>${esc(ME.user[0].toUpperCase())}</b>`:"Sign in"}</button><div class="big an">${BIG}</div><form class="s-adr" autocomplete="off"><input id="adr" type="text" enterkeyhint="go" placeholder="Enter your address" aria-label="Enter your address" autocomplete="off" autocorrect="off" autocapitalize="words" spellcheck="false"><button class="s-go" aria-label="Go">→</button><div class="s-sug" hidden></div></form><div class="s-low"><div class="s-opts mix">${DOES.map(([n],i)=>`<button class="s-o" data-act="opt" data-k="${i}"><b>${n}</b><span class="ex" aria-hidden="true"><span class="bar"></span><span class="t"></span><span class="rest"></span></span></button>`).join("")}</div></div><p class="vh" aria-live="polite"></p><p class="s-note">Free for any home in the US · estimates from public records, not an appraisal</p></div>`;
 if(page==="load")return `<div class="LD" data-act="${LOADING?"":"skip"}"><button class="bk" data-act="restart">‹ Back</button><div class="big">${BIG}</div><div class="bar${LOADING?" wait":""}"><i></i></div><div class="adr">${esc(LOADING||HM.addr)}</div>${LOADERR?`<div class="err">${esc(LOADERR)}</div>`:""}${LOADWALL?`<div class="wall"><b>You've had your free lowdown on this device.</b><p>Unlock this home for ${price(LOADWALL.price)} — the full report, plus 2 more lookups.</p>${LOADWALL.payments?`<button class="btn" data-act="buy">Unlock for ${price(LOADWALL.price)}</button>`:`<p class="fine">Checkout opens in a few days.</p>`}<button class="btn ghost" data-act="restart">Back to my home</button></div>`:""}</div>`;
 if(page==="list")return `<div class="pg"><div class="pg-top"><span class="tb-l"><button class="bk" data-act="home">‹ Back</button><span class="tb-a">${esc(HM.addr)}</span></span>${LOGO}</div><div class="a-hv"><span>${worth()}</span><b>${money(BASE+add)}</b></div><h1><span>Increase Value with Improvements:</span></h1><p class="sub"><span>Tap any you'd do.</span></p><div class="a-house lk" data-fam="w" style="${INK}">${house()}${seg()}<div class="e-h pl-h"><span>Cost</span><span>Back<br>per $1</span><i></i></div><div class="st-lines st-list plist">${pageRows()}</div><button class="rmore" data-act="all">${more()}</button></div><div class="barx">${planBar()}</div></div>`;
 return `<div class="A"><div class="a-top"><span class="tb-l"><button class="bk" data-act="restart" aria-label="Back to the address page">‹ Back</button><span class="tb-a">${esc(HM.addr)}</span></span>${LOGO}</div>
 <div class="a-val"><span>${worth()}</span><b>${money(BASE+add)}</b><i>${n?`+${money(add)} from your ${n} project${pl(n)}`:esc(HM.since)}</i>${n?"":`<span class="rg">Likely between ${money(HM.range[0])} and ${money(HM.range[1])}</span>`}</div>
 <p class="a-pick">Click one feature below:</p>
 <div class="a-grid">
  <button class="a-t" data-act="list"><span>Raise the value</span><b>+${money(n?add:SIX)}</b><i>${n?`From your ${n} project${pl(n)}`:"Six projects that pay here"}</i></button>
  ${["loan","sell","rent"].map(k=>`<button class="a-t" data-act="goal" data-k="${k}"><span>${GOAL[k].name}</span><b>${GOAL[k].tile}</b><i>${GOAL[k].note}</i></button>`).join("")}
 </div>
 <div class="a-two"><button class="a-rep" data-act="pros"><span>Find local professionals</span><span aria-hidden="true">›</span></button><button class="a-rep" data-act="report"><span>Full report</span><span aria-hidden="true">›</span></button></div></div>`}

// ---------- the dots on the paper ----------
const ph=$("#ph"),sky=$("#dots"),DOT=["#ff6b6b","#f2994a","#f2c94c","#6fcf97","#56ccf2","#5b8def","#bb6bd9"],CELL=32,calm=matchMedia("(prefers-reduced-motion: reduce)").matches,live=new Set(),rand=(a,b)=>a+Math.random()*(b-a);
let ox=0,oy=0;
const BARE="#v,.S,.A,.a-top,.a-val,.a-pick,.pg,.pg-top,.a-hv,.pg h1,.pg .sub,.LD,.s-low,.s-opts";
function bare(x,y){const r=ph.getBoundingClientRect();
 return [[0,0],[4,0],[-4,0],[0,4],[0,-4]].every(([a,b])=>{const e=document.elementFromPoint(r.left+x+a,r.top+y+b);return e&&e.matches(BARE)})}
const drop=d=>{d.remove();live.delete(d)};
function spawn(){const W=ph.clientWidth,Hh=ph.clientHeight,nx=Math.floor((W-10-ox)/CELL)+1,ny=Math.floor((Hh-10-oy)/CELL)+1;
 for(let t=0;t<60;t++){const x=ox+.5+CELL*(Math.random()*nx|0),y=oy+.5+CELL*(Math.random()*ny|0);
  if(x<8||y<8||[...live].some(d=>Math.hypot(d._x-x,d._y-y)<96)||!bare(x,y))continue;
  const d=document.createElement("span"),life=rand(5000,11000);
  d._x=x;d._y=y;d.style.cssText=`left:${x-2.5}px;top:${y-2.5}px;background:${DOT[Math.random()*DOT.length|0]}`;
  sky.append(d);live.add(d);
  d.animate([calm?{transform:"scale(1)",opacity:0,easing:"ease-out"}:{transform:"scale(0)",opacity:.9,easing:"cubic-bezier(.34,1.56,.64,1)"},
   {transform:"scale(1)",opacity:.9,offset:700/life},{transform:"scale(1)",opacity:.9,offset:1-1600/life,easing:"ease-in-out"},{transform:"scale(1)",opacity:0}],{duration:life,fill:"forwards"}).onfinish=()=>drop(d);
  return true}
 return false}
const want=()=>Math.max(8,Math.round(15*ph.clientWidth*ph.clientHeight/(512*512)));
function fill(){if(cur||document.hidden)return;for(let n=want()-live.size;n>0;n--)if(!spawn())break}
function sweep(){if(cur)return;live.forEach(d=>{if(!bare(d._x,d._y))drop(d)});fill()}
function align(){const t=$(".a-t"),nx=Math.floor(ph.clientWidth/2)%CELL,ny=t?Math.round(t.offsetTop+t.offsetHeight+4.5)%CELL:oy;
 if(nx===ox&&ny===oy)return;ox=nx;oy=ny;ph.style.setProperty("--ox",ox+"px");ph.style.setProperty("--oy",oy+"px");live.forEach(drop)}
setInterval(fill,900);
addEventListener("resize",()=>{align();sweep()});

function render(move){dot=-1;$("#v").classList.toggle("still",!move);$("#v").innerHTML=view();centerMark();if(page==="home")align()}
function paintList(){
 document.querySelectorAll("#v .hs").forEach(b=>{const j=+b.dataset.j;b.classList.toggle("open",j===dot);b.classList.toggle("on",picks.has(j));b.setAttribute("aria-expanded",j===dot)});
 $("#v .plist").innerHTML=pageRows();$("#v .a-house .rmore").innerHTML=more();
 $("#v .a-hv").innerHTML=`<span>${worth()}</span><b>${money(BASE+sum("a"))}</b>`;
 $("#v .barx").innerHTML=planBar()}
let telling=0,dest=null;
function centerMark(){const i=$("#v .big .wm>i");if(!i)return;const fs=parseFloat(getComputedStyle(i).fontSize),p=document.createElement("span");p.style.cssText="display:inline-block;width:0;height:0;vertical-align:baseline";i.prepend(p);
 const base=(p.getBoundingClientRect().top-i.getBoundingClientRect().top)/fs;p.remove();
 const c=document.createElement("canvas").getContext("2d");c.font=`800 200px "Plus Jakarta Sans"`;const cap=c.measureText("H").actualBoundingBoxAscent/200;
 if(!(base>.5&&base<1.2&&cap>.5&&cap<.9)||!document.fonts.check(`800 40px "Plus Jakarta Sans"`))return;
 ph.style.setProperty("--mb",base.toFixed(4)+"em");ph.style.setProperty("--mc",(base-cap/2).toFixed(4)+"em");ph.style.setProperty("--mh",cap.toFixed(4)+"em")}
// the examples under the five options: each slides up and away, the next slides in, the bar stays lit under every row
async function tell(quick){const me=++telling,ok=()=>me===telling&&page==="start";
 const w=ms=>new Promise((res,rej)=>setTimeout(()=>ok()?res():rej(),ms)),box=$("#v .s-opts");if(!box)return;
 const R=[...box.querySelectorAll(".s-o")].map((el,i)=>({el,t:el.querySelector(".t"),rest:el.querySelector(".rest"),list:DOES[i][1],n:-1}));
 const next=r=>r.list[++r.n%r.list.length],set=(r,t)=>{r.t.textContent=t;r.rest.textContent=""},cls=(rs,c)=>rs.forEach(r=>r.el.className="s-o"+(c?" "+c:""));
 const say=()=>{const v=$("#v .vh");if(v)v.textContent=R.map((r,i)=>DOES[i][0]+": "+r.list[Math.max(0,r.n)%r.list.length]).join(". ")};
 const show=async()=>{cls(R,"hid rst");R.forEach(r=>set(r,next(r)));box.offsetWidth;cls(R,"");say();await w(500)};
 try{await w(quick?250:1300);await show();await w(150);box.classList.add("lit");await w(700);
  for(;;){await w(2600);for(const r of R){cls([r],"up");await w(300);set(r,next(r));cls([r],"dn rst");box.offsetWidth;cls([r],"");await w(260)}say()}
 }catch(e){}}
function arrive(){const k=dest;dest=null;if(k==="list")return go("list");go("home");if(k)setTimeout(()=>{if(page==="home"&&!cur)(k==="pros"?openPros():openGoal(k))},380)}
let LOADING="",LOADERR="",LOADWALL=null,WANT="",WANTLABEL="";
const price=c=>"$"+((c||499)/100).toFixed(2);
function go(p){clearTimeout(tmr);page=p;render(true);setTimeout(sweep,330);if(p==="load"&&!LOADING)tmr=setTimeout(()=>{if(page==="load")arrive()},1900);if(p==="start"){tell();history.replaceState(null,"",location.pathname)}}

// ---------- the slips ----------
let hist=[];
const OPEN={account:()=>openAccount(),part:i=>openPart(i),pros:()=>openPros(),list:()=>openList(),project:j=>openProject(j),goal:k=>openGoal(k),plan:()=>openPlan(),soon:k=>openSoon(k),report:()=>openReport()};
function goBack(){hist.pop();const h=hist[hist.length-1];if(!h){hist=[];return closeSheet()}OPEN[h.t](h.a);$("#sheet").scrollTop=h.y||0}
function showSheet(html,me){const sh=$("#sheet"),top=hist[hist.length-1];if(!cur)hist=[];if(!(top&&cur&&top.t===me.t&&top.a===me.a)){if(top&&cur)top.y=sh.scrollTop;hist.push(me)}
 cur=true;sh.innerHTML=html;const bk=sh.querySelector(".st-b");if(bk&&hist.length>1){bk.hidden=false;bk.nextElementSibling.hidden=true}sh.inert=false;sh.scrollTop=0;sh.classList.add("on");$("#scrim").classList.add("on");sh.focus({preventScroll:true})}
function closeSheet(){if(!cur)return;hist=[];cur=false;listOpen=false;if(page==="home")render();const sh=$("#sheet");sh.classList.remove("on");sh.inert=true;$("#scrim").classList.remove("on")}
function openProject(j){const p=P[j],on=picks.has(j),lo=low(p),none=p.a==null;listOpen=false;
 const why=none?"We found no reliable number for what this adds when you sell, so we show the cost only.":lo?"* "+(p.x||`On average this adds less when you sell than it costs to do. You get back about ${Math.round(p.a/p.c*100)}% of what you spend.`)+` <b>Don't let us stop you if you really want to do this.</b>`:"";
 showSheet(`${stTop()}<h2 class="st-h" id="sh-t">${esc(p.n)}</h2><p class="st-w">${esc(p.w)}</p><div class="st-lines">${stL("What it costs",cost(p))}${stL("What it adds to your home's value",none?"No number yet":(p.a<0?"−":"+")+money(Math.abs(p.a))+(lo?"*":""))}</div>${none?"":lo?stHero("It costs more than it adds by about",money(p.c-p.a),false,true):stHero("You come out ahead by about",money(p.a-p.c))}${why?`<p class="st-n">${why}</p>`:""}${p.r?`<p class="st-n">* ${esc(p.r)}${p.ru?` <a href="${esc(p.ru)}" target="_blank" rel="noopener">${new URL(p.ru).hostname.replace(/^www\./,"")} →</a>`:""}</p>`:""}<button class="btn${on?" q":""}" data-act="add" data-j="${j}">${on?"Remove from my plan":"Add to my plan"}</button><div class="st-more"><p>${none?"":`<b>${p.sure}% sure.</b> `}${esc(p.why)}</p>${p.lo?`<p>Typical range: ${money(p.lo)} to ${money(p.hi)}.</p>`:""}${p.src.length?`<p>Sources: ${p.src.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join("; ")}.</p>`:""}</div><p class="fine">Costs and value added are published averages for your area, not quotes.${HM.multi?" They are for a typical single house; a multi-family often costs more.":""}</p>`,{t:"project",a:j})}
const n$=v=>Math.round(v).toLocaleString(),heroOf=k=>{const g=goal(k);return stHero(g.hint,g.ans,true)};
function loanOut(){const c=calc(),u=c.cash<1e5?100:1000;if(noLoan())return stL("Cash you could borrow against the home","Up to "+money(Math.round(c.cash/u)*u));return `${stL("Your payment now",money(c.cur)+" /mo")}${stL("Payment on the new loan · "+(c.d<0?"−":"+")+money(Math.abs(c.d)),money(c.nw)+" /mo")}${stL("Closing costs · about 2.5%",g$(-c.close))}${c.better?stL("The new loan pays for itself in",c.be<1?Math.max(1,Math.round(c.be*12))+" months":(+c.be.toFixed(1))+" years"):""}${stL("Cash you could take out","Up to "+money(Math.round(c.cash/u)*u))}`}
function sellOut(){const c=calc();return `${stL("Agent fees",g$(-c.agent))}${stL("State tax on the sale",g$(-c.stamps))}${stL("Attorney and paperwork",g$(-HM.sell.legal))}${stL("Pay off your mortgage",g$(-HM.L.bal))}`}
const rentOut=()=>stL("Left after costs",g$(Math.round(calc().before))+" /mo"),rentOut2=()=>stL("Left after your mortgage",g$(calc().keep)+" /mo");
const inBox=(f,v,pre,suf)=>`<span class="inp">${pre||""}<input data-f="${f}" inputmode="decimal" autocomplete="off" value="${v}" aria-label="${f}">${suf||""}</span>`;
const stIn=(t,b)=>`<label class="fld"><span>${t}</span>${b}</label>`;
const KEY=`<p class="st-k">Our estimates · tap a number to change it</p>`;
function openGoal(k){const L=HM.L,c=calc(),me={t:"goal",a:k},top=`${stTop()}<h2 class="st-h" id="sh-t">${goal(k).name}</h2>`;listOpen=false;
 if(k==="sell")return showSheet(`${top}<div id="se-hero">${heroOf(k)}</div>${KEY}
 <div class="flds">${stIn("Sale price",inBox("s.price",n$(c.price),"$"))}${stIn("What you owe"+gs(),inBox("bal",n$(L.bal),"$"))}</div><div class="flds">${stIn("Agent fees",inBox("s.pct",HM.sell.pct,"","%"))}${stIn("Attorney and paperwork",inBox("s.legal",n$(HM.sell.legal),"$"))}</div>
 <div class="st-lines" id="se-out">${sellOut()}</div><button class="btn" data-act="pro" data-k="agents">Find agents →</button><p class="fine">The sale price is our estimate of what your home is worth. Fees are typical for ${esc(HM.stateName||"your state")}, not quotes.${gs()?" What you owe is our guess from the sale record: 20% down.":""}</p>`,me);
 if(k==="rent"){const r=HM.rent;return showSheet(`${top}<div id="re-hero">${heroOf(k)}</div>${KEY}
 <div class="flds">${stIn(esc(r.label),inBox("r.rent",n$(r.rent),"$"))}${stIn("Empty weeks",inBox("r.empty",n$(r.empty),"$"))}${stIn("Property tax",inBox("r.tax",n$(r.tax),"$"))}</div><div class="flds">${stIn("Insurance",inBox("r.ins",n$(r.ins),"$"))}${stIn("Upkeep and repairs",inBox("r.up",n$(r.up),"$"))}${stIn("Saving for big repairs",inBox("r.res",n$(r.res),"$"))}</div>
 <div class="st-lines one" id="re-out">${rentOut()}</div>
 <p class="st-k">Add your mortgage</p><div class="flds"><label class="fld row"><span>Your payment each month${r.pay==null&&gs()?" · our guess":""}</span>${inBox("r.pay",n$(c.pay),"$")}</label></div><div class="st-lines one" id="re-out2">${rentOut2()}</div>
 <button class="btn" data-act="pro" data-k="property managers">Find a property manager →</button><p class="fine">${esc(r.fine)} Every number is for one month. The costs are typical, not your bills.</p>`,me)}
 const cus=L.cus||![30,20,15].includes(L.nterm);
 showSheet(`${top}<div id="lo-hero">${heroOf(k)}</div>
 <p class="st-k">Your loan now${noLoan()?" · type what you owe":gs()?" · our guess, change anything":" · tap a number to change it"}</p><div class="flds">${stIn("What you owe",inBox("bal",n$(L.bal),"$"))}${stIn("Your rate",inBox("rate",L.rate,"","%"))}${stIn("Years left",inBox("yrs",+L.yrs.toFixed(1)))}</div>
 <p class="st-k">A new loan</p><div class="flds">${stIn(`Rate${L.nrate===TODAY?" · today's":""}`,inBox("nrate",L.nrate,"","%"))}<div class="fld"><span>Years</span><span class="yrs">${[30,20,15].map(y=>`<button data-act="nterm" data-k="${y}" aria-pressed="${!cus&&L.nterm===y}">${y}</button>`).join("")}${cus?`<span class="inp"><input data-f="nterm" inputmode="decimal" autocomplete="off" value="${L.nterm}" aria-label="Years, your own number"></span>`:`<button data-act="nterm" data-k="0">Other</button>`}</span></div></div>
 <div class="st-lines" id="lo-out">${loanOut()}</div><button class="btn" data-act="pro" data-k="lenders">Find lenders →</button><p class="fine">Today's average rate is from Freddie Mac, ${esc(TODAY_AS)}.${HM.guess?" Until you change them, your rate and what you owe are our guess from the sale record: 20% down at that year's average rate.":""} Estimates, not offers.</p>`,me)}
document.addEventListener("input",e=>{const f=e.target.dataset.f;if(!f||!HM)return;const v=parseFloat(e.target.value.replace(/[^0-9.]/g,""));if(!(v>=0))return;
 const L=HM.L,[o,key]=f.includes(".")?f.split("."):["L",f];
 if(o==="L"){L[f]=f==="bal"?Math.min(v,2e7):f==="yrs"?Math.min(Math.max(v,.5),40):f==="nterm"?Math.min(Math.max(v,1),40):Math.min(v,25);if(f==='bal'||f==='rate'||f==='yrs'){L.ed=true;if(f==="bal"&&v>0&&!L.yrs)L.yrs=30;saveLoan()}}
 else if(o==="s")HM.sell[key]=key==="pct"?Math.min(v,100):v;else HM.rent[key]=v;
 const put=(id,h)=>{const el=$(id);if(el)el.innerHTML=h()};
 put("#lo-hero",()=>heroOf("loan"));put("#lo-out",loanOut);put("#se-hero",()=>heroOf("sell"));put("#se-out",sellOut);put("#re-hero",()=>heroOf("rent"));put("#re-out",rentOut);put("#re-out2",rentOut2)});
const ARR=`<svg viewBox="0 0 8 12" aria-hidden="true"><path class="u" d="M4 0 8 5H0z"/><path class="d" d="M4 12 0 7h8z"/></svg>`;
function openList(keep){const sh=$("#sheet"),y=keep?sh.scrollTop:0,chip=(act,k,t,sub,now)=>`<button data-act="${act}" data-k="${k}" aria-pressed="${now}">${t}${sub?`<small>${sub}</small>`:""}</button>`;
 const head=(k,t,say)=>`<button data-act="fs" data-k="${k}" aria-pressed="${fs===k}"${fs===k?` data-dir="${asc?"up":"down"}"`:""} aria-label="${say}: ${fs===k?(asc?"low to high now, tap for high to low":"high to low now, tap for low to high"):"tap to put the list in this order"}"><span>${t}</span>${ARR}</button>`;
 const L=P.map((p,j)=>j).filter(j=>vis(P[j])&&(fw==="all"||P[j].s===fw)&&(!fb||tier(P[j])===fb)),A=L.filter(j=>P[j].a!=null),B=L.filter(j=>P[j].a==null),byCost=fs==="cost",d=asc?1:-1;from=null;
 const body=byCost?[...L].sort((x,y)=>(P[x].c-P[y].c)*d||x-y).map((j,i)=>row(j,i+1)).join(""):[...A].sort((x,y)=>(back(x)-back(y))*d||x-y).map((j,i)=>row(j,i+1)).join("")+(B.length?`<p class="grp">No reliable resale number yet</p>${B.map(j=>row(j,"·")).join("")}`:"");
 showSheet(`${stTop()}<h2 class="st-h" id="sh-t">Increase Value with Improvements:</h2><div class="chips">${[["all","All"],["in","Interiors"],["out","Exteriors"]].map(([k,t])=>chip("fw",k,t,"",fw===k)).join("")}</div><div class="chips">${[["lo","Low","under $5k"],["mid","Mid","$5k to $25k"],["hi","High","$25k and up"]].map(([k,t,u])=>chip("fb",k,t,u,fb===k)).join("")}</div><div class="e-h srt">${head("cost","Cost","Cost")}${head("val","Back<br>per $1","Back per $1")}<i></i></div><div class="st-lines st-list full">${body}${L.length?"":`<p class="grp">Nothing here in that budget.</p>`}</div><p class="st-n">* on a cost: a rebate can lower it, or already has. <span class="lo">Highlighted</span>*: it adds less than it costs.${byCost&&B.length?" —: no reliable resale number yet.":""} Tap a project to see why.</p><p class="fine">Typical figures from published national and regional averages, not quotes. Back per $1 is what a project adds when you sell, for each dollar it costs.${HM.multi?" The averages are for a typical single house; a multi-family often costs more.":""}</p><div class="stick">${picks.size?two():`<button class="btn" data-act="close">Done</button>`}</div>`,{t:"list"});listOpen=true;sh.scrollTop=y}
function openPros(){listOpen=false;showSheet(`${stTop()}<h2 class="st-h" id="sh-t">Find local professionals</h2><p class="st-w">Near ${esc(HM.addr)}, ${esc(HM.city)}. Tap the kind you need.</p><input class="pq" id="pq" type="text" placeholder="Search, like plumber" aria-label="Search the kinds of professional" autocomplete="off" autocorrect="off" spellcheck="false"><div class="pros">${PROS.map(n=>`<button data-act="pro" data-k="${esc(n.toLowerCase())}s">${n}</button>`).join("")}<button data-act="pro" data-k="pros" class="else">Something else</button></div>`,{t:"pros"})}
document.addEventListener("input",e=>{if(e.target.id!=="pq")return;const q=e.target.value.trim().toLowerCase();document.querySelectorAll("#sheet .pros button").forEach(b=>{b.hidden=!!q&&!b.classList.contains("else")&&!(" "+b.textContent.toLowerCase()).includes(" "+q)})});
const two=()=>`<div class="st-two"><button class="btn q" data-act="save"${saved?" disabled":""}>${saved?"Saved ✓":"Save for later"}</button><button class="btn" data-act="pro" data-k="contractors">Find contractors →</button></div>`;
function openPlan(){const n=picks.size,c=sum("c"),a=sum("a"),lo=a<c;listOpen=false;from=null;
 showSheet(`${stTop()}<h2 class="st-h" id="sh-t">Your plan · ${n} project${pl(n)}</h2><div class="e-h"><span>Cost</span><span>Back<br>per $1</span></div><div class="st-lines st-list">${[...picks].sort((x,y)=>x-y).map(j=>`<div class="e-l"><span>${esc(P[j].n)}</span><i class="ld"></i><small>${cost(P[j])}</small><b>${val(P[j])}</b></div>`).join("")}</div>${lo?stHero("It costs more than it adds by about",money(c-a),false,true):stHero("You come out ahead by about",money(a-c))}<p class="st-n">${money(c)} in, about ${a<0?"−":""}${money(Math.abs(a))} added. Your home would be worth about ${money(BASE+a)}.${lo?` <b>Don't let us stop you if you really want to do this.</b>`:""}${[...picks].some(j=>P[j].a==null)?" Not counted in the value: "+[...picks].filter(j=>P[j].a==null).map(j=>esc(P[j].m||P[j].n)).join(", ")+". We have no reliable number for it.":""}</p>${two()}<button class="lnk" data-act="pro" data-k="lenders">Need a loan for this? Find lenders →</button><p class="fine">Estimates from published averages, not quotes.</p>`,{t:"plan"})}
// the facts the state has on file for the home, and what the full report will add
let COMPS=null,COMPS_FOR="",RISK=null,RISK_FOR="",RENTV=null,RENTV_FOR="";
const L_=()=>(HM.L.ed||HM.L.bal>0)?HM.L:null;
const sec=(id,title,html)=>`<h3 class="rp-h">${title}</h3><div id="${id}">${html}</div>`;
function openReport(){const F=HM.facts,d=F.lastSale?new Date(F.lastSale.date+"T12:00:00"):null;listOpen=false;
 const fact=(k,v)=>v?`<div><span>${k}</span><b>${v}</b></div>`:"";
 const paid=!!(HM.access&&HM.access.paid);
 if(COMPS_FOR!==HM.id){COMPS=null}if(RISK_FOR!==HM.id){RISK=null}if(RENTV_FOR!==HM.id){RENTV=null}
 showSheet(`${stTop()}<h2 class="st-h" id="sh-t">The lowdown on ${esc(HM.addr)}</h2><p class="st-w">${paid?"Your full report. Tap any number to change it; open “How we got this” under each part.":"What the public record says about your home."}</p>
 <div class="facts">${fact("Worth about",money(BASE))}${F.assessed?fact("Assessed · "+(HM.state==="MA"?"FY":"")+F.fy,money(F.assessed)):""}${fact("Built",F.year||HM.rec.year)}${fact("Living area",F.sqft?F.sqft.toLocaleString()+" sq ft":"")}${fact("Lot",F.lot?(F.lot<5?F.lot.toFixed(2)+" acres":F.lot.toLocaleString()+" sq ft"):"")}${fact("Style",HM.rec.style?esc(HM.rec.style.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())):"")}${fact("Type",esc(HM.rec.type))}${fact("Units",HM.rec.units>1?HM.rec.units:"")}${fact("Beds · baths",HM.rec.beds?HM.rec.beds+" · "+HM.rec.baths:"")}${fact("Rooms",F.rooms||"")}${fact("Property tax",money(F.taxYear)+" /yr")}${fact("Last sale",d?money(F.lastSale.price)+" · "+d.toLocaleDateString("en-US",{month:"short",year:"numeric"}):"")}${fact("Zoning",esc(F.zoning))}</div>
 ${HM.grade==="area"?`<div class="soon"><b>A neighborhood estimate for now.</b> We don't have the record for this exact home yet, so this is what homes around it are worth.</div>`:""}
 <p class="st-n">Value is our estimate from ${esc(HM.basis)}; likely between ${money(HM.range[0])} and ${money(HM.range[1])}. Not an appraisal.</p>
 ${paid?sec("rp-verdict","What the numbers lean toward",RPT.verdict(HM,L_(),COMPS&&COMPS.comps,RISK&&RISK.market))+sec("rp-cycle","Your market right now",RPT.cycle(RISK&&RISK.market)):""}
 <h3 class="rp-h">Nearby sales</h3><div id="rp-comps" class="rp-comps"><p class="grp">Looking up sales near you…</p></div>
 ${paid?paidSections():""}
 ${reportOffer()}${paid?`<button class="btn" data-act="print">Print or save as PDF</button>`:""}<button class="btn ghost" data-act="close">Back to my home</button><p class="fine">Source: ${esc(HM.source)}.</p>`,{t:"report"});
 loadComps(paid);if(paid){loadRisk();loadRent()}}
function paidSections(){const L=L_();
 return sec("rp-offer","Should you take this offer?",RPT.offer(HM,COMPS&&COMPS.comps))+sec("rp-price","If you listed it",RPT.priceIt(HM,COMPS&&COMPS.comps))+sec("rp-month","Best time to list",RPT.bestMonth(HM))
 +`<h3 class="rp-h">Your projects and your tax bill</h3>${taxTable()}`+sec("rp-opt","Best use of a budget",RPT.optimizerHtml(P,new Set([...picks].map(j=>P[j].id))))
 +sec("rp-refi","Refi watch",RPT.refi(HM,L).html)+sec("rp-heloc","What you could borrow against it",RPT.heloc(HM,HM.L).html)+sec("rp-payoff","Paying it off sooner",RPT.payoff(L))
 +sec("rp-rent","As a rental",RPT.rentDeep(HM,L,RENTV))+sec("rp-parts","Big tickets coming",RPT.bigTickets(HM,P))+sec("rp-season","This season's to-do list",RPT.seasonal(HM))
 +sec("rp-ins","Insurance",RPT.insurance(HM))+sec("rp-flood","Flood zone",RPT.flood(RISK&&RISK.flood))+sec("rp-taxf","Next year's tax bill",RPT.taxForecast(HM))
 +`<h3 class="rp-h">Share</h3><p class="rp-v">Send this home to a spouse, parent or agent — they get the free lowdown; the full report stays yours.</p><button class="btn ghost" data-act="share">Copy the link</button>`}
const re=(id,html)=>{const el=$("#"+id);if(el)el.innerHTML=html};
function refreshDerived(){const L=L_(),C=COMPS&&COMPS.comps,M=RISK&&RISK.market;re("rp-verdict",RPT.verdict(HM,L,C,M));re("rp-cycle",RPT.cycle(M));re("rp-offer",RPT.offer(HM,C));re("rp-price",RPT.priceIt(HM,C));re("rp-rent",RPT.rentDeep(HM,L,RENTV));re("rp-flood",RPT.flood(RISK&&RISK.flood))}
async function loadRisk(){try{const r=await fetch(`/api/risk?id=${encodeURIComponent(HM.id)}&state=${encodeURIComponent(HM.state||"")}`);RISK=await r.json();RISK_FOR=HM.id;refreshDerived()}catch(e){RISK={flood:{error:1}};refreshDerived()}}
async function loadRent(){try{const r=await fetch(`/api/rent?id=${encodeURIComponent(HM.id)}&address=${encodeURIComponent(HM.full||"")}`);RENTV=await r.json();RENTV_FOR=HM.id;if(RENTV&&RENTV.rent){HM.rent.rent=Math.round(RENTV.rent/100)*100;HM.rent.empty=Math.round(HM.rent.rent*.06)}refreshDerived()}catch(e){}}
// the recent sales around this home: the full list once paid, a glimpse before
async function loadComps(paid){const box=()=>$("#rp-comps");if(!box())return;
 try{if(COMPS_FOR!==HM.id||!COMPS||(paid&&COMPS.locked)){const r=await fetch(`/api/comps?id=${encodeURIComponent(HM.id)}&use=${encodeURIComponent(HM.rec.use||"")}`);COMPS=await r.json();COMPS_FOR=HM.id}
  const C=COMPS,b=box();if(!b)return;
  if(C.error){b.innerHTML=`<p class="grp">${esc(C.error)}</p>`;return}
  if(C.locked){b.innerHTML=C.count?`<div class="rp-lock"><b>${C.count} recent sale${C.count===1?"":"s"} within a mile.</b> The nearest went for about ${money(C.nearest.price)}${C.nearest.dist!=null?` · ${C.nearest.dist} mi away`:""}. The full report lists every one with size, price per square foot and date.</div>`:`<p class="grp">No recent sales close by yet — the full report keeps checking.</p>`;return}
  if(!C.comps||!C.comps.length){b.innerHTML=`<p class="grp">No recent sales of similar homes close by.</p>`;if(paid)refreshDerived();return}
  const my=HM.facts.sqft?Math.round(BASE/HM.facts.sqft):0;
  const med=a=>{const v=a.filter(Boolean).sort((x,y)=>x-y);return v.length?v[Math.floor(v.length/2)]:0},mp=med(C.comps.map(c=>c.ppsf));
  const rk=RPT.rank(HM,C.comps);
  b.innerHTML=`<div class="rp-sum">${my?`<div><span>Your home</span><b>${money(my)}/sq ft</b></div>`:""}${mp?`<div><span>Nearby median</span><b>${money(mp)}/sq ft</b></div>`:""}${rk?`<div><span>Neighbor rank</span><b>Top ${rk.top}%</b></div>`:my&&mp?`<div><span>Difference</span><b>${my>=mp?"+":"−"}${Math.round(Math.abs(my-mp)/mp*100)}%</b></div>`:""}</div>${rk?`<p class="rp-v">${rk.line}</p>`:""}
  <div class="rp-list">${C.comps.map(c=>`<div class="rp-c"><div class="rp-a"><b>${esc(c.addr)}</b><small>${esc(c.city)}${c.dist!=null?` · ${c.dist} mi`:""}${c.date?` · ${new Date(c.date+"T12:00:00").toLocaleDateString("en-US",{month:"short",year:"numeric"})}`:""}</small></div><div class="rp-p"><b>${money(c.price)}</b><small>${c.sqft?c.sqft.toLocaleString()+" sq ft · "+money(c.ppsf)+"/sq ft":""}${c.beds?` · ${c.beds} bd ${c.baths} ba`:""}${c.year?` · ${c.year}`:""}</small></div></div>`).join("")}</div>
  <p class="fine">${C.kind==="listings"?"Recent sale listings of similar homes, as last seen on the market; the sold price can differ.":"The last recorded sale on each nearby parcel, from the assessor's file."} ${esc(C.source)}.</p>${rk?rk.how:""}`;
  if(paid)refreshDerived()}
 catch(e){const b=box();if(b)b.innerHTML=`<p class="grp">Nearby sales did not load. Try again in a moment.</p>`}}
// one big-ticket part, opened from the report
function openPart(i){const c=RPT.partCard(i,P),j=c.pid?PID[c.pid]:-1;listOpen=false;
 showSheet(`${stTop()}<h2 class="st-h" id="sh-t">${esc(c.title)}</h2>${c.html}${j>=0?`<button class="btn" data-act="open" data-j="${j}">See the project and its sources →</button>`:""}<button class="btn ghost" data-act="back">Back to the report</button>`,{t:"part",a:i})}
// what each project does to the yearly tax bill, at this home's effective rate
function taxTable(){const F=HM.facts,rate=F.taxRate!=null?F.taxRate/1000:(F.taxYear&&F.assessed?F.taxYear/F.assessed:F.taxYear&&BASE?F.taxYear/BASE:0.011);
 const list=(picks.size?[...picks].map(j=>P[j]):P.filter(p=>vis(p)&&p.a>0).slice(0,8)).filter(Boolean);
 if(!list.length)return `<p class="grp">Pick projects under “Raise the value” and they show up here.</p>`;
 return `<div class="rp-tax"><div class="rp-th"><span>Project</span><span>Adds</span><span>Tax / yr</span></div>${list.map(p=>`<div class="rp-tr"><span>${esc(p.m)}</span><span>${p.a>0?"+"+money(p.a):"—"}</span><span>${p.a>0?"+"+money(p.a*rate):"—"}</span></div>`).join("")}</div><p class="fine">Tax per year is the value a project adds × your effective rate (${pc(rate*100)} of value). Assessors don't re-value every project the same year; this is the ceiling, not a bill.</p>`}
// what the report slip sells, or confirms
function reportOffer(){const A=HM.access||{};
 if(A.paid)return `<div class="soon ok"><b>This home is unlocked.</b> Come back any time${A.credits?` — and you have ${A.credits} more lookup${A.credits===1?"":"s"} to spend on any address`:""}.</div>${A.user?"":`<div class="soon"><b>Keep it on every device.</b> Sign in with your email and this report, your lookups and your saved homes follow you.<button class="btn sm" data-act="account" style="margin-top:8px">Sign in</button></div>`}`;
 if(!A.payments)return `<div class="soon"><b>The full report is almost ready.</b> Recent sales of homes like yours, a tighter value, what every project does to your tax bill, and a printable copy. Launching in the next few days.</div>`;
 return `<div class="soon"><b>Keep this home, plus 2 more lookups — ${price(A.price)}.</b> Look up the house you're eyeing, a family member's, a rental. One-time, no subscription.</div><button class="btn" data-act="buy">Unlock for ${price(A.price)}</button>`}
// anywhere the real directory will go: the pros near this home, launching soon
function openSoon(k){listOpen=false;
 showSheet(`${stTop()}<h2 class="st-h" id="sh-t">Local ${esc(k)} are on their way</h2><p class="st-w">We're lining up ${esc(k)} who work in ${esc(HM.city)} and around it. Check back in a few days — your plan is saved on this phone.</p><button class="btn" data-act="back">Got it</button>`,{t:"soon",a:k})}
function tog(j){picks.has(j)?picks.delete(j):picks.add(j);saved=false;dot=-1;if(page==="list")paintList();if(listOpen)openList(true)}
document.addEventListener("click",e=>{const b=e.target.closest("[data-act]");
 if(!b){if(dot>=0){dot=-1;paintList()}return}
 const a=b.dataset.act,j=+(b.dataset.j??(a==="open"?b.dataset.k:NaN)),k=b.dataset.k;
 if(a==="dot"){if(dot===j)return openProject(j);dot=j;return paintList()}
 if(a==="side"){if(side===k)return;side=k;dot=-1;$("#v .c-house").outerHTML=house();const sg=$("#v .seg");sg.classList.toggle("in",k==="in");sg.querySelectorAll("button").forEach(x=>x.setAttribute("aria-pressed",x.dataset.k===k));return paintList()}
 if(a==="open")return openProject(j);
 if(a==="fw"){fw=k;return openList()}
 if(a==="fb"){fb=fb===k?"":k;return openList()}
 if(a==="fs"){if(fs===k)asc=!asc;else{fs=k;asc=k==="cost"}return openList()}
 if(a==="pick"){if(cur)closeSheet();return openHome(k,b.dataset.label)}
 if(a==="tog")return tog(j);
 if(a==="add"){tog(j);return goBack()}
 if(a==="close")return closeSheet();
 if(a==="goal")return openGoal(k);
 if(a==="nterm"){const L=HM.L;L.cus=!+k;if(+k)L.nterm=+k;const y=$("#sheet").scrollTop;openGoal("loan");$("#sheet").scrollTop=y;if(L.cus){const t=$("#sheet [data-f=nterm]");t&&t.select()}return}
 if(a==="back")return goBack();
 if(a==="pros")return openPros();
 if(a==="report")return openReport();
 if(a==="restart")return go("start");
 if(a==="list")return go("list");
 if(a==="all")return openList();
 if(a==="skip")return arrive();
 if(a==="home")return go("home");
 if(a==="next")return openPlan();
 if(a==="save"){savePlan();if(listOpen)return openList(true);if(cur)return openPlan();return paintList()}
 if(a==="pro")return openSoon(k||"pros");
 if(a==="opt"){dest=["list","loan","sell","rent","pros"][+k]||null;ask();return}
 if(a==="intro"){ask();return}
 if(a==="budget"){RPT.S.budget=+k||50000;re("rp-opt",RPT.optimizerHtml(P,new Set([...picks].map(j=>P[j].id))));return}
 if(a==="rp-rate"){RPT.S.rate=+k;re("rp-refi",RPT.refi(HM,L_()).html);return}
 if(a==="rp-term"){RPT.S.term=+k;re("rp-refi",RPT.refi(HM,L_()).html);return}
 if(a==="rp-extra"){RPT.S.extra=+k;re("rp-payoff",RPT.payoff(L_()));return}
 if(a==="rp-offer"){RPT.S.offer=+k;re("rp-offer",RPT.offer(HM,COMPS&&COMPS.comps));return}
 if(a==="rp-part")return openPart(+k);
 if(a==="account")return openAccount();
 if(a==="signout")return signOut();
 if(a==="share"){const u=`${location.origin}/?h=${encodeURIComponent(HM.id)}`;const done=()=>{const b=e.target.closest("button");if(b){b.textContent="Link copied";setTimeout(()=>b.textContent="Copy the link",1800)}};if(navigator.share){navigator.share({title:"The lowdown on "+HM.addr,url:u}).catch(()=>{});return}navigator.clipboard?.writeText(u).then(done,done);return}
 if(a==="print"){window.open(`/report.html?h=${encodeURIComponent(HM.id)}`,"_blank");return}
 if(a==="buy"){const id=WANT||(HM&&HM.id);if(!id)return;location.href=`/api/checkout?id=${encodeURIComponent(id)}&label=${encodeURIComponent(WANTLABEL||(HM?HM.addr+", "+HM.city:""))}`;return}
 if(a==="replay"){from=null;closeSheet();return go("start")}});
function ask(){if(page!=="start")go("start");const t=$("#adr"),f=$("#v .s-adr");if(f){f.classList.remove("ask");f.offsetWidth;f.classList.add("ask")}t&&t.focus()}

// ---------- accounts: a sign-in link by email; what you own follows you ----------
let ME=null;
async function whoami(){try{const j=await (await fetch("/api/auth")).json();ME=j.user?j:null}catch(e){ME=null}}
function openAccount(){listOpen=false;const top=`<div class="st-top"><span></span><span class="st-r">${LOGO}<button class="st-x" data-act="close" aria-label="Close"></button></span></div>`;
 if(!ME)return showSheet(`${top}<h2 class="st-h" id="sh-t">Sign in</h2><p class="st-w">No password. We email you a link; tap it and you're in. Your homes, your report and your lookups follow you to any phone or computer.</p><form class="si" data-form="signin"><input id="si-email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" required><button class="btn" type="submit">Email me a sign-in link</button></form><p class="fine" id="si-msg"></p>`,{t:"account"});
 const homes=(ME.homes||[]);
 showSheet(`${top}<h2 class="st-h" id="sh-t">Your homes</h2><p class="st-w">Signed in as ${esc(ME.user)}${ME.credits?` · ${ME.credits} lookup${ME.credits===1?"":"s"} left`:""}</p>${homes.length?`<div class="rp-list">${homes.map(h=>`<button class="rp-c myh" data-act="pick" data-k="${esc(h.id)}" data-label="${esc(h.label)}"><b>${esc(h.label)}</b><span>›</span></button>`).join("")}</div>`:`<p class="grp">Look up a home and it'll be saved here.</p>`}<button class="btn ghost" data-act="signout">Sign out</button>`,{t:"account"})}
async function sendLink(email){const m=$("#si-msg"),b=$(".si .btn");if(b){b.disabled=true;b.textContent="Sending…"}
 try{const r=await fetch("/api/auth",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"send",email})}),j=await r.json();
  if(!r.ok||j.error)throw new Error(j.error||"Could not send the link.");
  if(m)m.innerHTML=`<b>Check your email.</b> We sent a link to ${esc(email)}. Open it on this device to finish signing in.`;if(b)b.textContent="Sent"}
 catch(e){if(m)m.textContent=e.message;if(b){b.disabled=false;b.textContent="Email me a sign-in link"}}}
async function finishSignin(){const h=new URLSearchParams(location.hash.slice(1)),tok=h.get("access_token");if(!tok)return false;
 history.replaceState(null,"",location.pathname+location.search.replace(/[?&]signin=1/,"").replace(/^&/,"?"));
 try{const r=await fetch("/api/auth",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"session",token:tok})}),j=await r.json();
  if(r.ok&&j.user){ME=j;toast(`Signed in as ${j.user}`);return true}toast(j.error||"Sign-in didn't go through.")}catch(e){toast("Sign-in didn't go through.")}return false}
async function signOut(){await fetch("/api/auth",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({action:"out"})});ME=null;closeSheet();go("start")}
function toast(t){let el=$("#toast");if(!el){el=document.createElement("div");el.id="toast";document.body.appendChild(el)}el.textContent=t;el.classList.add("on");clearTimeout(toast.t);toast.t=setTimeout(()=>el.classList.remove("on"),3200)}
document.addEventListener("submit",e=>{const f=e.target.closest("[data-form=signin]");if(!f)return;e.preventDefault();const v=$("#si-email").value.trim();if(v)sendLink(v)});

// ---------- the address box: what is typed goes to /api/suggest, which asks the state's parcel records ----------
let sugTimer=0,sugCtl=null,lastHits=[];
const sugRow=h=>`<button type="button" data-act="pick" data-k="${esc(h.id)}" data-label="${esc(h.addr+", "+h.city+(h.state&&h.state!=="MA"?", "+h.state:""))}">${esc(h.addr)}<small>${esc(h.city)}, ${esc(h.state||"MA")}${h.zip?" "+h.zip:""}${h.units>1?" · "+h.units+" units":""}</small></button>`;
function showSug(html){const box=$("#v .s-sug");if(!box)return;box.innerHTML=html;box.hidden=!html}
async function suggest(force){const inp=$("#adr");if(!inp)return;const q=inp.value.trim();
 if(q.length<3){lastHits=[];showSug("");return}
 const go=$("#v .s-go");if(sugCtl)sugCtl.abort();sugCtl=new AbortController();go&&go.classList.add("busy");
 try{const r=await fetch(`/api/suggest?q=${encodeURIComponent(q)}`,{signal:sugCtl.signal}),j=await r.json();
  if(inp.value.trim()!==q)return;lastHits=j.hits||[];
  if(lastHits.length)showSug(lastHits.map(sugRow).join(""));
  else if(j.needTown)showSug(q.length>=6?`<p>Add the town and state so we can find it — like <b>${esc(q)}, Medford MA</b>.</p>`:"");
  else if(j.error)showSug(`<p>${esc(j.error)}</p>`);
  else if(force||q.length>=8)showSug(`<p>We can't place that one yet. Try the street number, street, town and state, like <b>77 Dexter St, Medford MA</b>.</p>`);
  else showSug("")}
 catch(e){if(e.name!=="AbortError")showSug(`<p>Couldn't reach the records service. Try again in a moment.</p>`)}
 finally{go&&go.classList.remove("busy")}}
function setHome(d){HM=d;BASE=d.base;TODAY=d.today?.rate||TODAY;window.TODAY=TODAY;TODAY_AS=d.today?.asOf||"";
 HM.guess=!!d.loan.guess;HM.L={bal:d.loan.bal||0,rate:d.loan.rate||0,yrs:d.loan.yrs||0,nrate:TODAY,nterm:30,ed:false};loadLoan();
 hz=Math.max(0,H.findIndex(h=>h.num===guessStyle(HM.rec)));side="out";dot=-1;loadPlan();[...picks].forEach(j=>vis(P[j])||picks.delete(j))}
async function openHome(id,label){const inp=$("#adr");if(inp){inp.value=label||inp.value;inp.blur()}showSug("");
 LOADING=label||"Looking up the record…";LOADERR="";LOADWALL=null;go("load");
 try{const r=await fetch(`/api/home?id=${encodeURIComponent(id)}`),j=await r.json();
  if(j.paywall){if(page!=="load")return;LOADERR="";LOADWALL=j;WANT=id;WANTLABEL=label||"";render(true);return}
  if(!r.ok||j.error)throw new Error(j.error||"Something went wrong.");
  if(page!=="load")return;LOADWALL=null;setHome(j);LOADING="";const wasPaid=new URLSearchParams(location.search).get("paid")==="1";history.replaceState(null,"",`?h=${encodeURIComponent(id)}`);render(true);tmr=setTimeout(()=>{if(page==="load"){arrive();if(wasPaid)setTimeout(openReport,600)}},1400)}
 catch(e){if(page!=="load")return;LOADERR=e.message||"Something went wrong.";render(true)}}
document.addEventListener("input",e=>{if(e.target.id!=="adr")return;clearTimeout(sugTimer);sugTimer=setTimeout(()=>suggest(false),220)});
document.addEventListener("submit",async e=>{e.preventDefault();const inp=$("#adr");if(!inp)return;
 if(!inp.value.trim())return ask();
 if(lastHits.length)return openHome(lastHits[0].id,lastHits[0].addr+", "+lastHits[0].city);
 await suggest(true);if(lastHits.length)openHome(lastHits[0].id,lastHits[0].addr+", "+lastHits[0].city)});
document.addEventListener("keydown",e=>{if(e.key!=="Escape")return;if(cur)return goBack();if(dot>=0){dot=-1;paintList()}});
// a home in the address bar (?h=parcel id) opens straight away, so a lowdown can be shared or reopened
const want_h=new URLSearchParams(location.search).get("h");
(async()=>{await finishSignin();await whoami();if(want_h){page="load";openHome(want_h,"")}else go("start")})();
document.fonts.ready.then(centerMark);
