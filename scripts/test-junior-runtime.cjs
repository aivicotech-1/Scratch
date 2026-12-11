const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 // Read-only observation hook, injected by the test only; no execution methods are replaced.
 await page.route('**/junior/studio.js',async route=>{const response=await route.fetch();await route.fulfill({response,body:await response.text()+`\nexport function audit(){return {actors:copy(actors),project:copy(project),sceneIndex,active:active.size,ink:drawing.toDataURL()};}`});});
 await page.goto('http://localhost:8601/junior/index.html');await page.evaluate(async()=>window.readJunior=(await import('./studio.js')).audit);
 let id=0;const b=name=>page.getByRole('button',{name,exact:true}),state=()=>page.evaluate(()=>window.readJunior());
 const block=(op,v)=>v===undefined?{op}:{op,v};
 const fresh=(blocks,others=[])=>({format:'blocks-orbit-junior',version:1,name:'Audit '+(++id),scenes:[{name:'Scene 1',color:'#ffffff',sprites:[{name:'Orbit',icon:'🐻',x:10,y:8,scripts:[{x:40,y:60,blocks:[block('flag'),block('speed','fast'),...blocks]},...others]}]}]});
 async function load(p){await page.locator('#file').setInputFiles({name:'audit.orbitjr',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await page.waitForFunction(name=>window.readJunior().project.name===name,p.name);}
 async function run(ops,expected,others=[]){await load(fresh(ops,others));await b('Green flag').click();await page.waitForFunction(()=>window.readJunior().active===0,null,{timeout:12000});const s=await state(),a=s.actors[0];assert.equal(await page.locator('#dialog[open]').count(),0);for(const [key,v]of Object.entries(expected)){if(typeof v==='number')assert(Math.abs(a[key]-v)<.0001,ops.map(b=>b.op)+': '+key+' actual '+a[key]+' expected '+v);else assert.deepEqual(a[key],v);}return s;}
 for(const [op,expected]of [['right',{x:12,y:8}],['left',{x:8,y:8}],['up',{x:10,y:10}],['down',{x:10,y:6}]])await run([block(op,2)],expected);
 await run([block('heading',3),block('right',2)],{angle:90,x:10,y:6});
 await run([block('cw',3),block('ccw',1)],{angle:60});await run([block('hop',1)],{x:10,y:8});
 await run([block('goto','3,4')],{x:3,y:4});await run([block('right',2),block('goto','home')],{x:10,y:7.5});await run([block('left',2),block('home')],{x:10,y:7.5});
 await run([block('goto','19,8'),block('right',3)],{x:47/24,y:8});
 for(const [v,key,n]of [['left edge','x',1/24],['right edge','x',479/24],['top edge','y',359/24],['bottom edge','y',1/24]])await run([block('random',v)],{[key]:n});
 const random=await run([block('random','stage')],{});assert(random.actors[0].x>=0&&random.actors[0].x<=20&&random.actors[0].y>=0&&random.actors[0].y<=15);
 await run([block('grow',2)],{size:2});await run([block('shrink',1),block('shrink',1)],{size:.4});await run([block('grow',2),block('size')],{size:1});
 await run([block('flip')],{mirror:-1});await run([block('hide')],{visible:false});await run([block('hide'),block('show')],{visible:true});await run([block('say','Hello')],{bubble:'Hello'});
 await run([block('costume','costume:1'),block('next')],{});await run([block('speed','slow')],{speed:2});await run([block('speed','normal')],{speed:1});
 await run([block('repeat',2),block('repeat',3),block('right',1),block('end'),block('end')],{x:16});
 await run([block('repeat',0),block('right',8),block('end'),block('say','Skipped')],{x:10,bubble:'Skipped'});
 await run([block('wait',.01),block('say','Wait finished')],{bubble:'Wait finished'});
 await run([block('send','blue')],{bubble:'Received'},[{x:40,y:150,blocks:[block('receive','blue'),block('say','Received')]}]);
 await run([block('stop'),block('say','Must not run')],{bubble:''});
 await load(fresh([block('forever'),block('right',.2),block('end')]));await b('Green flag').click();await page.waitForFunction(()=>window.readJunior().actors[0].x>10.3);await b('Stop scripts').click();const stopped=(await state()).actors[0].x;await page.waitForTimeout(300);assert.equal((await state()).actors[0].x,stopped);
 await load(fresh([], [{x:40,y:150,blocks:[block('key','a'),block('say','Key pressed')]}]));await page.keyboard.press('a');await page.waitForFunction(()=>window.readJunior().actors[0].bubble==='Key pressed');
 await load(fresh([block('ifkey','ArrowLeft'),block('say','Held'),block('end')]));await page.keyboard.down('ArrowLeft');await b('Green flag').click();await page.waitForFunction(()=>window.readJunior().actors[0].bubble==='Held');await page.keyboard.up('ArrowLeft');await b('Stop scripts').click();
 await load(fresh([],[{x:40,y:150,blocks:[block('tap'),block('say','Tapped')]}]));const stage=await page.locator('#stage').boundingBox();await page.mouse.click(stage.x+stage.width/2,stage.y+stage.height*7/15);await page.waitForFunction(()=>window.readJunior().actors[0].bubble==='Tapped');
 await run([block('goto','20,8')],{bubble:'Edge'},[{x:40,y:150,blocks:[block('bump','right edge'),block('say','Edge')]}]);
 let p=fresh([block('right',1)]);p.scenes[0].sprites.push({name:'Friend',icon:'🐱',x:11,y:8,scripts:[{x:10,y:10,blocks:[block('bump','Orbit'),block('say','Touch')]}]});await load(p);await b('Green flag').click();await page.waitForFunction(()=>window.readJunior().actors[1].bubble==='Touch');await b('Stop scripts').click();
 let blank=(await run([],{})).ink;let ink=await run([block('width',5),block('ink','#ff0000'),block('pendown'),block('right',2),block('penup'),block('right',1)],{width:5,ink:'#ff0000',down:false});assert.notEqual(ink.ink,blank);assert.equal((await run([block('pendown'),block('right',1),block('clear')],{})).ink,blank);
 assert.notEqual((await run([block('stamp')],{})).ink,blank);await run([block('instrument',21),block('quiet')],{instrument:21});
 await load(fresh([block('note',48)]));await b('Green flag').click();await page.locator('#dialog[open]').waitFor();assert.match(await page.locator('#dialog').innerText(),/Instrument samples are unavailable/);await page.keyboard.press('Escape');
 // Malformed project trees must reject cleanly rather than throwing inside validation.
 const validations=await page.evaluate(async()=>{const {freshProject,validProject}=await import('./blocks.js');return ['scene','sprite','script','block','costume','recording'].map(kind=>{const p=freshProject(),a=p.scenes[0].sprites[0];if(kind==='scene')p.scenes=[null];if(kind==='sprite')p.scenes[0].sprites=[null];if(kind==='script')a.scripts=[null];if(kind==='block')a.scripts=[{x:0,y:0,blocks:[null]}];if(kind==='costume')a.costumes=[null];if(kind==='recording')p.recordings=[null];try{return validProject(p)===false;}catch{return false;}});});assert(validations.every(Boolean),'Malformed nested project entries must return false');
 assert.deepEqual(errors,[]);console.log('PASS: movement axes/heading/turn/hop/wrap/home/random positions, looks/size/costumes, nested and zero loops, wait/stop, broadcast/key/held-key/tap/collisions, pen operations, instrument selection and unavailable-note message, malformed project trees.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
