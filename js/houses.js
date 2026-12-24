// ---------- a small drawing kit. Every house is drawn on a 360 x 240 sheet with the ground at G. ----------
const G=214,f=n=>Math.round(n*10)/10;
const rc=(x,y,w,h,c,r)=>`<rect class="${c}" x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}"${r?` rx="${r}"`:""}/>`;
const po=(a,c)=>`<polygon class="${c}" points="${a.map(p=>f(p[0])+","+f(p[1])).join(" ")}"/>`;
const pa=(d,c)=>`<path class="${c}" d="${d}"/>`;
const ci=(x,y,r,c)=>`<circle class="${c}" cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`;
const bx=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
// walks every row (or column) that falls inside an outline: the base for siding, shingles, boards and brick
function rows(a,gap,vert,fn){const q=vert?a.map(p=>[p[1],p[0]]):a,ys=q.map(p=>p[1]),y1=Math.max(...ys);let i=0;
 for(let y=Math.min(...ys)+gap;y<y1-1.5;y+=gap,i++){const xs=[];
  q.forEach(([xa,ya],k)=>{const [xb,yb]=q[(k+1)%q.length];if((ya<=y)!==(yb<=y))xs.push(xa+(y-ya)*(xb-xa)/(yb-ya))});
  xs.sort((m,n)=>m-n);for(let k=0;k+1<xs.length;k+=2)if(xs[k+1]-xs[k]>3)fn(y,xs[k]+1,xs[k+1]-1,i)}}
// surface texture: clapboard, board-and-batten, roof courses, tile, metal seams, shutter louvers, brick, shingles
function tex(a,t,c="d"){let d="";const H=g=>rows(a,g,0,(y,x1,x2)=>d+=`M${f(x1)} ${f(y)}H${f(x2)}`),V=g=>rows(a,g,1,(x,y1,y2)=>d+=`M${f(x)} ${f(y1)}V${f(y2)}`);
 if(t==="clap")H(6);else if(t==="roof")H(6.5);else if(t==="tile")H(5);else if(t==="louver")H(3.5);else if(t==="bnb")V(9);else if(t==="seam")V(7);
 else if(t==="brick"||t==="shingle"){const g=t==="brick"?5:6,st=t==="brick"?13:8;
  rows(a,g,0,(y,x1,x2,i)=>{d+=`M${f(x1)} ${f(y)}H${f(x2)}`;for(let x=Math.ceil((x1+2)/st)*st+(i%2?st/2:0);x<x2-2;x+=st)d+=`M${f(x)} ${f(y)}v${-g}`})}
 return d?pa(d,c):""}
const wall=(x,y,w,h,t)=>rc(x,y,w,h,"w")+tex(bx(x,y,w,h),t);
const roofP=(a,t="roof")=>po(a,t==="tile"?"rt":"rf")+tex(a,t,"dl");
const sideRoof=(x1,x2,ye,yr,ins=10,ov=6)=>roofP([[x1-ov,ye],[x2+ov,ye],[x2+ov-ins,yr],[x1-ov+ins,yr]]);
function gable(x1,x2,ye,yp,t,ov=7,b=9){const m=(x1+x2)/2,k=(ye-yp)/(m-x1+ov),inn=[[x1-ov+b,ye],[m,yp+b*k],[x2+ov-b,ye]];
 return po([[x1-ov,ye],[m,yp],[x2+ov,ye]],"rf")+po(inn,"wf")+tex(inn,t)}
const chim=(x,yt,w,yb)=>rc(x,yt,w,yb-yt,"w")+tex(bx(x,yt,w,yb-yt),"brick")+rc(x-2,yt-3.5,w+4,4,"t");
function win(x,y,w,h,o={}){const {c=2,r=2,sh=0,sill=1,top=0}=o;let s="",d="";
 if(sh)s+=rc(x-sh-1.5,y,sh,h,"s")+tex(bx(x-sh-1.5,y,sh,h),"louver")+rc(x+w+1.5,y,sh,h,"s")+tex(bx(x+w+1.5,y,sh,h),"louver");
 s+=rc(x,y,w,h,"g");
 for(let i=1;i<c;i++)d+=`M${f(x+w*i/c)} ${f(y)}V${f(y+h)}`;
 for(let i=1;i<r;i++)d+=`M${f(x)} ${f(y+h*i/r)}H${f(x+w)}`;
 if(d)s+=pa(d,"mu");
 if(sill)s+=rc(x-2,y+h,w+4,2.6,"t");
 if(top)s+=rc(x-2,y-3,w+4,3,"t");
 return s}
const arch=(x,y,w,h,c="g")=>pa(`M${f(x)} ${f(y+h)}V${f(y+w/2)}a${f(w/2)} ${f(w/2)} 0 0 1 ${f(w)} 0V${f(y+h)}z`,c);
function door(x,y,w,h,o={}){const {kind="panel",side=0,tr=0,ped=0}=o;let s="";
 if(side)s+=rc(x-side-1.5,y,side,h,"g")+rc(x+w+1.5,y,side,h,"g");
 if(tr)s+=rc(x,y-tr-1.5,w,tr,"g");
 s+=rc(x,y,w,h,"a");
 if(kind==="panel"){const pw=(w-7)/2,ph=(h-11)/3;let d="";for(let i=0;i<2;i++)for(let j=0;j<3;j++)d+=`M${f(x+2.5+i*(pw+2))} ${f(y+3+j*(ph+2.5))}h${f(pw)}v${f(ph)}h${f(-pw)}z`;s+=pa(d,"m2")}
 if(kind==="glass")s+=rc(x+3,y+3.5,w-6,h*.4,"g")+pa(`M${f(x+3)} ${f(y+h*.4+7)}h${f(w-6)}v${f(h*.6-10.5)}h${f(-(w-6))}z`,"m2");
 if(kind==="slab")s+=rc(x+3,y+4,3.5,h-8,"g");
 s+=ci(x+w-3.8,y+h*.56,1.3,"k");
 if(ped)s+=po([[x-side-6,y-tr-2.5],[x+w/2,y-tr-2.5-ped],[x+w+side+6,y-tr-2.5]],"t");
 return s}
function garage(x,y,w,h,o={}){const {rows:n=4,cols=4,lite=1,kind}=o;let s=rc(x-2.5,y-2.5,w+5,h+2.5,"t")+rc(x,y,w,h,"s"),d="";
 for(let i=1;i<n;i++)d+=`M${f(x)} ${f(y+h*i/n)}H${f(x+w)}`;
 if(kind==="carriage")d+=`M${f(x+w/2)} ${f(y)}V${f(y+h)}`;
 s+=pa(d,"m3");
 if(lite){const lw=(w-5-(cols-1)*3)/cols;for(let i=0;i<cols;i++)s+=rc(x+2.5+i*(lw+3),y+2.5,lw,h/n-5,"g")}
 if(kind==="carriage")s+=ci(x+w/2-3,y+h*.62,1.2,"k")+ci(x+w/2+3,y+h*.62,1.2,"k");
 return s}
const dormer=(x,y,w,h)=>rc(x,y,w,h,"w")+win(x+4,y+4,w-8,h-7,{sill:0})+po([[x-4,y],[x+w/2,y-w*.45],[x+w+4,y]],"rf");
const steps=(x,y,w,n=1)=>{let s="";const h=(G-y)/n;for(let i=0;i<n;i++)s+=rc(x-i*3,y+i*h,w+i*6,h,"t");return s};
const post=(x,y,h,w=4)=>rc(x-w/2,y,w,h,"t");
function rail(x1,x2,y,yb){let d=`M${f(x1)} ${f(y)}H${f(x2)}`;for(let x=x1+3;x<x2-1;x+=4)d+=`M${f(x)} ${f(y)}V${f(yb)}`;return pa(d,"m")}
// ---------- the seasons. SE is the season being drawn; IN is true while a house is drawn cut open ----------
let SE="summer";
let IN=false;
const on=o=>o[SE]||"";
const el=(x,y,rx,ry,c)=>`<ellipse class="${c}" cx="${f(x)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}"/>`;
const rnd=s=>()=>{s=(s+0x6D2B79F5)|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
function snow(x1,y1,x2,y2,th=3,dr=2.5){const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),ux=dx/L,uy=dy/L,nx=uy,ny=-ux,ang=f(Math.atan2(dy,dx)*180/Math.PI),R=rnd(Math.round(x1*31+y1*17+x2*7+y2*3));
 const P=(t,k)=>`${f(x1+ux*L*t+nx*th*k)} ${f(y1+uy*L*t+ny*th*k)}`;
 const hi=R()<.5,a=.8+R()*.4,b=.8+R()*.5,m=.3+R()*.4;
 let d=`M${P(0,0)}C${P(-.03,(hi?1.6:.9)*a)} ${P(m*.55,(hi?1.45:.7)*a)} ${P(m,hi?1:.8)}S${P(1.03,(hi?.75:1.6)*b)} ${P(1,0)}`;
 const n=Math.max(2,Math.round(L/7)),ws=[];let tot=0;for(let i=0;i<n;i++){ws.push(.55+R());tot+=ws[i]}
 for(let i=0;i<n;i++){const w=L*ws[i]/tot;d+=`a${f(w/2)} ${f(Math.max(.3,dr*(.3+R()*.8)))} ${ang} 0 1 ${f(-ux*w)} ${f(-uy*w)}`}
 return pa(d+"z","sn")}
