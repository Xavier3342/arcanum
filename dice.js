// Presentation only. Results, including discarded dice, come from the roller.
(() => {
  'use strict';
  const tau = 2*Math.PI;
  const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const sub = (a,b)=>a.map((v,i)=>v-b[i]);
  const cross = ([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  const unit = a=>{const n=Math.hypot(...a);return a.map(v=>v/n)};
  const average = points=>[0,1,2].map(i=>points.reduce((s,p)=>s+p[i],0)/points.length);
  const project = (p,axes)=>axes.map(axis=>dot(p,axis));
  const meshes = new Map();
  function polyhedron(sides) {
    if (meshes.has(sides)) return meshes.get(sides);
    const vertices=[], phi=(1+Math.sqrt(5))/2;
    const add=(...p)=>vertices.push(p);
    const cube=![4,8,10,12,20].includes(sides);
    for (const x of [-1,1]) for (const y of [-1,1]) {
      for (const z of [-1,1]) if (cube || sides===12 || sides===4 && x*y*z>0) add(x,y,z);
      if (sides===12 || sides===20) {
        const a=sides===12?x/phi:x,b=y*phi;
        add(0,a,b);add(b,0,a);add(a,b,0);
      }
    }
    if (sides===8) for (const v of [-1,1]) {add(v,0,0);add(0,v,0);add(0,0,v)}
    if (sides===10) {
      const c=Math.cos(tau/10),h=(1-c)/(1+c);
      add(0,0,1);add(0,0,-1);
      for(let i=0;i<10;i++) add(Math.cos(i*tau/10),Math.sin(i*tau/10),i%2?h:-h);
    }
    const radius=Math.max(...vertices.map(v=>Math.hypot(...v)));
    const points=vertices.map(p=>p.map(v=>v/radius));
    // Each supporting plane of the convex hull gives one numbered face.
    const faces=[], seen=new Set();
    for(let i=0;i<points.length;i++) for(let j=0;j<i;j++) for(let k=0;k<j;k++){
      const p=points[i], n=unit(cross(sub(points[j],p),sub(points[k],p)));
      if(!Number.isFinite(n[0])) continue;
      if(dot(n,p)<0) n.forEach((v,d)=>n[d]=-v);
      const dist=points.map(q=>dot(n,sub(q,p)));
      if(dist.some(d=>d>1e-6)) continue;
      const ids=dist.flatMap((d,id)=>Math.abs(d)<1e-6?[id]:[]);
      if(seen.has(ids.join())) continue;
      seen.add(ids.join());
      const center=average(ids.map(id=>points[id]));
      const up=unit(sub(center,points[ids[0]])),right=cross(up,n);
      const angle=id=>Math.atan2(dot(points[id],up),dot(points[id],right));
      ids.sort((a,b)=>angle(a)-angle(b));
      const size=Math.min(...ids.map((id,index)=>{
        const edge=unit(sub(points[ids[(index+1)%ids.length]],points[id]));
        return Math.hypot(...cross(edge,sub(center,points[id])));
      }));
      faces.push({ids,center,n,right,up,size});
    }
    // Number opposite faces in complementary pairs.
    let next=1;
    for(const face of faces) if(!face.value){
      face.value=next++;
      const opposite=faces.find(f=>dot(f.n,face.n)<-.99999);
      if(opposite) opposite.value=faces.length+1-face.value;
    }
    const mesh={points,faces};
    meshes.set(sides,mesh);
    return mesh;
  }
  function makeDie(value,sides,i,start) {
    const {points,faces}=polyhedron(sides);
    const top=faces.find(f=>f.value===value) || faces[0];
    // Square faces read upright when the upper edge runs horizontally.
    const square=sides!==10 && top.ids.length===4;
    const orientFace=f=>square ? unit(sub(points[f.ids[1]],points[f.ids[0]])) : f.right;
    const right=orientFace(top);
    const axes=[right,cross(top.n,right),top.n];
    const orient=p=>project(p,axes);
    return {
      points:points.map(orient),sides,
      faces:faces.map(f=>({...f,center:orient(f.center),n:orient(f.n),right:orient(orientFace(f)),up:orient(cross(f.n,orientFace(f))),
        label:f===top?value:1+(f.value-1)%sides})),
      spin:Math.sin(start+i*5),direction:i%2?1:-1
    };
  }
  function drawDie(ctx,die,r,t,colors,dropped) {
    const tail=(1-t)**1.65;
    const tilt=die.sides>=10 ? .42 : 1;
    const ax=.24*tilt+(tau*1.55+die.spin)*tail, ay=-.28*tilt+die.direction*(tau*.92+die.spin)*tail;
    const az=die.spin*.16+die.direction*tail*3;
    const [a,b,c,d,e,f]=[Math.cos(ax),Math.sin(ax),Math.cos(ay),Math.sin(ay),Math.cos(az),Math.sin(az)];
    function rotate([x,y,z]){
      const u=c*x+d*(b*y+a*z),v=a*y-b*z;
      return [e*u-f*v,f*u+e*v,-d*x+c*(b*y+a*z)];
    }
    const points=die.points.map(rotate);
    ctx.lineJoin='round';
    const accent=dropped?colors.muted:colors.accent;
    for(const face of die.faces){
      const normal=rotate(face.n);
      if(normal[2]<.001) continue;
      const center=rotate(face.center),u=rotate(face.right),v=rotate(face.up);
      ctx.beginPath();
      for(const id of face.ids) ctx.lineTo(points[id][0]*r,points[id][1]*r);
      ctx.closePath();
      const front=normal[2]>.91;
      const light=Math.max(0,dot(normal,[-.36,-.48,.8]))*(front?1:.62);
      const fill=ctx.createLinearGradient(-r,-r,r,r);
      fill.addColorStop(0,colors.surface);fill.addColorStop(1,colors.bg);
      ctx.fillStyle=fill;ctx.fill();
      ctx.fillStyle='rgba(0,0,0,'+(.52-.45*light)+')';ctx.fill();
      ctx.save();
      ctx.globalAlpha*=front ? .38 : light*.22+.04;
      ctx.fillStyle=accent;ctx.fill();
      ctx.restore();
      ctx.strokeStyle=accent;ctx.lineWidth=Math.max(1,r*.037);ctx.stroke();
      if(front) {
        ctx.save();
        ctx.translate(center[0]*r*.10,center[1]*r*.10);
        ctx.scale(.90,.90);ctx.beginPath();
        for(const id of face.ids) ctx.lineTo(points[id][0]*r,points[id][1]*r);
        ctx.closePath();ctx.lineWidth=.75;ctx.globalAlpha*=.55;ctx.stroke();ctx.restore();
      }
      if(normal[2]<.16) continue;
      ctx.save();
      ctx.transform(u[0],u[1],v[0],v[1],center[0]*r,center[1]*r);
      const size=face.size*r;
      ctx.globalAlpha*=front?1:Math.min(.44,.10+normal[2]**2);
      ctx.fillStyle=accent;
      ctx.font='bold '+size*(face.label>=10?1.12:1.44)*(front?1:.82)+'px Georgia,serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.fillText(String(face.label),0,size*.065);
      if(die.sides>=9 && (face.label===6 || face.label===9)) ctx.fillRect(-size*.22,size*.63,size*.44,Math.max(1,size*.055));
      ctx.restore();
    }
  }
  let stop;
  window.animateDice=({dice,sides,total,mod=0,omitted=null,dropped=[]})=>{
    stop?.();
    if(!dice.length || typeof requestAnimationFrame!=='function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(!ctx || typeof ctx.roundRect!=='function') return;
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;inset:0;z-index:2147483646;pointer-events:none;width:100%;height:100%';
    const theme=getComputedStyle(document.documentElement);
    const colors=Object.fromEntries(['accent','surface','bg','text','muted'].map(key=>[key,theme.getPropertyValue('--'+key).trim()]));
    const width=innerWidth,height=innerHeight,dpr=Math.min(devicePixelRatio || 1,2);
    canvas.width=width*dpr;canvas.height=height*dpr;
    ctx.scale(dpr,dpr);
    const start=performance.now(),values=dice.concat(dropped);
    const cols=Math.min(dice.length,Math.max(1,Math.floor((width-20)/60)),6);
    const rows=Math.ceil(dice.length/cols),lines=rows*(dropped.length?2:1);
    const gap=Math.min(112,(width-20)/cols,(height-72)/lines);
    const baseY=Math.max((lines*gap)/2+8,Math.min(height*.4,height-60-lines*gap/2));
    const pieces=values.map((value,i)=>{
      const row=Math.floor((i%dice.length)/cols), count=Math.min(cols,dice.length-row*cols);
      return {die:makeDie(value,sides,i,start),drop:i===omitted||i>=dice.length,
        x:width/2+((i%dice.length)%cols-(count-1)/2)*gap,
        y:baseY+(row+(i>=dice.length?rows:0)-(lines-1)/2)*gap};
    });
    document.body.append(canvas);
    let frame,pause,settled=false;
    stop=()=>{clearTimeout(pause);cancelAnimationFrame(frame);canvas.remove();stop=null};
    const land=850+Math.min(values.length-1,5)*42;
    function paint(now) {
      try { drawFrame(now); }
      catch (error) { stop(); console.warn('Dice animation stopped',error); }
    }
    function drawFrame(now) {
      const elapsed=now-start;
      if(elapsed>=land+2320 || width!==innerWidth) return stop();
      ctx.clearRect(0,0,width,height);
      ctx.globalAlpha=Math.min(1,(land+2320-elapsed)/320);
      pieces.forEach(({die,x,y,drop},i)=>{
        const t=Math.max(0,Math.min(1,(elapsed-Math.min(i,5)*42)/850));
        const bounce=t<.56?4*t*(.56-t):t<.85?3*(t-.56)*(.85-t):2*(t-.85)*(1-t);
        const lift=bounce*Math.min(height,600)*.48;
        const px=x+(1-t)**2*(width*.19+die.spin*gap);
        const py=y+(1-t)**2*(height-y+gap);
        ctx.save();
        ctx.translate(px,py);
        if(drop && t>.82) ctx.globalAlpha*=1-(t-.82)*2.3;
        const r=gap*(.44+Math.min(.08,lift/900));
        ctx.fillStyle='rgba(0,0,0,'+(.35/(1+lift*.06))+')';
        ctx.beginPath();ctx.ellipse(0,r*.35,r*.88,r*.58,0,0,tau);ctx.fill();
        ctx.translate(0,-lift);
        drawDie(ctx,die,r,t,colors,drop && t>.82);
        if(drop && t===1) {
          ctx.strokeStyle=colors.muted;ctx.lineWidth=2.5;
          ctx.beginPath();ctx.moveTo(-r*.7,r*.7);ctx.lineTo(r*.7,-r*.7);ctx.stroke();
        }
        ctx.restore();
      });
      if(elapsed>=land) {
        const label=(omitted===null?dice.length:dice.length-1)+'d'+sides+(mod?' '+(mod>0?'+ ':'− ')+Math.abs(mod):'')+'  =  '+total;
        ctx.font='bold 17px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';
        const w=ctx.measureText(label).width+36, y=baseY+lines*gap/2+20;
        ctx.beginPath();ctx.roundRect((width-w)/2,y-18,w,36,18);
        ctx.fillStyle=colors.surface;ctx.fill();ctx.strokeStyle=colors.accent;ctx.lineWidth=1;ctx.stroke();
        ctx.fillStyle=colors.text;ctx.fillText(label,width/2,y);
      }
      if(elapsed>=land && !settled && elapsed<land+2000) {
        settled=true;
        pause=setTimeout(()=>{frame=requestAnimationFrame(paint)},land+2000-elapsed);
      } else frame=requestAnimationFrame(paint);
    }
    frame=requestAnimationFrame(paint);
  };
})();
