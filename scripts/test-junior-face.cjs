const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const url='http://localhost:8601/junior/index.html';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.goto(url);const b=name=>page.getByRole('button',{name,exact:true});
 await b('Add extension').click();await page.locator('.extension-browser').getByRole('button',{name:'Face detection',exact:true}).click();
 assert.equal(await page.locator('#palette .face-piece').count(),6);
 assert.equal(await page.locator('#cats [aria-label="Face detection"]').evaluate(e=>getComputedStyle(e).getPropertyValue('--hue')),'#c74242');
 for(const [label,options] of [
  ['CameraSwitch',['Camera on','Camera off','Camera flipped']],
  ['Analyse image',['Show face boxes','Hide face boxes']],
  ['Move with face',['Left eye','Right eye','Mouth','Nose','Face']],
  ['When expression detected',['Happy','Angry','Fearful','Neutral','Sad','Surprised','Disgusted']]
 ]){
  await b(label+' value').click();const popup=page.getByRole('dialog',{name:label,exact:true});
  assert.equal(await popup.getByRole('button').count(),options.length);
  for(const name of options)assert(await popup.getByRole('button',{name,exact:true}).isVisible());
  if(['Move with face','When expression detected'].includes(label)){
   assert.deepEqual(await popup.getByRole('button').evaluateAll(items=>items.map(el=>el.getAttribute('aria-label'))),options);
   assert(await popup.getByRole('button').evaluateAll(items=>items.every(el=>!el.textContent.trim()&&el.title)));
   assert((await popup.boundingBox()).width<180);
  }
  await popup.getByRole('button',{name:options.at(-1),exact:true}).click();
 }
 assert.equal(requests.some(u=>u.includes('/vendor/face-api/')),false,'Adding extension must not load models or access camera');
 await page.screenshot({path:path.join(root,'.cache/junior-face-palette.png')});
 await b('When expression detected value').click();await page.screenshot({path:path.join(root,'.cache/junior-face-expression-menu.png')});await page.keyboard.press('Escape');
 await b('When expression detected').click();assert.equal(await page.locator('.chain .group-body').count(),1);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));
 assert.deepEqual(saved.scenes[0].sprites[0].scripts[0].blocks,[{op:'ifexpression',v:'disgusted'},{op:'end'}]);
 assert(await b('Count faces').isVisible());assert(await b('Guess emotion').isVisible());
 const load=async blocks=>{
  await page.evaluate(async blocks=>{const p=(await import('./blocks.js')).freshProject();p.scenes[0].sprites[0].scripts=[{x:30,y:40,blocks}];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));},blocks);
  await page.reload();
  await page.evaluate(async()=>{
   window.texts=[];window.positions=[];window.testFaces=[];
   const originalText=CanvasRenderingContext2D.prototype.fillText,originalTranslate=CanvasRenderingContext2D.prototype.translate;
   CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(this.canvas.id==='stage')window.texts.push(text);return originalText.call(this,text,...args);};
   CanvasRenderingContext2D.prototype.translate=function(...args){if(this.canvas.id==='stage')window.positions.push(args);return originalTranslate.apply(this,args);};
   const {camera}=await import('./camera.js');camera.analyze=async()=>window.testFaces;
  });
 };
 const result={expression:'happy',confidence:.9,landmarks:{nose:{x:.2,y:.3},leftEye:{x:.1,y:.2}},boundingBox:{xCenter:.2,yCenter:.3,width:.2,height:.2}};
 const run=async()=>{await page.locator('.chain .glyph').first().click();};
 await load([{op:'ifexpression',v:'happy'},{op:'repeat',v:2},{op:'say',v:'match'},{op:'end'},{op:'end'},{op:'say',v:'done'}]);
 await page.evaluate(face=>window.testFaces=[face],result);await run();await page.waitForFunction(()=>window.texts.includes('done'));assert((await page.evaluate(()=>window.texts)).includes('match'));
 await load([{op:'ifexpression',v:'sad'},{op:'say',v:'wrong'},{op:'end'},{op:'say',v:'skipped'}]);
 await page.evaluate(face=>window.testFaces=[face],result);await run();await page.waitForFunction(()=>window.texts.includes('skipped'));assert(!(await page.evaluate(()=>window.texts)).includes('wrong'));
 await load([{op:'ifexpression',v:'happy'},{op:'say',v:'wrong'},{op:'end'},{op:'count'},{op:'expression'}]);
 await run();await page.waitForFunction(()=>window.texts.includes('No face detected'));assert((await page.evaluate(()=>window.texts)).includes('0'));assert(!(await page.evaluate(()=>window.texts)).includes('wrong'));
 await load([{op:'follow'},{op:'expression'},{op:'off'}]); // Legacy opcodes/default nose remain valid.
 await page.evaluate(face=>window.testFaces=[face],result);await run();await page.waitForFunction(()=>window.texts.includes('Expression: happy'));
 assert((await page.evaluate(()=>window.positions)).some(([x,y])=>Math.abs(x-640)<.01&&Math.abs(y-180)<.01));
 await page.waitForTimeout(500);
 await load([{op:'follow',v:'leftEye'}]);await page.evaluate(async face=>{window.testFaces=[face];(await import('./camera.js')).camera.mirrored=false;},result);await run();await page.waitForFunction(()=>window.positions.some(([x,y])=>Math.abs(x-80)<.01&&Math.abs(y-120)<.01));
 await load([{op:'follow',v:'face'}]);await page.evaluate(face=>window.testFaces=[{...face,boundingBox:{...face.boundingBox,xCenter:.65,yCenter:.4}}],result);await run();await page.waitForFunction(()=>window.positions.some(([x,y])=>Math.abs(x-280)<.01&&Math.abs(y-240)<.01));
 assert.deepEqual(await page.evaluate(async()=>{const {camera}=await import('./camera.js');return camera.point(null,'face');}),null);
 console.log('PASS: six red blocks, all option panels, lazy loading, saved groups, matching/nonmatching/no-face conditions, nested loops, counts, expressions, mirrored landmarks, legacy blocks');

 // Actual self-hosted model inference, without a webcam or external model fetch.
 const modelPage=await browser.newPage();const modelRequests=[];modelPage.on('request',r=>modelRequests.push(r.url()));await modelPage.goto(url);
 const empty=await modelPage.evaluate(async()=>{const c=document.createElement('canvas');c.width=320;c.height=240;return(await import('./face-model.js')).detectFaces(c);});assert.deepEqual(empty,[]);
 if(process.env.ORBIT_FACE_FIXTURE){
  const data='data:image/jpeg;base64,'+fs.readFileSync(process.env.ORBIT_FACE_FIXTURE).toString('base64');
  const faces=await modelPage.evaluate(async data=>{const img=new Image();img.src=data;await img.decode();return(await import('./face-model.js')).detectFaces(img);},data);
  assert(faces.length>0);assert.equal(Object.keys(faces[0].landmarks).length,7);assert(['angry','disgusted','fearful','happy','neutral','sad','surprised'].includes(faces[0].expression));
  assert(Number.isFinite(faces[0].landmarks.nose.x));console.log('PASS: actual photo inference, '+faces.length+' face(s), seven landmarks and expression estimate');
 }
 assert(modelRequests.filter(u=>u.includes('/vendor/face-api/')).length>=7);assert(modelRequests.every(u=>u.startsWith('http://localhost:8601/')||u.startsWith('data:')));
 await modelPage.close();console.log('PASS: real model loading and blank-frame inference, all resources local');

 // Camera lifecycle uses a simulated device; defer inference to exercise cancellation.
 const life=await browser.newPage();await life.route('**/face-model.js',r=>r.fulfill({contentType:'application/javascript',body:'export const detectFaces=()=>new Promise(resolve=>window.resolveFace=resolve);'}));await life.goto(url);
 const state=await life.evaluate(async()=>{
  const {camera}=await import('./camera.js');await camera.start();const track=camera.video.srcObject.getVideoTracks()[0];
  const request=camera.analyze('hide');while(!window.resolveFace)await new Promise(r=>setTimeout(r,10));camera.stop();window.resolveFace([{expression:'happy'}]);await request;
  return {track:track.readyState,faces:camera.faces.length,stream:!!camera.video.srcObject,boxes:camera.showBoxes};
 });assert.deepEqual(state,{track:'ended',faces:0,stream:false,boxes:false});
 const permission=await life.evaluate(async()=>{
  const {camera}=await import('./camera.js');let resolve;const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia=()=>new Promise(r=>resolve=r);const request=camera.start();camera.stop();const stream=await original({video:true});resolve(stream);await request;
  navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Denied','NotAllowedError');};let message='';try{await camera.start();}catch(e){message=e.message;}
  navigator.mediaDevices.getUserMedia=original;
  return {ended:stream.getTracks().every(t=>t.readyState==='ended'),stream:!!camera.video.srcObject,message};
 });assert(permission.ended&&!permission.stream);assert(permission.message.includes('Allow camera access'));
 assert.deepEqual(errors,[]);console.log('PASS: Stop discards in-flight inference, releases tracks, cancels pending permission requests, and handles camera denial');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
