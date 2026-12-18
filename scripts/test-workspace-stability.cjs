// Run against the local production build with port 8601 open.
// node scripts/test-workspace-stability.cjs [blocks junior python notebook paint xr ml]
// Each section has a temporary, isolated browser context. The report contains metrics only.
const fs = require('node:fs'),
    path = require('node:path'),
    assert = require('node:assert/strict'),
    pw = require('../scratch-editor/node_modules/playwright');
const site = 'http://localhost:8601/',
    mins = Number(process.env.ORBIT_TEST_MINUTES || 30);
assert(Number.isFinite(mins) && mins > 0, 'ORBIT_TEST_MINUTES must be positive');
const sections = {
    blocks: '.blocklySvg',
    junior: '#cats button',
    python: '#pe-input',
    notebook: '#notebook-cells textarea',
    paint: '#paint-art',
    xr: '#xr-create',
    ml: '#ml-new'
};
const list = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(sections);
assert(
    list.every((k) => Object.hasOwn(sections, k)) && new Set(list).size === list.length,
    'Choose a unique list of workspace names'
);
const dir = path.join(__dirname, '../.cache/stability');
fs.mkdirSync(dir, {recursive: true});
const output = path.join(dir, 'run-' + Date.now() + '.json');
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a),
    start = Date.now();
const report = {site, mins, start, stats: {}, devices: 0},
    save = () => fs.writeFileSync(output, JSON.stringify(report, null, 1));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    err = (e) => String(e.message || e).slice(0, 350);
