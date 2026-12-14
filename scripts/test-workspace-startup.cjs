// Pause individual dependencies so even a fast local browser exercises intermediate layouts.
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
process.env.TEMP = process.env.TMP = path.join(root, '.cache/temp');
const {chromium} = require('../scratch-editor/node_modules/playwright');

async function check(browser, mode, resource, ready) {
    const page = await browser.newPage({viewport: {width: 960, height: 650}});
    const folder = ['python', 'notebook'].includes(mode) ? 'py-editor' : 'creative';
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    let resume;
    const paused = new Promise(resolve => { resume = resolve; });
    const pattern = '**/' + resource;
    await page.route(pattern, async route => {
        await paused;
        await route.continue();
    });
    try {
        const requested = page.waitForRequest(pattern);
        await page.goto('http://localhost:8601/' + folder + '/index.html?editor=' + mode, {waitUntil: 'commit'});
        await requested;
        // Wait until the dependency is actually needed, not merely prefetched.
        const marker = mode === 'xr' ? '#xr-create' : mode === 'notebook' ? '#studio-notebook' : '#stage';
        await page.locator(marker).waitFor({state: 'attached'});
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        assert.equal(await page.locator('body').innerText(), '', mode + ' exposed startup content');
        assert.equal(await page.locator('#land:visible').count(), 0);
        resume();
        await page.locator(ready).waitFor();
        await page.locator('#workspace-loading').waitFor({state: 'detached'});
        assert.deepEqual(errors, []);
        console.log('PASS ' + mode + ' opens directly after delayed ' + resource);
    } finally {
        resume();
        await page.close();
    }
}

(async () => {
    const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true});
    try {
        await check(browser, 'python', 'python-editor.js', '#pe-input');
        await check(browser, 'notebook', 'navbar.js', '#notebook-cells');
        await check(browser, 'xr', 'xr-ui.css', '#xr-create');
    } finally {
        await browser.close();
    }
})().catch(error => { console.error(error); process.exitCode = 1; });
