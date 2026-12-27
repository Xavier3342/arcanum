const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('./dice.js'),'utf8');

function overlay(probe,width=390){
  let now=0;
  const events={},pulses=[],positions=[],progress=[],patterns=[];
  let scheduled=[];
  function vibrate(pattern){
    scheduled=[];
    if(!Array.isArray(pattern)){
      if(pattern) pulses.push(pattern);
      return;
    }
    patterns.push(pattern);
    let at=now;
    for(let i=0;i<pattern.length;i++){
      if(i%2===0 && pattern[i]) scheduled.push({at,ms:pattern[i]});
      at+=pattern[i];
    }
  }
  let frame,timer,canvas,texture,reduced=false;
  const faces=[];
  const ctx=new Proxy({globalAlpha:1,translate(x,y){positions.push([x,y])},createLinearGradient:()=>({addColorStop(){}}),
    createRadialGradient:()=>({addColorStop(){}}),getImageData:()=>({data:[255,180,130,255]}),
    putImageData(image){texture=image.data},createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    measureText:()=>({width:100}),fillText(text){faces.push(text)}},
    {get:(obj,key)=>obj[key]??(()=>{})});
  const angles=[];
  const env={Math,angles,progress,performance:{now:()=>now},innerWidth:width,innerHeight:844,devicePixelRatio:2,
    getComputedStyle:()=>({getPropertyValue:()=>'#ffffff'}),
    window:{navigator:{vibrate},matchMedia:()=>({matches:reduced})},
    document:{addEventListener:(name,fn)=>events[name]=fn,createElement:()=>({style:{},setAttribute(){},getContext:()=>ctx,remove(){canvas=null}}),
      body:{append(el){canvas=el}}},
    requestAnimationFrame(fn){frame=fn},cancelAnimationFrame(){frame=null},
    setTimeout(fn,delay){timer={fn,delay}},clearTimeout(){timer=null}};
  env.probe=probe;
  const script=probe ? source.replace('function drawDie(', 'const drawDie=probe; function unusedDrawDie(') : source;
  vm.runInNewContext(script.replace('const motion=pose(die,t,rebound,charge>0);','progress.push(t);const motion=pose(die,t,rebound,charge>0);if(t===1){const [x,y]=motion.rotate([1,0,0]);angles.push(Math.atan2(y,x))}').replace('window.animateDice=', 'window.resin=resin;window.throwPath=throwPath;window.model=(s,v,i)=>roundMesh(makeDie(v,s,i,i*1.7));window.pose=pose;window.finish=finish;window.mesh=polyhedron;window.layout=(count,w,h,seed)=>landing(count,w,h,variation(seed));window.animateDice='),env);
  return {resin:env.window.resin,angles,patterns,progress,throwPath:env.window.throwPath,events,pulses,positions,time:ms=>{now=ms},finish:env.window.finish,model:env.window.model,pose:env.window.pose,roll:env.window.animateDice,mesh:env.window.mesh,layout:env.window.layout,paint:ms=>{
      while(scheduled.length && scheduled[0].at<=ms) pulses.push(scheduled.shift().ms);
      frame(ms);
    },faces,
    texture:()=>texture,timer:()=>timer,canvas:()=>canvas,reduce:()=>{reduced=true}};
}
test('standard dice have a distinct face for each possible value',()=>{
  const app=overlay();
  for(const sides of [4,6,8,10,12,20]){
    const faces=app.mesh(sides).faces;
    assert.deepEqual(Array.from(faces,f=>f.value).sort((a,b)=>a-b),Array.from({length:sides},(_,i)=>i+1));
    assert.ok(faces.every(f=>f.size>0));
  }
});
test('overlay passes through taps, holds, fades, cleans up and respects reduced motion',()=>{
  const app=overlay(),roll={dice:[3,4],sides:6,mod:2,total:9};
  app.roll(roll);
  assert.match(app.canvas().style.cssText,/pointer-events:none/);
  app.paint(150);
  app.paint(980);
  assert.ok(app.faces.includes('3') && app.faces.includes('4'));
  assert.ok(app.faces.every(label=>/^\d+$/.test(label)));
  const end=980+app.timer().delay;
  assert.ok(end>=2430 && end<=2465);
  app.timer().fn();
  app.paint(end+160);
  assert.ok(app.canvas());
  app.paint(end+320);
  assert.equal(app.canvas(),null);
  app.roll(roll);
  app.paint(950);
  const previous=app.canvas();
  app.roll(roll);
  assert.notEqual(app.canvas(),previous);
  assert.equal(app.timer(),null);
  app.reduce();
  app.roll(roll);
  assert.equal(app.canvas(),null);
});
test('landings vary without overlapping or leaving the viewport',()=>{
  const {layout}=overlay();
  for(const [w,h] of [[320,640],[390,844],[844,390],[1280,800]]){
    const positions=new Set();
    for(let seed=0;seed<50;seed++){
      for(const count of [1,2,3,5,10,20,40]){
        const {centers,gap}=layout(count,w,h,seed);
        const r=gap*.44;
        if(count===2) positions.add(centers[0].map(Math.round).join(','));
        centers.forEach(([x,y],i)=>{
          assert.ok(x>=r && x<=w-r && y>=r && y<=h-r);
          for(const [a,b] of centers.slice(0,i)) assert.ok(Math.hypot(a-x,b-y)>=2*r);
        });
      }
    }
    assert.ok(positions.size>40);
  }
});
test('each settled die presents the rolled face parallel to the screen',()=>{
  const {model,pose}=overlay();
  for(const sides of [4,6,8,10,12,20]) for(let value=1;value<=sides;value++){
    const die=model(sides,value,value);
    const top=die.faces.find(f=>f.top);
    assert.equal(top.label,value);
    const landed=pose(die,1);
    assert.ok(Math.abs(landed.rotate(top.n)[2]-1)<1e-8);
    assert.ok(Math.hypot(landed.dx,landed.dy)<1e-8);
    for(const t of [0,.24,.43,.68,.76,.87,.94,1]){
      const {height,rotate}=pose(die,t);
      const bottom=Math.min(...die.points.map(p=>rotate(p)[2]))*die.shrink-die.bevel;
      assert.ok(Math.abs(bottom+height)<1e-8);
    }
  }
});
test('all four acrylics keep white numbers in light and dark modes',()=>{
  const {finish}=overlay();
  const colors=new Set();
  for(const palette of ['Arcanum','Cobalt','Evergreen','Parchment']){
    const day=finish({palette,theme:'light'}),night=finish({palette,theme:'dark'});
    assert.deepEqual(day.body,night.body);
    assert.equal(day.ink,'#fff'); assert.equal(night.ink,'#fff');
    colors.add(day.body.join(','));
  }
  assert.equal(colors.size,4);
});
test('reveal fires once at the final landing, and never for a superseded roll',()=>{
  const app=overlay(),roll={dice:[3,4,5],sides:6};
  let reveals=0;
  app.roll(roll,()=>reveals++);
  app.paint(890);
  assert.equal(reveals,0);
  app.roll(roll,()=>reveals++);
  app.paint(1009);
  assert.equal(reveals,0);
  app.paint(1080);
  assert.equal(reveals,1);
  app.timer().fn();
  app.paint(2600);
  assert.equal(reveals,1);
  app.reduce();
  assert.equal(app.roll(roll),undefined);
});
test('resin is opaque, distinct per face and stable across rolls and results',()=>{
  const app=overlay(),colors=app.finish();
  const die=app.model(6,4,0),next=app.model(6,2,0);
  const textures=new Set();
  for(const face of die.faces){
    const tile=app.resin(colors,die,face);
    assert.ok(app.texture().every((v,i)=>i%4!==3 || v===255));
    textures.add(Buffer.from(app.texture()).toString('base64'));
    const same=next.faces.find(f=>f.label===face.label);
    assert.equal(app.resin(colors,next,same),tile);
  }
  assert.equal(textures.size,6);
});

