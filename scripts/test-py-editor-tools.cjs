process.env.TEMP=process.env.TMP=require('node:path').resolve(__dirname,'../.cache/temp');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {chromium} = require(path.join(root, 'scratch-editor/node_modules/playwright'));
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://localhost:8601/#python');
    const frame = page.frameLocator('iframe[title="Blocks Orbit Python Editor"]');
    await frame.locator('#orbit-tools-toggle').waitFor();if(!(await frame.locator('#pf-packages').isVisible()))await frame.locator('#orbit-tools-toggle').click();await frame.locator('#pf-packages').click();
    await frame.locator('#tools-package-name').fill('numpy');
    await frame.locator('#tools-install').click();
    await frame.locator('#tools-status').filter({hasText:'numpy installed.'}).waitFor({timeout:180000});
    console.log('PASS: NumPy installation through package manager and public CDN');
    await frame.locator('#tools-close').click();
    const input = frame.getByRole('textbox', {name:'Python source code',exact:true});
    await input.fill("import numpy as np\nprint('sum:', np.arange(5).sum())");
    await frame.locator('#pt-run').click();
    await frame.locator('#pt-output').getByText('sum: 10', {exact:true}).waitFor({timeout:60000});
    console.log('PASS: installed NumPy executes in the bundled kernel');
    await frame.locator('#pt-output').getByText('Process finished.', {exact:true}).waitFor();
    await frame.locator('#pf-extensions').click();
    await frame.locator('#tools-search').fill('Pen');
    const pen = frame.locator('.tools-card').filter({has:frame.getByRole('heading',{name:'Pen',exact:true})});
    await pen.getByRole('button',{name:'Add extension',exact:true}).click();
    await pen.getByRole('button',{name:'Remove',exact:true}).waitFor();
    await frame.locator('#tools-close').click();
    const editor = page.frames().find(f => f.url().includes('/py-editor/index.html'));
    assert((await editor.evaluate(() => StudioPython.getConfiguration())).extensions.includes('pen'));
    await editor.evaluate(() => StudioPython.setNotebook([
      {id:'cell-first',type:'code',source:'shared_value = 21',outputs:[]},
      {id:'cell-second',type:'code',source:'print(shared_value * 2)',outputs:[]}
    ]));
    if(!(await frame.locator('#pf-notebook').isVisible()))await frame.locator('#orbit-tools-toggle').click();await frame.locator('#pf-notebook').click();
    await frame.locator('#notebook-run-all').click();
    await frame.locator('#notebook-status').filter({hasText:'All cells finished.'}).waitFor({timeout:60000});
    assert.match(await frame.locator('[data-cell="cell-second"] .notebook-output').textContent(), /42/);
    assert.deepEqual(errors, []);
    console.log('PASS: extension chooser and notebook cells sharing Python state');
  } finally { await browser.close(); }
})().catch(error => {console.error(error); process.exitCode=1;});
