const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..');
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
try{
 const p=await browser.newPage({viewport:{width:1500,height:950},acceptDownloads:true}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.waitForFunction(()=>window.OrbitCostumeEditor);
 const original=await p.evaluate(()=>COS[0].img);await p.locator('#tC').click();await p.locator('#orbit-expand-costume').click();
 const f=p.frameLocator('#orbit-costume-host iframe');
 const ready=()=>f.getByRole('button',{name:'Apply drawing',exact:true}).waitFor();
 await ready();await f.getByText('Convert to Vector',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>COS[0].img),original,'Opening must not stretch or rewrite artwork');
 await f.locator('input').first().fill('Orbit edited');await f.locator('input').first().press('Enter');await p.waitForFunction(()=>COS[0].n==='Orbit edited');
 await p.locator('#orbit-paint-costume').click();await f.getByText('Convert to Bitmap',{exact:true}).waitFor();
 const canvas=()=>f.locator('canvas').first();
 const source=()=>p.evaluate(()=>COS[cosI].vector||COS[cosI].img);
 async function changed(before){await p.waitForFunction(before=>(COS[cosI].vector||COS[cosI].img)!==before,before);await p.waitForFunction(()=>document.getElementById('orbit-costume-status').textContent==='Costume saved locally.');}
 async function point(x,y){const r=await canvas().boundingBox();return {x:r.x+r.width*x,y:r.y+r.height*y};}
 async function drag(tool,x,y,u,v){await f.getByTitle(tool,{exact:true}).click();const a=await point(x,y),b=await point(u,v),before=await source();await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:12});await p.mouse.up();await changed(before);}
 await drag('Rectangle',.38,.3,.48,.43);
 await drag('Circle',.55,.3,.65,.45);
 await drag('Line',.38,.6,.5,.7);
 await drag('Brush',.6,.6,.68,.68);
 await f.getByTitle('Text',{exact:true}).click();let at=await point(.4,.5);let before=await source();await p.mouse.click(at.x,at.y);await p.keyboard.insertText('Orbit');await f.getByTitle('Select',{exact:true}).click();await changed(before);
 let svg=await p.evaluate(()=>atob(COS[cosI].vector.split(',')[1]));assert(svg.includes('Orbit'));assert(/<path/.test(svg));assert(/<ellipse|<path/.test(svg));
 await f.getByTitle('Select',{exact:true}).click();await canvas().press('Control+a');
 before=await source();await f.getByText('Group',{exact:true}).click();await changed(before);
 before=await source();await f.getByText('Ungroup',{exact:true}).click();await changed(before);
 await f.getByText('Copy',{exact:true}).click();before=await source();await f.getByText('Paste',{exact:true}).click();await changed(before);
 before=await source();await f.getByText('Delete',{exact:true}).click();await changed(before);
 before=await source();await f.getByAltText('Undo',{exact:true}).click();await changed(before);
 before=await source();await f.getByAltText('Redo',{exact:true}).click();await changed(before);
 await canvas().press('Control+a');before=await source();await f.getByText('Flip Horizontal',{exact:true}).click();await changed(before);
 before=await source();await f.getByText('Flip Vertical',{exact:true}).click();await changed(before);
 console.log('PASS: original artwork aspect ratio, rename, vector shapes/brush/text, select, group/ungroup, copy/paste/delete, undo/redo and flips');
 // Inspect color sub-controls and apply each gradient to the selected artwork.
 const picker=f.locator('.Popover-body');
 for(const index of [1,2,3,0]){
   await f.locator('[class*="color-button_color-button_"]').first().click();
   before=await source();await picker.locator('img').nth(index).click();await p.keyboard.press('Escape');await changed(before);
 }
 for(let i=0;i<3;i++){
   await f.locator('[class*="color-button_color-button_"]').first().click();
   const r=await picker.locator('[class*="slider_container_"]').nth(i).boundingBox();
   before=await source();await p.mouse.click(r.x+r.width*.3,r.y+r.height/2);await p.keyboard.press('Escape');await changed(before);
 }
 console.log('PASS: solid, horizontal/vertical/radial gradients and color/saturation/brightness controls');
 await f.getByTitle('Select',{exact:true}).click();
 await p.screenshot({path:path.join(root,'.cache/python-costume-tools.png')});
 // Test conversion and raster drawing through the actual tools.
 before=await source();await f.getByText('Convert to Bitmap',{exact:true}).click();await p.waitForFunction(()=>!COS[cosI].vector);await f.getByText('Convert to Vector',{exact:true}).waitFor();
 await drag('Brush',.3,.3,.38,.38);
 await drag('Line',.6,.3,.68,.4);
 await drag('Rectangle',.3,.55,.4,.65);
 await drag('Circle',.55,.55,.65,.65);
 await drag('Eraser',.31,.31,.36,.36);
 await f.getByTitle('Fill',{exact:true}).click();at=await point(.5,.5);before=await source();await p.mouse.click(at.x,at.y);await changed(before);
 await f.getByTitle('Text',{exact:true}).click();
 await f.locator('[class*="color-button_color-button_"]').first().click();
 for(const [i,value]of [[0,.8],[1,.9],[2,.9]]){const r=await picker.locator('[class*="slider_container_"]').nth(i).boundingBox();await p.mouse.click(r.x+r.width*value,r.y+r.height/2);}
 await p.keyboard.press('Escape');at=await point(.4,.45);before=await source();await p.mouse.click(at.x,at.y);await p.keyboard.insertText('Bitmap');await f.getByTitle('Select',{exact:true}).click();await changed(before);
 for(const label of ['Zoom In','Zoom Out','Zoom Reset'])await f.getByAltText(label,{exact:true}).click();
 console.log('PASS: vector to bitmap conversion, bitmap brush/line/shapes/eraser/fill/text and zoom controls');
 let count=await p.evaluate(()=>COS.length);await p.locator('#orbit-duplicate-costume').click();await ready();assert.equal(await p.evaluate(()=>COS.length),count+1);
 await p.locator('#orbit-delete-costume').click();await ready();assert.equal(await p.evaluate(()=>COS.length),count);
 await p.locator('#orbit-restore-costume').click();await ready();assert.equal(await p.evaluate(()=>COS.length),count+1);
 const download=p.waitForEvent('download');await p.locator('#orbit-export-costume').click();assert((await download).suggestedFilename().endsWith('.png'));
 // Library supplies editable vectors.
 await p.locator('#orbit-choose-costume').click();const lib=p.locator('.orbit-costume-library');await lib.getByLabel('Search costumes').fill('Abby-a');await lib.getByRole('button',{name:'Abby-a',exact:true}).click();await lib.waitFor({state:'detached'});await f.getByText('Convert to Bitmap',{exact:true}).waitFor();
 assert(await p.evaluate(()=>COS[cosI].vector.startsWith('data:image/svg+xml')));
 const saved=await p.evaluate(()=>({...COS[cosI]}));
 const archive=await p.evaluate(async()=>{const data=await OrbitPythonArchive.create();return (await OrbitPythonArchive.parse(data)).project.scene.sprites[0].costumes;});
 assert(archive.some(c=>c.vector===saved.vector));
 await p.reload();await p.waitForFunction(()=>window.OrbitCostumeEditor);assert.equal(await p.evaluate(()=>COS[cosI].vector),saved.vector);
 await p.locator('#tC').click();await f.getByText('Convert to Bitmap',{exact:true}).waitFor();
 const svgDownload=p.waitForEvent('download');await p.locator('#orbit-export-costume').click();assert((await svgDownload).suggestedFilename().endsWith('.svg'));
 // Upload multiple images without mixing costume or sprite ownership.
 const upload=p.waitForEvent('filechooser');await p.locator('#orbit-upload-costume').click();
 await(await upload).setFiles([{name:'Uploaded.png',mimeType:'image/png',buffer:Buffer.from(saved.img.split(',')[1],'base64')},{name:'Vector.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#008080"/></svg>')}]);
 await p.waitForFunction(()=>COS.some(c=>c.n==='Uploaded')&&COS.some(c=>c.n==='Vector'));
 await p.locator('#orbit-camera-costume').click();await p.locator('[data-capture]').waitFor();await p.locator('[data-capture]').click();await p.waitForFunction(()=>COS.some(c=>c.n==='Camera'));
 await p.waitForFunction(()=>!document.querySelector('.orbit-costume-camera'));
 console.log('PASS: duplicate/delete/restore, PNG/SVG export, costume library, editable vector reload/archive, multi-upload and simulated camera capture');
 await p.setViewportSize({width:731,height:580});await p.locator('#orbit-expand-costume').click();await ready();assert(await p.locator('#orbit-costume-host').evaluate(el=>el.clientWidth>0&&el.scrollWidth>=el.clientWidth));
 await p.screenshot({path:path.join(root,'.cache/python-costume-narrow.png')});
 assert.deepEqual(errors,[]);console.log('PASS: expanded narrow editor, no browser exceptions');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
