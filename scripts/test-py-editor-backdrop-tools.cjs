const path=require('node:path'),assert=require('node:assert/strict');const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const p=await b.newPage({viewport:{width:1500,height:950},acceptDownloads:true}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitBackdropPainter);
 await p.evaluate(()=>{window.paintChanges=[];addEventListener('message',e=>{if(e.data?.type==='orbit-paint-change')paintChanges.push(e.data);});OrbitBackdropPainter.open();});
 const f=p.frameLocator('.orbit-backdrop-paint-host iframe');await f.getByText('Convert to Bitmap',{exact:true}).waitFor();await p.locator('#paint-name').fill('Orbit vector scene');
 const canvas=()=>f.locator('canvas').first();
 const source=()=>p.evaluate(()=>paintChanges.at(-1)?.image||'');
 const changed=before=>p.waitForFunction(before=>(paintChanges.at(-1)?.image||'')!==before,before);
 async function point(x,y){const r=await canvas().boundingBox();return {x:r.x+r.width*x,y:r.y+r.height*y};}
 async function drag(tool,x,y,u,v){await f.getByTitle(tool,{exact:true}).click();const a=await point(x,y),c=await point(u,v),before=await source();await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(c.x,c.y,{steps:12});await p.mouse.up();await changed(before);}
 await drag('Rectangle',.38,.3,.48,.43);await drag('Circle',.55,.3,.65,.45);await drag('Line',.38,.6,.5,.7);await drag('Brush',.6,.6,.68,.68);
 await f.getByTitle('Text',{exact:true}).click();let at=await point(.4,.5);await p.mouse.click(at.x,at.y);await p.keyboard.insertText('Orbit backdrop');await f.getByTitle('Select',{exact:true}).click();
 await canvas().press('Control+a');let before=await source();await f.getByText('Group',{exact:true}).click();await changed(before);before=await source();await f.getByText('Ungroup',{exact:true}).click();await changed(before);
 await f.getByText('Copy',{exact:true}).click();before=await source();await f.getByText('Paste',{exact:true}).click();await changed(before);before=await source();await f.getByText('Delete',{exact:true}).click();await changed(before);
 before=await source();await f.getByAltText('Undo',{exact:true}).click();await changed(before);before=await source();await f.getByAltText('Redo',{exact:true}).click();await changed(before);
 await canvas().press('Control+a');for(const flip of ['Flip Horizontal','Flip Vertical']){before=await source();await f.getByText(flip,{exact:true}).click();await changed(before);}
 for(const index of [1,2,3]){await f.locator('[class*="color-button_color-button_"]').first().click();before=await source();await f.locator('.Popover-body img').nth(index).click();await p.keyboard.press('Escape');await changed(before);}
 const dl=p.waitForEvent('download');await p.locator('#paint-export').click();assert((await dl).suggestedFilename().endsWith('.svg'));
 await p.screenshot({path:path.join(root,'.cache/python-backdrop-vector-tools.png')});
 await p.locator('#paint-save').click();await p.locator('.orbit-full-painter').waitFor({state:'detached'});
 let scene=await p.evaluate(()=>({...BK[bki]}));assert(scene.vector);assert(scene.c.startsWith('url(data:image/png'));assert.match(atobNode(scene.vector),/Orbit backdrop/);
 console.log('PASS: vector shapes/brush/text, selection/grouping/clipboard/delete, undo/redo, flips, all gradients, SVG export and save');
 await p.evaluate(()=>{saveRecovery();});await p.reload();await p.waitForFunction(()=>window.OrbitBackdropPainter);assert.equal(await p.evaluate(()=>BK[bki].vector),scene.vector);
 await p.evaluate(()=>OrbitBackdropPainter.open(BK[bki]));await f.getByText('Convert to Bitmap',{exact:true}).waitFor();
 await p.evaluate(()=>{window.paintChanges=[];addEventListener('message',e=>{if(e.data?.type==='orbit-paint-change')paintChanges.push(e.data);});});
 await f.getByText('Convert to Bitmap',{exact:true}).click();await p.waitForFunction(()=>window.paintChanges.at(-1)?.image?.startsWith('data:image/png'));
 await f.getByText('Convert to Vector',{exact:true}).waitFor();
 await drag('Brush',.3,.3,.38,.38);await drag('Line',.6,.3,.68,.4);await drag('Rectangle',.3,.55,.4,.65);await drag('Circle',.55,.55,.65,.65);await drag('Eraser',.31,.31,.36,.36);
 await f.getByTitle('Fill',{exact:true}).click();at=await point(.5,.5);before=await source();await p.mouse.click(at.x,at.y);await changed(before);
 for(const label of ['Zoom In','Zoom Out','Zoom Reset'])await f.getByAltText(label,{exact:true}).click();
 await p.locator('#paint-save').click();await p.locator('.orbit-full-painter').waitFor({state:'detached'});assert(!(await p.evaluate(()=>BK[bki].vector)));
 console.log('PASS: saved SVG survives reload and reopens; bitmap conversion, brush/line/shapes/eraser/fill/zoom and save');
 const previous=await p.evaluate(()=>JSON.stringify(BK));await p.evaluate(()=>OrbitBackdropPainter.open(BK[bki]));await f.getByText('Convert to Vector',{exact:true}).waitFor();await f.getByText('Convert to Vector',{exact:true}).click();await p.locator('[data-cancel]').click();assert.equal(await p.evaluate(()=>JSON.stringify(BK)),previous);
 await p.evaluate(()=>OrbitBackdropPainter.open());await p.locator('#paint-save').waitFor({state:'visible'});await p.locator('#paint-name').fill(scene.n);await p.locator('#paint-save').click();assert.match(await p.locator('#paint-status').innerText(),/unique/);await p.locator('[data-close]').click();
 await p.evaluate(()=>{addBackdrop('Gradient scene','linear-gradient(to right, red 0%, blue 100%)');OrbitBackdropPainter.open(BK[bki]);});await f.getByText('Convert to Bitmap',{exact:true}).waitFor();await p.keyboard.press('Escape');await p.locator('.orbit-full-painter').waitFor({state:'detached'});
 await p.setViewportSize({width:731,height:580});await p.evaluate(()=>OrbitBackdropPainter.open());await f.getByText('Convert to Bitmap',{exact:true}).waitFor();assert(await p.locator('#paint-save').isVisible());await p.screenshot({path:path.join(root,'.cache/python-backdrop-narrow.png')});await p.locator('[data-close]').click();
 assert.deepEqual(errors,[]);console.log('PASS: Cancel, close/Escape, duplicate name validation, CSS gradient opening, narrow layout; no browser errors');
 }finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
function atobNode(url){return Buffer.from(url.split(',')[1],'base64').toString('utf8');}
