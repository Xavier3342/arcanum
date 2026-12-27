const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync(require.resolve('./dice.js'),'utf8');

function overlay(){
  let frame,timer,canvas,reduced=false;
  const faces=[];
  const ctx=new Proxy({globalAlpha:1,createLinearGradient:()=>({addColorStop(){}}),
    measureText:()=>({width:100}),fillText(text){faces.push(text)}},
    {get:(obj,key)=>obj[key]??(()=>{})});
  const env={performance:{now:()=>0},innerWidth:390,innerHeight:844,devicePixelRatio:2,
    getComputedStyle:()=>({getPropertyValue:()=>'#ffffff'}),
    window:{matchMedia:()=>({matches:reduced})},
    document:{createElement:()=>({style:{},setAttribute(){},getContext:()=>ctx,remove(){canvas=null}}),
      body:{append(el){canvas=el}}},
    requestAnimationFrame(fn){frame=fn},cancelAnimationFrame(){frame=null},
    setTimeout(fn,delay){timer={fn,delay}},clearTimeout(){timer=null}};
  vm.runInNewContext(source.replace('window.animateDice=', 'window.mesh=polyhedron;window.animateDice='),env);
  return {roll:env.window.animateDice,mesh:env.window.mesh,paint:ms=>frame(ms),faces,
    timer:()=>timer,canvas:()=>canvas,reduce:()=>{reduced=true}};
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
  app.paint(900);
  assert.ok(app.faces.includes('2d6 + 2  =  9'));
  assert.equal(app.timer().delay,1992);
  app.timer().fn();
  app.paint(3050);
  assert.ok(app.canvas());
  app.paint(3250);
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