test('neighboring material planes reconstruct the same 3D points on each edge',()=>{
  const app=overlay();
  for(const sides of [4,6,8,10,12,20]){
    const die=app.model(sides,3,1);
    const {points}=app.mesh(sides);
    for(const face of die.faces){
      const {center,right,up,extent}=face.material;
      for(const id of face.ids){
        const offset=points[id].map((x,i)=>x-center[i]);
        const project=axis=>axis.reduce((sum,x,i)=>sum+x*offset[i],0);
        const u=project(right),v=project(up);
        assert.ok(Math.max(Math.abs(u),Math.abs(v))<extent);
        offset.forEach((x,i)=>assert.ok(Math.abs(x-u*right[i]-v*up[i])<1e-8));
      }
    }
  }
});

test('light taps and capped holds roll once and reveal on landing',()=>{
  for(const hold of [90,480,800,5000]){
    const app=overlay(),button={isConnected:true,dataset:{},style:{setProperty(){},removeProperty(){}},
      getBoundingClientRect:()=>({left:0,right:50,top:0,bottom:50})};
    const event={target:{closest:()=>button},pointerId:1,isPrimary:true,button:0,clientX:20,clientY:20,detail:1};
    let count=0,landed=false,prevented=false;
    event.preventDefault=()=>{prevented=true};
    button.form={requestSubmit(target){
      assert.equal(target,button);
      count++;
      app.roll({dice:[5],sides:6},()=>{landed=true});
    }};
    app.events.pointerdown(event);
    app.time(hold);
    app.paint(hold);
    if(hold>=800) assert.equal(button.dataset.charge,'full');
    if(hold===90) assert.deepEqual(app.pulses,[]);
    app.events.pointerup(event);
    assert.equal(button.dataset.charge,undefined);
    assert.equal(count,hold===90?0:1);
    app.events.click(event);
    if(!prevented) button.form.requestSubmit(button);
    assert.equal(count,1);
    app.pulses.length=0;
    const charge=hold===90?0:hold===480?.5:1;
    const duration=850+110*charge;

    app.paint(hold+duration*.25);
    assert.deepEqual(app.pulses,[]);
    for(let ms=250;ms<duration;ms+=16) app.paint(hold+ms);
    assert.equal(landed,false);
    app.paint(hold+duration);
    assert.equal(landed,true);
    assert.equal(app.pulses.at(-1),2);
    assert.equal(app.pulses.length,5);
    assert.ok(app.pulses.every(ms=>ms>0 && ms<=(charge?10:4)));
    assert.equal(app.timer().delay,1500);
  }
});
test('pointer cancellation clears the charge display and stops hold pulses',()=>{
  const app=overlay(),button={isConnected:true,dataset:{},style:{setProperty(){},removeProperty(){}}};
  app.events.pointerdown({target:{closest:()=>button},pointerId:1,isPrimary:true,button:0});
  app.time(500);
  app.paint(500);
  assert.ok(button.dataset.charge);
  app.events.pointercancel();
  assert.equal(button.dataset.charge,undefined);
  assert.equal(app.canvas(),undefined);
});
test('only full charge flashes and vibrates, together, until release',()=>{
  const app=overlay(),button={isConnected:true,dataset:{},style:{setProperty(){},removeProperty(){}}};
  app.events.pointerdown({target:{closest:()=>button},pointerId:1,isPrimary:true,button:0});
  for(const ms of [200,450,799,800,845,880]){
    app.time(ms);
    app.paint(ms);
    assert.equal(Boolean(button.dataset.beat),ms===800 || ms===880);
    assert.equal(app.pulses.length,ms<800?0:ms<880?1:2);
  }
  app.events.pointercancel();
  assert.equal(button.dataset.beat,undefined);
});
test('contacts vary by throw and each tap coincides with a bounce or a separate stop',()=>{
  const patterns=new Set(),counts=new Set();
  for(const start of [0,312,958,2301,7021]){
    const app=overlay(),times=[];
    app.time(start);
    app.roll({dice:[3,5],sides:6});
    for(let time=0;time<990;time+=16){
      app.progress.length=0;
      app.paint(start+time);
      if(app.pulses.length===times.length) continue;
      assert.ok(app.progress.some(t=>t===.43 || t===.68 || (t>.56 && t<.59) || t===1));
      times.push(time);
    }
    counts.add(times.length);
    assert.deepEqual(app.pulses.slice(-2),[2,2]);
    assert.ok(times.at(-1)-times.at(-2)>=64);
    patterns.add(times.slice(0,4).join(','));
  }
  assert.ok(patterns.size>=4);
  assert.ok(counts.size>1);
});
test('a full throw reaches the top edge and rebounds to the middle',()=>{
  const app=overlay();
  const button={isConnected:true,dataset:{},style:{setProperty(){},removeProperty(){}},
    getBoundingClientRect:()=>({left:0,right:50,top:0,bottom:50}),
    form:{requestSubmit(){app.roll({dice:[4],sides:6})}}};
  const e={target:{closest:()=>button},pointerId:1,isPrimary:true,button:0,clientX:20,clientY:20};
  app.events.pointerdown(e);
  app.time(800);
  app.events.pointerup(e);
  const yAt=ms=>{
    app.positions.length=0;
    app.paint(800+ms);
    return app.positions[0][1]+app.positions[1][1];
  };
  const launch=yAt(100),rail=Math.min(...Array.from({length:14},(_,i)=>yAt(270+i*8))),back=yAt(510),rest=yAt(960);
  assert.ok(launch>500 && rail>24 && rail<60);
  assert.ok(rail<back && back<rest && rest>300 && rest<530);
});

