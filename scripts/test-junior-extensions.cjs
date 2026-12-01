const assert=require('node:assert/strict'),path=require('node:path');
const root=process.env.ORBIT_TEST_ROOT||path.resolve(__dirname,'..');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
 const page=await browser.newPage({viewport:{width:1365,height:760}}),errors=[],failed=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
 await page.goto('http://localhost:8601/junior/index.html');const b=name=>page.getByRole('button',{name,exact:true});
 await b('Events').click();await b('When green flag').click();const saved=await page.evaluate(()=>localStorage.getItem('orbit.junior.project.v1'));
 await b('Add extension').click();const screen=page.getByRole('dialog',{name:'Choose an Extension'});await screen.waitFor();
 assert.equal(await screen.locator('.extension-card').count(),2);assert(await b('Human Body Detection').isEnabled());
 await page.screenshot({path:path.join(root,'.cache/junior-extension-chooser.png')});
 const search=page.getByRole('searchbox',{name:'Search extensions'});await search.fill('face');assert.equal(await screen.locator('.extension-card').count(),1);
 await search.fill('missing');assert(await page.getByText('No extensions match your search.').isVisible());await search.fill('');
 await b('Read Documentation').click();assert(await page.getByRole('heading',{name:'Junior extensions'}).isVisible());await b('← Back to extensions').click();
 await b('Back to Junior Blocks').click();await page.locator('.extension-browser').waitFor({state:'detached'});assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.junior.project.v1')),saved);
 await b('Add extension').click();await screen.getByRole('button',{name:'Face detection',exact:true}).click();await b('Analyse image').waitFor();assert.equal(await page.locator('#cats button[aria-label="Face detection"]').count(),1);
 await b('Add extension').click();await screen.getByRole('button',{name:'Face detection',exact:true}).click();assert.equal(await page.locator('#cats button[aria-label="Face detection"]').count(),1);
 await page.setViewportSize({width:390,height:700});await b('Add extension').click();const rect=await screen.boundingBox();assert(rect.width<=390&&rect.height<=700);assert.equal(await screen.evaluate(el=>el.scrollWidth<=el.clientWidth),true);
 await page.screenshot({path:path.join(root,'.cache/junior-extension-chooser-mobile.png')});await page.keyboard.press('Escape');await page.locator('.extension-browser').waitFor({state:'detached'});
 assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);console.log('PASS: extension screen, cards, search, empty state, documentation, Back/Escape, Face Detection selection without duplicates, project preservation, narrow layout');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