async function configure(b, k) {
    const st = (report.stats[k] = {errors: [], attempts: [], samples: [], network: [], requests: 0, ready: 0});
    const p = await b.newPage({viewport: {width: 1366, height: 850}, permissions: []});
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => st.errors.push(err(e)));
    p.on('crash', () => st.errors.push('crash'));
    p.on('request', () => st.requests++);
    p.on('response', (r) => {
        if (r.status() >= 400 && st.network.length < 12)
            st.network.push([r.status(), r.url().split('?')[0].slice(0, 140)]);
    });
    p.on('requestfailed', (r) => {
        if (st.network.length < 12 && r.failure().errorText !== 'net::ERR_ABORTED')
            st.network.push([r.failure().errorText, r.url().split('?')[0].slice(0, 140)]);
    });
    await p.exposeFunction('blocked', () => report.devices++);
    await p.addInitScript(() => {
        if (navigator.mediaDevices)
            navigator.mediaDevices.getUserMedia = async () => {
                await window.blocked();
                throw Error('Capture blocked');
            };
        for (const key of ['serial', 'usb', 'bluetooth', 'hid', 'xr'])
            Object.defineProperty(navigator, key, {value: undefined, configurable: true});
        window.__perf = {tasks: 0, max: 0};
        new PerformanceObserver((l) => {
            for (const e of l.getEntries()) {
                window.__perf.tasks++;
                window.__perf.max = Math.max(window.__perf.max, e.duration);
            }
        }).observe({type: 'longtask'});
    });
    const c = await p.context().newCDPSession(p);
    await c.send('Performance.enable');
    const t = Date.now();
    await p.goto(site + '#' + k, {waitUntil: 'domcontentloaded', timeout: 90000});
    const f = k === 'blocks' ? p : p.frameLocator('iframe:visible').first(),
        L = (s) => f.locator(s).first(),
        btn = (n) => f.getByRole('button', {name: n, exact: true}).first();
    const target = L(sections[k]);
    await target.waitFor({state: 'visible', timeout: 90000});
    st.ready = Date.now() - t;
    log('opened', k, st.ready);
    save();
    const pageIn = async (fn, arg) => L('.orbit-topbar').evaluate(fn, arg);
    async function setup() {
        if (k === 'ml') {
            await target.click();
            await L('#ml-create-name').fill('Soak');
            await btn('Numbers(C/R)').click();
            await L('#ml-create-submit').click();
            await L('#ml-demo').click();
            await L('#ml-train').click();
            await L('#ml-training-status').filter({hasText: 'training complete'}).waitFor({timeout: 100000});
        } else if (k === 'xr') {
            await target.click();
            await L('#xr-new-name').fill('Soak');
            await f
                .getByRole('button', {name: /Default Project/})
                .first()
                .click();
            await btn('Create Project').click();
            await L('#xr-stage canvas').waitFor({timeout: 60000});
            await L('#xr-layers .xr-tree-label[title="Scout Bear"]').click();
        } else if (k === 'junior') {
            await btn('Events').click();
            await btn('When green flag').click();
            await btn('Motion').click();
            await L('#palette').getByRole('button', {name: 'Move right', exact: true}).click();
        } else if (k === 'notebook') {
            await pageIn(() => {
                StudioPython.setNotebook([{id: 'cell-soak', type: 'code', source: '2+3', outputs: []}]);
                window.tab('tN');
            });
        }
    }
    async function action(i) {
        const n = 2000 + i;
        if (k === 'blocks') {
            // Locate the Scratch VM without exposing a debug API to website visitors.
            await p.evaluate(async () => {
                if (!window.qaVM)
                    for (const el of document.querySelectorAll('div')) {
                        let a = el[Object.keys(el).find((x) => x.startsWith('__reactFiber$'))];
                        while (a) {
                            if (a.memoizedProps?.vm?.runtime?.getTargetForStage) {
                                window.qaVM = a.memoizedProps.vm;
                                break;
                            }
                            a = a.return;
                        }
                        if (window.qaVM) break;
                    }
                const vm = window.qaVM;
                if (!vm) throw Error('VM not ready');
                if (!window.testReady) {
                    const until = Date.now() + 30000;
                    while (!vm.runtime.targets.some((t) => !t.isStage) && Date.now() < until)
                        await new Promise((r) => setTimeout(r, 150));
                    const project = JSON.parse(vm.toJSON()),
                        s = project.targets.find((t) => !t.isStage);
                    s.blocks = {
                        flag: {
                            opcode: 'event_whenflagclicked',
                            next: 'move',
                            parent: null,
                            inputs: {},
                            fields: {},
                            topLevel: true,
                            shadow: false,
                            x: 55,
                            y: 55
                        },
                        move: {
                            opcode: 'motion_changexby',
                            next: null,
                            parent: 'flag',
                            inputs: {DX: [1, [4, '1']]},
                            fields: {},
                            topLevel: false,
                            shadow: false
                        }
                    };
                    await vm.loadProject(JSON.stringify(project));
                    window.testReady = true;
                }
                const sprite = vm.runtime.targets.find((t) => !t.isStage);
                sprite.setXY(0, 0);
                vm.greenFlag();
            });
            await p.waitForFunction(() => qaVM.runtime.targets.find((t) => !t.isStage).x === 1);
            await p.evaluate(() => qaVM.stopAll());
        } else if (k === 'junior') {
            await btn('Motion').click();
            await btn('Green flag').click();
            await sleep(480);
            await btn('Reset stage').click();
            await btn('Pen').click();
            await btn('Pen color value').waitFor();
        } else if (k === 'python') {
            await L('#pt-clear').click();
            await target.fill("print('Orbit', " + n + ' + 1)');
            await L('#pt-run').click();
            await L('#pt-output')
                .filter({hasText: 'Orbit ' + (n + 1)})
                .waitFor({timeout: i ? 20000 : 120000});
        } else if (k === 'notebook') {
            await target.fill(n + ' + 1');
            await L('#nb-run-selected').click();
            const fr = p.frames().find((f) => f.url().includes('py-editor/'));
            await fr.waitForFunction(
                (v) =>
                    !StudioPython.isBusy() &&
                    StudioPython.getNotebook()[0].outputs.some((o) => o.data?.['text/plain'] === String(v)),
                n + 1,
                {timeout: i ? 20000 : 160000}
            );
        } else if (k === 'paint') {
            await btn('Rectangle').click();
            const r = await target.boundingBox();
            await p.mouse.move(r.x + r.width * 0.32, r.y + r.height * 0.32);
            await p.mouse.down();
            await p.mouse.move(r.x + r.width * 0.56, r.y + r.height * 0.59, {steps: 3});
            await p.mouse.up();
            await btn('Undo').click();
        } else if (k === 'xr') {
            const x = f.getByRole('spinbutton', {name: 'position X', exact: true}).first();
            await x.fill(String(i % 3));
            await x.press('Tab');
            await L('#xr-save').click();
            await L('#xr-stage canvas').waitFor();
            assert.equal(Number(await x.inputValue()), i % 3);
        } else {
            const want = i % 2 ? 'small' : 'large';
            await L('#ml-test-number').fill(i % 2 ? '0,0' : '9,9');
            await L('#ml-predict').click();
            await L('#ml-results').filter({hasText: want}).waitFor();
            assert((await L('#ml-results .ml-result-row span').textContent()).includes(want), 'wrong prediction');
        }
    }
    async function sample() {
        // Comparable snapshots of retained JS heap, excluding GPU memory and browser caches.
        await c.send('HeapProfiler.collectGarbage');
        const metrics = Object.fromEntries(
            (await c.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value])
        );
        const extra = await pageIn(() => ({
            nodes: document.querySelectorAll('*').length,
            ...window.__perf,
            bytes: performance.getEntriesByType('resource').reduce((a, r) => a + r.transferSize, 0)
        }));
        const {JSHeapUsedSize, Nodes, Documents, JSEventListeners, TaskDuration} = metrics;
        st.samples.push({
            at: Date.now(),
            mb: +(JSHeapUsedSize / 1048576).toFixed(2),
            Nodes,
            Documents,
            JSEventListeners,
            TaskDuration,
            ...extra
        });
    }
    return {p, st, setup, action, sample};
}
(async () => {
    const b = await pw.chromium.launch({
        channel: 'chrome',
        args: [
            '--disable-background-timer-throttling',
            '--disable-renderer-backgrounding',
            '--disable-backgrounding-occluded-windows'
        ]
    });
    report.version = b.version();
    try {
        const jobs = [];
        for (const k of list)
            try {
                const j = await configure(b, k);
                jobs.push(
                    (async () => {
                        try {
                            await j.setup();
                            j.st.configured = true;
                        } catch (e) {
                            j.st.errors.push('setup ' + err(e));
                            log(k, 'SETUP', err(e));
                            save();
                            return;
                        }
                        for (let i = 0; i <= Math.ceil(mins * 2) + 4; i++) {
                            const t = Date.now();
                            try {
                                await j.action(i);
                                j.st.attempts.push([t, Date.now() - t]);
                                if (i % 10 === 0 || !i || Date.now() - j.st.attempts[0][0] >= mins * 60000) {
                                    await j.sample();
                                    log(k, i + 1, 'ok', j.st.samples.at(-1).mb + 'MB');
                                }
                            } catch (e) {
                                j.st.errors.push('cycle ' + i + ' ' + err(e));
                                log(k, 'ERROR', err(e));
                                if (j.st.errors.length > 4 || i === 0) break;
                            }
                            save();
                            if (Date.now() - j.st.attempts[0]?.[0] >= mins * 60000) break;
                            await sleep(
                                Math.max(500, Math.min(t + 30000, j.st.attempts[0][0] + mins * 60000) - Date.now())
                            );
                        }
                        j.st.end = Date.now();
                        save();
                    })()
                );
            } catch (e) {
                report.stats[k].errors.push('open ' + err(e));
                log(k, 'OPEN ERROR', err(e));
                save();
            }
        await Promise.all(jobs);
    } finally {
        report.end = Date.now();
        save();
        await b.close();
    }
    console.log('Metrics saved to', output);
    for (const k of list) {
        const v = report.stats[k];
        assert(v.end && v.end - v.attempts[0]?.[0] >= mins * 60000, k + ' did not finish');
        assert.deepEqual(v.errors, []);
        assert.deepEqual(v.network, []);
        console.log('PASS', k, v.attempts.length, 'cycles');
    }
    assert.equal(report.devices, 0);
})().catch((e) => {
    console.error(e);
    process.exitCode = 1;
});