function cone(ax,ay,lx,ly,rx,ry,dr=2){const n=Math.max(2,Math.round((rx-lx)/4.5)),w=(rx-lx+2)/n,R=rnd(Math.round(ax*13+ay*7+lx));
 let d=`M${f(lx-1)} ${f(ly)}L${f(ax)} ${f(ay-1.2)}L${f(rx+1)} ${f(ry)}`;
 for(let i=0;i<n;i++)d+=`a${f(w/2)} ${f(dr*(.45+R()*.7))} 0 0 1 ${f(-w)} ${f((ly-ry)/n)}`;
 return pa(d+"z","sn")}
function drift(x1,x2,h=4){const R=rnd(Math.round(x1*13+x2*7)),w=x2-x1,p=.25+R()*.5,k=.85+R()*.4;
 return pa(`M${f(x1)} ${G}C${f(x1+w*p*.35)} ${f(G-h*.5*k)} ${f(x1+w*p*.7)} ${f(G-h*1.25*k)} ${f(x1+w*p)} ${f(G-h*k)}S${f(x1+w*(p+(1-p)*.55))} ${f(G-h*.15)} ${f(x2)} ${G}z`,"sn")}
function icicles(x1,x2,y){const R=rnd(Math.round(x1*11+x2*5+y));let s="",x=x1;
 while(x<x2){const w=1.5+R()*1.1,l=2.5+R()*5.5;s+=po([[x,y],[x+w,y],[x+w*.45,y+l]],"sn");x+=w+R()*2.4}
 return s}
function xmas(P,sag=3,o=0,dy=1.5){const R=rnd(Math.round(P[0][0]*7+P[0][1]*3+P.length));let d=`M${f(P[0][0])} ${f(P[0][1])}`,b="",k=o;
 for(let i=1;i<P.length;i++){const [ax,ay]=P[i-1],[bx,by]=P[i],L=Math.hypot(bx-ax,by-ay),up=Math.abs(bx-ax)<Math.abs(by-ay)*.5,cx=(ax+bx)/2,cy=(ay+by)/2+(up?0:sag*(1+R()*2.2)),n=Math.max(1,Math.round(L/6.4));
  d+=`Q${f(cx)} ${f(cy)} ${f(bx)} ${f(by)}`;
  for(let j=0;j<n;j++){const t=(j+.5)/n,q=1-t;b+=ci(q*q*ax+2*q*t*cx+t*t*bx,q*q*ay+2*q*t*cy+t*t*by+(up?0:dy),1.75,["gof","fl","k"][k++%3])}}
 return pa(d,"m")+b}
function snowman(x,k=1.25,tilt=-4){const r1=7*k,r2=5.2*k,r3=3.8*k,y1=G-r1+.5,y2=y1-r1-r2*.7,y3=y2-r2-r3*.68,ht=y3-r3*.82;
 return `<g transform="rotate(${tilt} ${f(x)} ${G})">`+pa(`M${f(x-r2*.85)} ${f(y2-k)}l${f(-6.5*k)} ${f(-4.2*k)}m${f(2*k)} ${f(-1.4*k)}l${f(-.2*k)} ${f(2.6*k)}M${f(x+r2*.85)} ${f(y2-k)}l${f(6.5*k)} ${f(-4.6*k)}m${f(-2.6*k)} ${f(.2*k)}l${f(.8*k)} ${f(1.6*k)}`,"m")
  +ci(x,y1,r1,"sn")+ci(x,y2,r2,"sn")+ci(x,y3,r3,"sn")
  +pa(`M${f(x-r3*.95)} ${f(y3+r3*.7)}q${f(r3*.95)} ${f(1.9*k)} ${f(r3*1.9)} 0l${f(.4*k)} ${f(2.1*k)}q${f(-r3*1.15)} ${f(1.9*k)} ${f(-r3*2.3)} 0z`,"te")
  +rc(x-r3*.72,ht-3.6*k,r3*1.44,3.6*k,"te")+pa(`M${f(x-r3*1.2)} ${f(ht)}h${f(r3*2.4)}`,"n")
  +ci(x-1.3*k,y3-.5*k,.6*k,"k")+ci(x+1.3*k,y3-.5*k,.6*k,"k")+po([[x,y3+.5*k],[x+3.8*k,y3+1.2*k],[x,y3+1.8*k]],"go")
  +ci(x,y2-1.6*k,.65*k,"k")+ci(x,y2+1.4*k,.65*k,"k")+`</g>`}
const leaf=(x,y,r=0,z=3)=>`<path class="go" transform="translate(${f(x)} ${f(y)}) rotate(${r})" d="M0 ${-z}Q${f(z*.95)} ${f(-z*.1)} 0 ${z}Q${f(-z*.95)} ${f(-z*.1)} 0 ${-z}z"/>`;
function pile(x,w){const h=w*.36,n=5,x1=x-w/2;let d=`M${f(x1)} ${G}`,px=x1,py=G;
 for(let i=1;i<=n;i++){const qx=x1+w*i/n,qy=i===n?G:G-h*Math.sin(Math.PI*i/n)*(1+((i*3)%2)*.12),c=Math.hypot(qx-px,qy-py)*.62;d+=`A${f(c)} ${f(c)} 0 0 1 ${f(qx)} ${f(qy)}`;px=qx;py=qy}
 return pa(d+"z","go")+pa(`M${f(x-w*.22)} ${f(G-h*.45)}l${f(w*.07)} ${f(h*.2)}l${f(w*.08)} ${f(-h*.16)}M${f(x+w*.1)} ${f(G-h*.6)}l${f(w*.07)} ${f(h*.2)}l${f(w*.08)} ${f(-h*.16)}M${f(x-w*.02)} ${f(G-h*.2)}l${f(w*.07)} ${f(h*.16)}l${f(w*.08)} ${f(-h*.14)}`,"m")
  +leaf(x-w*.66,G-1.7,72)+leaf(x+w*.64,G-1.7,-64)+leaf(x+w*.2,G-h-5.5,28)}
const pumpkin=(x,yb,r=5)=>po([[x-1,yb-r*1.5],[x+1,yb-r*1.5],[x+1.8,yb-r*1.5-2.7],[x+.3,yb-r*1.5-3]],"te")
 +el(x,yb-r*.78,r,r*.78,"go")+pa(`M${f(x)} ${f(yb-r*1.54)}q${f(-r*.72)} ${f(r*.76)} 0 ${f(r*1.52)}M${f(x)} ${f(yb-r*1.54)}q${f(r*.72)} ${f(r*.76)} 0 ${f(r*1.52)}`,"m");
function flowers(x1,x2,yb=G){let s="";const n=Math.max(1,Math.round((x2-x1)/8));
 for(let i=0;i<=n;i++){const x=x1+(x2-x1)*i/n,k=(i+Math.round(x1))%3,h=11+k*2.6,y=yb-h;
  s+=pa(`M${f(x)} ${f(yb)}V${f(y)}M${f(x)} ${f(yb-h*.3)}q3 -.4 3.7 -3.6M${f(x)} ${f(yb-h*.45)}q-3 -.4 -3.7 -3.6`,"m")
   +(k===1?pa(`M${f(x-3)} ${f(y-3.8)}l1.5 2l1.5 -2.6l1.5 2.6l1.5 -2v3.8a3 3 0 0 1 -6 0z`,"go"):ci(x,y,3.2,"go")+ci(x,y,1.05,"k"))}
 return s}
function sunflower(x,h){const y=G-h,r=5.2,n=10;let d="";
 for(let i=0;i<=n;i++){const a=Math.PI*2*i/n,px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;d+=i?`A${f(r*.42)} ${f(r*.42)} 0 0 1 ${f(px)} ${f(py)}`:`M${f(px)} ${f(py)}`}
 return pa(`M${f(x)} ${G}Q${f(x+1.6)} ${f(G-h*.5)} ${f(x)} ${f(y+r)}`,"n")
  +pa(`M${f(x+.6)} ${f(G-h*.4)}q5.5 -4.5 8.5 .2q-4.5 2.6 -8.5 -.2z`,"te")+pa(`M${f(x+.4)} ${f(G-h*.58)}q-5.5 -4.5 -8.5 .2q4.5 2.6 8.5 -.2z`,"te")
  +pa(d+"z","go")+ci(x,y,2.3,"te")}