test('charge adds proportional distance and only excess travel rebounds',()=>{
  const {throwPath}=overlay();
  const path=level=>throwPath(440,800,100,level);
  assert.equal(path(0).y,440);
  assert.equal(path(.25).y,252);
  assert.equal(path(.5).y,64);
  assert.equal(path(.5).rebound,false);
  assert.equal(path(.55).rebound,true);
  assert.ok(path(.55).y<path(.75).y && path(.75).y<path(1).y);
  assert.equal(throwPath(550,800,100,.55).rebound,false);
});
test('each of three dice gets just one finishing tap with no extra rocking pulses',()=>{
  const app=overlay();
  app.roll({dice:[4,3,2],sides:6,omitted:0});
  for(let time=0;time<850;time+=16) app.paint(time);
  const before=app.pulses.length;
  for(let time=850;time<1100;time+=16) app.paint(time);
  assert.deepEqual(app.pulses.slice(before),[2,2,2]);
});
test('three dice settle separately before the shared reveal',()=>{
  const app=overlay();
  let revealed=false;
  app.roll({dice:[3,5,4],sides:6},()=>{revealed=true});
  for(const [ms,count] of [[849,0],[850,1],[970,2],[1080,3]]){
    app.progress.length=0;
    app.paint(ms);
    assert.equal(app.progress.filter(t=>t===1).length,count);
    assert.equal(revealed,count===3);
  }
});

