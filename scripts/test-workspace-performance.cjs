// Run against a local production build with the development server on port 8601.
// No browser profile, user projects, camera, microphone or physical devices are needed.
const assert = require('node:assert/strict');
const {chromium} = require('../scratch-editor/node_modules/playwright');
const origin = 'http://localhost:8601';

async function run() {
    const browser = await chromium.launch({channel: process.env.CHROME_CHANNEL || 'chrome'});
    try {
        const context = await browser.newContext({viewport: {width: 1366, height: 850}});
        const errors = [];
        const loads = {blocks: 0, plots: 0};
        const blockAsset = /\/orbit-blocks\.[a-f0-9]+\.js$/;
        let devices = 0;
        await context.exposeFunction('deniedDevice', () => devices++);
        await context.addInitScript(() => {
            if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => {
                await window.deniedDevice();
                throw Error('Capture disabled during tests');
            };
            for (const key of ['bluetooth', 'serial', 'usb', 'hid', 'xr']) {
                Object.defineProperty(navigator, key, {configurable: true, value: undefined});
            }
        });
        const page = await context.newPage();
        page.setDefaultTimeout(45000);
        page.on('pageerror', error => errors.push(error.message));
        page.on('crash', () => errors.push('Renderer crashed'));
        // Challenge both lazy loaders with a temporary network failure.
        await page.route(blockAsset, route => ++loads.blocks === 1 ? route.abort() : route.continue());
        await page.route('**/vendor/plotly/plotly.min.js', route =>
            ++loads.plots === 1 ? route.abort() : route.continue());
        await page.goto(origin + '/#welcome', {waitUntil: 'domcontentloaded'});
        const button = name => page.getByRole('button', {name, exact: true});
        const home = button('Open Blocks');
        const inside = page.frameLocator('iframe:visible');
        await home.waitFor();
        await button('Open Python Editor').click();
        await inside.locator('#pe-input').waitFor();
        await inside.locator('#pt-output').evaluate(async output => {
            document.getElementById('pt-clear').click();
            for (let i = 0; i < 1600; i++) window.StudioPython.notify('Line ' + i);
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
            if (output.childNodes.length !== 1500 || output.firstChild.textContent.trim() !== 'Line 100' ||
                output.lastChild.textContent.trim() !== 'Line 1599' ||
                output.scrollHeight - output.scrollTop - output.clientHeight > 2) {
                throw Error('Terminal should show the latest 1,500 messages and scroll to the end');
            }
        });
        await inside.locator('.orbit-home').click();
        await home.waitFor();
        await button('Open Python Notebook').click();
        await inside.locator('#notebook-cells textarea').first().waitFor();
        assert.deepEqual(loads, {blocks: 0, plots: 0});
        console.log('PASS Python startup, terminal history and deferred bundles');

        const plot = count => inside.locator('#notebook-cells').evaluate((cells, count) => {
            let target = document.getElementById('test-plot');
            if (!target) {
                target = document.createElement('div');
                target.id = 'test-plot';
                cells.prepend(target);
            }
            target.replaceChildren();
            for (let i = 0; i < count; i++) {
                window.OrbitNotebookRich.plot(target, {data: [{type: 'bar', x: [1, 2], y: [2, 3]}]});
            }
        }, count);
        await plot(2);
        await inside.locator('#test-plot .nb-chart-values').filter({hasText: 'Could not load charts'}).nth(1).waitFor();
        assert.equal(loads.plots, 1, 'Concurrent charts share the first request');
        await plot(2);
        await inside.locator('#test-plot .nb-plotly-canvas[data-ready=true]').nth(1).waitFor();
        assert.equal(loads.plots, 2, 'A failed chart request can be retried');
        await inside.locator('#test-plot').evaluate(el => el.remove());
        await inside.locator('.orbit-home').click();
        await home.waitFor();
        assert.equal(loads.blocks, 0);
        console.log('PASS Concurrent chart loading and recovery');

        await home.click();
        await button('Try again').click();
        await page.locator('.blocklySvg').first().waitFor();
        await page.locator('.orbit-topbar').waitFor();
        assert.equal(loads.blocks, 2);
        await page.locator('.orbit-topbar .orbit-home').first().click();
        await home.waitFor();
        await home.click();
        await page.locator('.blocklySvg').first().waitFor();
        assert.equal(loads.blocks, 2, 'Returning to Blocks must reuse the mounted editor');
        assert.equal(devices, 0);
        assert.deepEqual(errors, []);
        console.log('PASS Blocks bundle retry and reuse with no device requests');
    } finally {
        await browser.close();
    }
}
run().catch(error => {console.error(error); process.exitCode = 1;});