function sprinkler(x,k=1){const y0=G-6*k,r=Math.max(.95,1.25*Math.sqrt(k));let s=rc(x-3.5*k,G-2.6*k,7*k,2.6*k,"t")+pa(`M${f(x)} ${f(G-2.6*k)}V${f(y0)}`,"n");
 [[-22,11],[22,11],[-12,16],[12,16]].forEach(([dx,h])=>{for(let i=1;i<=5;i++){const t=i/5.4+.04;s+=ci(x+dx*k*t,y0-4*h*k*t*(1-t)+(G-1.5-y0)*t,r,"fl")}});
 return s}
const butterfly=(x,y,r=0)=>`<g transform="translate(${f(x)} ${f(y)}) rotate(${r})">`
 +pa("M0 0C-1 -4.2 -5.4 -4.6 -5 -1.2C-4.8 .6 -2 .8 0 0zM0 0C1 -4.2 5.4 -4.6 5 -1.2C4.8 .6 2 .8 0 0z","go")
 +pa("M0 .4C-3.4 .6 -3.8 3.8 -1.8 3.6C-.7 3.5 0 2 0 .4zM0 .4C3.4 .6 3.8 3.8 1.8 3.6C.7 3.5 0 2 0 .4z","go")
 +pa("M0 -1.8V2.6M0 -1.8l-1.4 -2M0 -1.8l1.4 -2","m")+`</g>`;
function shrub(x,r=8){const d=`M${f(x-r)} ${G}a${f(r*.5)} ${f(r*.62)} 0 0 1 ${f(r*.45)} ${f(-r*.8)}a${f(r*.62)} ${f(r*.62)} 0 0 1 ${f(r*1.1)} 0a${f(r*.5)} ${f(r*.62)} 0 0 1 ${f(r*.45)} ${f(r*.8)}z`;
 if(SE==="fall")return pa(d,"s");
 if(SE==="winter"){const R=rnd(Math.round(x*9+r)),o=(R()-.5)*r*.34,q=[.1+R()*.3,.1+R()*.3,.1+R()*.3];
  return pa(d,"gr")+pa(`M${f(x-r*.6+o)} ${f(G-r*.78)}a${f(r*.64)} ${f(r*.64)} 0 0 1 ${f(r*1.2)} 0a${f(r*.2)} ${f(r*q[0])} 0 0 1 ${f(-r*.4)} 0a${f(r*.2)} ${f(r*q[1])} 0 0 1 ${f(-r*.4)} 0a${f(r*.2)} ${f(r*q[2])} 0 0 1 ${f(-r*.4)} 0z`,"sn")}
 return pa(d,"gr")+(SE==="spring"?ci(x-r*.38,G-r*.7,1.5,"go")+ci(x+r*.3,G-r*.92,1.5,"go")+ci(x+r*.05,G-r*.4,1.5,"go")+ci(x+r*.55,G-r*.35,1.5,"go"):"")}
const trunkOf=(x,h)=>{const t=h*.04,ty=G-h*.44;return `M${f(x-t*1.7)} ${G}Q${f(x-t)} ${f(G-h*.12)} ${f(x-t)} ${f(ty)}L${f(x-h*.14)} ${f(ty-h*.14)}L${f(x-h*.105)} ${f(ty-h*.16)}L${f(x)} ${f(ty-h*.05)}L${f(x+h*.1)} ${f(ty-h*.17)}L${f(x+h*.135)} ${f(ty-h*.15)}L${f(x+t)} ${f(ty)}Q${f(x+t)} ${f(G-h*.12)} ${f(x+t*1.7)} ${G}z`};
const leafy=()=>SE==="spring"||SE==="summer";
function tree(x,h,seed=1,o={}){const wrap=s=>o.far?`<g class="far" opacity=".5">${s}</g>`:s;
 if(!leafy())return wrap(bare(x,h,seed,o));
 const r=h*.3,cx=Math.min(Math.max(x,(o.lo??5)+r*1.08),(o.hi??355)-r*1.08),cy=G-h*.66,n=9,P=[];
 for(let i=0;i<n;i++){const a=Math.PI*2*i/n-Math.PI/2,k=1+((i*7)%4-1.5)*.05;P.push([cx+Math.cos(a)*r*k*1.05,cy+Math.sin(a)*r*k*.95])}
 let d=`M${f(P[0][0])} ${f(P[0][1])}`;
 for(let i=1;i<=n;i++){const p=P[i%n],q=P[i-1],c=Math.hypot(p[0]-q[0],p[1]-q[1])*.6;d+=`A${f(c)} ${f(c)} 0 0 1 ${f(p[0])} ${f(p[1])}`}
 const curl=`M${f(cx-r*.55)} ${f(cy+r*.2)}a${f(r*.3)} ${f(r*.3)} 0 0 1 ${f(r*.5)} ${f(-r*.15)}M${f(cx+r*.05)} ${f(cy-r*.3)}a${f(r*.3)} ${f(r*.3)} 0 0 1 ${f(r*.5)} ${f(r*.1)}M${f(cx-r*.25)} ${f(cy-r*.5)}a${f(r*.22)} ${f(r*.22)} 0 0 1 ${f(r*.36)} ${f(-r*.08)}`;
 const blossom=SE!=="spring"?"":[[-.58,.28],[-.2,-.56],[.38,-.46],[.62,.12],[.12,.24],[-.3,.02],[.3,.58],[-.02,-.14],[-.64,-.26],[.06,-.82],[-.24,.6],[.52,-.14]].map(([a,b])=>ci(cx+a*r,cy+b*r,1.7,"go")).join("");
 return wrap(pa(trunkOf(x,h),"tk")+pa(d+"z","gr")+pa(curl,"m3")+blossom)}
function limbs(x,h,seed,lo=5,hi=355,lean=0){
 const build=sd=>{const R=rnd(sd),S=[],cl=a=>Math.max(-1.4,Math.min(1.4,a)),
   add=(x1,y1,a,len,w1,w2,d,par)=>{const q={x1,y1,x2:x1+Math.sin(a)*len,y2:y1-Math.cos(a)*len,w1,w2,d,a,b:(R()-.5)*len*.18,kids:[]};S.push(q);if(par)par.kids.push(q);return q},
   at=(q,t)=>{const dx=q.x2-q.x1,dy=q.y2-q.y1,L=Math.hypot(dx,dy)||1,o=2*t*(1-t)*q.b;return [q.x1+dx*t-dy/L*o,q.y1+dy*t+dx/L*o]};
  const T=add(x,G,lean*.5+(R()-.5)*.12,h*(.3+R()*.08),h*.075,h*.05,0),n=3+(R()<.45?1:0);
  for(let i=0;i<n;i++){const base=(i/(n-1)-.5)*2,a=cl(base*(.75+R()*.22)+lean+(R()-.5)*.3),len=h*(.27+R()*.17)*(1-Math.abs(base)*.15),w=h*.05*(.62+R()*.25),
    m1=add(T.x2,T.y2,a,len*.55,w,w*.68,1,T),a2=a*.6+lean*.4+(R()-.5)*.32,m2=add(m1.x2,m1.y2,a2,len*.6,w*.68,w*.36,1,m1),out=a>=0?1:-1;let k=0;
   [[m1,[.5+R()*.35]],[m2,[.12+R()*.25,.58+R()*.27]]].forEach(([q,ts])=>ts.forEach(t=>{const sd=(k++%2?-1:1)*out,p=at(q,t),sl=len*(.36+R()*.3)*(sd===out?1:.68),
     br=add(p[0],p[1],cl(q.a+sd*(.5+R()*.45)),sl,0,0,2,q),c=at(br,.38+R()*.4);
    add(c[0],c[1],cl(br.a+sd*(.45+R()*.5)),sl*(.3+R()*.3),0,0,3,br);
    if(R()<.6){const e=at(br,.2+R()*.3);add(e[0],e[1],cl(br.a-sd*(.4+R()*.5)),sl*(.25+R()*.25),0,0,3,br)}
    add(br.x2,br.y2,cl(br.a-sd*(.3+R()*.45)),sl*(.22+R()*.22),0,0,3,br)}));
   add(m2.x2,m2.y2,cl(a2+.28+R()*.4),len*(.22+R()*.18),0,0,2,m2);add(m2.x2,m2.y2,cl(a2-.28-R()*.4),len*(.22+R()*.18),0,0,2,m2)}
  let top=G,l=x,r=x;S.forEach(q=>{top=Math.min(top,q.y2);l=Math.min(l,q.x2);r=Math.max(r,q.x2)});
  const k=h/(G-top);return {S,k,l:x-(x-l)*k,r:x+(r-x)*k}};
 let best=null;for(let i=0;i<8;i++){const t=build(seed+i*977);t.over=Math.max(0,lo-t.l)+Math.max(0,t.r-hi);if(!best||t.over<best.over)best=t;if(!t.over)break}
 const {S,k,l,r}=best,kl=Math.min(1,(x-lo)/(x-l||1)),kr=Math.min(1,(hi-x)/(r-x||1)),X=v=>x+(v-x)*k*(v<x?kl:kr),Y=v=>G-(G-v)*k,kw=Math.min(k,1.15);
 S.forEach(q=>{q.x1=X(q.x1);q.x2=X(q.x2);q.y1=Y(q.y1);q.y2=Y(q.y2);q.w1*=kw;q.w2*=kw;q.b*=k});
 return S}