test('normal rolls spin faster in flight and keep the same final pivot',()=>{
  const {model,pose}=overlay();
  const die=model(6,5,1);
  function rotation(charged){
    let total=0;
    for(let i=0;i<68;i++){
      const axes=[[1,0,0],[0,1,0],[0,0,1]];
      const a=pose(die,i/100,false,charged), b=pose(die,(i+1)/100,false,charged);
      const trace=axes.reduce((sum,v)=>sum+a.rotate(v).reduce((s,x,k)=>s+x*b.rotate(v)[k],0),0);
      total+=Math.acos((trace-1)/2);
    }
    return total;
  }
  assert.ok(rotation(false)>rotation(true)*1.3);
  for(const t of [.68,.8,.92,1]) assert.deepEqual(pose(die,t).rotate([0,0,1]),pose(die,t,false,true).rotate([0,0,1]));
});
test('two dice keep all haptics even if rendering stalls across the bounces',()=>{
  const play=step=>{
    const app=overlay();
    app.roll({dice:[2,5],sides:6});
    assert.equal(app.patterns.length,1);
    for(let t=0;t<1000;t+=step) app.paint(t);
    app.paint(1000);
    assert.ok(app.pulses.length>=5);
    assert.equal(app.pulses.length,(app.patterns[0].length-1)/2);
    return app.pulses;
  };
  assert.deepEqual(play(340),play(16));
});
test('sparse rolls still have at least five physically timed contacts',()=>{
  for(const dice of [[4],[3,5],[2,4,6]]){
    for(let seed=0;seed<24;seed++){
      const app=overlay();
      app.time(seed*127);
      app.roll({dice,sides:6});
      const pattern=app.patterns[0];
      assert.ok((pattern.length-1)/2>=5);
      if(dice.length===1) assert.equal(pattern.reduce((a,b)=>a+b)-2,850);
    }
  }
});
test('each solo pulse matches a visible impact including the last pivot',()=>{
  const app=overlay();
  app.roll({dice:[3],sides:6});
  let elapsed=0;
  const phases=[];
  app.patterns[0].forEach((ms,i)=>{
    if(i>0 && i%2===0){
      app.progress.length=0;
      app.paint(elapsed);
      phases.push(app.progress[0]);
    }
    elapsed+=ms;
  });
  assert.deepEqual(phases,[.43,phases[1],.68,.87,1]);
  assert.ok(phases[1]>.56 && phases[1]<.59);
});

