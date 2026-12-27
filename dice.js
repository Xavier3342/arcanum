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
  // Visual variation is independent of the random numbers used by the game.
  function variation(seed) {
    let state=Math.floor(seed*1000)>>>0;
    return ()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  }
  function landing(count,width,height,random) {
    const cols=Math.min(count,Math.max(1,Math.floor((width-24)/60)),6);
    const rows=Math.ceil(count/cols);
    const gap=Math.min(116,(width-24)/(cols+.12),(height-40)/(rows+.12));
    const radius=gap*.44;
    const x0=width/2+(random()-.5)*Math.min(width*.43,width-cols*gap-12);
    const y0=height*(.415+.17*random());
    const slope=(random()-.5)*Math.min(1.18,Math.max(0,(height/gap-1.6)/cols));
    const centers=Array.from({length:count},(_,i)=>{
      const row=Math.floor(i/cols),n=Math.min(cols,count-row*cols);
      const offset=i%cols-(n-1)/2;
      const dy=rows===1 ? slope*offset+(random()-.5)*.54 : row-(rows-1)/2+(random()-.5)*.09;
      return [x0+(offset+(random()-.5)*.09)*gap,dy*gap];
    });
    const ys=centers.map(p=>p[1]);
    const scale=Math.min(1,(height-gap-20)/(Math.max(...ys)-Math.min(...ys)||1));
    const y=Math.max(radius+10-scale*Math.min(...ys),Math.min(y0,height-radius-10-scale*Math.max(...ys)));
    return {gap,centers:centers.map(([x,dy])=>[x,y+scale*dy])};
  }
  // A single small slab of marbled resin, sampled in each face's own coordinates.
  function resin(accent,random) {
    const tile=document.createElement('canvas'),n=160;
    tile.width=tile.height=n;
    const g=tile.getContext('2d');
    g.fillStyle=accent;g.fillRect(0,0,1,1);
    const rgb=g.getImageData(0,0,1,1).data;
    const image=g.createImageData(n,n),phase=random()*tau;
    for(let y=0;y<n;y++) for(let x=0;x<n;x++){
      const u=x/n,v=y/n;
      const twist=2*Math.sin(5*u+phase+Math.sin(v*9))+Math.sin(11*v+u*13);
      const s=8*u+5*v+twist+.24*Math.sin(29*u+v*21+twist)+.09*Math.sin(y*.61+twist*3);
      const vein=Math.pow(Math.abs(Math.sin(s)),32);
      const grain=random();
      const intensity=.09+.12*(1+Math.sin(s*1.5))+.24*vein+grain*.046;
      const fleck=grain>.994 ? .6 : 0;
      const at=4*(y*n+x);
      for(let j=0;j<3;j++) image.data[at+j]=[10,8,16][j]+rgb[j]*intensity+[255,221,150][j]*fleck;
      image.data[at+3]=255;
    }
    g.putImageData(image,0,0);
    return tile;
  }
  function metal(ctx,r,accent) {
    const grad=ctx.createLinearGradient(-r*.8,-r,r*.7,r);
    ['#71402b','#fff7cf',accent,'#9e5937','#ffeeb7',accent,'#7b4228'].forEach((c,i)=>grad.addColorStop(i/6,c));
    return grad;
  }
  function star(ctx,x,y,s) {
    ctx.beginPath();
    for(let i=0;i<8;i++){
      const a=i*tau/8,k=i%2?s*.30:s;
      ctx.lineTo(x+Math.cos(a)*k,y+Math.sin(a)*k);
    }
    ctx.closePath();ctx.fill();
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
        top:f===top,label:f===top?value:1+(f.value-1)%sides})),
      spin:Math.sin(start+i*5),direction:Math.cos(start+i*3)>0?1:-1
    };
  }
  function drawDie(ctx,die,r,t,colors,dropped) {
    const tail=(1-t)**1.65;
    const tilt=die.sides>=10 ? .42 : 1;
    const ax=(.22+.09*die.spin)*tilt+(tau*1.55+die.spin)*tail, ay=die.direction*(.22-.08*die.spin)*tilt+die.direction*(tau*.92+die.spin)*tail;
    const az=die.spin*.51+die.direction*tail*3;
    const [a,b,c,d,e,f]=[Math.cos(ax),Math.sin(ax),Math.cos(ay),Math.sin(ay),Math.cos(az),Math.sin(az)];
    function rotate([x,y,z]){
      const u=c*x+d*(b*y+a*z),v=a*y-b*z;
      return [e*u-f*v,f*u+e*v,-d*x+c*(b*y+a*z)];
    }
    const points=die.points.map(rotate);
    ctx.lineJoin='round';
    const accent=dropped?colors.muted:colors.accent;
    const trim=metal(ctx,r,accent);
    for(const face of die.faces){
      const normal=rotate(face.n);
      if(normal[2]<.002) continue;
      const center=rotate(face.center),u=rotate(face.right),v=rotate(face.up);
      const front=face.top && t>.79;
      const light=Math.max(0,dot(normal,[-.36,-.48,.8]));
      const corners=face.ids.map(id=>points[id]);
      function path(scale) {
        ctx.beginPath();
        for(const p of corners) ctx.lineTo((p[0]*scale+center[0]*(1-scale))*r,(p[1]*scale+center[1]*(1-scale))*r);
        ctx.closePath();
      }
      path(1);
      ctx.fillStyle='#130e16';ctx.fill();
      ctx.strokeStyle='#271917';ctx.lineWidth=Math.max(1,r*.065);ctx.stroke();
      ctx.save();
      ctx.clip();
      ctx.transform(u[0],u[1],v[0],v[1],center[0]*r,center[1]*r);
      ctx.scale(face.label%2?1:-1,face.label%3?1:-1);
      ctx.drawImage(colors.tile,-r,-r,r*2,r*2);
      ctx.restore();
      const sheen=ctx.createLinearGradient(-r*.7,-r,r*.4,r);
      const shine=Math.max(0,dot(normal,[-.16,-.25,.955]));
      sheen.addColorStop(0,'rgba(255,248,223,'+(.50*shine)+')');
      sheen.addColorStop(.4,'rgba(255,240,221,'+(.08*shine)+')');
      sheen.addColorStop(.42,'rgba(0,0,0,.08)');
      sheen.addColorStop(1,'rgba(5,0,12,.40)');
      ctx.fillStyle=sheen;ctx.fill();
      ctx.fillStyle='rgba(4,2,12,'+Math.max(0,.55-.54*light-(front ? .22 : 0))+')';ctx.fill();
      ctx.strokeStyle=trim;ctx.lineWidth=Math.max(.85,r*.046);ctx.stroke();
      if(normal[2]<.14) continue;
      ctx.save();
      ctx.globalAlpha*=front?1:.4+.36*light;
      path(.91);ctx.strokeStyle='#130b0c';ctx.lineWidth=r*.042;ctx.stroke();
      path(.89);ctx.strokeStyle=trim;ctx.lineWidth=Math.max(.65,r*.019);ctx.stroke();
      if(face.ids.length===4 && die.sides!==10) {
        ctx.fillStyle=trim;
        for(const p of corners) star(ctx,(p[0]*.68+center[0]*.32)*r,(p[1]*.68+center[1]*.32)*r,r*.085);
      }
      ctx.transform(u[0],u[1],v[0],v[1],center[0]*r,center[1]*r);
      const size=face.size*r;
      const label=String(face.label);
      ctx.font='bold '+size*(face.label>=10?1.1:1.4)+'px Georgia,serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.strokeStyle='#190f12';ctx.lineWidth=Math.max(1,r*.058);
      ctx.strokeText(label,0,size*.055);
      const gold=ctx.createLinearGradient(0,-size*.55,0,size*.65);
      gold.addColorStop(0,'#fffde3');gold.addColorStop(.45,'#ffeebc');gold.addColorStop(1,accent);
      ctx.fillStyle=gold;ctx.fillText(label,0,size*.055);
      if(die.sides>=9 && (face.label===6 || face.label===9)) ctx.fillRect(-size*.2,size*.61,size*.4,Math.max(1,size*.05));
      ctx.restore();
    }
  }
  let stop;
  window.animateDice=({dice,sides,omitted=null,dropped=[]})=>{
    stop?.();
    if(!dice.length || typeof requestAnimationFrame!=='function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(!ctx || typeof ctx.drawImage!=='function') return;
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;inset:0;z-index:2147483646;pointer-events:none;width:100%;height:100%';
    const theme=getComputedStyle(document.documentElement);
    const colors=Object.fromEntries(['accent','surface','bg','text','muted'].map(key=>[key,theme.getPropertyValue('--'+key).trim()]));
    const width=innerWidth,height=innerHeight,dpr=Math.min(devicePixelRatio || 1,2);
    canvas.width=width*dpr;canvas.height=height*dpr;
    ctx.scale(dpr,dpr);
    const start=performance.now(),values=dice.concat(dropped);
    const random=variation(start);
    const {gap,centers}=landing(values.length,width,height,random);
    try { colors.tile=resin(colors.accent,random); } catch { return; }
    const pieces=values.map((value,i)=>({
      die:makeDie(value,sides,i,random()*tau),drop:i===omitted||i>=dice.length,
      x:centers[i][0],y:centers[i][1]
    }));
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
        const shadow=ctx.createRadialGradient(0,r*.3,0,0,r*.3,r*1.1);
        shadow.addColorStop(0,'rgba(0,0,0,'+(.87/(1+lift*.04))+')');
        shadow.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=shadow;ctx.fillRect(-1.1*r,-r,2.2*r,2.5*r);
        ctx.translate(0,-lift);
        drawDie(ctx,die,r,t,colors,drop && t>.82);
        if(drop && t===1) {
          ctx.strokeStyle=colors.muted;ctx.lineWidth=2.5;
          ctx.beginPath();ctx.moveTo(-r*.7,r*.7);ctx.lineTo(r*.7,-r*.7);ctx.stroke();
        }
        ctx.restore();
      });
      if(elapsed>=land && !settled && elapsed<land+2000) {
        settled=true;
        pause=setTimeout(()=>{frame=requestAnimationFrame(paint)},land+2000-elapsed);
      } else frame=requestAnimationFrame(paint);
    }
    frame=requestAnimationFrame(paint);
  };
})();
