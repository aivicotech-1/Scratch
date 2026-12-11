const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const url='http://localhost:8601/junior/index.html';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[],failed=[],requests=[];
 await page.addInitScript(()=>{window.cameraRequests=0;const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=options=>{window.cameraRequests++;return get(options);};});
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
 await page.goto(url);const b=name=>page.getByRole('button',{name,exact:true});
 const add=async name=>{await b('Add extension').click();await page.locator('.extension-browser').getByRole('button',{name,exact:true}).click();};
 await add('Human Body Detection');
 assert.equal(await page.locator('#palette .body-piece').count(),5);
 assert.deepEqual(await page.locator('#palette .glyph').evaluateAll(es=>es.map(e=>e.title)),['Camera switch','Analyse hand','Move with hand','Guess finger sign','When sign detected']);
 const menus=[['Camera switch',['Camera on','Camera off','Camera flip']],['Analyse hand',['Show detection','Hide detection']],['Move with hand',['Thumb','Index finger','Middle finger','Ring finger','Little finger','Palm']],['When sign detected',['One','Two','Three','Four','Five','Thumbs up','Thumbs down','Thumbs left','Thumbs right','OK','U','L']]];
 for(const [label,names] of menus){
  await b(label+' value').click();const popup=page.getByRole('dialog',{name:label,exact:true});
  assert.deepEqual(await popup.getByRole('button').evaluateAll(es=>es.map(e=>e.getAttribute('aria-label'))),names);
  assert(await popup.getByRole('button').evaluateAll(es=>es.every(e=>e.title&&!e.textContent.trim())));
  for(const name of names)assert(await popup.getByRole('button',{name,exact:true}).isVisible());
  await page.screenshot({path:path.join(root,'.cache/junior-body-'+label.split(' ')[0]+'.png')});
  await popup.getByRole('button',{name:names.at(-1),exact:true}).click();
 }
 assert.equal(requests.some(u=>/\/vendor\/(hands|face-api)\//.test(u)),false,'Opening menus must not request AI models');
 assert.equal(await page.evaluate(()=>window.cameraRequests),0,'Opening menus must not request camera access');
 await b('When sign detected').click();assert.equal(await page.locator('.chain .group-body').count(),1);
 let saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 assert.deepEqual(saved.scenes[0].sprites[0].scripts[0].blocks,[{op:'ifhandsign',v:'L'},{op:'end'}]);
 const download=page.waitForEvent('download');await b('Save').click();await page.locator('#file').setInputFiles(await(await download).path());
 assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1'))),saved);
 await add('Face detection');await add('Human Body Detection');assert.equal(await page.locator('#cats [aria-label="Human Body"]').count(),1);assert.equal(await page.locator('#cats [aria-label="Face detection"]').count(),1);
 await b('Add extension').click();assert.deepEqual(await page.locator('.extension-badge').allTextContents(),['Added','Added']);await b('Back to Junior Blocks').click();
 await page.setViewportSize({width:390,height:700});await page.locator('#palette [aria-label="When sign detected value"]').click();const popup=page.getByRole('dialog',{name:'When sign detected',exact:true});const rect=await popup.boundingBox();assert(rect.x>=0&&rect.x+rect.width<=390&&rect.y>=0&&rect.y+rect.height<=700);await page.keyboard.press('Escape');await page.setViewportSize({width:1365,height:760});
 console.log('PASS: five named blocks, all four icon menus, 12 sign choices, six tracking choices, grouped insertion, save/import, extension coexistence, narrow popup bounds, lazy models');

 const load=async blocks=>{
  await page.evaluate(async blocks=>{const p=(await import('./blocks.js')).freshProject();p.scenes[0].sprites[0].scripts=[{x:35,y:45,blocks:[{op:'speed',v:'fast'},...blocks]}];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));},blocks);await page.reload();
  await page.evaluate(async()=>{
   window.words=[];window.positions=[];window.testHands=[];
   const text=CanvasRenderingContext2D.prototype.fillText,translate=CanvasRenderingContext2D.prototype.translate;
   CanvasRenderingContext2D.prototype.fillText=function(value,...args){if(this.canvas.id==='stage')window.words.push(value);return text.call(this,value,...args);};
   CanvasRenderingContext2D.prototype.translate=function(...args){if(this.canvas.id==='stage')window.positions.push(args);return translate.apply(this,args);};
   const {camera}=await import('./camera.js');camera.analyzeHands=async()=>window.testHands;
  });
 };
 const run=()=>page.locator('.chain .glyph').first().click();
 const hand={sign:'1',landmarks:Array.from({length:21},(_,i)=>({x:.1+i*.02,y:.15+i*.025,z:0}))};
 for(const sign of ['1','2','3','4','5','Up','Down','Left','Right','Ok','U','L']){
  await load([{op:'ifhandsign',v:sign},{op:'repeat',v:2},{op:'say',v:'matched'},{op:'end'},{op:'end'},{op:'bodysign'}]);
  await page.evaluate(hand=>window.testHands=[hand],{...hand,sign});await run();await page.waitForFunction(sign=>window.words.includes(sign),sign);
  assert((await page.evaluate(()=>window.words)).includes('matched'));
 }
 await load([{op:'ifhandsign',v:'L'},{op:'say',v:'wrong'},{op:'end'},{op:'say',v:'skipped'}]);await page.evaluate(hand=>window.testHands=[hand],hand);await run();await page.waitForFunction(()=>window.words.includes('skipped'));assert(!(await page.evaluate(()=>window.words)).includes('wrong'));
 await load([{op:'ifhandsign',v:'1'},{op:'say',v:'wrong'},{op:'end'},{op:'bodyfollow',v:'index'},{op:'bodysign'}]);await run();await page.waitForFunction(()=>window.words.includes('No hand detected'));assert(!(await page.evaluate(()=>window.words)).includes('wrong'));
 assert((await page.evaluate(()=>window.positions)).every(([x,y])=>x===400&&y===280));
 for(const [part,index] of [['thumb',4],['index',8],['middle',12],['ring',16],['little',20],['palm',null]]){
  await load([{op:'bodyfollow',v:part},{op:'say',v:'tracked'}]);await page.evaluate(hand=>window.testHands=[hand],hand);await run();await page.waitForFunction(()=>window.words.includes('tracked'));
  const target=index===null?{x:(hand.landmarks[1].x+hand.landmarks[17].x)/2,y:2*hand.landmarks[9].y-hand.landmarks[10].y}:hand.landmarks[index];
  assert((await page.evaluate(()=>window.positions)).some(([x,y])=>Math.abs(x-(1-target.x)*800)<.01&&Math.abs(y-target.y*600)<.01));
 }
 const unmirrored=await page.evaluate(async hand=>{const {camera}=await import('./camera.js');camera.mirrored=false;return camera.handPoint(hand,'index');},hand);assert.deepEqual(unmirrored,{x:hand.landmarks[8].x,y:hand.landmarks[8].y});
 assert(await b('Human Body').isVisible());
 console.log('PASS: all 12 sign conditions and speech, nested loops, wrong/no-hand branches, all six tracking coordinates, mirror mapping, restored category');

 // Genuine local models: empty image and optional official hand photo.
 const model=await browser.newPage(),modelRequests=[];model.on('request',r=>modelRequests.push(r.url()));await model.goto(url);
 assert.deepEqual(await model.evaluate(async()=>{const c=document.createElement('canvas');c.width=320;c.height=240;return(await import('./body-model.js')).detectHands(c);}),[]);
 if(process.env.ORBIT_HAND_FIXTURE){
  const data='data:image/jpeg;base64,'+fs.readFileSync(process.env.ORBIT_HAND_FIXTURE).toString('base64');
  const actual=await model.evaluate(async data=>{const img=new Image();img.src=data;await img.decode();return(await import('./body-model.js')).detectHands(img,true);},data);
  assert.equal(actual.length,1);assert.equal(actual[0].landmarks.length,21);assert(['','1','2','3','4','5','Up','Down','Left','Right','Ok','U','L'].includes(actual[0].sign));assert(Number.isFinite(actual[0].confidence));
  console.log('PASS: real photo, 21 hand landmarks, sign '+actual[0].sign+' (model estimate)');
 }
 assert(modelRequests.some(u=>u.endsWith('hand_landmarker.task')));assert(!modelRequests.some(u=>/sign-model|model.weights|face-api/.test(u)));assert(!modelRequests.some(u=>/face_.*model|ssd_mobilenet/.test(u)));assert(modelRequests.every(u=>u.startsWith('http://localhost:8601/')||u.startsWith('data:')));await model.close();
 console.log('PASS: real models load locally; no face weights, no external inference requests');

 const life=await browser.newPage();await life.route('**/body-model.js',r=>r.fulfill({contentType:'application/javascript',body:'export const detectHands=()=>new Promise(resolve=>window.resolveHands=resolve);'}));await life.goto(url);
 const lifecycle=await life.evaluate(async()=>{
  const {camera}=await import('./camera.js');await camera.start('onFlipped');const stream=camera.video.srcObject,track=stream.getVideoTracks()[0];await camera.start('on');const shared=stream===camera.video.srcObject;
  const pending=camera.analyzeHands('hide');while(!window.resolveHands)await new Promise(r=>setTimeout(r,10));camera.stop();window.resolveHands([{sign:'1'}]);await pending;
  return {shared,track:track.readyState,hands:camera.hands.length,faces:camera.faces.length,stream:!!camera.video.srcObject,busy:camera.busy,overlay:camera.showHands};
 });assert.deepEqual(lifecycle,{shared:true,track:'ended',hands:0,faces:0,stream:false,busy:false,overlay:false});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);console.log('PASS: shared camera, overlay settings, Stop releases tracks and discards stale hand results');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
