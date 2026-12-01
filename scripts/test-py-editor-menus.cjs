const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1354,height:649}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/#python');const f=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');await f.locator('#pe-input').waitFor();
 const frame=page.frames().find(x=>x.url().includes('/py-editor/index.html'));
 async function menu(id){await f.locator('#'+id+'>.fab').hover();await f.locator('#'+id+'-menu').waitFor();}
 async function dismiss(){await frame.evaluate(()=>closeDlg());}
 for(const [id,count]of [['fwS',5],['fwB',4]]){
  await menu(id);assert.equal(await f.locator('#'+id+'-menu [role=menuitem]').count(),count);
  assert(await f.locator('#'+id+'-menu').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.bottom<innerHeight&&el.parentElement===document.body&&document.elementFromPoint(r.left+20,r.top+20)?.closest('.orbit-asset-menu')===el;}));
  assert.equal(await f.locator('#'+id+'-menu svg').count(),count);
  await f.locator('#'+id+'>.fab').press('Escape');assert(await f.locator('#'+id+'-menu').isHidden());
 }
 await menu('fwS');await f.locator('#fwS-menu').getByRole('menuitem',{name:'Choose a Sprite',exact:true}).click();await f.locator('.orbit-sprite-library').waitFor();let n=await frame.evaluate(()=>SP.length);await f.locator('.orbit-sprite-card').first().click();await frame.waitForFunction(n=>SP.length===n+1,n);
 await menu('fwB');await f.locator('#fwB-menu').getByRole('menuitem',{name:'Choose a Backdrop',exact:true}).click();await f.locator('.orbit-backdrop-library').waitFor();n=await frame.evaluate(()=>BK.length);await f.locator('.orbit-backdrop-card').first().click();await frame.waitForFunction(n=>BK.length===n+1,n);
 console.log('PASS: unclipped five/four action menus, vector icons, Escape and library selection');
 for(const [id,expr]of [['fwS','SP.length'],['fwB','BK.length']]){n=await frame.evaluate(expr);await menu(id);await f.locator('#'+id+'-menu').getByRole('menuitem',{name:'Surprise',exact:true}).click();await frame.waitForFunction(({expr,n})=>eval(expr)===n+1,{expr,n});}
 await menu('fwS');await f.locator('#fwS-menu').getByRole('menuitem',{name:'Choose from Backpack',exact:true}).click();assert.equal(await f.locator('#dt').textContent(),'Choose from Backpack');await dismiss();
 await menu('fwS');n=await frame.evaluate(()=>SP.length);await f.locator('#fwS-menu').getByRole('menuitem',{name:'Paint',exact:true}).click();assert.equal(await frame.evaluate(()=>SP.length),n+1);assert(await f.locator('#cs').isVisible());await f.locator('#tP').click();
 await menu('fwB');await f.locator('#fwB-menu').getByRole('menuitem',{name:'Paint',exact:true}).click();await f.frameLocator('.orbit-backdrop-paint-host iframe').getByRole('button',{name:'Apply drawing',exact:true}).waitFor();n=await frame.evaluate(()=>BK.length);await f.locator('#paint-save').click();assert.equal(await frame.evaluate(()=>BK.length),n+1);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY1sAAAAASUVORK5CYII=','base64');
 for(const [id,label,expr]of [['fwS','Upload Sprite','SP.length'],['fwB','Upload Backdrop','BK.length']]){await menu(id);n=await frame.evaluate(expr);const chooser=page.waitForEvent('filechooser');await f.locator('#'+id+'-menu').getByRole('menuitem',{name:label,exact:true}).click();await(await chooser).setFiles({name:'Menu-test.png',mimeType:'image/png',buffer:png});await frame.waitForFunction(({expr,n})=>eval(expr)===n+1,{expr,n});}
 console.log('PASS: Surprise, Backpack, sprite paint, backdrop painter, sprite/backdrop uploads');
 await f.locator('#fwB>.fab').focus();await f.locator('#fwB>.fab').press('ArrowUp');assert.equal(await frame.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Choose a Backdrop');await page.screenshot({path:path.join(root,'.cache/py-asset-menu.png')});await f.locator('#fwB-menu [role=menuitem]').last().press('Escape');
 await menu('fwS');await f.locator('#pe-input').click();assert(await f.locator('#fwS-menu').isHidden());
 await page.setViewportSize({width:731,height:580});await f.locator('#fwB>.fab').scrollIntoViewIfNeeded();await menu('fwB');assert(await f.locator('#fwB-menu').evaluate(el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.right<=innerWidth;}));
 assert.deepEqual(errors,[]);console.log('PASS: keyboard navigation, click-away dismissal and narrow layout; no browser errors');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
