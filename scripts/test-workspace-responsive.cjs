// Start the local server first. Run node scripts/test-workspace-responsive.cjs <chrome|msedge|firefox|webkit> [section ...].
// ORBIT_QA_KEYBOARD=1 tests Escape instead of the dialog close button.
const assert = require('node:assert/strict');
// Local cross-browser checks. Use a temporary profile with real device APIs blocked.
const fs = require('node:fs'),
    path = require('node:path');
const root = path.resolve(__dirname, '..'),
    out = path.join(root, '.cache', 'responsive');
fs.mkdirSync(out, { recursive: true });
process.env.TEMP = process.env.TMP = out;
const { chromium, webkit, firefox } = require(path.join(root, 'scratch-editor/node_modules/playwright'));
const sections = [
    ['blocks', 'Blocks', '.blocklySvg'],
    ['junior', 'Junior Blocks', '#cats button'],
    ['python', 'Python Editor', '#pe-input'],
    ['notebook', 'Python Notebook', '#notebook-cells'],
    ['paint', 'Paint', '#paint-art'],
    ['xr', '3D and XR Studio', '#xr-create'],
    ['ml', 'Machine Learning', '#ml-new']
];
const name = process.argv[2] || 'chrome';
assert(['chrome', 'msedge', 'chromium', 'firefox', 'webkit'].includes(name), 'Select a supported browser');
const engine = { firefox, webkit }[name] || chromium;
const options = { headless: true };
if (['chrome', 'msedge'].includes(name)) options.channel = name;
if (process.argv.slice(3).some((id) => !sections.some(([key]) => key === id))) throw Error('Unknown section');
const sizes = [
    [390, 844],
    [844, 390],
    [768, 1024],
    [1366, 768],
    [320, 568]
];
const report = { name, errors: [], checks: [], passed: [], devices: 0 };
const save = () => fs.writeFileSync(path.join(out, name + '.json'), JSON.stringify(report, null, 2));
const waitLayout = (bar) =>
    bar.evaluate((e) => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok()))));
