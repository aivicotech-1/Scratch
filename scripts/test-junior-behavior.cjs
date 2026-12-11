const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/junior/studio.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+`\nexport function audit(){return {actors:copy(actors),active:active.size,project:copy(project)};}`});});
  await page.goto('http://localhost:8601/junior/index.html');
  await page.evaluate(async()=>window.audit=(await import('./studio.js')).audit);
  let serial=0;const b=(op,v)=>v===undefined?{op}:{op,v};
  const state=()=>page.evaluate(()=>window.audit());
  async function load(blocks,others=[]){
   const p={format:'blocks-orbit-junior',version:1,name:'Behavior '+(++serial),scenes:[{name:'Scene 1',color:'#ffffff',sprites:[{name:'Orbit',icon:'🐻',x:10,y:8,scripts:[{x:40,y:70,blocks:[b('flag'),...blocks]},...others]}]}]};
   await page.locator('#file').setInputFiles({name:'behavior.orbitjr',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
   await page.waitForFunction(name=>window.audit().project.name===name,p.name);
  }
  async function run(blocks,others=[]){await load(blocks,others);const begin=Date.now();await page.locator('#run').click();await page.waitForFunction(()=>window.audit().active===0);return {elapsed:Date.now()-begin,...await state()};}
  // Values independently transcribed from reference motion methods, not app helpers.
  const timing={};for(const speed of ['fast','normal','slow'])timing[speed]=(await run([b('speed',speed),b('right',2)])).elapsed;
  assert(timing.normal>=400&&timing.normal<950,JSON.stringify(timing));
  assert(timing.slow>=1600&&timing.slow<2300,JSON.stringify(timing));
  assert(timing.fast>=100&&timing.fast<600,JSON.stringify(timing));
  const diagonal=await run([b('heading',1.5),b('right',2)]);
  assert(diagonal.elapsed>=400&&diagonal.elapsed<950,'Rotated movement must retain its duration');
  assert(Math.abs(diagonal.actors[0].x-(10+Math.sqrt(2)))<.00001);
  const turn=await run([b('cw',2)]);assert(turn.elapsed>=600&&turn.elapsed<1200);
  const hop=await run([b('speed','slow'),b('hop',2)]);assert(hop.elapsed>=800&&hop.elapsed<1400);assert.equal(hop.actors[0].y,8);
  const waits={};for(const speed of ['fast','slow'])waits[speed]=(await run([b('speed',speed),b('wait',.15)])).elapsed;
  assert(waits.fast<700&&waits.slow<700,'Speed must not add delays to non-motion blocks');
  assert((await run([b('hide'),b('show')])).elapsed>=1000);
  const negative=await run([b('right',-2)]);assert.equal(negative.actors[0].x,8);assert(negative.elapsed<450);
  const receiver={x:40,y:180,blocks:[b('receive','blue'),b('wait',.3),b('say','Receiver finished')]};
  const restarted=await run([b('send','blue'),b('wait',.15),b('send','blue'),b('wait',.2),b('say','Sender finished')],[receiver]);
  assert.equal(restarted.actors[0].bubble,'Receiver finished','Second broadcast restarts its receiver');
  await run([b('say','A long message remains readable instead of being squeezed into a single line.')]);
  await page.locator('#stop').click();assert.equal((await state()).actors[0].bubble,'','Stop clears all speech bubbles');
  await load([b('forever'),b('end')]);await page.locator('#run').click();
  await page.waitForFunction(()=>document.querySelector('.executing[aria-current="step"]'));
  await page.locator('#stop').click();assert.equal((await state()).active,0);assert.equal(await page.locator('.executing').count(),0);
  // Costume alpha, scaling, rotation, reflection, edges and transparent click-through.
  const geometry=await page.evaluate(async()=>{
   const {createActorGeometry}=await import('./actor-geometry.js');
   const paint=(ctx,a)=>{ctx.save();ctx.translate(a.x*40,600-a.y*40);ctx.rotate(a.angle*Math.PI/180);ctx.scale(a.mirror*a.size,a.size);ctx.fillStyle='red';
    if(a.icon==='ring'){ctx.fillRect(-40,-40,80,80);ctx.clearRect(-30,-30,60,60);}else if(a.icon==='bar')ctx.fillRect(-40,-5,80,10);else ctx.fillRect(-5,-5,10,10);ctx.restore();};
   const g=createActorGeometry(paint,a=>a.icon),base={x:10,y:8,size:1,mirror:1,angle:0,visible:true};
   const ring={...base,icon:'ring'},dot={...base,icon:'dot'},bar={...base,icon:'bar'};
   return {hole:g.atPoint(ring,400,280),rim:g.atPoint(ring,435,280),inside:g.touches(ring,dot),rimOverlap:g.touches(ring,{...dot,x:10.9}),hidden:g.touches(ring,{...dot,x:10.9,visible:false}),small:g.touches({...bar,size:.2},{...dot,x:10.7}),large:g.touches({...bar,size:2},{...dot,x:11.7}),rotated:g.touches({...bar,angle:90},{...dot,y:8.8}),outside:g.touches(bar,{...dot,y:8.8}),mirrored:g.atPoint({...ring,mirror:-1},435,280),edge:g.edges({...bar,x:.1}),safe:g.edges({...bar,x:5})};
  });
  assert.deepEqual(geometry,{hole:false,rim:true,inside:false,rimOverlap:true,hidden:false,small:false,large:true,rotated:true,outside:false,mirrored:true,edge:['left edge'],safe:[]});
  assert.deepEqual(errors,[]);
  console.log('PASS: reference motion timing, heading-independent speed, hop, negative steps, Looks delays, broadcast restart, Stop bubbles, responsive empty forever, execution highlights, costume alpha/scale/rotation/mirror collision and picking.');
  console.log(JSON.stringify({motionMilliseconds:timing,waitMilliseconds:waits}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
