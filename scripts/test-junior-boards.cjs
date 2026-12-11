const assert=require('node:assert/strict'),path=require('node:path');
const artifactDir=process.env.ORBIT_TEST_ARTIFACTS||path.resolve(__dirname,'../.cache');require('fs').mkdirSync(artifactDir,{recursive:true});
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.addInitScript(()=>{
  window.commands=[];window.noReply=false;window.boardId='5';let receiver;
  window.emit=bytes=>receiver.enqueue(Uint8Array.from(bytes));
  const port=new EventTarget();port.open=async()=>{port.readable=new ReadableStream({start(c){receiver=c;}});port.writable=new WritableStream({write(bytes){window.commands.push([...bytes]);if(bytes[4]===1){if(bytes[5]===130){const v='FI#5.1#'+window.boardId;queueMicrotask(()=>window.emit([255,85,0,4,v.length,...[...v].map(c=>c.charCodeAt(0)),13,10]));}else if(!window.noReply)queueMicrotask(()=>window.emit([255,85,0,1,1,13,10]));}}});};port.close=async()=>{};
  const serial=new EventTarget();serial.requestPort=async()=>port;Object.defineProperty(navigator,'serial',{value:serial});
 });
 const b=name=>page.getByRole('button',{name,exact:true});await page.goto('http://localhost:8601/junior/index.html');
 await b('Board').click();await page.getByRole('dialog').getByRole('button',{name:'Quarky',exact:true}).click();await page.locator('#cats').getByRole('button',{name:'Quarky',exact:true}).waitFor();assert.equal(await page.locator('#palette .piece').count(),10);
 await b('Connect').click();await b('Choose serial port').click();await page.waitForFunction(()=>document.querySelector('#connect').dataset.connected==='true');await b('Close Connect to Port').click();
 const specs=await page.evaluate(async()=>{const {robotGroups,robotSpecs,robotMenus}=await import('./robot-blocks.js');return robotGroups.map(g=>({name:g[0],blocks:g[3].map(([op,,label,value])=>({op,label,value,count:robotMenus[robotSpecs[op]?.menu]?.length}))}));});
 for(const group of specs.slice(0,2)){
  await page.locator('#cats').getByRole('button',{name:group.name,exact:true}).click();assert.equal(await page.locator('#palette .piece').count(),group.blocks.length);
  for(const block of group.blocks.filter(b=>b.count)){
   await page.locator('#palette [data-op='+block.op+'] .param').first().click();assert.equal(await page.locator('.jr-picker button').count(),block.count,block.op);await page.keyboard.press('Escape');
  }
 }
 await page.locator('#palette [data-op=q_matrix] .param').click();assert.equal(await page.locator('.robot-matrix button').count(),35);await page.locator('.robot-colors button[aria-label=Red]').click();await page.locator('.robot-matrix button').first().click();await b('Apply').click();
 await page.locator('#palette [data-op=q_matrix] .glyph').click();assert.equal(await page.locator('#scripts [data-op=q_matrix]').count(),1);
 await page.locator('#scripts [data-op=q_matrix] .glyph').click();await page.waitForFunction(()=>window.commands.some(p=>p[5]===143));assert.equal(await page.evaluate(()=>window.commands.findLast(p=>p[5]===143)[6]),98);
 await b('Board').click();await page.getByRole('dialog').getByRole('button',{name:'Wizbot',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Wizbot',exact:true}).click();await page.evaluate(()=>window.boardId='11');
 for(const group of specs.slice(2,3)){
  group.blocks=group.blocks.filter(b=>!['w_grid','w_draw'].includes(b.op));
  await page.locator('#cats').getByRole('button',{name:group.name,exact:true}).click();assert.equal(await page.locator('#palette .piece').count(),group.blocks.length);
  for(const block of group.blocks.filter(b=>b.count)){await page.locator('#palette [data-op='+block.op+'] .param').first().click();assert.equal(await page.locator('.jr-picker button').count(),block.count,block.op);await page.keyboard.press('Escape');}
 }
 assert.equal(await page.locator('#cats .robot-category-icon').count(),1);
 assert.equal(await page.locator('#palette .piece').count(),9);
 assert.equal(await page.locator('.wizbot-modes button').count(),2);
 await b('Draw mode').click();assert.equal(await b('Draw mode').getAttribute('aria-pressed'),'true');
 assert.equal(await page.locator('#scripts [data-op=w_draw]').count(),0,'Mode switch must not add a block');
 await b('Connect').click();await b('Choose serial port').click();await page.waitForFunction(()=>document.querySelector('#connect').dataset.connected==='true');await b('Close Connect to Port').click();
 await page.waitForFunction(()=>window.commands.some(p=>p[5]===19&&p[6]===1));
 await b('Grid mode').click();await page.waitForFunction(()=>window.commands.some(p=>p[5]===19&&p[6]===0));
 assert.equal(await b('Grid mode').getAttribute('aria-pressed'),'true');
 
 // Saved nested robot scripts run against telemetry and preserve text color/delay.
 await page.evaluate(()=>{localStorage.setItem('orbit.junior.project.v1',JSON.stringify({format:'blocks-orbit-junior',version:1,name:'Robot test',scenes:[{name:'Scene 1',color:'#ffffff',sprites:[{name:'Orbit',icon:'🐻',x:10,y:8,scripts:[{x:60,y:80,blocks:[{op:'flag'},{op:'w_button',v:'1'},{op:'w_color',v:'#ff0000'},{op:'end'},{op:'w_stop'}]}]}]}]}));});await page.reload();
 await b('Board').click();await page.getByRole('dialog').getByRole('button',{name:'Wizbot',exact:true}).click();await page.getByRole('dialog').getByRole('button',{name:'Wizbot',exact:true}).click();
 await page.locator('#sprites').getByRole('button',{name:'Orbit',exact:true}).click();
 await b('Connect').click();await page.evaluate(()=>window.boardId='11');await b('Choose serial port').click();await page.waitForFunction(()=>document.querySelector('#connect').dataset.connected==='true');await b('Close Connect to Port').click();
 await page.evaluate(()=>window.emit([255,85,0,8,0,1,...Array(11).fill(0),1,13,10]));await page.waitForTimeout(50);
 assert.equal(await page.locator('.group-body [data-op=w_color]').count(),1);await page.locator('#run').click();await page.waitForFunction(()=>window.commands.some(p=>p[5]===136));
 await page.locator('#cats').getByRole('button',{name:'Wizbot',exact:true}).click();await page.screenshot({path:path.join(artifactDir,'junior-robots.png')});
 await page.setViewportSize({width:731,height:580});await page.locator('#cats').getByRole('button',{name:'Wizbot',exact:true}).click();await page.screenshot({path:path.join(artifactDir,'junior-robots-narrow.png')});
 assert.deepEqual(errors,[]);console.log('PASS UI: three visible palettes and submenu counts, LED matrix edits/execution, board selection/handshake, saved nested sensor script, narrow layout, no page errors.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
