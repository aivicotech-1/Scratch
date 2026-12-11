const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),{chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
process.env.TEMP=process.env.TMP=path.join(root,'.cache/temp');
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const context=await browser.newContext({viewport:{width:1440,height:900},permissions:['clipboard-read','clipboard-write'],acceptDownloads:true});
 const page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://localhost:8601/#python');
 const f=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]'),input=f.locator('#pe-input');await input.waitFor();
 const frame=page.frames().find(x=>x.url().includes('/py-editor/index.html'));
 assert.equal(await frame.evaluate(()=>SP[0].n),'Orbit');assert.equal(await frame.evaluate(()=>SP[0].COS.length),6);
 await input.fill('message="keep  spaces"\nanswer=1+2\nprint(message,answer)');
 if(!(await f.locator('#pe-format').isVisible()))await f.locator('#orbit-tools-toggle').click();await f.locator('#pe-format').click();await frame.waitForFunction(()=>document.getElementById('pe-save').textContent==='Code formatted',null,{timeout:90000});
 assert.match(await input.inputValue(),/answer = 1\+2/);assert.match(await input.inputValue(),/keep  spaces/);
 await input.press('Control+z');assert.match(await input.inputValue(),/answer=1\+2/);await input.press('Control+y');assert.match(await input.inputValue(),/answer = 1\+2/);
 await input.fill('if broken');if(!(await f.locator('#pe-format').isVisible()))await f.locator('#orbit-tools-toggle').click();await f.locator('#pe-format').click();await frame.waitForFunction(()=>!StudioPython.isBusy());assert.equal(await input.inputValue(),'if broken');
 console.log('PASS: real offline formatter, string preservation, invalid syntax unchanged, undo/redo');
 await input.fill('pri');await f.getByRole('option',{name:'print',exact:true}).waitFor();await input.press('Enter');assert.equal(await input.inputValue(),'print');
 await input.fill("sprite = Sprite('Orbit')\nsprite.mo");await input.press('Tab');assert.match(await input.inputValue(),/sprite\.move$/);
 await f.locator('#pe-autocomplete').click();await input.fill('pri');assert.equal(await f.locator('#pe-completions').isVisible(),false);await f.locator('#pe-autocomplete').click();
 await input.fill('first = 1\nsecond = 2');await input.press('Control+a');await input.press('Tab');assert.equal(await input.inputValue(),'    first = 1\n    second = 2');await input.press('Shift+Tab');assert.equal(await input.inputValue(),'first = 1\nsecond = 2');
 await input.press('Control+/');assert.match(await input.inputValue(),/^# first/);await input.press('Control+z');
 await input.fill('cat.cat\ncat');await f.locator('#pe-find').click();await f.locator('#pe-query').fill('cat');await f.locator('#pe-replacement').fill('dog');await f.locator('#pe-replace-all').click();assert.equal(await input.inputValue(),'dog.dog\ndog');await f.locator('#pe-close-find').click();
 await input.fill('copy me');await input.press('Control+a');await input.click({button:'right'});await f.getByRole('menuitem',{name:'Copy',exact:true}).click();await page.waitForFunction(async()=>await navigator.clipboard.readText()==='copy me');
 await input.click({button:'right'});await f.getByRole('menuitem',{name:'Cut',exact:true}).click();await frame.waitForFunction(()=>document.getElementById('pe-input').value==='');await input.click({button:'right'});await f.getByRole('menuitem',{name:'Paste',exact:true}).click();await frame.waitForFunction(()=>document.getElementById('pe-input').value==='copy me');
 await f.locator('#pe-larger').click();await f.locator('#pe-font-reset').click();assert.equal(await f.locator('#python-workspace').evaluate(el=>el.style.getPropertyValue('--code-size')),'15px');
 console.log('PASS: completion/disable, multiline indentation, comment, replacement, clipboard and font reset');
 await f.locator('#pt-expand').click();assert.match(await f.locator('#python-workspace').getAttribute('class'),/terminal-expanded/);await f.locator('#pt-expand').click();await f.locator('#pt-collapse').click();assert.equal(await f.locator('#pt-output').isVisible(),false);await f.locator('#pt-collapse').click();await f.locator('#pt-splitter').focus();const initialHeight=Number(await f.locator('#pt-splitter').getAttribute('aria-valuenow'));await f.locator('#pt-splitter').press('ArrowUp');assert.equal(Number(await f.locator('#pt-splitter').getAttribute('aria-valuenow')),initialHeight+20);
 const chooser=page.waitForEvent('filechooser');await f.locator('#pf-import').click();await(await chooser).setFiles([
  {name:'scores.csv',mimeType:'text/csv',buffer:Buffer.from('name,score\nAda,42\n')},
  {name:'read_data.py',mimeType:'text/plain',buffer:Buffer.from("import csv\nwith open('scores.csv') as f:\n    print('score:', list(csv.DictReader(f))[0]['score'])")}
 ]);
 await f.locator('.pf-file.selected').filter({hasText:'read_data.py'}).waitFor();await f.locator('#pt-run').click();await f.locator('#pt-output').getByText('score: 42',{exact:true}).waitFor({timeout:60000});await frame.waitForFunction(()=>!StudioPython.isBusy());
 await f.locator('.pf-file').filter({hasText:'scores.csv'}).click();assert(await f.locator('#pt-run').isDisabled());
 await f.locator('#pe-more').click();await f.getByRole('button',{name:'Duplicate',exact:true}).click();await f.locator('.pf-file.selected').filter({hasText:'scores_copy.csv'}).waitFor();
 const downloadEvent=page.waitForEvent('download');if(!(await f.locator('#pt-save').isVisible()))await f.locator('#orbit-tools-toggle').click();await f.locator('#pt-save').click();const exported=JSON.parse(fs.readFileSync(await(await downloadEvent).path(),'utf8'));assert.match(exported.files['scores_copy.csv'],/Ada,42/);
 if(!(await f.locator('#pt-preferences').isVisible()))await f.locator('#orbit-tools-toggle').click();await f.locator('#pt-preferences').click();await f.getByLabel('Clear terminal before Run',{exact:true}).check();await f.getByRole('button',{name:'Done',exact:true}).click();
 await page.reload();await input.waitFor();assert.equal(await frame.isDetached(),true);const reloaded=page.frames().find(x=>x.url().includes('/py-editor/index.html'));assert((await reloaded.evaluate(()=>StudioPython.preferences())).autoClear);
 await f.locator('.pf-file').filter({hasText:'read_data.py'}).click();await f.locator('#pt-run').click();await f.locator('#pt-output').getByText('score: 42',{exact:true}).waitFor({timeout:60000});
 await f.locator('#pt-copy').click();await page.waitForFunction(async()=>/score: 42/.test(await navigator.clipboard.readText()));
 console.log('PASS: terminal layout/copy, multi-file CSV import and execution, non-Python Run disabled, duplicate/export, preferences/recovery');
 await reloaded.evaluate(()=>StudioPython.writeFile('Orbit.py',"sprite = Sprite('Orbit')\nsprite.next_costume()\nprint('starter-run')"));await f.locator('#pt-all').click();await reloaded.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:60000});assert.match(await f.locator('#pt-output').textContent(),/score: 42/);assert.equal(await reloaded.evaluate(()=>cosI),1);
 await reloaded.evaluate(()=>StudioPython.writeFile('arrays.py',"import numpy as np\nprint('auto-package:', np.arange(4).sum())"));await f.locator('#pt-run').click();await reloaded.waitForFunction(()=>!StudioPython.isBusy(),null,{timeout:180000});assert.match(await f.locator('#pt-output').textContent(),/auto-package: 6/);
 console.log('PASS: Orbit costumes, Run All skips data files, automatic NumPy import installation');
 await page.screenshot({path:path.join(root,'.cache/py-editor-controls-desktop.png')});await page.setViewportSize({width:731,height:580});await page.screenshot({path:path.join(root,'.cache/py-editor-controls-narrow.png')});
 assert.deepEqual(errors,[]);console.log('PASS: no browser errors');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
