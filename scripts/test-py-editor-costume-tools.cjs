const path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
const p=await b.newPage({viewport:{width:1500,height:950}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto('http://localhost:8601/py-editor/index.html?editor=python');await p.locator('#tC').click();await p.locator('#orbit-expand-costume').click();await p.locator('#orbit-paint-costume').click();
const f=p.frameLocator('#orbit-costume-host iframe');await f.getByText('Convert to Bitmap',{exact:true}).waitFor();const canvas=f.locator('canvas').first();
const source=()=>p.evaluate(()=>COS[cosI].vector||COS[cosI].img);
async function changed(old){await p.waitForFunction(old=>(COS[cosI].vector||COS[cosI].img)!==old,old);}
async function pt(x,y){const r=await canvas.boundingBox();return {x:r.x+r.width*x,y:r.y+r.height*y};}
async function drag(a,b){await p.mouse.move(a.x,a.y);await p.mouse.down();await p.mouse.move(b.x,b.y,{steps:10});await p.mouse.up();}
await f.getByTitle('Rectangle',{exact:true}).click();await drag(await pt(.35,.3),await pt(.48,.48));
await f.getByTitle('Circle',{exact:true}).click();let old=await source();await drag(await pt(.52,.3),await pt(.64,.48));await changed(old);
await f.getByTitle('Select',{exact:true}).click();let a=await pt(.41,.39);await p.mouse.click(a.x,a.y);
for(const label of ['Front','Back','Forward','Backward']){old=await source();await f.getByText(label,{exact:true}).click();await changed(old);}
console.log('PASS: forward/backward/front/back layer order');
await f.getByTitle('Reshape',{exact:true}).click();a=await pt(.35,.3);await p.mouse.click(a.x,a.y);await canvas.press('Control+a');
old=await source();await f.getByText('Curved',{exact:true}).click();await changed(old);
old=await source();await f.getByText('Pointed',{exact:true}).click();await changed(old);
old=await source();await drag(await pt(.35,.3),await pt(.32,.25));await changed(old);
console.log('PASS: reshape points, Curved and Pointed');
await f.getByTitle('Select',{exact:true}).click();a=await pt(.58,.39);await p.mouse.click(a.x,a.y);old=await source();await drag(a,await pt(.62,.43));await changed(old);
await p.screenshot({path:path.join(root,'.cache/python-costume-resize.png')});
const handle=await canvas.evaluate(el=>{const ctx=el.getContext('2d'),d=ctx.getImageData(0,0,el.width,el.height).data;let right=0;const points=[];for(let y=0;y<el.height;y++)for(let x=0;x<el.width;x++){const i=(y*el.width+x)*4;if(d[i]<40&&d[i+1]>120&&d[i+1]<210&&d[i+2]>220&&d[i+3]>200){points.push([x,y]);right=Math.max(right,x);}}const bottom=Math.max(...points.filter(v=>v[0]>=right-10).map(v=>v[1]));const r=el.getBoundingClientRect();return {x:(right-4)*r.width/el.width,y:(bottom-4)*r.height/el.height};});
const bounds=await canvas.boundingBox(),handlePoint={x:bounds.x+handle.x,y:bounds.y+handle.y};
old=await source();await drag(handlePoint,{x:handlePoint.x+45,y:handlePoint.y+35});await changed(old);
console.log('PASS: selection move and resize');
// Color sub-controls: stroke width, no fill, gradient stops/swap, eyedropper.
await canvas.press('Control+a');
const width=f.locator('input').nth(1);old=await source();await width.fill('8');await width.press('Enter');await changed(old);
await f.locator('[class*="color-button_color-button_"]').first().click();
const picker=f.locator('.Popover-body');
old=await source();await picker.locator('img').nth(1).click();await p.keyboard.press('Escape');await changed(old);await f.locator('[class*="color-button_color-button_"]').first().click();
old=await source();await f.getByTitle('Swap',{exact:true}).click();await p.keyboard.press('Escape');await changed(old);await f.locator('[class*="color-button_color-button_"]').first().click();
await picker.locator('[class*="large-swatch"]').last().click();
const slider=picker.locator('[class*="slider_container_"]').first();const rect=await slider.boundingBox();old=await source();await p.mouse.click(rect.x+rect.width*.75,rect.y+rect.height/2);await p.keyboard.press('Escape');await changed(old);await f.locator('[class*="color-button_color-button_"]').first().click();
await picker.locator('img').first().click();
old=await source();await picker.locator('[class*="swatch-row"] img').first().click();await p.keyboard.press('Escape');await changed(old);
await p.keyboard.press('Escape');await f.getByAltText('Undo',{exact:true}).click();
await f.locator('[class*="color-button_color-button_"]').first().click();await picker.locator('[class*="swatch-row"] img').last().click();a=await pt(.58,.4);await p.mouse.move(a.x,a.y);await p.mouse.click(a.x,a.y);await p.keyboard.press('Escape');
console.log('PASS: stroke width, gradient stops/swap, transparency and eyedropper interaction');
// Font dropdown plus size controls for brush and eraser.
await f.getByTitle('Text',{exact:true}).click();await f.locator('[class*="font-dropdown_font-dropdown_"]').click();await f.getByText('Marker',{exact:true}).click();
a=await pt(.42,.65);await p.mouse.click(a.x,a.y);await p.keyboard.insertText('Orbit font');await f.getByTitle('Select',{exact:true}).click();
await p.waitForFunction(()=>atob(COS[cosI].vector.split(',')[1]).includes('Marker'));
for(const name of ['Brush','Eraser']){await f.getByTitle(name,{exact:true}).click();const size=f.locator('input').last();await size.fill('20');await size.press('Enter');assert.equal(await size.inputValue(),'20');}
await f.getByTitle('Fill',{exact:true}).click();a=await pt(.6,.4);await p.mouse.click(a.x,a.y);
console.log('PASS: text font selection, brush/eraser size and fill interaction');
await p.screenshot({path:path.join(root,'.cache/python-costume-advanced.png')});assert.deepEqual(errors,[]);
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
