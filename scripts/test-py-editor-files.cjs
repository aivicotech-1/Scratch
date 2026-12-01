process.env.TEMP=process.env.TMP=require('node:path').resolve(__dirname,'../.cache/temp');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),{chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try {
  const page=await browser.newPage({viewport:{width:1354,height:800},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://localhost:8601/#python');
  const f=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');await f.locator('#pe-input').waitFor();
  let frame=page.frames().find(f=>f.url().includes('/py-editor/index.html'));
  await frame.evaluate(()=>{const c=StudioPython.getConfiguration();StudioPython.configure(c);const p=StudioPython.preferences();p.autoPackages=false;});
  async function tools(id){if(!(await f.locator('#'+id).isVisible()))await f.locator('#orbit-tools-toggle').click();await f.locator('#'+id).click();}
  await tools('orbit-project-assets');
  const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jY1sAAAAASUVORK5CYII=','base64');
  const choose=page.waitForEvent('filechooser');await f.locator('#orbit-import-media').click();await(await choose).setFiles([{name:'pixel.png',mimeType:'image/png',buffer:png}]);
  await f.getByRole('status').filter({hasText:'Imported 1'}).waitFor();
  await f.getByRole('button',{name:'Preview',exact:true}).click();await f.locator('img.orbit-asset-preview').waitFor();
  assert(await f.locator('img.orbit-asset-preview').evaluate(img=>new Promise(resolve=>{if(img.complete)resolve(img.naturalWidth>0);else img.onload=()=>resolve(true);img.onerror=()=>resolve(false);})));await f.getByRole('button',{name:'Close pixel.png',exact:true}).click();
  const fixture=path.join(root,'.cache','py-import-fixture');fs.mkdirSync(path.join(fixture,'data'),{recursive:true});fs.mkdirSync(path.join(fixture,'helpers'),{recursive:true});
  fs.writeFileSync(path.join(fixture,'data','scores.csv'),'name,score\nAda,42\n');fs.writeFileSync(path.join(fixture,'helpers','value.py'),'answer = 42\n');
  const chooser=page.waitForEvent('filechooser');await f.locator('#orbit-import-folder').click();await(await chooser).setFiles(fixture);
  await f.getByRole('status').filter({hasText:'Imported 2'}).waitFor();
  const files=await frame.evaluate(()=>Object.keys(StudioPython.getMetadata().files));assert(files.includes('py-import-fixture/data/scores.csv'));assert(files.includes('py-import-fixture/helpers/value.py'));
  await f.getByRole('button',{name:'Close Project files and media',exact:true}).click();
  console.log('PASS: image import/preview and folder hierarchy import');
  await frame.evaluate(()=>StudioPython.writeFile('check.py',"print('MUST_NOT_RUN')\nif True\n    pass"));await tools('orbit-check-syntax');
  await f.getByRole('button',{name:/check.py:2:/}).waitFor({timeout:60000});assert.doesNotMatch(await f.locator('#pt-output').textContent(),/MUST_NOT_RUN/);
  await f.getByRole('button',{name:/check.py:2:/}).click();assert.equal(await frame.evaluate(()=>StudioPython.getActive()),'check.py');assert.match(await f.locator('#pe-save').textContent(),/Line 2/);
  await f.locator('#pe-input').fill("print('valid')");await tools('orbit-check-syntax');await f.getByText(/No syntax errors in/).waitFor();await f.getByRole('button',{name:'Close Python syntax check',exact:true}).click();
  console.log('PASS: syntax checker does not execute, jumps to error, rechecks corrected source');
  await frame.evaluate(()=>StudioPython.writeFile('main.py',"import os, csv, sys\nsys.path.insert(0, 'py-import-fixture/helpers')\nfrom value import answer\nwith open('py-import-fixture/data/scores.csv') as f:\n    print('file-score:', list(csv.DictReader(f))[0]['score'], answer)\nwith open('pixel.png','rb') as f:\n    print('png-magic:', f.read(4).hex())\nos.makedirs('output', exist_ok=True)\nwith open('output/result.csv','w') as f:\n    f.write('answer\\n42\\n')\nwith open('output/copy.png','wb') as f:\n    f.write(open('pixel.png','rb').read())\nprint('outputs-ready')"));
  await f.locator('#pt-run').click();await f.locator('#pt-output').getByText('outputs-ready',{exact:true}).waitFor({timeout:60000});await frame.waitForFunction(()=>!StudioPython.isBusy());
  assert.match(await f.locator('#pt-output').textContent(),/file-score: 42 42/);assert.match(await f.locator('#pt-output').textContent(),/png-magic: 89504e47/);
  await tools('orbit-project-assets');await f.locator('#orbit-collect-files').click();await f.getByRole('status').filter({hasText:'No new or changed files'}).waitFor({timeout:30000});
  const p=await frame.evaluate(()=>StudioPython.getMetadata());assert.equal(p.files['output/result.csv'],'answer\n42\n');assert.equal(p.assets['output/copy.png'].data,p.assets['pixel.png'].data);
  await page.screenshot({path:path.join(root,'.cache/py-editor-files.png')});await page.setViewportSize({width:731,height:580});assert(await f.locator('.orbit-files-dialog').evaluate(el=>el.getBoundingClientRect().width<=innerWidth));await page.setViewportSize({width:1354,height:800});
  await f.getByRole('button',{name:'Close Project files and media',exact:true}).click();
  console.log('PASS: Python reads binary and nested text/module files; generated CSV/image collected');
  const download=page.waitForEvent('download');await tools('pt-save');const exported=JSON.parse(fs.readFileSync(await(await download).path(),'utf8'));assert.equal(exported.assets['output/copy.png'].data,p.assets['pixel.png'].data);
  await page.reload();await f.locator('#pe-input').waitFor();frame=page.frames().find(f=>f.url().includes('/py-editor/index.html'));assert.equal(await frame.evaluate(()=>StudioPython.getAssets()['output/copy.png'].data),p.assets['pixel.png'].data);
  await frame.evaluate(()=>{const p=StudioPython.getMetadata();p.files={'clean.py':'print("clean")'};p.assets={};StudioPython.loadMetadata(p);});
  const importChoice=page.waitForEvent('filechooser');await f.locator('#pf-import').click();await(await importChoice).setFiles([{name:'saved.python.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))}]);await f.getByRole('button',{name:'Replace project',exact:true}).click();await frame.waitForFunction(()=>!!StudioPython.getAssets()['output/copy.png']);
  assert.equal(await frame.evaluate(()=>StudioPython.getMetadata().files['output/result.csv']),'answer\n42\n');
  const checks=await frame.evaluate(()=>{const bad=['../escape.bin','/root.bin','folder/../escape.bin','__proto__/test.bin'];return bad.map(name=>{try{StudioPython.setAssets({[name]:{data:'AA==',type:'application/octet-stream'}});return false;}catch(_){return true;}});});assert(checks.every(Boolean));
  assert.deepEqual(errors,[]);console.log('PASS: export/import/reload preserve assets and generated files; unsafe paths rejected; no browser errors');
 } finally {await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
