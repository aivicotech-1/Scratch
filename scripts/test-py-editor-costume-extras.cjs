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
if(!process.argv.includes('--management-only')){
await f.getByTitle('Rectangle',{exact:true}).click();let old=await source();await drag(await pt(.4,.4),await pt(.6,.6));await changed(old);
await f.getByTitle('Select',{exact:true}).click();await canvas.press('Control+a');
const rotation=await canvas.evaluate(el=>{const d=el.getContext('2d').getImageData(0,0,el.width,el.height).data;let bottom=0;const points=[];for(let y=0;y<el.height;y++)for(let x=0;x<el.width;x++){const i=(y*el.width+x)*4;if(d[i]<40&&d[i+1]>120&&d[i+1]<210&&d[i+2]>220&&d[i+3]>200){points.push([x,y]);bottom=Math.max(bottom,y);}}const last=points.filter(v=>v[1]>=bottom-8);const x=last.reduce((n,v)=>n+v[0],0)/last.length;const r=el.getBoundingClientRect();return {x:x*r.width/el.width,y:(bottom-4)*r.height/el.height};});
const cr=await canvas.boundingBox(),handle={x:cr.x+rotation.x,y:cr.y+rotation.y};old=await source();await drag(handle,{x:handle.x+70,y:handle.y-55});await changed(old);
old=await source();await canvas.press('Control+x');await changed(old);old=await source();await canvas.press('Control+v');await changed(old);
console.log('PASS: rotation handle and keyboard cut/paste');
// Every font option can create text and persist its vector source.
for(const [i,name] of ['Sans Serif','Serif','Handwriting','Marker','Curly','Pixel','Chinese','Japanese','Korean'].entries()){
 await f.getByTitle('Text',{exact:true}).click();await f.locator('[class*="font-dropdown_font-dropdown_"]').click();
 const option=f.locator('.Popover-body [role="button"]').nth(i);await option.hover();await option.click();
 const at=await pt(.4+(i%3)*.1,.3+Math.floor(i/3)*.12);old=await source();await p.mouse.click(at.x,at.y);await p.keyboard.insertText('Font'+i);await f.getByTitle('Select',{exact:true}).click();await changed(old);
}
console.log('PASS: all nine font menu options create saved text');
await f.getByText('Convert to Bitmap',{exact:true}).click();await f.getByText('Convert to Vector',{exact:true}).waitFor();await p.waitForFunction(()=>!COS[cosI].vector);
for(const [i,tool]of ['Rectangle','Circle'].entries())for(const [j,mode]of ['Filled','Outlined'].entries()){
 console.log('Testing bitmap shape',tool,mode);await f.getByTitle('Select',{exact:true}).click();await canvas.press('Escape');await f.getByTitle(tool,{exact:true}).click();await f.getByText(mode,{exact:true}).click();
 if(mode==='Outlined'){const width=f.locator('input').last();await width.fill('9');await width.press('Enter');assert.equal(await width.inputValue(),'9');}
 old=await source();await drag(await pt(i?.65:.32,.35+j*.3),await pt(i?.69:.37,.4+j*.3));try{await changed(old);}catch(error){await p.screenshot({path:path.join(root,'.cache/python-costume-bitmap-options.png')});console.log(await p.locator('#orbit-costume-status').innerText());throw error;}
}
await f.getByTitle('Select',{exact:true}).click();await canvas.press('Control+a');await f.getByText('Copy',{exact:true}).click();old=await source();await f.getByText('Paste',{exact:true}).click();await changed(old);
old=await source();await f.getByText('Flip Horizontal',{exact:true}).click();await changed(old);old=await source();await f.getByText('Flip Vertical',{exact:true}).click();await changed(old);
await f.getByText('Convert to Vector',{exact:true}).click();await p.waitForFunction(()=>!!COS[cosI].vector);
console.log('PASS: filled/outlined bitmap shapes, outline thickness, bitmap selection/copy/paste/flips, bitmap to vector conversion');
}
const selected=await p.evaluate(()=>COS[cosI].n),index=await p.evaluate(()=>cosI);
await p.locator('#orbit-costume-up').click();assert.equal(await p.evaluate(()=>cosI),index-1);assert.equal(await p.evaluate(()=>COS[cosI].n),selected);
await p.locator('#orbit-costume-down').click();assert.equal(await p.evaluate(()=>cosI),index);
await p.locator('.orbit-costume-card').last().dragTo(p.locator('.orbit-costume-card').first());assert.equal(await p.evaluate(()=>cosI),0);
await p.evaluate(()=>nextCos());await f.locator('input').first().waitFor();await p.waitForFunction(()=>document.querySelector('#cl button[aria-pressed=true]')?.getAttribute('aria-label')===COS[cosI].n);
const name=await p.evaluate(()=>COS[cosI].n);await f.locator('input').first().filter({visible:true}).waitFor();assert.equal(await f.locator('input').first().inputValue(),name);
assert.deepEqual(errors,[]);console.log('PASS: up/down and drag costume ordering; programmatic costume selection updates paint editor');
}finally{await b.close();}})().catch(e=>{console.error(e);process.exitCode=1});