test('landed dice have distinct readable angles even when values match',()=>{
  const app=overlay();
  for(let i=0;i<12;i++){
    app.time(i*3000);
    app.roll({dice:i%2?[4,4]:[4,4,4],sides:6});
    app.paint(i*3000+1800);
    const angles=app.angles.splice(0);
    assert.equal(angles.length,i%2?2:3);
    angles.forEach((angle,j)=>{
      assert.ok(Math.abs(angle)<=.541);
      for(const other of angles.slice(0,j)) assert.ok(Math.abs(angle-other)>.199);
    });
  }
});

test('projected dice stay side by side inside the screen without side rebounds',()=>{

  for(const [width,count,charge,sides] of [[320,3,800,6],[390,2,800,6],[390,2,0,6],[320,5,400,20],[390,1,800,8]]){
    const bounds=[];
    const app=overlay((ctx,die,size,motion,colors,dim,camera)=>{
      const center=app.positions.at(-2)[0]+app.positions.at(-1)[0];
      const xs=die.patches.flatMap(p=>p.vertices.map(v=>{
        const [x,,z]=motion.rotate(v.p);
        return center+size*(x-camera[0]*z)/(1-.046*z);
      }));
      bounds.push([Math.min(...xs),Math.max(...xs)]);
    },width);
    for(let seed=0;seed<3;seed++){
      const start=seed*3000;
      app.time(start);
      const button={isConnected:true,dataset:{},style:{setProperty(){},removeProperty(){}},
        getBoundingClientRect:()=>({left:0,right:50,top:0,bottom:50}),
        form:{requestSubmit(){app.roll({dice:Array(count).fill(4),sides})}}};
      const e={target:{closest:()=>button},pointerId:1,isPrimary:true,button:0,clientX:20,clientY:20};
      app.events.pointerdown(e);
      app.time(start+charge);
      app.events.pointerup(e);
      if(!charge) button.form.requestSubmit();

      for(let ms=0;ms<=1500;ms+=25){
        bounds.length=0;
        app.paint(start+charge+ms);
        assert.equal(bounds.length,count);
        for(let i=1;i<count;i++) assert.ok(bounds[i-1][1]<bounds[i][0]);
        assert.ok(bounds[0][0]>6 && bounds.at(-1)[1]<width-6);
        if(app.timer()) break;
      }
    }
  }

});

test('d6 glitter rotates inside a thin shell with the rolled face',()=>{
  const {model,pose}=overlay();
  const die=model(6,4,1);
  assert.ok(die.bevel<=model(20,4,1).bevel);
  const a=pose(die,.51),b=pose(die,1);
  assert.ok(die.glitter.length>0);
  for(const {point} of die.glitter){
    assert.ok(Math.hypot(...point)<.46);
    assert.notDeepEqual(a.rotate(point),b.rotate(point));
  }
});

test('the same inner cloud is visible through every face and fades toward the rim',()=>{
  const app=overlay(),colors=app.finish();
  for(const sides of [4,6,8,10,12,20]){
    const core=app.resin(colors,app.model(sides,1,0));
    const alpha=app.texture().filter((_,i)=>i%4===3);
    const n=Math.sqrt(alpha.length),middle=n*n/2+n/2;
    assert.equal(alpha[0],0);
    assert.ok(alpha[middle]>alpha[middle+n/4] && alpha[middle]<255);
    for(let value=2;value<=sides;value++){
      assert.equal(app.resin(colors,app.model(sides,value,0)),core);
    }
    assert.notEqual(app.resin(colors,app.model(sides,1,1)),core);
  }
});
