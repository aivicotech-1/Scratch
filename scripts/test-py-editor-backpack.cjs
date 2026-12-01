const path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage({viewport:{width:1354,height:800}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:8601/#python');
  let f=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');
  await f.locator('#pe-input').waitFor();
  let frame=page.frames().find(x=>x.url().includes('/py-editor/index.html'));
  async function chooser(){await f.locator('#fwS>.fab').hover();await f.getByRole('menuitem',{name:'Choose from Backpack',exact:true}).click();}
  await chooser();
  await f.locator('#orbit-backpack-save').waitFor();
  assert.match(await f.locator('#orbit-backpack-message').innerText(),/No costumes saved yet/);
  await f.locator('#orbit-backpack-save').click();
  assert.equal(await frame.evaluate(()=>BP.length),1);
  const original=await frame.evaluate(()=>({img:COS[cosI].img,count:SP.length}));
  await f.locator('#bpg button').first().click();
  assert.equal(await frame.evaluate(()=>SP.length),original.count+1);
  assert.equal(await frame.evaluate(()=>COS[cosI].img),original.img);
  console.log('PASS: empty chooser exposes save action; saved costume creates matching sprite');
  await f.locator('#tC').click();
  await f.locator('#orbit-save-backpack').waitFor();
  await frame.evaluate(()=>{
   COS[cosI].vector='data:image/svg+xml;base64,'+btoa('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="red"/></svg>');
   COS[cosI].rotationCenterX=40;COS[cosI].rotationCenterY=40;
  });
  await f.locator('#orbit-save-backpack').click();
  assert.match(await f.locator('#orbit-costume-status').innerText(),/Saved.*Backpack/);
  const saved=await frame.evaluate(()=>({...BP[1]}));
  assert(saved.vector);
  await frame.waitForFunction(()=>autosaveTimer===null);
  await page.reload();f=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');
  await f.locator('#pe-input').waitFor();frame=page.frames().find(x=>x.url().includes('/py-editor/index.html'));
  assert.equal(await frame.evaluate(()=>BP.length),2);
  assert.equal(await frame.evaluate(()=>BP[1].vector),saved.vector);
  await chooser();await f.locator('#bpg button').nth(1).click();
  assert.equal(await frame.evaluate(()=>COS[cosI].vector),saved.vector);
  assert.equal(await frame.evaluate(()=>COS[cosI].rotationCenterX),40);
  console.log('PASS: visible Costumes save button, autosave/reload, editable SVG and center retained on reuse');
  await page.setViewportSize({width:731,height:580});
  await f.locator('#tC').click();await f.locator('#orbit-save-backpack').scrollIntoViewIfNeeded();
  assert(await f.locator('#orbit-save-backpack').isVisible());await f.locator('#orbit-save-backpack').click();
  assert.equal(await frame.evaluate(()=>BP.length),3);
  assert.deepEqual(errors,[]);
  console.log('PASS: narrow layout save control; no browser errors');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});