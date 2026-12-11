const path=require('node:path'),assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const p=await b.newPage({viewport:{width:1354,height:800}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitSpriteRuntime);
 const run=async(code,name='behavior.py')=>{await p.evaluate(({code,name})=>{StudioPython.writeFile(name,code);document.getElementById('pt-clear').click();document.getElementById('pt-run').click();},{code,name});await p.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:90000});const out=await p.locator('#pt-output').innerText();assert(!/Traceback|Event error/.test(out),out);return out;};
 console.log(await run("sprite=Sprite('Orbit')\nsprite.gotoxy(0,0)\nsprite.setsize(100)\nsprite.setrotationstyle('all around')\nsprite.setdirection(90)\nprint('READY')"));
 const base=await p.evaluate(async()=>{await OrbitSpriteRuntime.draw(SP[0]);return SP[0]._canvas.toDataURL();});
 for(const effect of ['color','brightness','ghost','fisheye','whirl','pixelate','mosaic']){
  await run("sprite=Sprite('Orbit')\nsprite.cleareffects()\nsprite.seteffect('"+effect+"',60)\nprint('EFFECT')");
  const data=await p.evaluate(async()=>{await OrbitSpriteRuntime.draw(SP[0]);return SP[0]._canvas.toDataURL();});assert.notEqual(data,base,effect+' must alter rendered pixels');
 }
 await run("sprite=Sprite('Orbit')\nsprite.cleareffects()\nsprite.changeeffect('ghost',20)\nsprite.changeeffect('ghost',-20)\nprint('CLEAR')");
 assert.equal(await p.evaluate(async()=>{await OrbitSpriteRuntime.draw(SP[0]);return SP[0]._canvas.toDataURL();}),base);
 console.log('PASS: all seven effects change pixels; change/clear restores original artwork');
 console.log(await run("sprite=Sprite('Orbit')\nclone=sprite.createclone()\nclone.gotoxy(80,30)\nclone.setsize(50)\nclone.switchcostume(2)\nassert sprite.x()==0\nassert clone.x()==80\nassert clone.deleteclone()\nassert not sprite.deleteclone()\nprint('CLONE PASS')"));
 assert.equal(await p.evaluate(()=>OrbitSpriteRuntime.clones.size),0);
 await run("sprite=Sprite('Orbit')\n@event.whenstartasclone()\ndef born():\n    sprite.move(25)\n    sprite.say('Clone started')\n    sprite.deleteclone()\n    print('SHOULD NOT RUN')\nsprite.createclone()\nprint('CLONE EVENT')");
 assert.equal(await p.evaluate(()=>OrbitSpriteRuntime.clones.size),0);assert(!(await p.locator('#pt-output').innerText()).includes('SHOULD NOT RUN'));
 console.log('PASS: independent clone state, clone-start context, delete ends clone callback');
 await run("sprite=Sprite('Orbit')\nsprite.gotoxy(0,0)\nsprite.setdirection(90)\n@event.whenbroadcastreceived('step')\ndef step():\n    sprite.move(5)\nclone=sprite.createclone()\nevent.broadcastandwait('step')\nassert sprite.x()==5\nassert clone.x()==5\nclone.deleteclone()\nprint('CLONE BROADCAST PASS')");
 await run("sprite=Sprite('Orbit')\nimport time\n@event.whenbroadcastreceived('hello')\ndef receive():\n    time.sleep(.02)\n    sprite.say('Received')\n    print('RECEIVED')\n@event.whenkeypressed('space')\ndef key():\n    sprite.changex(10)\n    print('KEY')\n@event.whenthisspriteclicked()\ndef click():\n    print('CLICK')\n@event.whenbackdropswitchesto('Backdrop1')\ndef scene():\n    print('SCENE')\n@event.whenflagclicked()\ndef flag():\n    print('FLAG')\nevent.broadcastandwait('hello')\nprint('WAITED')");
 let out=await p.locator('#pt-output').innerText();assert(out.indexOf('RECEIVED')<out.indexOf('WAITED'));assert(out.includes('FLAG'));
 await p.locator('#stage').click({position:{x:10,y:10}});await p.keyboard.press('Space');await p.waitForFunction(()=>document.getElementById('pt-output').textContent.includes('KEY'));
 await p.locator('#stage .sprite').first().click();await p.waitForFunction(()=>document.getElementById('pt-output').textContent.includes('CLICK'));
 await run("event.broadcastandwait('hello')\nprint('SECOND FILE')",'broadcast.py');assert((await p.locator('#pt-output').innerText()).includes('RECEIVED'));
 await run("sprite=Sprite('Orbit')\nsprite.switchbackdrop('Backdrop1')\nimport time\ntime.sleep(.1)",'switch.py');assert((await p.locator('#pt-output').innerText()).includes('SCENE'));
 assert(await p.locator('#pt-stop').isEnabled());await p.locator('#pt-stop').click();
 console.log('PASS: broadcast/wait, key, click, backdrop and flag callbacks; cross-file listeners; Stop enabled');
 // Identical bounding boxes with non-overlapping opaque halves must not collide.
 const collision=await p.evaluate(async()=>{
  const make=(name,left)=>{const c=document.createElement('canvas');c.width=c.height=100;const g=c.getContext('2d');g.fillStyle='red';g.fillRect(left?0:60,0,40,100);addSprite(name,'',c.toDataURL());x=y=0;size=100;dir=90;upd();return SP[spi];};
  const a=make('Alpha left',true),b=make('Alpha right',false);await OrbitSpriteRuntime.draw(a);await OrbitSpriteRuntime.draw(b);
  const apart=await StudioPythonBridge('sprite_touching',[a.n,b.n]);dir=-90;upd();await OrbitSpriteRuntime.draw(b);const rotated=await StudioPythonBridge('sprite_touching',[a.n,b.n]);b.rotationStyle='left-right';await OrbitSpriteRuntime.draw(b);const flipped=await StudioPythonBridge('sprite_touching',[a.n,b.n]);b.rotationStyle='all around';dir=90;upd();b.COS[0].img=a.COS[0].img;await OrbitSpriteRuntime.draw(b);const overlap=await StudioPythonBridge('sprite_touching',[a.n,b.n]);
  b.el.style.visibility='hidden';const hidden=await StudioPythonBridge('sprite_touching',[a.n,b.n]);b.el.style.visibility='visible';
  b.effects={ghost:100};await OrbitSpriteRuntime.draw(b);const ghost=await StudioPythonBridge('sprite_touching',[a.n,b.n]);
  return {apart,overlap,hidden,ghost,rotated,flipped};
 });assert.deepEqual(collision,{apart:false,overlap:true,hidden:false,ghost:true,rotated:true,flipped:true});
 console.log('PASS: transparent padding ignored, opaque collision detected, hidden sprites excluded, ghost sensing retained');
 const persisted=await p.evaluate(()=>{SP[0].effects={whirl:45};SP[0].rotationStyle='left-right';SP[0].el.style.zIndex='8';const scene=StudioScene.capture();StudioScene.restore(scene);return {effects:SP[0].effects,rotation:SP[0].rotationStyle,layer:SP[0].el.style.zIndex};});assert.deepEqual(persisted,{effects:{whirl:45},rotation:'left-right',layer:'8'});
 await p.screenshot({path:path.join(root,'.cache/python-sprite-behavior.png')});assert.deepEqual(errors,[]);console.log('PASS: sprite effects, rotation and layer scene roundtrip; no browser exceptions');
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
