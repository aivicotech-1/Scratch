const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{const stroke=CanvasRenderingContext2D.prototype.stroke,text=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.stroke=function(...args){if(this.canvas.width===800&&this.canvas.id!=='stage')window.penCanvas=this.canvas;return stroke.apply(this,args);};CanvasRenderingContext2D.prototype.fillText=function(value,...args){if(value==='Done drawing')window.drawingDone=true;return text.call(this,value,...args);};});
 await page.goto('http://localhost:8601/junior/index.html');const b=name=>page.getByRole('button',{name,exact:true});
 await b('Pen').click();await b('Pen color value').click();await b('Rainbow colors').click();
 assert.match(await b('Pen color value').evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
 await b('Pen color').click({position:{x:15,y:18}});assert.match(await page.locator('.chain .param').evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')));assert.equal(saved.scenes[0].sprites[0].scripts[0].blocks[0].v,'random');
 const download=page.waitForEvent('download');await b('Save').click();await page.locator('#file').setInputFiles(await(await download).path());assert.match(await page.locator('.chain .param').evaluate(e=>getComputedStyle(e).backgroundImage),/linear-gradient/);
 await page.locator('.chain').getByRole('button',{name:'Pen color value',exact:true}).click();await b('#ea3323').click();assert.equal(await page.locator('.chain .param').evaluate(e=>getComputedStyle(e).backgroundImage),'none');
 // Exercise continuous color across two directions, pen-up movement, and solid-color switching.
 await page.evaluate(async()=>{const {freshProject}=await import('./blocks.js');const p=freshProject();p.scenes[0].sprites[0].scripts=[{x:20,y:20,blocks:[{op:'flag'},{op:'hide'},{op:'speed',v:'fast'},{op:'ink',v:'random'},{op:'width',v:6},{op:'pendown'},{op:'right',v:6},{op:'up',v:4},{op:'penup'},{op:'left',v:2},{op:'ink',v:'#ea3323'},{op:'pendown'},{op:'down',v:2},{op:'penup'},{op:'say',v:'Done drawing'}]}];localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));});
 await page.reload();await b('Green flag').click();await page.waitForFunction(()=>window.penCanvas?.getContext('2d').getImageData(560,198,1,1).data[3]>0,{},{timeout:15000});
 const pixels=await page.evaluate(()=>{const c=window.penCanvas.getContext('2d'),at=(x,y)=>Array.from(c.getImageData(x,y,1,1).data);return {rainbow:[at(410,280),at(450,280),at(490,280),at(530,280),at(640,230)],ink:c.strokeStyle,solid:at(560,160),gap:at(600,120),unbroken:Array.from({length:230},(_,i)=>at(405+i,280)[3]).every(a=>a===255)};});
 assert(new Set(pixels.rainbow.map(p=>p.slice(0,3).join(','))).size>=4);assert(pixels.unbroken);assert.equal(pixels.ink,'#ea3323');
 // Round line caps can leave a one-level RGB rounding difference where frames overlap.
 assert.equal(pixels.solid[3],255);
 assert([234,51,35].every((v,i)=>Math.abs(pixels.solid[i]-v)<=1),JSON.stringify(pixels.solid));assert.equal(pixels.gap[3],0);
 await page.locator('#stage').screenshot({path:path.join(root,'.cache/junior-rainbow-pen.png')});
 // Distance-based coloring is independent of how many animation frames a move takes.
 assert(await page.evaluate(async()=>{const {drawPenLine}=await import('./pen.js');const render=steps=>{const c=document.createElement('canvas');c.width=800;c.height=600;const ctx=c.getContext('2d'),a={x:1,y:10,ink:'random',inkHue:0,down:true,width:6};for(let i=1;i<=steps;i++){const x=1+6*i/steps;drawPenLine(ctx,a,x,10);a.x=x;}return {ctx,hue:a.inkHue};};const a=render(1),b=render(120);for(const x of [55,95,135,175,215,255]){const p=a.ctx.getImageData(x,200,1,1).data,q=b.ctx.getImageData(x,200,1,1).data;if(p.some((v,i)=>Math.abs(v-q[i])>32))return false;}return Math.abs(a.hue-b.hue)<.001;}));
 await b('Pen').click();await b('Erase drawing').click();await page.locator('.chain').last().getByRole('button',{name:'Erase drawing',exact:true}).click({position:{x:15,y:18}});
 await page.waitForFunction(()=>window.penCanvas.getContext('2d').getImageData(450,280,1,1).data[3]===0);
 assert.deepEqual(errors,[]);console.log('PASS: rainbow picker and saved swatch, continuous multicolor pixels, pen-up gap, solid color switching, frame-independent hue, erase.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