const geo=s=>{const dx=s.x2-s.x1,dy=s.y2-s.y1,L=Math.hypot(dx,dy)||1;return {L,ux:dx/L,uy:dy/L,nx:-dy/L,ny:dx/L}};
function limb(s){const g=geo(s),a=s.w1/2,c=s.w2/2,wm=(a+c)/2,mx=(s.x1+s.x2)/2+g.nx*s.b,my=(s.y1+s.y2)/2+g.ny*s.b;
 if(!s.d){const lx=s.x1+g.ux*g.L*.3,ly=s.y1+g.uy*g.L*.3,e=a*.92;
  return `M${f(s.x1-s.w1)} ${G}Q${f(s.x1-a*1.05)} ${f(G-g.L*.14)} ${f(lx-g.nx*e)} ${f(ly-g.ny*e)}L${f(s.x2-g.nx*c)} ${f(s.y2-g.ny*c)}L${f(s.x2+g.nx*c)} ${f(s.y2+g.ny*c)}L${f(lx+g.nx*e)} ${f(ly+g.ny*e)}Q${f(s.x1+a*1.05)} ${f(G-g.L*.14)} ${f(s.x1+s.w1)} ${G}z`}
 return `M${f(s.x1-g.nx*a)} ${f(s.y1-g.ny*a)}Q${f(mx-g.nx*wm)} ${f(my-g.ny*wm)} ${f(s.x2-g.nx*c)} ${f(s.y2-g.ny*c)}L${f(s.x2+g.nx*c)} ${f(s.y2+g.ny*c)}Q${f(mx+g.nx*wm)} ${f(my+g.ny*wm)} ${f(s.x1+g.nx*a)} ${f(s.y1+g.ny*a)}z`}
const twig=s=>{const g=geo(s);return `M${f(s.x1)} ${f(s.y1)}Q${f((s.x1+s.x2)/2+g.nx*s.b)} ${f((s.y1+s.y2)/2+g.ny*s.b)} ${f(s.x2)} ${f(s.y2)}`};
function bare(x,h,seed=1,o={}){const S=limbs(x,h,seed,o.lo,o.hi,o.lean),R=rnd(seed*7+3),k=h/110,big=S.filter(q=>q.d<2),part=c=>big.map(q=>pa(limb(q),c)+ci(q.x2,q.y2,q.w2/2,c)).join("");
 let s=part("tb")+part("tf")+pa(S.filter(q=>q.d===2).map(twig).join(""),"n")+pa(S.filter(q=>q.d===3).map(twig).join(""),"m");
 if(SE==="fall"){let n=0;S.forEach(q=>{if(q.d===3&&n<(o.far?5:9)&&R()<.34){n++;s+=leaf(q.x2,q.y2-1,Math.round(R()*160-80))}});
  if(!o.far)for(let i=0;i<3;i++)s+=leaf(x+(R()-.5)*h*.5,G-h*(.1+R()*.28),Math.round(R()*160-80))}
 if(SE==="winter"&&!o.far){
  S.forEach(q=>{const g=geo(q);
   if(q.d&&Math.abs(g.ux)>.34&&R()<[0,.92,.62,.3][q.d]){
    const up=g.ny<0?1:-1,t0=.04+R()*.26,t1=Math.min(.97,t0+.4+R()*.45),th=[0,3.5,2.6,1.8][q.d]*k*(.8+R()*.5),
     P=(t,e)=>{const off=2*t*(1-t)*q.b+up*((q.d<2?(q.w1+(q.w2-q.w1)*t)/2:0)+e);return [q.x1+g.ux*g.L*t+g.nx*off,q.y1+g.uy*g.L*t+g.ny*off]},
     a=P(t0,-.25),b=P(t1,-.25),c=P(t0+(t1-t0)*(.28+R()*.44),th*2);
    s+=pa(`M${f(a[0])} ${f(a[1])}L${f(b[0])} ${f(b[1])}Q${f(c[0])} ${f(c[1])} ${f(a[0])} ${f(a[1])}z`,"sn")}});
  const T=S[0];for(let i=0;i+1<T.kids.length;i++)if(R()<.7){const g1=geo(T.kids[i]),g2=geo(T.kids[i+1]),r=3.8*k*(.9+R()*.5);
   s+=pa(`M${f(T.x2+g1.ux*r)} ${f(T.y2+g1.uy*r)}Q${f(T.x2+(g1.ux+g2.ux)*r*.8)} ${f(T.y2+(g1.uy+g2.uy)*r*.8-r*.4)} ${f(T.x2+g2.ux*r)} ${f(T.y2+g2.uy*r)}Q${f(T.x2)} ${f(T.y2+r*.3)} ${f(T.x2+g1.ux*r)} ${f(T.y2+g1.uy*r)}z`,"sn")}}
 return s}
function pine(x,h,seed=1){const R=rnd(seed*131+Math.round(x*3+h)),W=rnd(seed*17+Math.round(x+h*5));let s=rc(x-h*.028,G-h*.13,h*.056,h*.13,"tk");
 for(let i=0;i<4;i++){const yb=G-h*.09-h*.2*i,w=h*(.25-.047*i),yt=yb-h*.33,j=h*.03,wl=w*(.9+R()*.2),wr=w*(.9+R()*.2),bl=yb+(R()-.5)*j,br=yb+(R()-.5)*j,c=x+(R()-.5)*h*.02;
  s+=pa(`M${f(c)} ${f(yt)}L${f(x+wr)} ${f(br)}L${f(x+wr*.62)} ${f(yb-j)}L${f(x+wr*.33)} ${f(yb+j*.4)}L${f(x)} ${f(yb-j)}L${f(x-wl*.33)} ${f(yb+j*.4)}L${f(x-wl*.62)} ${f(yb-j)}L${f(x-wl)} ${f(bl)}z`,"gr");
  if(SE==="winter"){const E=(t,side)=>side<0?[c+(x-wl-c)*t,yt+(bl-yt)*t]:[c+(x+wr-c)*t,yt+(br-yt)*t],th=h*.021;
   if(W()<.7){const a=E(.4+W()*.25,-1),b=E(.92+W()*.1,-1);s+=snow(b[0],b[1],a[0],a[1],th*(.8+W()*.7),th*.9)}
   if(W()<.7){const a=E(.4+W()*.25,1),b=E(.92+W()*.1,1);s+=snow(a[0],a[1],b[0],b[1],th*(.8+W()*.7),th*.9)}
   if(i===3){const a=E(.28+W()*.3,-1),b=E(.28+W()*.3,1);s+=cone(c,yt,a[0],a[1],b[0],b[1],h*.018)}}}
 return s}
const bloom=(x,y)=>SE==="winter"?"":SE==="summer"?ci(x,y,1.15,"fl"):ci(x,y,1.4,"gof");
function box(x,y,w){const n=Math.max(3,Math.round(w/6)),bw=(w+2)/n;let g=`M${f(x-1)} ${f(y+1)}`,b="";
 for(let i=0;i<n;i++){g+=`a${f(bw/2)} ${f(3+(i%2)*1.2)} 0 0 1 ${f(bw)} 0`;b+=bloom(x-1+bw*(i+.5),y-1.6-(i%2)*1.1)}
 return pa(g+"z",SE==="winter"?"sn":"gr")+b+rc(x,y+1,w,4.2,"s")}
const basket=(x,y)=>SE==="winter"?"":pa(`M${x} ${y}v5.5`,"m")+ci(x,y+9.5,4.3,"gr")+bloom(x-1.6,y+7.6)+bloom(x+1.9,y+9.2)+pa(`M${f(x-4)} ${f(y+10.5)}h8l-1.6 4.2h-4.8z`,"s");
const pot=(x,yb)=>ci(x,yb-12,5.2,"gr")+(SE==="winter"?pa(`M${f(x-5)} ${f(yb-13)}a5 5 0 0 1 10 0a1.7 1.3 0 0 1 -3.3 0a1.7 1.6 0 0 1 -3.4 0a1.7 1.3 0 0 1 -3.3 0z`,"sn"):bloom(x-1.8,yb-13.5)+bloom(x+2,yb-11.2))+po([[x-4.2,yb-7.5],[x+4.2,yb-7.5],[x+3,yb],[x-3,yb]],"s");
function lights(x1,x2,y,sag){let s=pa(`M${x1} ${y}q${f((x2-x1)/2)} ${f(sag*2)} ${x2-x1} 0`,"m");for(let i=1;i<=5;i++){const t=i/6;s+=ci(x1+(x2-x1)*t,y+4*sag*t*(1-t)+1.5,1.25,SE==="winter"?"gof":"fl")}return s}
function iron(x,y,w,h){const n=Math.round(w/5);let d=`M${x} ${y}h${w}M${x} ${y+h}h${w}M${x} ${f(y+3.8)}h${w}`,r="";
 for(let i=0;i<=n;i++)d+=`M${f(x+w*i/n)} ${y}v${h}`;
 for(let i=0;i<n;i++)r+=ci(x+w*(i+.5)/n,y+1.9,1.05,"m");
 return pa(d,"m")+r}