async function measure(bar, ready) {
    return bar.evaluate((el, target) => {
        const rect = (e) => {
            const r = e.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height].map(Math.round);
        };
        const hit = (e) => {
            const r = e.getBoundingClientRect();
            return e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
        };
        const body = document.scrollingElement;
        return {
            w: innerWidth,
            h: innerHeight,
            overflow: body.scrollWidth - innerWidth,
            scrollY: body.scrollHeight - innerHeight,
            bar: el.scrollWidth,
            home: hit(el.querySelector('.orbit-home')),
            target: rect(document.querySelector(target))
        };
    }, ready);
}
(async () => {
    const browser = await engine.launch(options);
    try {
        report.version = browser.version();
        const context = await browser.newContext({
            viewport: { width: 390, height: 844 },
            hasTouch: true,
            isMobile: engine !== firefox,
            deviceScaleFactor: 1
        });
        await context.exposeFunction('deniedDevice', () => report.devices++);
        await context.addInitScript(() => {
            if (navigator.mediaDevices)
                navigator.mediaDevices.getUserMedia = async () => {
                    await window.deniedDevice();
                    throw Error('No media capture in test');
                };
            for (const key of ['bluetooth', 'serial', 'usb', 'hid'])
                Object.defineProperty(navigator, key, { configurable: true, value: undefined });
        });
        let p;
        let current = 'welcome';
        const openPage = async () => {
            p = await context.newPage();
            p.setDefaultTimeout(30000);
            p.on('pageerror', (e) => report.errors.push([current, e.message.slice(0, 200)]));
        };
        await openPage();
        const start = async () => {
            await p.goto('http://localhost:8601/#welcome', { waitUntil: 'domcontentloaded', timeout: 90000 });
            await p
                .getByRole('heading', { name: 'What would you like to create?' })
                .waitFor({ timeout: 90000 });
        };
        await start();
        for (const [id, title, ready] of sections) {
            if (process.argv.length > 3 && !process.argv.slice(3).includes(id)) continue;
            current = id;
            try {
                await p.setViewportSize({ width: 390, height: 844 });
                await p.getByRole('button', { name: 'Open ' + title, exact: true }).tap();
                const frame = id === 'blocks' ? p : p.frameLocator('iframe:visible');
                const bar = frame.locator('.orbit-topbar');
                await frame.locator(ready).first().waitFor({ state: 'attached', timeout: 65000 });
                await bar.waitFor();
                for (const [width, height] of sizes) {
                    await p.setViewportSize({ width, height });
                    await waitLayout(bar);
                    const m = await measure(bar, ready);
                    report.checks.push({ id, width, ...m });
                    if (
                        Math.abs(m.w - width) > 1 ||
                        m.overflow > 1 ||
                        m.bar > width + 1 ||
                        !m.home ||
                        m.target[2] < 1
                    ) {
                        report.errors.push([id, width, 'Layout or Home button', m]);
                    }
                    save();
                    if (process.env.ORBIT_QA_SCREENSHOTS && [390, 844].includes(width))
                        await p.screenshot({
                            path: path.join(out, name + '-' + id + '-' + width + '.png'),
                            timeout: 22000
                        });
                }
                await p.setViewportSize({ width: 390, height: 844 });
                await waitLayout(bar);
                if (id === 'blocks') {
                    report.webAudio = await p.evaluate(() => !!(window.AudioContext || window.webkitAudioContext));
                    if (!report.webAudio) {
                        await frame.getByRole('tab', { name: 'Sounds' }).tap();
                        await frame.getByText('Sound editing needs a browser with Web Audio support.').waitFor();
                        await frame.getByRole('tab', { name: 'Code' }).tap();
                        await frame.locator(ready).first().waitFor({ state: 'visible' });
                    }
                    const jump = frame.locator('.orbit-pane-switcher');
                    const workspace = frame.locator('[class*="gui_flex-wrapper_"]').first();
                    for (const label of ['Scripts', 'Stage', 'Editor']) {
                        const btn = jump.getByRole('button', { name: label, exact: true });
                        await btn.tap();
                        await waitLayout(bar);
                        assert.equal(
                            await btn.getAttribute('aria-pressed'),
                            'true',
                            label + ' panel not reachable'
                        );
                        const position = await workspace.evaluate((e) => [
                            e.scrollLeft,
                            e.clientWidth,
                            e.scrollWidth
                        ]);
                        if (label === 'Stage')
                            assert(
                                Math.abs(position[0] + position[1] - position[2]) < 2,
                                'Stage not in view'
                            );
                    }
                }
                if (id === 'junior') {
                    await frame.getByRole('button', { name: 'Pen', exact: true }).tap();
                    await frame.getByRole('button', { name: 'Pen color value', exact: true }).waitFor();
                }
                if (id === 'python' || id === 'notebook') {
                    const field = frame
                        .locator(id === 'python' ? '#pe-input' : '#notebook-cells textarea')
                        .first();
                    await field.tap();
                    const original = await field.inputValue();
                    await field.fill('print(42)');
                    assert.equal(await field.inputValue(), 'print(42)');
                    await field.fill(original);
                }
                if (id === 'paint') await frame.getByRole('button', { name: 'Rectangle', exact: true }).tap();
                if (id === 'xr') {
                    await frame.locator(ready).tap();
                    await frame.locator('#xr-new-name').waitFor();
                    await p.keyboard.press('Escape');
                }
                if (id === 'ml') {
                    await frame.locator('#ml-new').tap();
                    await frame.locator('#ml-create-name').fill('Responsive project');
                    await frame.getByRole('button', { name: 'Image Classifier', exact: true }).tap();
                    await frame.locator('#ml-create-submit').tap();
                    await frame.locator('#ml-file-home').waitFor({ state: 'attached' });
                    await frame.locator('.ml-file-menu summary').tap();
                    await frame.locator('#ml-file-home').tap();
                    const actions = frame.locator('.ml-row-actions');
                    await actions.waitFor();
                    assert(
                        await actions.evaluate(
                            (e) =>
                                e.getBoundingClientRect().right <= innerWidth &&
                                e.closest('.ml-library').scrollWidth <=
                                    e.closest('.ml-library').clientWidth + 1
                        ),
                        'ML project actions overflow'
                    );
                }
                const more = bar.locator('.orbit-more');
                await more.locator('summary').tap();
                const board = more.locator('#board,#bdBtn,[aria-label="Select board"]');
                await board.tap();
                const dialog = frame
                    .locator('dialog[open], [role="dialog"]:visible, .modal:visible, #ov:not([hidden])')
                    .first();
                await dialog.waitFor();
                if (process.env.ORBIT_QA_KEYBOARD) await p.keyboard.press('Escape');
                else
                    await dialog
                        .getByRole('button', { name: /^Close (Select Board|board panel)$/i })
                        .first()
                        .tap();
                await dialog.waitFor({ state: 'hidden' });
                if (id === 'junior') {
                    // The model picker replaces the first dialog without unlocking the page between them.
                    await more.locator('summary').tap();
                    await board.tap();
                    await frame
                        .locator('.board-dialog[open]')
                        .getByRole('button', { name: 'Wizbot', exact: true })
                        .tap();
                    const model = frame.locator('.wizbot-model-grid');
                    await model.waitFor();
                    const box = await model.boundingBox();
                    assert(box.x >= 0 && box.x + box.width <= 391, 'Wizbot model picker is clipped');
                    await model.getByRole('button', { name: 'Wizbot Maxx', exact: true }).tap();
                    await model.waitFor({ state: 'hidden' });
                    await frame.locator('.board-overlay').waitFor({ state: 'detached' });
                    assert.equal(await bar.evaluate((el) => !!el.closest('[inert]')), false);
                }
                await bar.locator('.orbit-home').tap();
                await p.waitForURL('**/#welcome');
                report.passed.push(id);
                console.log('PASS', id);
            } catch (e) {
                console.log('FAIL', id, e.message.slice(0, 170));
                report.errors.push([id, e.message.slice(0, 400)]);
                if (!p.isClosed()) await p.close().catch(() => {});
                await openPage();
                await start();
            }
            save();
        }
        console.log(
            name,
            report.version,
            report.checks.length,
            'layouts',
            report.errors.length,
            'errors',
            report.devices,
            'device requests'
        );
        if (report.errors.length || report.devices) process.exitCode = 1;
    } finally {
        save();
        await browser.close();
    }
})().catch((e) => {
    console.error(e.message.slice(0, 440));
    process.exitCode = 1;
});
