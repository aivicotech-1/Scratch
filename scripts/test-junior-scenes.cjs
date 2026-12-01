const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/junior/index.html');const b=name=>page.getByRole('button',{name,exact:true});
 await b('Control').click();await b('Go to scene value').click();assert(await page.getByText('No other scenes yet.',{exact:true}).isVisible());
 await page.locator('.jr-picker.scene').screenshot({path:path.join(root,'.cache/junior-scene-empty.png')});
 await b('Add another scene').click();await page.getByRole('dialog').getByRole('button',{name:'Sky blue',exact:true}).click();
 await b('Scene 1').click();await b('Go to scene value').click();const menu=page.getByRole('dialog',{name:'Go to scene',exact:true});
 assert.deepEqual(await menu.getByRole('button').allTextContents(),['Scene 2']);await menu.getByRole('button',{name:'Scene 2',exact:true}).click();
 assert.equal(await b('Go to scene value').textContent(),'Scene 2');await b('Go to scene').click({position:{x:15,y:18}});
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));assert.equal(saved.scenes[0].sprites[0].scripts[0].blocks[0].v,2);
 await page.locator('.chain').getByRole('button',{name:'Go to scene',exact:true}).click({position:{x:15,y:18}});await page.waitForFunction(()=>document.querySelector('#scenes .card.active')?.textContent==='Scene 2');
 await b('Go to scene value').click();assert.deepEqual(await menu.getByRole('button').allTextContents(),['Scene 1']);await page.keyboard.press('Escape');
 // Selecting the current scene in an older project must not recursively restart flags.
 for(const target of [1,2]){
  await page.evaluate(async target=>{const {freshProject,freshScene}=await import('./blocks.js');const p=freshProject();p.scenes[0].sprites[0].scripts=[{x:30,y:40,blocks:[{op:'flag'},{op:'scene',v:target},{op:'say',v:'Continued'}]}];if(target===2){const s=freshScene('Scene 2');s.sprites[0].scripts=[{x:30,y:40,blocks:[{op:'flag'},{op:'say',v:'Arrived'}]}];p.scenes.push(s);}localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));},target);await page.reload();
  await page.evaluate(()=>{window.words=[];const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(text,...args){if(this.canvas.id==='stage')window.words.push(text);return fill.call(this,text,...args);};});
  await b('Green flag').click();await page.waitForFunction(text=>window.words.includes(text),target===1?'Continued':'Arrived');await b('Stop scripts').click();
 }
 assert.deepEqual(errors,[]);console.log('PASS: single-scene prompt, Add scene flow, other-scene menu, chosen label/value, actual switching, destination flag, same-scene no-op');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});