const hp=x=>rc(x-1.5,G-2.5,25,2.5,"s")+rc(x,G-22,22,19.5,"t",2.5)+ci(x+11,G-12.2,6.3,"m")+pa(`M${f(x+11)} ${f(G-18.5)}v12.6M${f(x+4.7)} ${f(G-12.2)}h12.6`,"m3");
function stone(x,y,w,h){const n=Math.max(1,Math.round(h/6.5)),rh=h/n;let d="";
 for(let i=0;i<n;i++){const yy=y+i*rh;if(i)d+=`M${f(x)} ${f(yy)}H${f(x+w)}`;for(let xx=x+(i%2?6:11);xx<x+w-3;xx+=9+((i*5+Math.round(xx))%6))d+=`M${f(xx)} ${f(yy)}v${f(rh)}`}
 return rc(x,y,w,h,"s")+pa(d,"m3")}
const drive=(x1,x2)=>po([[x1,G],[x2,G],[x2+9,238],[x1-9,238]],"p");
const walk=(x1,x2)=>po([[x1,G],[x2,G],[x2+7,238],[x1-7,238]],"p");
const nb=(x,y,w)=>`<g opacity=".3">`+rc(x,y,w,G-y,"w")+rc(x-3,y-8,w+6,8,"rf")+on({winter:snow(x-2,y-8,x+w+2,y-8,3,3)})+[0,1,2].map(i=>win(x+9,y+12+i*46,16,28,{c:1,sill:0})+win(x+w-25,y+12+i*46,16,28,{c:1,sill:0})).join("")+`</g>`;

// ---------- the Cape cut open, like a dollhouse ----------
function inside2(){let ins="M88 97";for(let i=0;i<20;i++)ins+=`a3.6 ${i%2?2.6:3.5} 0 0 0 7.2 0`;
 return `<g class="sec">`
 +po([[74,150],[246,150],[234,97],[86,97]],"w")+rc(73,150,174,64,"w")
 +rc(70,150,3,64,"s")+rc(247,150,3,64,"s")+rc(70,150,180,3.5,"s")+pa(ins+"z","go")
 +win(100,110,15,18,{c:1})+rc(84.5,130,3,20,"s")+rc(87.5,140,36,6.5,"t",1.5)+rc(100,138.5,23.5,8,"a",1.5)+rc(89,136.5,9,4.5,"t",2)+pa("M88.5 146.5v3.5M122.5 146.5v3.5","m")
 +rc(126,105,18,6.5,"t",2)+pa("M128.5 109.5h13","m3")
 +rc(130,140,9,10,"s")+pa("M134.5 140v-5","m")+po([[131,135],[138,135],[136.5,129.5],[132.5,129.5]],"g")
 +rc(168,128,72,22,"w")+tex(bx(168,128,72,22),"brick")+win(184,107,13,14,{c:1,sill:0})
 +pa("M176 134h32q0 12 -7 12h-18q-7 0 -7 -12z","t")+rc(174.5,132.5,35,2.6,"t",1.3)+pa("M182 146l-1.5 4M202 146l1.5 4M206 132.5v-5h-4","m")
 +rc(220,108,11,14,"g",2)+rc(218,128,15,4,"t",1.5)+rc(223.5,132,4,18,"t")+pa("M225.5 128v-3h3","m")
 +win(82,166,17,24,{c:1})+rc(110,165,19,13,"t")+pa("M112 175l5 -6l4 4l3 -3l4 5","m3")
 +rc(106,187,34,12,"a",3)+rc(104,196,38,8,"a",2.5)+rc(101,192,5.5,13,"a",2.5)+rc(139.5,192,5.5,13,"a",2.5)+pa("M105 205v4M141 205v4","m")
 +rc(73,209,79,5,"t")+pa("M86 209v5M101 209v5M115 209v5M129 209v5M142 209v5","m3")
 +rc(174,164,34,13,"s")+pa("M185.3 164v13M196.6 164v13","m3")+rc(219.5,160,7,4,"t")+po([[214,164],[232,164],[235,173],[211,173]],"t")
 +rc(174,191,35,18,"s")+pa("M185.6 191v18M197.3 191v18","m3")+rc(211,191,24,18,"t")+rc(214.5,196.5,17,8,"g",1)+pa("M215 193.6h3M221.5 193.6h3M228 193.6h3","m")
 +rc(172,188,64,3,"t")+pa("M190 188v-5.5q0 -2.5 2.5 -2.5h2","m")+rc(218,184,9,4,"s",1)+pa("M216.5 185.5h1.5M227 185.5h1.5","m")
 +rc(237,168,9.5,41,"t",1)+pa("M237 184h9.5M239.5 172v8M239.5 188v10","m")
 +rc(168,209,79,5,"s")+pa("M179 209v5M190 209v5M201 209v5M212 209v5M223 209v5M234 209v5","m3")
 +rc(152,97,16,117,"w")+tex(bx(152,97,16,117),"brick")+rc(149.5,187,21,3,"t")+arch(155,192,10,17,"s")
 +pa("M160 207.6q-3.4 -3.6 -.8 -7.6q.4 2.4 1.8 3.2q-.4 -3.4 1.6 -5q.2 3.6 1.4 5.4q1 2 -1.4 4z","go")
 +`</g>`}
// ---------- the Victorian cut open ----------
function inside5(){let ins="M94 108";for(let i=0;i<8;i++)ins+=`a3.6 ${i%2?3:3.9} 0 0 1 7.25 0`;
 return `<g class="sec">`
 +po([[92,108],[228,108],[228,214],[84,214],[84,150],[92,150]],"w")+po([[92,108],[92,98.2],[120,52.65],[154,108]],"w")
 +rc(92,108,136,3.5,"s")+rc(84,157,144,4,"s")+rc(158,111.5,3.5,45.5,"s")+rc(162,161,3.5,48,"s")+po([[70,150],[92,150],[81,164]],"t")
 +pa("M100.7 84H139.3M120 52.7V84M104 108L120 84L136 108","m")+pa(ins+"z","go")+rc(138.5,100,9,7.5,"s")+pa("M138.5 103.5h9","m3")
 +win(116,119,15,19,{c:1})+rc(95,134,3,23,"s")+rc(98,146,36,6.5,"t",1.5)+rc(110,144.5,24,8,"a",1.5)+rc(99.5,142.5,9,4.5,"t",2)+pa("M99 152.5v4.5M133 152.5v4.5","m")
 +rc(137,116,17,6.5,"t",2)+pa("M139.5 120.5h12","m3")
 +rc(140,147,9,10,"s")+pa("M144.5 147v-5","m")+po([[141,142],[148,142],[146.5,136.5],[142.5,136.5]],"g")
 +rc(161.5,136,66.5,21,"w")+tex(bx(161.5,136,66.5,21),"brick")+win(170,118,12,13,{c:1,sill:0})
 +pa("M170 141h30q0 12 -7 12h-16q-7 0 -7 -12z","t")+rc(168.5,139.5,33,2.6,"t",1.3)+pa("M176 153l-1.5 4M194 153l1.5 4M198 139.5v-5h-4","m")
 +rc(207,120,11,14,"g",2)+rc(205,139,15,4,"t",1.5)+rc(210.5,143,4,14,"t")+pa("M212.5 139v-3h3","m")
 +win(94,169,15,22,{c:1})+rc(124,167,19,13,"t")+pa("M126 177l5 -6l4 4l3 -3l4 5","m3")
 +rc(119,186,34,12,"a",3)+rc(117,195,38,8,"a",2.5)+rc(114,191,5.5,13,"a",2.5)+rc(152.5,191,5.5,13,"a",2.5)+pa("M118 204v5M154 204v5","m")
 +rc(84,209,78,5,"t")+pa("M97 209v5M113 209v5M126 209v5M141 209v5M153 209v5","m3")
 +rc(169,166,30,13,"s")+pa("M179 166v13M189 166v13","m3")+rc(208.5,161,7,4,"t")+po([[203,165],[221,165],[224,174],[200,174]],"t")
 +rc(169,191,31,18,"s")+pa("M179.3 191v18M189.6 191v18","m3")+rc(202,191,20,18,"t")+rc(205,196.5,14,8,"g",1)+pa("M205 193.6h3M210.5 193.6h3M216 193.6h3","m")
 +rc(167.5,188,58.5,3,"t")+pa("M184 188v-5.5q0 -2.5 2.5 -2.5h2","m")+rc(207,184,9,4,"s",1)+pa("M205.5 185.5h1.5M216 185.5h1.5","m")
 +rc(165.5,209,62.5,5,"s")+pa("M176 209v5M186.5 209v5M197 209v5M207.5 209v5M218 209v5","m3")
 +`</g>`}

