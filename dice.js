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
    // Each die owns a horizontal interval throughout the throw.
    const pitch=1.22;
    const gap=Math.min(116,(width-24)/(count*pitch+.12),(height-40)/1.12);
    const lane=gap*pitch;
    const room=(width-count*lane-12)/2;
    const x0=width/2+(random()-.5)*Math.min(width*.43,2*room);
    const y0=height*(.415+.17*random());
    const slope=(random()-.5)*.32/Math.max(1,count-1);
    const centers=Array.from({length:count},(_,i)=>{
      const offset=i-(count-1)/2;
      const dy=slope*offset+(random()-.5)*.32;
      const y=Math.max(gap*.5+10,Math.min(height-gap*.5-10,y0+dy*gap));
      return [x0+offset*lane,y,(random()-.5)*gap*.16];
    });
    return {gap,centers,lane};
  }
  function lanePosition(x,offset,lane,r,lift) {
    // Bound the projected unit sphere including camera skew, perspective and lift.
    const extent=r*(1+lift*.075)*Math.hypot(1,.29)/(1-.046);
    const slack=lane*.49-extent;
    return x+slack*Math.tanh(offset/slack);
  }
  // A tinted shell around a single suspended cloud, visible through every facet.
  const finishes={
    Arcanum:  {base:[5,3,63],body:[11,45,160],flash:[34,222,255]},
    Cobalt:   {base:[0,25,66],body:[0,104,177],flash:[70,252,245]},
    Evergreen:{base:[0,40,37],body:[0,129,83],flash:[112,255,190]},
    Parchment:{base:[62,13,4],body:[183,56,5],flash:[255,202,80]}
  };
  function finish({palette}={}){
    return {...(finishes[palette] || finishes.Arcanum),ink:'#fff'};
  }
  // Sample one field in the solid's original coordinates, before orienting
  // the rolled face. Neighbouring planes meet at the same points in this field.
  function vein(x,y,z,phase) {
    const swirl=Math.sin(6*x+3*z+phase+Math.sin(4*y-3*z))+Math.sin(6*y-4*x+4*z+phase);
    const wisp=Math.sin(13*x+9*y-11*z+swirl*2+phase)+.45*Math.sin(29*y-25*x+21*z+swirl);
    const depth=Math.max(0,1.19-1.04*(x*x+y*y+z*z)+.09*wisp);
    return depth*Math.max(.09,.49+.245*swirl+.15*wisp);
  }
  const tiles=new Map();
  function resin(colors,die,face) {
    const {base,body,flash}=colors;
    // The core is shared by every viewing direction of this particular die.
    const key=[die.sides,die.slot,face?.value ?? 'core',body].join('/');
    if(tiles.has(key)) return tiles.get(key);
    const {center,right,up,extent}=face?.material ?? {
      center:[0,0,0],right:[1,0,0],up:[0,1,0],extent:.72
    };
    const tile=document.createElement('canvas'),n=die.sides>=12 ? 72 : 96;
    tile.width=tile.height=n;
    const g=tile.getContext('2d'),image=g.createImageData(n,n);
    const phase=1.3+die.slot*2.39;
    const random=variation(phase+(face?.value ?? 0)*13);
    for(let j=0;j<n;j++) for(let i=0;i<n;i++){
      const u=((i+.5)*2/n-1)*extent,v=((j+.5)*2/n-1)*extent;
      const x=center[0]+u*right[0]+v*up[0];
      const y=center[1]+u*right[1]+v*up[1];
      const z=center[2]+u*right[2]+v*up[2];
      // Blend the outer wisps with a sample along the same ray towards the core.
      // Pool light in the dense wisps and let the gaps fall into deep resin.
      const density=face
        ? .64*vein(x,y,z,phase)+.36*vein(.54*x,.54*y,.54*z,phase)
        : .46*vein(x,y,0,phase)+.22*vein(x,y,-.18,phase)+.22*vein(x,y,.18,phase);
      const mist=Math.min(1.05,.045+.14*density+1.09*density*density);
      const grain=random(),dust=grain>.991 ? 1.65 : grain>.93 ? .7 : grain*.18;
      const glow=mist*(.44+grain*.38+dust*1.5);
      const at=4*(j*n+i);
      for(let k=0;k<3;k++){
        image.data[at+k]=base[k]+(body[k]-base[k])*(.065+.74*mist)+
          (flash[k]-body[k]*.65)*glow+mist*dust*87;
      }
      // Fade the inner layer toward the rim, preserving the rotating surface.
      const depth=face ? 1 : Math.max(0,1-(x*x+y*y)/(.72*.72));
      image.data[at+3]=face ? 255 : 143*depth*depth*(3-2*depth);
    }
    g.putImageData(image,0,0);
    if(tiles.size>=128) tiles.delete(tiles.keys().next().value);
    tiles.set(key,tile);
    return tile;
  }
  // A twisted ribbon of inclusions fixed in the acrylic, in die-local space.
  function suspendedGlitter(seed) {
    const random=variation(seed);
    return Array.from({length:150},()=>{
      const x=random()-.5,z=random()-.5;
      const y=.18*Math.sin(6*x+seed+3*z)+.48*(random()-.5);
      const scale=.46/Math.sqrt(.26+x*x+y*y+z*z);
      return {point:[x*scale,y*scale,z*scale],size:.009+.017*random(),shine:random()};
    });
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
      points:points.map(orient),sides,slot:i,
      faces:faces.map(f=>({...f,center:orient(f.center),n:orient(f.n),right:orient(orientFace(f)),up:orient(cross(f.n,orientFace(f))),
        material:{center:f.center,right:orientFace(f),up:cross(f.n,orientFace(f)),
          extent:1.1*Math.max(...f.ids.map(id=>Math.hypot(...sub(points[id],f.center))))},
        top:f===top,label:f===top?value:1+(f.value-1)%sides})),
      glitter:sides===6 ? suspendedGlitter(1.3+i*2.39).map(f=>({...f,point:orient(f.point)})) : null,
      spin:Math.sin(start+i*5),direction:Math.cos(start+i*3)>0?1:-1
    };
  }
  // Round the solid as a smaller polyhedron swept by a sphere. Shared edges
  // become cylindrical strips, and corners become spherical triangle fans.
  function roundMesh(die) {
    const bevel=die.sides===6 ? .028 : .034;
    const shrink=1-bevel/dot(die.faces[0].center,die.faces[0].n);
    const edges=new Map(), corners=die.points.map(()=>[]), patches=[];
    const vertex=(i,n)=>({p:die.points[i].map((x,k)=>x*shrink+n[k]*bevel),n});
    const arc=(a,b,t)=>unit(a.map((x,k)=>x*(1-t)+b[k]*t));
    for(const face of die.faces){
      face.rim=face.ids.map(id=>vertex(id,face.n));
      face.ids.forEach((i,k)=>{
        const j=face.ids[(k+1)%face.ids.length];
        const key=Math.min(i,j)+','+Math.max(i,j);
        const other=edges.get(key);
        if(!other) return edges.set(key,face.n);
        const steps=die.sides===6?8:4;
        let prev=other;
        for(let s=1;s<=steps;s++){
          const n=arc(other,face.n,s/steps);
          const a=vertex(i,prev),b=vertex(j,prev),c=vertex(j,n),d=vertex(i,n);
          patches.push([a,b,c,d]);
          corners[i].push([a,d]); corners[j].push([b,c]);
          prev=n;
        }
      });
    }
    corners.forEach((pairs,i)=>{
      const apex=vertex(i,unit(die.points[i]));
      for(const pair of pairs) patches.push([...pair,apex]);
    });
    die.patches=patches.map(vertices=>({vertices,normal:unit(average(vertices.map(v=>v.n)))}));
    die.shrink=shrink;
    die.bevel=bevel;
    return die;
  }
  // Keep nearby dice visually distinct without forcing alternating left/right tilts.
  function landingYaw(previous,random) {
    const clear=angle=>previous.every(other=>Math.abs(angle-other)>.20);
    for(let attempt=0;attempt<12;attempt++){
      const angle=(random()-.5)*1.08;
      if(clear(angle)) return angle;
    }
    // At most two previous angles, each able to exclude only one of these.
    return [-.54,0,.54].find(clear);
  }
  // The last quarter turn pivots around a bottom edge before rocking flat.
  function pose(die,t,rebound=false,charged=false) {
    // Turn into the landing direction during the bounce, before the final pivot.
    const bounce=Math.max(0,Math.min(1,(t-.43)/.25));
    const yaw=(die.yaw ?? die.spin*.54)-(die.deflection ?? 0)*(1-bounce)**2;
    const remaining=Math.max(0,(.68-t)/.68);
    const settle=Math.min(1,Math.max(0,(t-.68)/.19));
    const rock=Math.max(0,(t-.87)/.13);
    const tip=die.sides===6?tau/4:1.02;
    // Reverse the roll at the top rail and pivot onto the result from above.
    const outbound=Math.max(0,1-t/.43);
    const returnPhase=Math.min(1,remaining*.68/.25);
    const ax=rebound
      ? tip*(1-settle)+3.6*returnPhase-(tau+die.spin)*outbound-.13*4*rock*(1-rock)
      : -tip*(1-settle)-(tau*(charged ? 1.1 : 1.7)+die.spin)*(.54*remaining+.46*remaining**1.72)+.13*4*rock*(1-rock);
    const ay=die.direction*remaining**1.6*4.3;
    const az=yaw+die.direction*remaining**1.7*2.4;
    const [a,b,c,d,e,f]=[Math.cos(ax),Math.sin(ax),Math.cos(ay),Math.sin(ay),Math.cos(az),Math.sin(az)];
    function rotate([x,y,z]){
      const u=c*x+d*(b*y+a*z),v=a*y-b*z;
      return [e*u-f*v,f*u+e*v,-d*x+c*(b*y+a*z)];
    }
    const height=die.bevel-die.shrink*Math.min(...die.points.map(p=>rotate(p)[2]));
    const half=die.shrink/Math.sqrt(3);
    const pivot=half*(1-Math.cos(ax)+Math.abs(Math.sin(ax)));
    const travel=t<.68?(rebound?-1:1)*half*(1-Math.cos(tip)+Math.sin(tip)):Math.sign(-ax)*pivot;
    return {rotate,height,dx:-Math.sin(yaw)*travel,dy:Math.cos(yaw)*travel};
  }
  // A shared overhead camera and studio lights keep the table level.
  function drawDie(ctx,die,r,pose,colors,dim,camera) {
    const {rotate}=pose;
    const view=([x,y,z])=>[r*(x-camera[0]*z)/(1-z*.046),r*(y-camera[1]*z)/(1-z*.046)];
    const visible=n=>n[2]+n[0]*camera[0]+n[1]*camera[1];
    const {base,body,flash,ink}=colors;
    const dark='rgb('+base.join(',')+')';
    const key=[-.48,-.63,.61];
    const half=unit([key[0]+camera[0],key[1]+camera[1],key[2]+1]);
    function path(points){
      ctx.beginPath();
      for(const p of points) ctx.lineTo(p[0],p[1]);
      ctx.closePath();
    }
    ctx.lineJoin='round';
    // Seal antialiasing seams between the rounded facets.
    const outline=die.points.map(p=>view(rotate(p).map(x=>x*die.shrink)));
    ctx.strokeStyle=dark;ctx.lineWidth=r*die.bevel*1.91;
    ctx.fillStyle=dark;
    for(const face of die.faces) {
      path(face.ids.map(id=>outline[id]));ctx.fill();ctx.stroke();
    }
    // The longer view through the middle catches more suspended light.
    const attenuation=ctx.createRadialGradient(0,0,r*.12,0,0,r*.95);
    attenuation.addColorStop(0,'rgba('+base.join(',')+',0)');
    attenuation.addColorStop(.54,'rgba('+base.join(',')+',.2)');
    attenuation.addColorStop(1,'rgba('+base.join(',')+',.72)');
    // Approximate light bending through the lit facets. Shift the pool of
    // transmitted light as each facet turns toward the studio light.
    const focus=[0,0,0];
    let weight=0;
    for(const face of die.faces){
      const n=rotate(face.n), intensity=Math.max(0,dot(n,key))**6;
      for(let j=0;j<3;j++) focus[j]+=n[j]*intensity;
      weight+=intensity;
    }
    const [fx,fy]=view(focus.map((v,j)=>-.24*key[j]-.34*v/weight));
    const transmitted=ctx.createRadialGradient(fx,fy,0,fx,fy,r*.54);
    transmitted.addColorStop(0,'rgba('+flash.join(',')+',.22)');
    transmitted.addColorStop(.48,'rgba('+flash.join(',')+',.09)');
    transmitted.addColorStop(1,'rgba('+flash.join(',')+',0)');
    // Map the pattern through the same rotating basis as the engraved numeral.
    for(const face of die.faces){
      if(visible(rotate(face.n))<.046*dot(face.n,face.center)) continue;
      const center=rotate(face.center),[cx,cy]=view(center);
      const axis=v=>{
        const [x,y,z]=rotate(v),d=1-.046*center[2];
        return [(r*(x-camera[0]*z)+.046*cx*z)/d,(r*(y-camera[1]*z)+.046*cy*z)/d];
      };
      const u=axis(face.right),v=axis(face.up),e=face.material.extent;
      path(face.rim.map(vertex=>view(rotate(vertex.p))));
      ctx.save();ctx.clip();
      ctx.transform(u[0],u[1],v[0],v[1],cx,cy);
      ctx.drawImage(resin(colors,die,face),-e,-e,2*e,2*e);
      ctx.restore();
      ctx.fillStyle=attenuation;ctx.fill();
      ctx.fillStyle=transmitted;ctx.fill();
    }
    // A small optical shift keeps the core behind the faster moving foreground.
    // Clip once for the whole solid so no new cloud appears at a face boundary.
    {
      ctx.save();
      ctx.beginPath();
      for(const face of die.faces){
        if(visible(rotate(face.n))<.046*dot(face.n,face.center)) continue;
        ctx.moveTo(...outline[face.ids[0]]);
        for(const id of face.ids.slice(1)) ctx.lineTo(...outline[id]);
        ctx.closePath();
      }
      ctx.clip();
      ctx.save();
      const [sx,sy,twist]=rotate([.046,-.032,.053]);
      const [dx,dy]=view([sx,sy,twist]);
      const radius=r*(die.sides===6 ? .72 : .85);
      ctx.transform(1,-2*twist,2*twist,1,dx,dy);
      ctx.drawImage(resin(colors,die),-radius,-radius,2*radius,2*radius);
      ctx.restore();
      ctx.save();
      ctx.globalCompositeOperation='screen';
      const opacity=ctx.globalAlpha;
      for(const {point,size,shine} of die.glitter ?? []){
        const p=rotate(point),[x,y]=view(p);
        const width=r*size*(1+.75*p[2]);
        const depth=.5+p[2];
        ctx.fillStyle='rgb('+flash.join(',')+')';
        if(shine>.86){
          const glow=ctx.createRadialGradient(x,y,0,x,y,r*.125);
          glow.addColorStop(0,ctx.fillStyle);
          glow.addColorStop(1,'transparent');
          ctx.globalAlpha=opacity*depth*.27;
          ctx.save();
          ctx.fillStyle=glow;
          ctx.fillRect(x-r*.125,y-r*.125,r*.25,r*.25);
          ctx.restore();
        }
        ctx.globalAlpha=opacity*depth*(.4+.65*shine);
        ctx.fillRect(x,y,width,width);
      }
      ctx.restore();
      ctx.restore();
    }
    for(const patch of die.patches){
      const n=rotate(patch.normal);
      if(visible(n)<0) continue;
      const diffuse=Math.max(0,dot(n,key));
      const light=Math.max(0,dot(n,half));
      const strip=Math.exp(-145*(n[0]+.49)**2)*Math.max(0,n[2]);
      const glint=230*light**48+148*strip+115*Math.max(0,n[0]*.9+n[2]*.43)**28;
      const rim=(1-Math.min(1,visible(n)))**4;
      const col='rgb('+base.map((c,j)=>(1-dim)*(c+(body[j]-c)*(.29+.34*diffuse)
        +flash[j]*(.055+.19*rim)+glint*(.72+flash[j]/850))).join(',')+')';
      path(patch.vertices.map(v=>view(rotate(v.p))));
      ctx.fillStyle=ctx.strokeStyle=col;ctx.lineWidth=.32;ctx.fill();ctx.stroke();
    }
    for(const face of die.faces){
      const n=rotate(face.n),facing=visible(n);
      if(facing<.046*dot(face.n,face.center)) continue;
      const center=rotate(face.center),[cx,cy]=view(center);
      const axis=v=>{
        const [x,y]=view(center.map((c,k)=>c+v[k]));
        return [x-cx,y-cy];
      };
      const u=axis(rotate(face.right)),v=axis(rotate(face.up));
      const light=Math.max(0,dot(n,key));
      path(face.rim.map(vertex=>view(rotate(vertex.p))));
      ctx.save();ctx.clip();
      ctx.fillStyle='rgba('+base.join(',')+','+(.38-.22*light-.13*Math.max(0,facing))+')';ctx.fill();
      ctx.strokeStyle='rgba('+flash.join(',')+','+(die.glitter ? .08+.14*light : .35)+')';ctx.lineWidth=.58;ctx.stroke();
      const sheen=ctx.createLinearGradient(cx-r*.56,cy-r*.55,cx+r*.45,cy+r*.48);
      const gloss=Math.max(0,dot(n,half))**18;
      sheen.addColorStop(0,'rgba(248,253,255,'+(.008+gloss*.105)+')');
      sheen.addColorStop(.43,'rgba(220,241,255,'+(.001+gloss*.008)+')');
      sheen.addColorStop(1,'rgba(2,0,10,.23)');
      ctx.fillStyle=sheen;ctx.fill();
      if(facing>.09){
        ctx.save();
        ctx.transform(u[0]/r,u[1]/r,v[0]/r,v[1]/r,cx,cy);
        const size=face.size*r*(die.sides===6 ? .8 : die.shrink);
        const label=String(face.label);
        ctx.font='500 '+size*(face.label>=10?1.12:1.48)+'px Arial,sans-serif';
        ctx.textAlign='center';ctx.textBaseline='middle';
        if(die.sides===6){
          // Project the studio light into the face plane. The lip facing
          // the light shades the recess, and the opposite lip catches light.
          const lx=dot(rotate(face.right),key),ly=dot(rotate(face.up),key);
          const dx=lx*size*.044,dy=ly*size*.044;
          const baseline=size*.055;
          ctx.globalAlpha*=.48+.52*Math.min(1,facing**2+.12*light);
          ctx.lineWidth=size*.045;
          ctx.strokeStyle='rgba(226,245,255,'+(.22+.36*light)+')';
          ctx.strokeText(label,-dx,baseline-dy);
          ctx.strokeStyle='rgba(2,6,24,.72)';
          ctx.strokeText(label,dx,baseline+dy);
          const enamel=ctx.createLinearGradient(lx*size,ly*size,-lx*size,-ly*size);
          enamel.addColorStop(0,'#b9c7db');
          enamel.addColorStop(.45,ink);
          enamel.addColorStop(1,'#edf5ff');
          ctx.fillStyle=enamel;
          ctx.fillText(label,0,baseline);
        } else {
          ctx.strokeStyle='rgba(2,3,15,.82)';ctx.lineWidth=Math.max(.9,size*.07);
          ctx.strokeText(label,0,size*.045);
          ctx.globalAlpha*=.32+.68*Math.min(1,facing**2+.12*light);
          ctx.fillStyle=ink;ctx.fillText(label,0,size*.06);
        }
        if(die.sides>=9 && (face.label===6 || face.label===9)) ctx.fillRect(-size*.2,size*.66,size*.4,Math.max(1,size*.05));
        ctx.restore();
      }
      if(dim) {
        ctx.fillStyle='rgba(0,0,0,'+dim+')';
        ctx.fill();
      }
      ctx.restore();
    }
  }
  const maxHold=800, tapTime=160;
  const powerFor=ms=>Math.max(0,Math.min(1,(ms-tapTime)/(maxHold-tapTime)));
  function pulse(ms){
    try { window.navigator?.vibrate?.(ms); } catch { /* Device policy may disable haptics. */ }
  }
  let held,released,power=0;
  function clearHold(){
    if(!held) return;
    cancelAnimationFrame(held.frame);
    delete held.button.dataset.charge;
    delete held.button.dataset.beat;
    held.button.style.removeProperty('--draw');
    held=null;
  }
  function chargeFrame(){
    const h=held;
    if(!h || !h.button.isConnected) return clearHold();
    const ms=performance.now()-h.start;
    const level=powerFor(ms);
    if(level>0){
      h.button.style.setProperty('--draw',String(level));
      h.button.dataset.charge=level===1 ? 'full' : 'drawing';
    }
    // Drive both cues from the same frame so they stay in phase.
    if(level===1){
      if(ms>=h.next){
        h.button.dataset.beat='on';
        pulse(6);
        h.next=ms+80;
        h.off=ms+36;
      } else if(ms>=h.off) delete h.button.dataset.beat;
    }
    h.frame=requestAnimationFrame(chargeFrame);
  }
  const rollButton=e=>e.target.closest?.('button[data-roll-charge]:enabled');
  document.addEventListener?.('pointerdown',e=>{
    if(!e.isPrimary || e.button!==0) return;
    clearHold();
    released=null;
    const button=rollButton(e);
    if(!button || ['minimum','maximum'].includes(button.form?.elements?.mode?.value)) return;
    button.setPointerCapture?.(e.pointerId);
    held={button,id:e.pointerId,start:performance.now(),next:maxHold};
    chargeFrame();
  },true);
  document.addEventListener?.('contextmenu',e=>{if(rollButton(e)) e.preventDefault()},true);
  document.addEventListener?.('pointerup',e=>{
    if(held?.id!==e.pointerId) return;
    const {button,start}=held;
    clearHold();
    const now=performance.now(),box=button.getBoundingClientRect();
    const inside=e.clientX>=box.left && e.clientX<=box.right && e.clientY>=box.top && e.clientY<=box.bottom;
    const level=powerFor(now-start);
    if(inside && !level) return; // Normal taps use the native click.
    released={button,now};
    if(!inside || button.disabled || !button.isConnected || !button.form) return;
    // Long presses can suppress the mobile click. Submit directly on release.
    power=level;
    try { button.form.requestSubmit(button); }
    finally { power=0; }
  },true);
  document.addEventListener?.('click',e=>{
    if(!released || rollButton(e)!==released.button || (!e.detail && !e.pointerType)) return;
    if(performance.now()-released.now<700) e.preventDefault();
    released=null;
  },true);
  function cancelCharge(){
    clearHold();
    released=null;
    power=0;
  }
  document.addEventListener?.('pointercancel',cancelCharge,true);
  document.addEventListener?.('visibilitychange',cancelCharge);
  window.addEventListener?.('blur',cancelCharge);

  // Spend the extra travel on the way up first. Only reflect the unused
  // distance after contact, losing some energy at the edge.
  function throwPath(y,height,gap,charge){
    const limit=gap*.56;
    const projected=y-height*.94*charge;
    if(!charge || projected>=limit) return {y:projected,rebound:false};
    return {y:limit+(limit-projected)*.78,rebound:true};
  }
  // A different die can finish first on each throw. Keep large pools compact.
  function settleOrder(count,random){
    const order=Array.from({length:count},(_,i)=>i);
    for(let i=count-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    return order;
  }
  let stop;
  window.animateDice=({dice,sides,omitted=null,dropped=[]},onLand)=>{
    const charge=power;
    power=0;
    stop?.();
    if(!dice.length || typeof requestAnimationFrame!=='function' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    if(!ctx || typeof ctx.drawImage!=='function') return;
    canvas.setAttribute('aria-hidden','true');
    canvas.style.cssText='position:fixed;inset:0;z-index:2147483646;pointer-events:none;width:100%;height:100%';
    const colors=finish(document.documentElement?.dataset);
    const width=innerWidth,height=innerHeight,dpr=Math.min(devicePixelRatio || 1,2);
    canvas.width=width*dpr;canvas.height=height*dpr;
    ctx.scale(dpr,dpr);
    const start=performance.now(),values=dice.concat(dropped);
    const random=variation(start);
    const {gap,centers,lane}=landing(values.length,width,height,random);
    const pieces=values.map((value,i)=>({
      die:roundMesh(makeDie(value,sides,i,random()*tau)),drop:i===omitted||i>=dice.length,
      x:centers[i][0],jitter:centers[i][2],...throwPath(centers[i][1],height,gap,charge)
    }));
    document.body.append(canvas);
    let frame,pause,settled=false;
    function reveal(){
      if(settled) return;
      settled=true;
      onLand?.();
    }
    stop=()=>{
      if(!settled) pulse(0);
      clearTimeout(pause);
      cancelAnimationFrame(frame);
      canvas.remove();
      stop=null;
    };
    const duration=850+110*charge;
    const order=settleOrder(pieces.length,random);
    const delay=i=>Math.min(order[i],5)*42;
    const stops=[];
    let land=duration;
    for(let i=0;i<pieces.length;i++){
      if(i) land+=Math.round((80+random()*35)*Math.min(1,3/(pieces.length-1)));
      stops.push(land);
    }
    // Use one timeline per die for both its flight and the motor pulses.
    // Jitter each round of contacts independently, keeping nearby taps distinct.
    let first=duration*(.43-.09*charge)+(random()-.5)*74;
    let second=duration*(.68+.07*charge)+(random()-.5)*84;
    let contacts=0;
    const timelines=stops.map((stop,index)=>{
      if(index){
        const spacing=Math.min(1,5/(pieces.length-1));
        first+=(26+random()*37)*spacing;
        second=Math.max(first+85,second+(24+random()*40)*spacing);
      }
      const lift1=.78+.44*random();
      const lift2=.68+.64*random();
      // A normal throw may roll out immediately or skip once or twice.
      // Keep a minimum of five real contacts including each die's stop.
      const solo=pieces.length===1;
      const minimum=pieces.length===2 && index===1 && contacts===1 ? 2 : 1;
      const count=solo ? 3 : charge ? 2 : Math.max(minimum,1+Math.floor(random()*3));
      contacts+=count;
      const hits=[{phase:.43,at:first,ms:Math.round((3+5*charge)*lift1)}];
      if(count===3){
        const split=.54+.08*random();
        hits.push({phase:.43+.25*split,at:first+(second-first)*split,ms:2});
      }
      if(count>1) hits.push({phase:.68,at:second,ms:Math.max(1,Math.round((2+3*charge)*lift2))});
      // A lone die also taps as the final face lands, before its settling rock.
      if(solo) hits.push({phase:.87,at:second+(stop-second)*(.19/.32),ms:2});
      return {first,second,stop,lift1,lift2,hits};
    });
    pieces.forEach(({die,rebound},i)=>{
      const {lift2}=timelines[order[i]];
      die.yaw=landingYaw(pieces.slice(Math.max(0,i-2),i).map(p=>p.die.yaw),random);
      die.deflection=die.direction*(rebound?-1:1)*lift2*.16;
    });
    const impacts=timelines.flatMap(({hits,stop})=>[
      ...hits,{at:stop,ms:2}
    ]).sort((a,b)=>a.at-b.at);
    // Send one motor timeline so slow frames cannot drop contacts, and a
    // second die cannot interrupt the first die's pulse. Start with silence.
    const pattern=[0];
    let cursor=performance.now()-start;
    for(const hit of impacts){
      const gap=Math.max(10,Math.ceil(hit.at-cursor));
      const length=Math.max(2,hit.ms);
      pattern.push(gap,length);
      cursor+=gap+length;
    }
    if(!document.hidden) pulse(pattern);
    const fadeStart=land+1500, fadeDuration=320, fadeEnd=fadeStart+fadeDuration;
    let previous=-Infinity;
    function paint(now) {
      try { drawFrame(now); }
      catch (error) { stop(); reveal(); console.warn('Dice animation stopped',error); }
    }
    function drawFrame(now) {
      const elapsed=now-start;
      if(elapsed>=fadeEnd || width!==innerWidth) { stop(); reveal(); return; }
      ctx.clearRect(0,0,width,height);
      ctx.globalAlpha=Math.min(1,(fadeEnd-elapsed)/fadeDuration);
      pieces.forEach(({die,x,y,jitter,drop,rebound},i)=>{
        const {first,second,stop:finish,lift1,lift2,hits}=timelines[order[i]];
        const startAt=delay(i);
        // Show the actual contact pose on the frame that triggers its pulse.
        const contact=at=>previous<at && elapsed>=at && elapsed-at<45;
        const impact=hits.find(hit=>contact(hit.at));
        const t=elapsed>=finish ? 1
          : impact ? impact.phase
          : elapsed<first ? .43*Math.max(0,elapsed-startAt)/(first-startAt)
          : elapsed<second ? .43+.25*(elapsed-first)/(second-first)
          : .68+.32*(elapsed-second)/(finish-second);
        const motion=pose(die,t,rebound,charge>0);
        const r=gap*.44;
        const approach=Math.max(0,(.68-t)/.68);
        if(rebound) motion.dy*=Math.min(1,Math.max(0,(y-gap*.56)/r));
        let lift=0;
        const arc=hits.findIndex(hit=>hit.phase>t);
        if(arc===0) lift=4*t*(.43-t)*8*lift1;
        if(arc>0){
          const from=hits[arc-1].phase,to=hits[arc].phase;
          const fraction=(t-from)/(to-from);
          const peak=hits.length===2 ? .0625*(5+4*charge) : arc===1 ? .28 : arc===2 ? .16 : .08;
          lift=4*fraction*(1-fraction)*peak*lift2;
        }
        let py=y+approach*(.38+.62*approach)*(height-y+gap)+r*motion.dy;
        const z=lift+motion.height;
        const cameraY=v=>Math.max(-.29,Math.min(.29,.15+(height/2-v)*.046/r));
        if(rebound && t<.68){
          // Account for the rotated silhouette and the camera's vertical offset.
          const top=cameraY(r);
          const edge=r*(die.bevel+Math.max(...die.points.map(p=>{
            const [,v,w]=motion.rotate(p);
            return die.shrink*(top*w-v)/(1-.046*w);
          })))*(1+lift*.075)+2;
          const start=height+gap;
          const end=y+r*motion.dy;
          const target=end-cameraY(end)*r*motion.height;
          const center=t<=.43
            ? edge+(start-edge)*(1-t/.43)*(1-.18*t/.43)
            : edge+(target-edge)*(1-((.68-t)/.25)**1.45);
          py=center+cameraY(center)*r*z;
          py=center+cameraY(py)*r*z;
        }
        const offset=jitter+approach**1.5*die.spin*gap*.2+r*motion.dx;
        const center=lanePosition(x,offset,lane,r,lift);
        const camera=[Math.max(-.29,Math.min(.29,(width/2-center)*.046/r)),cameraY(py)];
        const px=center+camera[0]*r*z;
        ctx.save();
        ctx.translate(px,py);
        for(const contact of [false,true]){
          const radius=r*(contact ? .84 : 1.04+lift*.38);
          const x=r*(contact?0:.29*z),y=r*(contact?0:.42*z);
          const shadow=ctx.createRadialGradient(x,y,0,x,y,radius);
          const opacity=(contact ? .97 : .73)/(1+lift*(contact?15:1.6));
          shadow.addColorStop(0,'rgba(0,0,0,'+opacity+')');
          shadow.addColorStop(.54,'rgba(0,0,0,'+opacity*.72+')');
          shadow.addColorStop(1,'rgba(0,0,0,0)');
          ctx.fillStyle=shadow;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
        }
        ctx.translate(-camera[0]*r*z,-camera[1]*r*z);
        // Shade the discarded die as it settles, keeping the acrylic opaque.
        const dim=drop ? .56*Math.max(0,(t-.82)/.18) : 0;
        drawDie(ctx,die,r*(1+lift*.075),motion,colors,dim,camera);
        ctx.restore();
      });
      previous=elapsed;
      if(elapsed>=land) reveal();
      if(elapsed>=land && elapsed<fadeStart) {
        pause=setTimeout(()=>{frame=requestAnimationFrame(paint)},fadeStart-elapsed);
      } else frame=requestAnimationFrame(paint);
    }
    frame=requestAnimationFrame(paint);
    return true;
  };
})();
