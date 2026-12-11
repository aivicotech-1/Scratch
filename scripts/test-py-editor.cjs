process.env.TEMP=process.env.TMP=require('node:path').resolve(__dirname,'../.cache/temp');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const root=path.resolve(__dirname,'..'),{chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const base='http://localhost:8601';await page.goto(base);await page.getByRole('button',{name:'Open Python Editor',exact:true}).click();
 const frame=page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');await frame.getByRole('textbox',{name:'Python source code',exact:true}).waitFor();
 const editor=page.frames().find(f=>f.url().includes('/py-editor/index.html'));
 const input=frame.getByRole('textbox',{name:'Python source code',exact:true}),out=frame.locator('#pt-output');
 await frame.locator('#pt-run').waitFor();assert.match(await frame.locator('body > header').textContent(),/Py Editor/);assert.equal(await frame.locator('#tB').isVisible(),false);
 async function run(code,text){await frame.locator('#pt-clear').click();await input.fill(code);await frame.locator('#pt-run').click();await out.getByText('Process finished.',{exact:true}).waitFor({timeout:90000});assert((await out.textContent()).includes(text),await out.textContent());console.log('Python result:',text);}
 await run("total = 6 * 7\nprint('answer:', total)\nsprite = Sprite('Orbit')\nsprite.goto(75, -25)\nsprite.say('Hello from Python')",'answer: 42');
 assert.equal(await frame.locator('#px').inputValue(),'75');assert.equal(await frame.locator('#py2').inputValue(),'-25');
 await frame.locator('#pt-repl').click();await frame.locator('#pt-command').fill('total + 8');await frame.locator('#pt-command').press('Enter');await page.waitForTimeout(300);assert.match(await out.textContent(),/50/);
 await frame.locator('#pt-clear').click();await input.fill("name = input('Your name: ')\nprint('Hello', name)");await frame.locator('#pt-run').click();await frame.getByRole('textbox',{name:'Python input',exact:true}).fill('Ada');await frame.getByRole('button',{name:'Send input',exact:true}).click();await out.getByText('Hello Ada',{exact:true}).waitFor({timeout:30000});
 await run("import math\nprint('sqrt:', math.isqrt(81))",'sqrt: 9');
 await frame.locator('#pt-clear').click();await input.fill('print(1 / 0)');await frame.locator('#pt-run').click();await editor.waitForFunction(()=>!StudioPython.isBusy());assert.match(await out.textContent(),/ZeroDivisionError/);assert.match(await out.textContent(),/Orbit.py/);
 await input.fill("print('loop-started')\nwhile True:\n    pass");await frame.locator('#pt-run').click();await out.getByText('loop-started',{exact:true}).waitFor();await frame.locator('#pt-stop').click();await editor.waitForFunction(()=>!StudioPython.isBusy());await run("print('restarted')",'restarted');
 await frame.getByRole('button',{name:'New Python file',exact:true}).click();await frame.getByRole('textbox',{name:'New Python file',exact:true}).fill('helper.py');await frame.getByRole('button',{name:'Create',exact:true}).click();await input.fill('value = 123');
 await editor.evaluate(()=>StudioPython.writeFile('main.py',"from helper import value\nprint('imported:', value)"));await frame.locator('#pt-run').click();await out.getByText('imported: 123',{exact:true}).waitFor({timeout:30000});
 await editor.evaluate(()=>{const c=StudioPython.getConfiguration();c.extensions.push('pen');StudioPython.configure(c);});
 await run("from pen import Pen\np = Pen()\np.down()\np.move(70)\nprint('pen-drawn')",'pen-drawn');assert(await editor.evaluate(()=>{const d=document.getElementById('stage-pen').getContext('2d').getImageData(0,0,480,360).data;return d.some((v,i)=>i%4===3&&v>0);}));
 const downloadEvent=page.waitForEvent('download');if(!(await frame.locator('#pt-save').isVisible()))await frame.locator('#orbit-tools-toggle').click();await frame.locator('#pt-save').click();const download=await downloadEvent;const exported=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert(exported.files['helper.py']);assert(exported.scene);assert(exported.configuration.extensions.includes('pen'));
 await frame.locator('#pt-run').waitFor();await page.screenshot({path:path.join(root,'.cache/py-editor-desktop.png')});
 // Autosave, Home/re-entry, and editor storage are separate from Junior.
 await editor.evaluate(()=>localStorage.setItem('orbit.junior.test-marker','retained'));
 await frame.getByRole('button',{name:'Back to Blocks Orbit home',exact:true}).click();await page.getByRole('button',{name:'Open Python Editor',exact:true}).click();await input.waitFor();assert.match(await input.inputValue(),/pen-drawn/);
 assert.equal(await page.evaluate(()=>localStorage.getItem('orbit.junior.test-marker')),'retained');await page.reload();await input.waitFor();assert.match(await input.inputValue(),/pen-drawn/);
 await page.setViewportSize({width:731,height:580});await input.waitFor();await page.screenshot({path:path.join(root,'.cache/py-editor-narrow.png')});
 assert.deepEqual(errors,[]);console.log('PASS: welcome entry/reload/Home, real bundled Python, print/stdlib, sprite bridge, REPL, input, filename tracebacks, infinite-loop Stop/restart, files/imports, Pen extension, project export/recovery, separate storage, narrow view.');
 }finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