// ---------- the houses: name, drawing, and where the six price tags sit ----------
const HOUSES=[
["Colonial",()=>drive(58,112)+walk(205,223)+tree(66,152,31,{far:1})+(leafy()?tree(336,116,27,{lean:-.2}):"")+chim(258,58,13,84)
 +wall(46,160,76,54,"clap")+roofP([[40,160],[122,160],[122,138],[52,138]])
 +rc(80,126,13,12,"w")+rc(83.5,129,6,6,"g")+po([[76.5,126],[86.5,116],[96.5,126]],"rf")+pa("M86.5 116V108M82.5 110.5h8","m")
 +garage(58,176,54,38)
 +wall(122,112,184,102,"clap")+sideRoof(122,306,112,76,12)+rc(118,112,192,4,"t")
 +stone(122,206,184,8)
 +[131.4,168.2,205,241.8,278.6].map(x=>win(x,123,18,27,{sh:4})).join("")+[131.4,168.2,241.8,278.6].map(x=>win(x,167,18,29,{sh:4})).join("")
 +box(168.2,198.4,18)+box(241.8,198.4,18)
 +door(204,172,20,36,{side:4,tr:4})+gable(192,236,162,150,"",4,5)+rc(189,162,50,3.6,"t")+post(195,165.6,42.4,3.4)+post(233,165.6,42.4,3.4)+steps(190,208,48,2)
 +shrub(140,8)+(SE==="summer"?"":shrub(176,7))+shrub(252,7)+shrub(288,8)+pine(22,92,5)+(leafy()?"":tree(336,116,27,{lean:-.2}))
 +on({winter:snow(132,76,198,76,3.8,5)+snow(214,76,254,76,2.6,3.2)+snow(276,76,298,76,2.3,2.4)+snow(116,112,168,112,4.2,1.8)+snow(250,112,312,112,3.2,1.5)
   +snow(256.5,54.5,272,54.5,2.6,1.2)+cone(214,150,199,156.4,233,158.2,1.7)+cone(86.5,116,80,122,94,123,1.4)
   +snow(54,138,106,138,3.2,4.4)+icicles(62,92,160.6)+snow(191,208,212,208,2,.4)
   +drift(1,40,5.5)+drift(144,196,5)+drift(300,358,5.5)+snowman(322,1.2,3)
   +xmas([[116,117.5],[146,117.5],[182,117.5],[230,117.5],[232.5,131]],2.6)
   +xmas([[188,161.4],[214,150.4],[240,161.4]],0,1,-1.6),
  fall:pile(318,27)+pumpkin(184,G,6)+pumpkin(243,G,5)+pumpkin(231.5,208,3.4)+leaf(108,118,30)+leaf(326,96,-40)+leaf(150,G-1.7,80)+leaf(266,G-1.7,-70)+leaf(30,150,35)+leaf(300,170,-50)+leaf(346,150,20)+leaf(128,100,-30)+leaf(10,196,60),
  spring:flowers(124,132)+flowers(150,168)+flowers(260,280)+flowers(296,305),
  summer:sunflower(120,38)+sunflower(129,30)+sprinkler(176)+butterfly(30,104,-20)+butterfly(332,84,25)}),
 [[178,94],[85,196],[214,190],[250.8,181],[158,208],[287.6,136]]],
["Cape Cod",()=>drive(264,316)+walk(153,167)+tree(108,162,11,{far:1})+pine(26,94)+(leafy()?tree(336,104,21,{lean:-.2}):"")+chim(152,70,16,100)
 +wall(70,150,180,64,"shingle")+sideRoof(70,250,150,88,16,7)
 +dormer(98,112,26,28)+dormer(196,112,26,28)
 +wall(250,164,80,50,"shingle")+roofP([[250,164],[336,164],[326,136],[250,136]])
 +garage(264,178,52,36)
 +[84,116,184,216].map(x=>win(x,166,20,28,{sh:4})).join("")
 +door(150,168,20,42)+steps(144,210,32)
 +shrub(96,8)+shrub(128,7)+(SE==="summer"?"":shrub(196,7))+shrub(228,8)+(leafy()?"":tree(336,104,21,{lean:-.2}))
 +on({winter:snow(81,88,146,88,3.8,5)+snow(174,88,212,88,2.6,3.2)+(IN?"":snow(66,150,112,150,4.4,1.8)+snow(214,150,254,150,3.2,1.5)
   +cone(111,100.3,101,107.2,123,108.6)+snow(194,110.6,208.5,100.6,2,1.3))
   +snow(252,136,302,136,3.2,4.4)+icicles(268,296,164.6)+snow(150.5,66.5,165,66.5,2.6,1.2)+snow(145,210,165,210,2,.4)
   +drift(1,36,5.5)+drift(176,224,5)+drift(312,358,5.5)+(IN?"":snowman(247,1.25,3)
   +xmas([[66,153],[90,153],[123,153],[149,153],[180,153],[207,153],[210,165]],2.6)
   +xmas([[146.5,208],[146.5,164.5],[173.5,164.5],[173.5,187]],0,1)),
  fall:(IN?"":pile(247,27))+pumpkin(137,G,6)+pumpkin(184,G,5)+pumpkin(172.5,210,3.6)+leaf(118,126,30)+leaf(224,140,-40)+leaf(296,152,70)+leaf(68,G-1.7,80)+leaf(206,G-1.7,-70)+leaf(60,150,35)+leaf(268,118,-50)+leaf(326,176,20)+leaf(10,170,-30),
  spring:flowers(75,88)+flowers(106,119)+flowers(206,219)+flowers(239,248),
  summer:(IN?"":sunflower(244,38))+sunflower(254,30)+sprinkler(198)+butterfly(50,116,-20)+butterfly(318,108,25)})+(IN?inside2():""),
 [[160,118],[290,196],[160,186],[232,150],[112,224],[51,190]]],
["Ranch",()=>drive(44,92)+walk(153,171)+tree(150,150,41,{far:1})+(leafy()?tree(22,112,33,{lean:.16}):"")+chim(232,114,20,140)
 +wall(36,172,60,42,"clap")+roofP([[30,172],[96,172],[96,150],[42,150]])+garage(44,180,46,34,{cols:3})
 +wall(96,164,216,50,"clap")+sideRoof(96,312,164,132,14,7)
 +rc(96,200,216,14,"w")+tex(bx(96,200,216,14),"brick")
 +win(114,176,22,22,{sh:4})+win(278,176,22,22,{sh:4})
 +win(202,170,60,28,{c:3,r:1})+box(204,199.6,56)
 +door(152,170,20,36,{kind:"slab"})+rc(175,170,7,36,"g")+steps(146,206,52,2)+iron(178,192,20,14)
 +(SE==="summer"?"":shrub(125,7))+shrub(268,6)+shrub(292,8)+pine(336,92,3)+(leafy()?"":tree(22,112,33,{lean:.16}))
 +on({winter:snow(109,132,176,132,3.6,4.6)+snow(192,132,228,132,2.6,3)+snow(256,132,298,132,3,3.4)+snow(89,164,138,164,4,1.7)+snow(240,164,319,164,3.2,1.5)
   +snow(230.5,110.5,253,110.5,2.8,1.2)+snow(44,150,88,150,3,3.8)+icicles(46,76,172.6)+snow(147,206,166,206,2,.4)+snow(178,192,198,192,1.5,.8)
   +drift(2,32,5)+drift(204,256,5)+drift(296,356,5.5)+snowman(101,1.15,-3)
   +xmas([[196,167.5],[230,167.5],[268,167.5],[316,167.5],[318.5,181]],2.4)
   +xmas([[149.5,204],[149.5,167.5],[184.5,167.5],[184.5,184]],0,1),
  fall:pile(110,26)+pumpkin(206,G,6)+pumpkin(217,G,4.5)+pumpkin(149.5,206,3.3)+leaf(64,120,30)+leaf(176,118,-40)+leaf(250,G-1.7,80)+leaf(134,G-1.7,-70)+leaf(12,160,35)+leaf(300,126,-50)+leaf(86,196,20)+leaf(326,G-1.7,-30)+leaf(40,140,60),
  spring:flowers(100,116)+flowers(134,144)+flowers(204,260)+flowers(300,310),
  summer:sunflower(316,36)+sunflower(325,28)+sprinkler(124)+butterfly(70,118,-20)+butterfly(286,108,25)}),
 [[150,147],[67,198],[162,189],[232,184],[289,207],[125,187]]],
["Craftsman",()=>drive(272,322)+walk(134,156)+tree(74,166,12,{far:1})+(leafy()?tree(252,118,22):"")+chim(204,74,12,140)
 +wall(60,152,170,62,"clap")+gable(60,230,152,86,"shingle",13,11)+win(122,114,46,18,{c:3,r:1})
 +door(135,166,20,38,{kind:"glass"})+win(84,168,26,24,{top:1})+win(180,168,26,24,{top:1})
 +rc(50,150,190,8,"t")
 +[66,120,170,224].map(c=>stone(c-8,188,16,16)+po([[c-5.5,188],[c+5.5,188],[c+3.5,158],[c-3.5,158]],"t")).join("")
 +rail(76,112,190,204)+rail(178,216,190,204)
 +rc(50,204,190,3.5,"t")+rc(54,207.5,182,6.5,"s")+steps(128,207.5,34)
 +wall(262,162,70,52,"clap")+gable(262,332,162,134,"shingle",6,8)+garage(272,176,50,38,{kind:"carriage"})
 +(SE==="summer"?"":shrub(96,7))+shrub(196,7)+pine(24,88)+(leafy()?"":tree(252,118,22))
 +on({winter:cone(145,86,134,93.4,166,100.2,2)+snow(166,100.2,200,123,3.2,2.2)+snow(221,137.2,241,150.6,2.6,1.8)
   +snow(202.5,70.5,216,70.5,2.6,1.2)+snow(259,160,283,143.6,2.6,1.8)+cone(297,134,289,139.5,309,142.2,1.8)
   +snow(78,190,110,190,1.7,.9)+snow(190,190,214,190,1.7,.9)+snow(129,207.5,150,207.5,2,.4)+icicles(184,212,158.2)
   +drift(28,58,4.5)+drift(232,272,5.5)+drift(326,360,5)+snowman(347,1.15,-4)
   +xmas([[50,150],[72,135.2],[97,118.3],[121,102.2],[133,94.1]],0,0,-1.6)
   +xmas([[52,158.5],[66,158.5],[120,158.5],[170,158.5],[172,172]],2.2,1),
  fall:pile(249,26)+pumpkin(121,G,6)+pumpkin(169,G,5)+pumpkin(158.4,204,3.3)+leaf(190,122,-30)+leaf(62,G-1.7,75)+leaf(214,G-1.7,-65)+leaf(302,G-1.7,80)+leaf(292,120,40)+leaf(226,96,-35)+leaf(340,186,25)+leaf(28,160,-50),
  spring:flowers(56,86)+flowers(106,124)+flowers(166,186)+flowers(206,236),
  summer:sunflower(341,38)+sunflower(351,30)+sprinkler(96)+butterfly(36,108,-20)+butterfly(322,114,25)}),
 [[145,104],[297,196],[145,180],[72,154],[204,214],[36,206]]],
["Victorian",()=>`<g class="sc" transform="translate(18 21.4) scale(.9)">`+drive(296,338)+walk(172,198)+tree(52,158,13,{far:1,lo:-14,hi:376})+pine(27,100)+(leafy()?tree(356,100,23,{lo:-14,hi:376,lean:-.22}):"")+chim(206,34,11,80)
 +wall(84,108,150,106,"clap")+roofP([[78,108],[240,108],[220,58],[98,58]])
 +pa("M136 58l3 -5l3 5l3 -5l3 5l3 -5l3 5l3 -5l3 5l3 -5l3 5l3 -5l3 5","m")
 +rc(178,74,18,24,"w")+win(182,78,10,16,{c:1,sill:0})+po([[174,74],[187,48],[200,74]],"rf")+pa("M187 48v-7","n")+ci(187,40,1.6,"k")
 +gable(84,156,108,38,"shingle",7,9)+pa("M120 38v-11","n")+ci(120,26,1.9,"k")+pa("M120 55V66M114 66H126","m")
 +arch(112,74,16,26)+rc(110,100,20,2.6,"t")
 +win(98,120,16,28,{c:1})+win(124,120,16,28,{c:1})+win(176,120,16,28,{c:1})+win(202,120,16,28,{c:1})
 +rc(92,164,54,50,"w")+roofP([[89,164],[149,164],[144,156],[94,156]])+win(96,170,13,26,{c:1})+win(112.5,170,13,26,{c:1})+win(129,170,13,26,{c:1})+pa("M96 204h46","m")
 +door(178,168,18,36,{kind:"glass"})+win(204,172,14,26,{c:1})
 +roofP([[152,166],[230,166],[226,156],[156,156]])+post(160,166,38,3)+post(202,166,38,3)+post(224,166,38,3)
 +pa("M160 172q21 9 42 0M202 172q11 7 22 0","m")+rail(204,222,191,204)
 +rc(152,204,76,3.5,"t")+rc(154,207.5,72,6.5,"s")+steps(170,207.5,30)
 +rc(228,76,36,138,"w")+tex(bx(228,76,36,138),"clap")+pa("M228 118h36M228 162h36","m")
 +arch(239,86,14,24)+win(238,126,16,28,{c:1})+win(238,170,16,30,{c:1})
 +rc(224,72,44,5,"t")+roofP([[220,72],[272,72],[255,46],[246,18],[237,46]])+pa("M246 18v-8","n")+ci(246,9,1.9,"k")
 +rc(70,46,22,104,"w")+tex(bx(70,46,22,104),"clap")+pa("M70 98h22","m")+po([[70,150],[92,150],[81,164]],"t")
 +arch(75.5,60,11,22)+win(75.5,110,11,24,{c:1})
 +rc(68,42,26,4.5,"t")+roofP([[65,42],[97,42],[87,22],[81,-5],[75,22]])+pa("M81 -5v-8","n")+ci(81,-14,1.8,"k")
 +wall(288,166,58,48,"clap")+gable(288,346,166,136,"shingle",5,8)+garage(296,178,42,36,{kind:"carriage"})
 +rc(311,120,12,15,"w")+pa("M313 125h8M313 129h8","m3")+po([[307,120],[317,98],[327,120]],"rf")+pa("M317 98v-7","n")+ci(317,90,1.6,"k")
 +(leafy()?"":tree(356,100,23,{lo:-14,hi:376,lean:-.22}))
 +on({winter:cone(81,-5,77,13,86.6,20)+cone(246,18,238.6,41,250.5,32)+snow(256,47.5,271,70.5,2,1.6)+cone(187,48,181.5,59,190.5,55)+cone(317,98,313.4,106,323.4,112)
   +snow(100,70.6,112,51,2.4,1.6)+snow(124.5,45.3,152,90.1,2.8,2)+snow(170,108,208,108,3.8,1.6)
   +snow(158,156,206,156,2.6,3.4)+snow(110,156,143,156,2.4,3)+snow(205,30.5,216,30.5,2.3,1.1)
   +snow(286,163.4,306,145.7,2.6,1.9)+snow(171,207.5,188,207.5,2,.4)+icicles(206,228,166.3)
   +drift(-12,14,5.5)+drift(236,262,4.5)+drift(336,376,5.5)+snowman(276,1.25,3)
   +xmas([[153,167.2],[181,167.2],[203,167.2],[226,167.2],[226.5,181]],1.5)
   +xmas([[324,142.2],[337,153.6],[350.5,165.6]],0,1,-1.6),
  fall:pile(276,24)+pumpkin(163.5,G,6)+pumpkin(206.5,G,5)+pumpkin(174.5,207.5,3.4)+leaf(150,92,35)+leaf(252,G-1.7,70)+leaf(300,G-1.7,-60)+leaf(124,G-1.7,80)+leaf(186,160,-30)+leaf(276,150,45)+leaf(352,150,-40)+leaf(-6,150,25),
  spring:flowers(96,144)+flowers(154,167)+flowers(203,226)+flowers(267,285),
  summer:sunflower(271,38)+sunflower(282,30)+sprinkler(119)+butterfly(40,52,-15)+butterfly(345,108,20)})
 +(IN?inside5():"")
 +`</g>`,
 [[170,88],[317,198],[187,184],[116,140],[124,222],[48,184]]],
["Triple-decker",()=>drive(284,328)+walk(116,168)+tree(312,148,14,{far:1})+pine(84,74)
 +wall(110,72,140,142,"clap")
 +rc(184,74,64,140,"w")+tex(bx(184,74,64,140),"clap")
 +[82,128,174].map(y=>[190,209,228].map(x=>win(x,y,14,26,{c:1})).join("")).join("")
 +[82,128].map(y=>door(124,y,16,34,{kind:"glass"})+win(150,y,18,26,{c:1})).join("")
 +door(120,170,18,36)+door(146,170,18,36)
 +rc(104,116,82,3.5,"t")+rc(104,162,82,3.5,"t")+rc(104,206,82,3.5,"t")
 +post(108,76,130,4)+post(182,76,130,4)
 +rail(111,179,102,116)+rail(111,179,148,162)
 +(SE==="winter"?"":lights(110,182,79,5))+box(150,104,26)+basket(116,121)+box(113,150,24)+pot(176,206)
 +stone(186,207,60,7)
 +rc(102,61,156,11,"rf")+[0,1,2,3,4,5,6,7,8].map(i=>rc(112+i*16,72,4,5,"k")).join("")
 +steps(114,209.5,56)
 +wall(276,170,60,44,"clap")+gable(276,336,170,148,"clap",5,8)+garage(284,180,44,34)
 +tree(36,124,24,{lean:.12})
 +on({winter:snow(103,61,196,61,3.6,3.6)+snow(226,61,257,61,2.6,2.6)+icicles(204,236,72.3)
   +snow(112,102,138,102,1.8,.9)+snow(142,148,178,148,1.8,.9)+snow(115,209.5,150,209.5,2,.4)
   +snow(274,168.1,296,154.3,2.5,1.8)+cone(306,148,299,152.4,318,155.5,1.8)
   +drift(12,60,5.5)+drift(86,110,4)+drift(336,360,5)+snowman(263,1.25,-4)
   +xmas([[110,78.5],[141,78.5],[182,78.5]],3.2)+xmas([[150,120.5],[182,120.5],[183.5,133]],2.6,2)
   +xmas([[116.5,205],[116.5,166.6],[141.5,166.6],[141.5,184]],0,1),
  fall:pile(17,27)+pumpkin(107.5,G,6)+pumpkin(176,G,5)+pumpkin(119.5,209.5,3.6)+leaf(58,G-1.7,70)+leaf(264,G-1.7,-60)+leaf(300,158,40)+leaf(60,160,-35)+leaf(262,120,30)+leaf(346,180,-50)+leaf(146,66,60),
  spring:flowers(48,62)+flowers(190,246)+flowers(254,272),
  summer:sunflower(258,38)+sunflower(268,30)+sprinkler(56,.62)+butterfly(96,92,-15)+butterfly(346,150,20)}),
 [[180,62],[306,198],[142,184],[217,140],[218,218],[60,200]]],
["Townhouse",()=>tree(32,112,15,{far:1,lean:.12})+nb(58,74,62)+nb(240,66,62)+drive(132,184)+walk(198,222)
 +wall(120,60,120,154,"brick")+rc(114,50,132,10,"rf")+[0,1,2,3,4,5,6,7].map(i=>rc(123+i*15.6,60,5,4,"k")).join("")
 +pa("M120 114h120M120 164h120","n")
 +[134,170,206].map(x=>win(x,72,20,34,{c:1,top:1})+win(x,120,20,36,{c:1,top:1})).join("")
 +iron(165,143,30,13)+box(168,139,24)+box(134,157,20)+box(206,157,20)
 +garage(132,174,52,40)+door(200,172,20,38,{tr:5})+steps(194,210,32)
 +pa("M195.5 214V198M224.5 214V198","n")+ci(195.5,196.4,1.8,"k")+ci(224.5,196.4,1.8,"k")+pa("M195.5 201q-4.5 .5 -5.5 13M224.5 201q4.5 .5 5.5 13","m")
 +rc(224.5,176,5,8,"g")+pa("M227 176v-3.5","m")+pot(234,214)
 +pine(284,82)+tree(88,102,25)+pa("M79 214v-9h18v9M83.5 205v9M88 205v9M92.5 205v9","m")
 +on({winter:snow(115,50,150,50,3.2,3)+snow(166,50,245,50,3.8,3.8)+icicles(196,226,60.3)
   +snow(166,143,186,143,1.6,.8)+snow(195,210,214,210,2,.4)
   +drift(38,70,5)+drift(74,104,3.5)+drift(304,344,5.5)+snowman(326,1.25,3)
   +xmas([[196.5,195],[196.5,163.6],[223.5,163.6],[223.5,173]],0)
   +xmas([[164,157],[181,157],[196,157],[197.5,167]],2.2,2),
  fall:pile(64,27)+pumpkin(246,G,6)+pumpkin(257,G,4.6)+pumpkin(190,G,3.4)+leaf(112,G-1.7,70)+leaf(300,G-1.7,-60)+leaf(40,168,35)+leaf(124,186,-40)+leaf(318,150,50)+leaf(160,56,-65),
  spring:flowers(101,117)+flowers(244,260)+flowers(310,330),
  summer:sunflower(246,38)+sunflower(256,30)+sprinkler(332)+butterfly(24,92,-15)+butterfly(326,128,20)}),
 [[180,52],[150,204],[214,168],[144,134],[180,96],[296,204]]],
];

