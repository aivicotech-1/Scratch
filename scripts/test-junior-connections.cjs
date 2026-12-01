const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/junior/index.html');const b=name=>page.getByRole('button',{name,exact:true});
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('orbit.junior.project.v1')).scenes[0].sprites[0].scripts);
 const ops=async()=> (await saved()).map(s=>s.blocks.map(b=>b.op));
 const seed=async scripts=>{await page.evaluate(async scripts=>{const p=(await import('./blocks.js')).freshProject();p.scenes[0].sprites[0].scripts=scripts;localStorage.setItem('orbit.junior.project.v1',JSON.stringify(p));},scripts);await page.reload();};
 const drag=async(from,point,preview=true)=>{const r=await from.boundingBox();await page.mouse.move(r.x+r.width/2,r.y+r.height/2);await page.mouse.down();await page.mouse.move(point.x,point.y,{steps:16});if(preview)assert(await page.locator('.block-drop-marker').isVisible(),'Show the connection before releasing');await page.mouse.up();assert.equal(await page.locator('.block-drop-marker').count(),0);};
 const glyph=op=>page.locator('#palette [data-op='+op+']>.glyph');
 const right=async locator=>{const r=await locator.boundingBox();return {x:r.x+r.width+16,y:r.y+20};};
 await seed([{x:60,y:70,blocks:[{op:'flag'},{op:'camera',v:'on'}]}]);await b('Face detection').click();
 await drag(glyph('analyze'),await right(page.locator('.chain [data-op=camera]>.glyph')));
 await drag(glyph('count'),await right(page.locator('.chain [data-op=analyze]>.glyph')));
 assert.deepEqual(await ops(),[['flag','camera','analyze','count']]);
 // Rejoin two separate scripts by their visible face-block connections.
 await seed([{x:60,y:70,blocks:[{op:'flag'},{op:'camera',v:'on'}]},{x:420,y:230,blocks:[{op:'analyze',v:'show'},{op:'count'}]}]);
 await drag(page.locator('.chain [data-op=analyze]>.glyph'),await right(page.locator('.chain [data-op=camera]>.glyph')));assert.deepEqual(await ops(),[['flag','camera','analyze','count']]);
 await b('Undo').click();assert.equal((await saved()).length,2);await b('Redo').click();assert.equal((await saved()).length,1);
 // The edge of the Forever opening should accept a face block as a child.
 await seed([{x:60,y:70,blocks:[{op:'flag'},{op:'camera',v:'on'},{op:'forever'},{op:'end'}]}]);await b('Face detection').click();
 let r=await page.locator('.group-body').boundingBox();await drag(glyph('analyze'),{x:r.x+r.width+5,y:r.y+20});
 assert.deepEqual(await ops(),[['flag','camera','forever','analyze','end']]);
 // Clicking another palette block keeps it in the selected nested sequence.
 await glyph('count').click();assert.deepEqual(await ops(),[['flag','camera','forever','analyze','count','end']]);
 const nestedStyle=await page.locator('.group-body [data-op=analyze]>.glyph').evaluate(el=>({color:getComputedStyle(el).backgroundColor,image:getComputedStyle(el).backgroundImage}));
 assert.deepEqual(nestedStyle,{color:'rgb(199, 66, 66)',image:'none'},'Face blocks must not inherit the enclosing Forever artwork');
 await page.locator('.chain').screenshot({path:path.join(root,'.cache/junior-face-connected.png')});
 await b('Undo').click();r=await page.locator('.group-body').boundingBox();await drag(glyph('count'),{x:r.x+r.width+6,y:r.y+18});assert.deepEqual(await ops(),[['flag','camera','forever','analyze','count','end']]);
 // The same editor handles Human Body blocks and nested sign conditions.
 await seed([{x:60,y:70,blocks:[{op:'flag'},{op:'bodycamera',v:'on'},{op:'ifhandsign',v:'5'},{op:'end'}]}]);await b('Human Body').click();
 r=await page.locator('.group-body').boundingBox();await drag(glyph('bodyfollow'),{x:r.x+r.width/2,y:r.y+16});await glyph('bodysign').click();assert.deepEqual(await ops(),[['flag','bodycamera','ifhandsign','bodyfollow','bodysign','end']]);
 // Zoom must not change the drop target or lose the end marker.
 await seed([{x:60,y:70,blocks:[{op:'flag'},{op:'camera',v:'on'},{op:'forever'},{op:'end'}]}]);await b('Face detection').click();await b('Zoom in').click();await b('Zoom in').click();
 r=await page.locator('.group-body').boundingBox();await drag(glyph('analyze'),{x:r.x+r.width/2,y:r.y+20});assert.deepEqual(await ops(),[['flag','camera','forever','analyze','end']]);
 // Dragging out a nested child creates a separate script while preserving its parent.
 await drag(page.locator('.chain [data-op=analyze]>.glyph'),{x:660,y:380},false);assert.deepEqual(await ops(),[['flag','camera','forever','end'],['analyze']]);
 // Never save on pointer cancellation or when released outside the workspace.
 const before=await saved();r=await glyph('count').boundingBox();await page.mouse.move(r.x+20,r.y+20);await page.mouse.down();await page.mouse.move(200,240,{steps:8});await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointercancel')));await page.mouse.up();assert.deepEqual(await saved(),before);
 await drag(glyph('count'),{x:1100,y:200},false);assert.deepEqual(await saved(),before);
 assert.deepEqual(errors,[]);console.log('PASS: face-to-face snap, visible preview, reconnect stacks, Undo/Redo, forgiving Forever edges, nested click insertion, Human Body conditions, zoom, detach child, cancellation and outside drops');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
