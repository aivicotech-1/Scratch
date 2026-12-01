const assert=require('node:assert/strict');
const path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
 await page.goto('http://localhost:8601/junior/index.html');
 const b=name=>page.getByRole('button',{name,exact:true}),palette=page.locator('#palette');
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 await b('Events').click();await b('When green flag').click();await b('Control').click();await b('Repeat following blocks').click();
 await page.locator('.chain input[aria-label="Repeat following blocks value"]').fill('2');await page.locator('.chain input').press('Enter');
 await b('Motion').click();
 await palette.getByRole('button',{name:'Move right',exact:true}).dragTo(page.locator('.group-body'),{targetPosition:{x:12,y:15}});
 let p=await saved();assert.deepEqual(p.scenes[0].sprites[0].scripts[0].blocks.map(x=>x.op),['flag','repeat','right','end']);
 await b('Control').click();await palette.getByRole('button',{name:'Repeat following blocks',exact:true}).dragTo(page.locator('.group-body'),{targetPosition:{x:60,y:20}});
 assert.equal(await page.locator('.group-body .group-body').count(),1);
 await page.locator('.chain').screenshot({path:path.join(root,'.cache/junior-nested-blocks.png')});
 // Load a nested-loop project, observe stage draws, and verify both axes after execution.
 p.scenes[0].sprites[0].scripts=[{x:30,y:40,blocks:[{op:'flag'},{op:'speed',v:'fast'},{op:'repeat',v:2},{op:'right',v:1},{op:'repeat',v:3},{op:'up',v:1},{op:'end'},{op:'end'}]}];
 await page.evaluate(p=>localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p)),p);await page.reload();
 await page.evaluate(()=>{const original=CanvasRenderingContext2D.prototype.translate;CanvasRenderingContext2D.prototype.translate=function(x,y){if(this.canvas.id==='stage')window.lastActor=[x/40,(600-y)/40];return original.call(this,x,y);};});
 await b('Green flag').click();await page.waitForFunction(()=>window.lastActor?.[0]===12&&window.lastActor?.[1]===14,{},{timeout:8000});
 await b('Stop scripts').click();
 await b('Sound').click();await b('Instrument value').click();assert.equal(await page.locator('.jr-picker.instrument button').count(),21);await b('(12) Flute').click();
 await b('Instrument').click();await b('Play MIDI note value').click();await page.getByRole('button',{name:'D3',exact:true}).click();
 await b('Play MIDI note').click();await page.waitForTimeout(700);
 await b('Choose library sound').click();await page.getByRole('searchbox').fill('meow');await page.getByRole('button',{name:'Meow',exact:true}).click();
 await b('Pen').click();await b('Pen color value').click();await b('Rainbow colors').click();
 await b('Add character').click();await b('Choose character from library').click();await page.getByRole('searchbox').fill('Abby');await b('Abby').click();
 p=await saved();assert(p.scenes[0].sprites[1].costumes.length>1);
 await b('Looks').click();await b('Choose costume value').click();const costumeButtons=page.locator('.costume-options button');assert.equal(await costumeButtons.count(),p.scenes[0].sprites[1].costumes.length);await costumeButtons.last().click();
 await b('Add scene').click();await b('Choose backdrop from library').click();await page.locator('.library-grid button').first().click();
 p=await saved();assert(p.scenes[1].asset);
 // Paint tools operate on pixels, and undo/redo restores the actual canvas.
 await b('Add character').click();await b('Paint character').click();
 const surface=page.locator('.paint-surface'),empty=await surface.evaluate(c=>c.toDataURL());
 await b('Rectangle').click();const rect=await surface.boundingBox();await page.mouse.move(rect.x+30,rect.y+30);await page.mouse.down();await page.mouse.move(rect.x+100,rect.y+90,{steps:5});await page.mouse.up();
 const painted=await surface.evaluate(c=>c.toDataURL());assert.notEqual(painted,empty);await b('Undo drawing').click();assert.equal(await surface.evaluate(c=>c.toDataURL()),empty);await b('Redo drawing').click();assert.equal(await surface.evaluate(c=>c.toDataURL()),painted);await b('Apply drawing').click();
 await page.evaluate(()=>{const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async options=>{const s=await original(options);window.capturedStream=s;return s;};});
 await b('Edit Painted character').click();await b('Camera costume').click();await page.waitForFunction(()=>document.querySelector('video')?.videoWidth>0);await b('Capture photo').click();assert(await page.evaluate(()=>window.capturedStream.getTracks().every(t=>t.readyState==='ended')));
 p=await saved();assert.equal(p.scenes[1].sprites[1].costumes.length,2);
 const validation=await page.evaluate(async p=>(await import('./blocks.js')).validProject(p),p);assert(validation);
 await b('Sound').click();
 for(let i=0;i<2;i++){await b('Record sound').click();await page.waitForTimeout(300);await b('Stop recording').click();await b('Save recording').click();}
 assert.equal((await saved()).recordings.length,2);
 p=await saved();assert(await page.evaluate(async p=>(await import('./blocks.js')).validProject(p),p));
 const download=page.waitForEvent('download');await b('Save').click();const file=await (await download).path();await page.locator('#file').setInputFiles(file);assert.deepEqual(await saved(),p);
 assert.equal(await page.evaluate(async p=>{p.scenes[0].asset='../outside.svg';return(await import('./blocks.js')).validProject(p);},p),false);
 await b('Play sound value').click();await page.getByRole('searchbox',{name:'Search sounds'}).fill('Recording');assert.equal(await page.locator('.sound-list>div').count(),2);await page.keyboard.press('Escape');
 await page.setViewportSize({width:731,height:580});await palette.getByRole('button',{name:'Instrument value',exact:true}).click();
 const box=await page.locator('.jr-picker').boundingBox();assert(box.x>=0&&box.x+box.width<=731&&box.y>=0&&box.y+box.height<=580);
 await page.keyboard.press('Escape');await page.setViewportSize({width:1365,height:760});
 const backup=await saved();
 for(const test of [{x:10,y:8,ops:[{op:'heading',v:3},{op:'right',v:1}],expected:[10,7]},{x:19,y:8,ops:[{op:'right',v:3}],expected:[47/24,8],edge:true}]){
 const fixture=await page.evaluate(async test=>{const p=(await import('./blocks.js')).freshProject(),a=p.scenes[0].sprites[0];a.x=test.x;a.y=test.y;a.scripts=[{x:30,y:40,blocks:[{op:'flag'},{op:'speed',v:'fast'},...test.ops]}];if(test.edge)a.scripts.push({x:30,y:140,blocks:[{op:'bump',v:'right edge'},{op:'say',v:'Boundary'}]});return p;},test);
 await page.evaluate(p=>localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p)),fixture);await page.reload();
 await page.evaluate(()=>{window.moves=[];window.words=[];const proto=CanvasRenderingContext2D.prototype,translate=proto.translate,text=proto.fillText;proto.translate=function(x,y){if(this.canvas.id==='stage')window.moves.push([x/40,(600-y)/40]);return translate.call(this,x,y);};proto.fillText=function(...args){if(this.canvas.id==='stage')window.words.push(args[0]);return text.apply(this,args);};});
 await b('Green flag').click();await page.waitForFunction(expected=>{const p=window.moves.at(-1);return p&&Math.abs(p[0]-expected[0])<.001&&Math.abs(p[1]-expected[1])<.001;},test.expected,{timeout:6000});
 assert(await page.evaluate(()=>window.moves.some(([x,y])=>Math.abs(x-Math.round(x))>.01||Math.abs(y-Math.round(y))>.01)));
 if(test.edge)assert(await page.evaluate(()=>window.words.includes('Boundary')));await b('Stop scripts').click();
 }
 await page.evaluate(p=>localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p)),backup);await page.reload();await page.screenshot({path:path.join(root,'.cache/junior-updated.png')});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);
 console.log('PASS: nested drag-and-drop, nested execution, 21 instruments, note samples, sound search, random ink, sprite costumes, backdrops, paint undo/redo, camera capture and cleanup, project validation, multiple recordings, responsive pickers');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