// each house: its number, and where its front wall starts and ends
const KEEP={Colonial:[1,46,306],"Cape Cod":[2,70,330],Ranch:[3,36,312],Craftsman:[4,50,240],Victorian:[5,81,256],"Triple-decker":[13,104,250],Townhouse:[14,120,240]};
const DOTS={1:[[178,94],[85,196],[214,190],[250.8,181],[158,208],[287.6,136]],3:[[150,147],[67,198],[162,189],[232,184],[289,207],[125,187]],2:[[160,118],[290,196],[160,189],[226,180],[110,201],[111,126]],4:[[145,102],[297,195],[145,185],[97,180],[170,196],[193,178]],5:[[164,101],[303,200],[186,191],[125,189],[210,210],[239,147]],13:[[180,66],[306,198],[155,188],[217,142],[216,210],[217,96]],14:[[180,55],[158,194],[210,191],[216,138],[162,98],[144,138]]};
const SUN={1:[222,112,92],3:[238,128,84],2:[216,120,94],4:[140,120,94],5:[236,112,90],13:[208,110,94],14:[206,106,94]};
// Where each project's dot sits on a house, from the street ("out") and in the rooms ("in"): project id, x, y.
const SPOT={
 13:{out:[["garageDoor",306,198],["lawnCare",40,222],["steelDoor",155,188],["stoneVeneer",217,204],["landscapeUpgrade",262,210]],in:[]},
 2:{out:[["garageDoor",290,196],["lawnCare",52,220],["steelDoor",160,186],["stoneVeneer",141,204],["landscapeUpgrade",213,208]],
    in:[["insulation",205,102],["refinishFloors",88,203],["interiorPaintWhole",141,170],["heatPumps",135,120],["minorKitchen",191.5,200]]},
 5:{out:[["garageDoor",317,198],["lawnCare",40,220],["steelDoor",187,184],["stoneVeneer",150,205],["landscapeUpgrade",232,207]],
    in:[["insulation",127.8,107.8],["refinishFloors",108,205],["interiorPaintWhole",112.6,133],["heatPumps",149,138.6],["minorKitchen",184,201.4]]}};
