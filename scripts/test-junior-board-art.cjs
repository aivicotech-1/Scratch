const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const b=name=>page.getByRole('button',{name,exact:true}),dialog=()=>page.getByRole('dialog');
 await page.goto('http://localhost:8601/junior/index.html');await b('Board').click();await page.getByRole('dialog').getByRole('button',{name:'Quarky',exact:true}).click();
 await b('Board').click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();await page.getByRole('heading',{name:'Select wizbot Type'}).waitFor();
 assert.equal(await dialog().getByRole('button',{name:'Wizbot Maxx',exact:true}).count(),1);
 assert(await page.locator('.board-card img').evaluateAll(async es=>{await Promise.all(es.map(e=>e.decode()));return es.every(e=>e.naturalWidth>0);}));
 await b('Back to boards').click();await page.getByRole('heading',{name:'Select Board',exact:true}).waitFor();await page.keyboard.press('Escape');assert.match(await page.locator('#board').textContent(),/Quarky/);
 await b('Board').click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Wizbot Maxx',exact:true}).click();
 assert.match(await page.locator('#board').textContent(),/Wizbot Maxx/);assert.equal(await page.locator('#cats .robot-category-icon').count(),1);assert.equal(await page.locator('#palette .piece').count(),9);assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.junior.wizbot.model.v1')),'maxx');
 await page.reload();await page.locator('#cats button').first().waitFor();assert.equal(await page.locator('#cats .robot-category-icon').count(),0);assert.doesNotMatch(await page.locator('#board').textContent(),/Wizbot|Quarky/);
 await b('Board').click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Wizbot Maxx',exact:true}).click();
 await b('Connect').click();assert.match(await dialog().textContent(),/Selected board: Wizbot Maxx/);await b('Close Connect to Port').click();
 await b('Board').click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();assert.equal(await page.getByRole('dialog').getByRole('button',{name:'Wizbot Maxx',exact:true}).getAttribute('aria-pressed'),'true');
 await page.screenshot({path:path.join(root,'.cache/junior-wizbot-models.png')});
 await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.junior.wizbot.model.v1')),'wizbot');
 await b('Board').click();await page.getByRole('dialog').getByRole('button',{name:'Quarky',exact:true}).click();
 for(const name of ['Quarky','Quarky LED','Wizbot']){
  if(name==='Wizbot'){await b('Board').click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();}
  const category=page.locator('#cats').getByRole('button',{name,exact:true});assert.equal(await category.locator('img').count(),1);assert.equal(await category.textContent(),'');await category.click();
  assert(await page.locator('#palette .robot-glyph').evaluateAll(async es=>{await Promise.all(es.map(e=>e.decode()));return es.length>0&&es.every(e=>e.naturalWidth>0);}));
  assert.equal(await page.locator('#palette .piece').count(),await page.locator('#palette .robot-glyph').count());
 }
 await page.locator('#palette [data-op=w_when] .param').click();assert.equal(await page.locator('.robot-options img').count(),7);await page.keyboard.press('Escape');
 await page.screenshot({path:path.join(root,'.cache/junior-robot-art.png')});
 await page.setViewportSize({width:731,height:580});await b('Board').click();await dialog().getByRole('button',{name:'Wizbot',exact:true}).click();const box=await dialog().boundingBox();assert(box.x>=0&&box.x+box.width<=731&&box.y>=0&&box.y+box.height<=580);await page.keyboard.press('Escape');
 const images=fs.readdirSync(path.join(root,'web/junior/art/robots')).filter(f=>/\.(svg|png)$/.test(f));
 await page.evaluate(async names=>{for(const name of names){const image=new Image();image.src='./art/robots/'+name;await image.decode();}},images);
 const state=await page.evaluate(async()=>{
  const {BoardConnection}=await import('./robot-connection.js');const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)};const c=new BoardConnection({},storage);await c.select('wizbot','maxx');let disconnected=0;c.disconnect=async()=>{disconnected++;c.update({phase:'disconnected'});};c.state.phase='connected';await c.select('wizbot','wizbot');const restored=new BoardConnection({},storage);return {disconnected,model:restored.state.wizbotModel.id,phase:restored.state.phase,board:restored.state.board};
 });assert.deepEqual(state,{disconnected:1,model:'wizbot',phase:'disconnected',board:null});
 assert.deepEqual(errors,[]);console.log('PASS: two-stage board chooser, both model thumbnails, Back/Escape, model persistence/selection/connect label, model-switch disconnect, three visible image categories, all robot block images, submenu artwork, narrow layout; '+images.length+' images decoded.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
