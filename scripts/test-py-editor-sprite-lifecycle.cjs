const path=require('node:path'),assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const p=await b.newPage({viewport:{width:1354,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitSpriteRuntime);
 await p.evaluate(()=>{
  addSprite('Other','',OrbitPythonStarter[0].img);selSprite(0);
  const meta=StudioPython.getMetadata();meta.files={
   'Orbit.py':"sprite=Sprite('Orbit')\nimport time\n@event.whenbroadcastreceived('go')\ndef go():\n    sprite.gotoxy(-50,0)\n    print('TOBI RECEIVED')\n@event.whenflagclicked()\ndef start():\n    sprite.createclone()\n    print('TOBI FLAG')\ntime.sleep(.1)\nprint('TOBI END')",
   'Other.py':"sprite=Sprite('Other')\nimport time\n@event.whenbroadcastreceived('go')\ndef go():\n    sprite.gotoxy(50,0)\n    print('OTHER RECEIVED')\n@event.whenflagclicked()\ndef start():\n    print('OTHER FLAG')\ntime.sleep(.01)\nprint('OTHER END')",
   'Stage.py':"stage=Sprite('Stage')\nimport time\ntime.sleep(.03)\nevent.broadcastandwait('go')\nprint('STAGE END')"
  };meta.active='Orbit.py';StudioPython.loadMetadata(meta);document.getElementById('pt-all').click();
 });
 await p.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});let out=await p.locator('#pt-output').innerText();assert(!/Traceback|Event error/.test(out),out);for(const tag of ['TOBI RECEIVED','OTHER RECEIVED','TOBI FLAG','OTHER FLAG'])assert(out.includes(tag),out);
 assert(out.indexOf('OTHER END')<out.indexOf('TOBI END'),'Run All should run cooperative files concurrently');
 const state=await p.evaluate(()=>({pos:SP.map(s=>s===SP[spi]?x:s.x),clones:OrbitSpriteRuntime.clones.size,persisted:StudioScene.capture().sprites.length}));assert.deepEqual(state,{pos:[-50,50],clones:1,persisted:2});
 await p.locator('#go').click();await p.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});assert.equal(await p.evaluate(()=>OrbitSpriteRuntime.clones.size),1);await p.locator('#pt-stop').click();assert.equal(await p.evaluate(()=>OrbitSpriteRuntime.clones.size),0);
 console.log('PASS: concurrent Run All, independent file sprite scopes, broadcasts, green flag removes old clones, clones excluded from archives, Stop cleanup');
 const check=await p.evaluate(async()=>{
  selSprite(0);x=239;y=0;size=100;dir=90;upd();const edge=await OrbitSpriteRuntime.touching('Orbit','_edge_');x=0;upd();const middle=await OrbitSpriteRuntime.touching('Orbit','_edge_');
  SP[0].effects={whirl:50};await OrbitSpriteRuntime.draw(SP[0]);StudioExtensionEvent({name:'Orbit',action:'layer',args:['front',1,false]});const front=Number(SP[0].el.style.zIndex)>Number(SP[1].el.style.zIndex);StudioExtensionEvent({name:'Orbit',action:'layer',args:['backward',1,true]});const back=Number(SP[0].el.style.zIndex)<Number(SP[1].el.style.zIndex);
  const picture=await OrbitSpriteRuntime.snapshot(),im=new Image();im.src=picture;await im.decode();const c=document.createElement('canvas');c.width=480;c.height=360;c.getContext('2d').drawImage(im,0,0);const data=c.getContext('2d').getImageData(0,0,480,360).data;let colored=0;for(let i=0;i<data.length;i+=4)if(data[i]<240||data[i+1]<240||data[i+2]<240)colored++;
  return {edge,middle,front,back,pixels:colored,width:im.width,height:im.height};
 });assert(check.edge);assert(!check.middle);assert(check.front&&check.back);assert(check.pixels>100);assert.equal(check.width,480);assert.equal(check.height,360);
 await p.locator('#sShot').click();await p.locator('#snimg').waitFor();assert((await p.locator('#snimg').getAttribute('src')).startsWith('data:image/png'));
 console.log('PASS: opaque edge sensing, layer ordering and complete stage snapshot with canvas sprites');assert.deepEqual(errors,[]);
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