const INSIDE={2:1,5:1};
const ZIN={5:[1.5,170,181]};
const TOP={2:60,13:32};
const H=HOUSES.filter(h=>DOTS[KEEP[h[0]][0]]).map(h=>({name:h[0],num:KEEP[h[0]][0],x1:KEEP[h[0]][1],x2:KEEP[h[0]][2],fn:h[1],dots:DOTS[KEEP[h[0]][0]],sun:SUN[KEEP[h[0]][0]]}));
const season=["winter","winter","spring","spring","spring","summer","summer","summer","fall","fall","fall","winter"][new Date().getMonth()];
const FLAKES=[[24,44],[58,30],[20,88],[112,26],[152,14],[198,28],[262,40],[304,34],[338,58],[346,104],[320,80],[14,134],[78,44]].map(([x,y],i)=>ci(x,y,1+(i*5%7)/10,"sn")).join("");
// Which drawing stands for this home, from the public record: the assessor's style word first, then the kind of property and the year built.
function guessStyle({style="",type="",year=0}={}){const s=String(style).toUpperCase(),t=String(type).toLowerCase();
 if(/CAPE/.test(s))return 2;
 if(/[23][ \-_]?(FAM|DECK)|TWO[ \-_]?FAM|THREE|TRIPLE|DECKER|DUPLEX|MULTI/.test(s))return 13;
 if(/TOWN|ROW|TNHS/.test(s))return 14;
 if(/RANCH|SPLIT|RAMBLER|BI[ \-]?LEVEL/.test(s))return 3;
 if(/VICT|OLD STYLE|ANTIQUE|QUEEN|MANSARD/.test(s))return 5;
 if(/BUNGALOW|CRAFTS|COTTAGE/.test(s))return 4;
 if(/COLONIAL|\bCOL\b|GARR|SALTBOX|FEDERAL|GEORGIAN/.test(s))return 1;
 if(t.includes("town")||t.includes("row"))return 14;
 if(/multi|condo|apartment|two fam|three fam|2 fam|3 fam/.test(t))return 13;
 if(!year)return 1;
 return year<1915?5:year<1940?4:year<1955?2:year<1975?3:1}
