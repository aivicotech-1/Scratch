const path = require('node:path');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
process.env.TEMP = process.env.TMP = path.join(root, '.cache/temp');
const {chromium} = require(path.join(root, 'scratch-editor/node_modules/playwright'));
const url = 'http://localhost:8601/creative/index.html?editor=paint';
(async () => {
    const browser = await chromium.launch({executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
        args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream']});
    const errors = [], results = [];
    try {
        const context = await browser.newContext({viewport: {width: 1366, height: 900}, permissions: ['camera']});
        const page = await context.newPage();
        page.on('pageerror', error => errors.push(error.message));
        const button = name => page.getByRole('button', {name, exact: true});
        const doc = () => page.evaluate(() => JSON.parse(localStorage.getItem('blocks-orbit.paint.v1')));
        const objects = async () => (await doc())?.objects || [];
        const fresh = async () => {
            await page.goto(url); await page.evaluate(() => localStorage.removeItem('blocks-orbit.paint.v1'));
            await page.reload(); await page.locator('#paint-art').waitFor();
        };
        const at = async (x, y) => {const b = await page.locator('#paint-art').boundingBox(); return {x: b.x + x * b.width / 960, y: b.y + y * b.height / 720};};
        const click = async (x, y) => {const p = await at(x, y); await page.mouse.click(p.x, p.y);};
        const drag = async (x, y, x2, y2) => {const a = await at(x, y), b = await at(x2, y2); await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, {steps: 8}); await page.mouse.up();};
        const draw = async (name, x = 100, y = 100, x2 = 280, y2 = 240) => {await button(name).click(); await drag(x,y,x2,y2);};
        const pixel = (x, y) => page.evaluate(([x,y]) => [...document.getElementById('paint-art').getContext('2d').getImageData(x,y,1,1).data], [x,y]);
        const near = (a,b) => assert(Math.abs(a-b)<2, `${a} should be near ${b}`);
        const file = async action => {await page.locator('.paint-file-menu summary').click(); await page.locator(`[data-pfile=${action}]`).click();};
        const check = async (name, action) => {if(process.env.PAINT_CHECK&&!name.includes(process.env.PAINT_CHECK))return;await action(); results.push(name); console.log('PASS ' + name);};

        await check('Navbar logo, alignment and canvas at desktop/tablet/phone sizes', async () => {
            await fresh();
            for (const [width,height] of [[1366,900],[1024,768],[768,800],[487,579],[390,740],[320,640]]) {
                await page.setViewportSize({width,height});
                await page.waitForTimeout(120);
                const layout = await page.evaluate(() => {
                    const r = el => {const b=el.getBoundingClientRect();return {x:b.x,y:b.y,right:b.right,bottom:b.bottom,w:b.width,h:b.height};};
                    const header=document.querySelector('.paint-header');
                    return {header:r(header), items:[...header.children].filter(el=>el.getBoundingClientRect().width&&getComputedStyle(el).display!=='none').map(r),
                        logo:document.querySelector('#paint-home img').naturalWidth,canvas:r(document.getElementById('paint-art')),viewport:r(document.getElementById('paint-viewport')),
                        props:r(document.querySelector('.paint-properties')),swatches:r(document.querySelector('.paint-swatches')), widths:r(document.querySelector('.paint-widths'))};
                });
                assert(layout.logo>0,'logo must load');
                for(const item of layout.items){assert(item.x>=-1&&item.right<=width+1,'navbar item clipped at '+width);assert(item.y>=0&&item.bottom<=layout.header.bottom+1);}
                for(let i=0;i<layout.items.length;i++)for(let j=i+1;j<layout.items.length;j++){const a=layout.items[i],b=layout.items[j];assert(!(a.x<b.right-1&&a.right>b.x+1&&a.y<b.bottom-1&&a.bottom>b.y+1),'navbar overlaps at '+width);}
                for(const key of ['swatches','widths'])assert(layout[key].x>=layout.props.x-1&&layout[key].right<=layout.props.right+1,key+' overflow at '+width);
                assert(layout.canvas.w>100&&layout.canvas.h>70,'canvas too small at '+width);
                assert(layout.canvas.x>=layout.viewport.x-1&&layout.canvas.right<=layout.viewport.right+1,'fitted canvas clipped');
                await page.screenshot({path:path.join(root,`.cache/paint-layout-${width}.png`)});
            }
            await page.setViewportSize({width:1366,height:900});
        });
        await check('Drawing tools do not show selection boxes or open text editors', async () => {
            const overlayVisible=()=>page.evaluate(()=>document.getElementById('paint-overlay').getContext('2d').getImageData(0,0,960,720).data.some((v,i)=>i%4===3&&v));
            for(const [width,height] of [[1366,900],[487,579]]) {
                await page.setViewportSize({width,height});await fresh();
                await draw('Brush');
                assert.equal(await overlayVisible(),false,'Brush must not have a text-like selection rectangle');
                await button('Select').click();assert(await overlayVisible(),'Select should expose movement/resize handles');
                for(const tool of ['Brush','Eraser','Fill','Line','Rectangle','Ellipse','Text']) {
                    await button(tool).click();assert.equal(await overlayVisible(),false,tool+' must hide the previous selection');
                    assert.equal(await page.locator('#paint-inline-text').count(),0,tool+' must not open a text editor on selection');
                }
                await click(150,300);const input=page.getByRole('textbox',{name:'Edit drawing text'});await input.fill('Keep this text');
                await button('Brush').click();assert.equal(await input.count(),0);assert.equal(await overlayVisible(),false);
                assert.equal((await objects()).filter(o=>o.type==='text').length,1);
                await drag(400,300,500,400);assert.equal((await objects()).at(-1).type,'brush');assert.equal(await overlayVisible(),false);
                await button('Rectangle').click();await drag(550,300,650,400);assert.equal((await objects()).at(-1).type,'rect');assert.equal(await overlayVisible(),false);
                await button('Select').click();assert(await overlayVisible());
                await page.screenshot({path:path.join(root,`.cache/paint-switching-${width}.png`)});
            }
            await page.setViewportSize({width:1366,height:900});
        });
        await check('Text dragging after creation, zoom, deselection and undo', async () => {
            for(const [width,height] of [[1366,900],[487,579]]) {
                await page.setViewportSize({width,height});await fresh();await button('Zoom in').click();
                await button('Text').click();await click(150,150);await page.getByRole('textbox',{name:'Edit drawing text'}).fill('Move this text');await page.getByRole('textbox',{name:'Edit drawing text'}).press('Enter');
                let text=(await objects())[0];assert.equal(await button('Select').getAttribute('aria-pressed'),'true','New text should be ready to drag');
                await drag(text.x+text.w/2,text.y+text.h/2,text.x+text.w/2+60,text.y+text.h/2+30);
                assert.equal(await page.getByRole('dialog').count(),0);assert.equal((await objects()).length,1);near((await objects())[0].x,text.x+60);near((await objects())[0].y,text.y+30);
                await button('Undo').click();near((await objects())[0].x,text.x);await button('Redo').click();near((await objects())[0].x,text.x+60);
                await page.locator('#paint-art').focus();await page.keyboard.press('Escape');text=(await objects())[0];await drag(text.x+text.w/2,text.y+text.h/2,text.x+text.w/2+40,text.y+text.h/2+20);near((await objects())[0].x,text.x+40);
                await page.keyboard.press('ArrowDown');near((await objects())[0].y,text.y+21);
                await page.reload();near((await objects())[0].x,text.x+40);
            }
            await page.setViewportSize({width:1366,height:900});
        });
        await check('Plus-button image upload with transparent text can be positioned', async () => {
            await fresh();const encoded=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=480;c.height=240;const g=c.getContext('2d');g.font='40px Arial';g.fillText('Imported text',60,120);return c.toDataURL().split(',')[1];});
            const picker=page.waitForEvent('filechooser');await button('Add artwork').click();await page.getByRole('menuitem',{name:'Upload Image',exact:true}).click();await (await picker).setFiles({name:'transparent-text.png',mimeType:'image/png',buffer:Buffer.from(encoded,'base64')});
            await page.waitForFunction(()=>JSON.parse(localStorage.getItem('blocks-orbit.paint.v1'))?.objects.length===1);
            const image=(await objects())[0];await drag(image.x+15,image.y+15,image.x+75,image.y+45);near((await objects())[0].x,image.x+60);near((await objects())[0].y,image.y+30);
            await button('Undo').click();near((await objects())[0].x,image.x);await button('Redo').click();near((await objects())[0].x,image.x+60);
            await page.locator('#paint-art').focus();await page.keyboard.press('ArrowRight');near((await objects())[0].x,image.x+61);
        });

        await check('Text resize handles resize visible lettering and preserve accurate bounds', async () => {
            await fresh();await button('Text').click();await click(120,120);await page.getByRole('textbox',{name:'Edit drawing text'}).fill('Resize this');await page.getByRole('textbox',{name:'Edit drawing text'}).press('Enter');
            const before=(await objects())[0];await drag(before.x+before.w,before.y+before.h,before.x+before.w*1.5,before.y+before.h);
            let resized=(await objects())[0];assert(resized.fontSize>before.fontSize,'Horizontal resize must enlarge lettering, not just its selection box');
            const expected=await page.evaluate(o=>{const c=document.createElement('canvas').getContext('2d');c.font=o.fontSize+'px '+o.font;return c.measureText(o.text).width;},resized);near(resized.w,expected);near(resized.h,resized.fontSize*1.2);
            await button('Undo').click();near((await objects())[0].fontSize,before.fontSize);await button('Redo').click();near((await objects())[0].fontSize,resized.fontSize);
            await drag(resized.x+resized.w/2,resized.y+resized.h/2,resized.x+resized.w/2+30,resized.y+resized.h/2+30);near((await objects())[0].x,resized.x+30);
        });

        await check('Artwork libraries search, filter, insert and undo sprites/backdrops/emojis', async () => {
            await fresh();
            const open=async name=>{await button('Add artwork').click();await page.getByRole('menuitem',{name,exact:true}).click();await page.locator('.paint-library-grid button').first().waitFor();};
            await open('Add a Sprite');await page.getByRole('searchbox',{name:'Search library'}).fill('no-artwork-exists');await page.getByRole('status').filter({hasText:'No matching artwork.'}).waitFor();
            await page.getByRole('searchbox',{name:'Search library'}).fill('Orbit');await page.getByRole('combobox',{name:'Library category'}).selectOption('fantasy');
            const card=page.locator('.paint-library-item').filter({hasText:'Orbit'});await card.locator('img').evaluate(img=>img.decode());assert(await card.locator('img').evaluate(img=>img.complete&&img.naturalWidth>0));await card.click();await page.locator('.paint-library').waitFor({state:'detached'});const spriteObjects=(await objects()).length;assert(spriteObjects>0);assert((await objects()).every(o=>o.type==='path'));
            await open('Add a Backdrop');await page.getByRole('searchbox',{name:'Search library'}).fill("Orbit Meadow");await page.locator('.paint-library-item').filter({hasText:"Orbit Meadow"}).click();await page.locator('.paint-library').waitFor({state:'detached'});let art=await objects();assert(art.length>spriteObjects);const backdropBox=await page.evaluate(items=>StudioPaintModel.union(items),art.slice(0,art.length-spriteObjects));near(backdropBox.w,960);near(backdropBox.h,720);await button('Undo').click();assert.equal((await objects()).length,spriteObjects);
            await open('Add an Emoji');await page.getByRole('searchbox',{name:'Search library'}).fill('Rocket');await page.locator('.paint-library-item').filter({hasText:'Rocket'}).click();await page.locator('.paint-library').waitFor({state:'detached'});assert.equal((await objects()).length,spriteObjects+1);await button('Undo').click();assert.equal((await objects()).length,spriteObjects);
            await open('Add a Sprite');await page.keyboard.press('Escape');assert.equal(await page.locator('.paint-library').count(),0);await button('Add artwork').click();await page.keyboard.press('Escape');assert(await page.locator('#paint-add-menu').isHidden());
        });
        await check('Six bundled fonts, inline editing, multiline text and history', async () => {
            await fresh();await button('Text').click();await button('Font Marker').click();await click(150,150);await page.getByRole('textbox',{name:'Edit drawing text'}).fill('First line');await page.getByRole('textbox',{name:'Edit drawing text'}).press('Shift+Enter');await page.getByRole('textbox',{name:'Edit drawing text'}).press('End');await page.getByRole('textbox',{name:'Edit drawing text'}).type('Second line');await page.getByRole('textbox',{name:'Edit drawing text'}).press('Enter');
            assert.equal((await objects())[0].font,'Marker');assert((await objects())[0].text.includes('\n'));
            await button('Text').click();const widths=[];for(const font of ['Sans Serif','Serif','Handwriting','Marker','Curly','Pixel']){await button('Font '+font).click();assert.equal((await objects())[0].font,font);assert(await page.evaluate(name=>document.fonts.check('16px '+JSON.stringify(name)),font));widths.push((await objects())[0].w);}assert(new Set(widths.map(Math.round)).size>=4,'Fonts should have distinct metrics');
            await button('Select').click();let item=(await objects())[0],pos=await at(item.x+item.w/2,item.y+item.h/2);await page.mouse.dblclick(pos.x,pos.y);await page.getByRole('textbox',{name:'Edit drawing text'}).fill('Changed text');await page.getByRole('textbox',{name:'Edit drawing text'}).press('Enter');assert.equal((await objects())[0].text,'Changed text');await button('Undo').click();assert((await objects())[0].text.includes('First line'));await button('Redo').click();
            item=(await objects())[0];pos=await at(item.x+item.w/2,item.y+item.h/2);await page.mouse.dblclick(pos.x,pos.y);await page.getByRole('textbox',{name:'Edit drawing text'}).fill('Discard this');await page.keyboard.press('Escape');assert.equal((await objects())[0].text,'Changed text');
            const before=await doc();await page.reload();await page.locator('#paint-art').waitFor();assert.deepEqual(await doc(),before);
        });

        await check('All 16 shape tools create visible editable geometry', async () => {
            for(const [name,type] of [['Line','line'],['Ellipse','ellipse'],['Rectangle','rect'],['Rounded rectangle','roundrect'],['Triangle','triangle'],['Left arrow','arrowleft'],['Right arrow','arrowright'],['Up arrow','arrowup'],['Down arrow','arrowdown'],['Pentagon','pentagon'],['Hexagon','hexagon'],['Octagon','octagon'],['4 Pointer Star','star4'],['6 Pointer Star','star6'],['Star','star'],['Heart','heart']]) {
                await fresh();await draw(name);assert.equal((await objects())[0].type,type);
                assert(await page.evaluate(()=>{const d=document.getElementById('paint-art').getContext('2d').getImageData(0,0,960,720).data;return d.some((n,i)=>i%4===3&&n>0);}),name+' invisible');
            }
        });
        await check('Selection, move, resize, reshape and keyboard nudge', async () => {
            await fresh();await draw('Rectangle');await button('Select').click();await drag(140,140,180,170);
            let o=(await objects())[0];near(o.x,140);near(o.y,130);
            await drag(o.x+o.w,o.y+o.h,o.x+o.w+60,o.y+o.h+40);o=(await objects())[0];near(o.w,240);near(o.h,180);
            await page.keyboard.press('ArrowRight');near((await objects())[0].x,141);
            await button('Reshape').click();o=(await objects())[0];assert.equal(o.type,'polygon');const [x,y]=o.points[0];await drag(x,y,x+20,y+10);near((await objects())[0].points[0][0],x+20);
        });
        await check('Stamp duplicates in place, selects the copy, preserves originals and supports undo', async () => {
            for(const kind of ['Rectangle','Brush','Text','Image']) {
                await fresh();assert(await button('Stamp').isDisabled());
                if(kind==='Text') {await button('Text').click();await click(100,100);const input=page.getByRole('textbox',{name:'Edit drawing text'});await input.fill('Stamp me');await input.press('Enter');}
                else if(kind==='Image') await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=60;c.height=40;c.getContext('2d').fillRect(0,0,60,40);await StudioPaint.importImage(c.toDataURL());});
                else await draw(kind);
                await button('Flip horizontally').click();await button('Zoom in').click();
                const original=(await objects())[0];await button('Stamp').click();let list=await objects();assert.equal(list.length,2);assert.notEqual(list[1].id,original.id);assert.deepEqual({...list[1],id:original.id},original);assert.equal(await button('Select').getAttribute('aria-pressed'),'true');
                const bounds=await page.evaluate(o=>StudioPaintModel.bounds(o),original);
                await drag(bounds.x+bounds.w/2,bounds.y+bounds.h/2,bounds.x+bounds.w/2+80,bounds.y+bounds.h/2+50);
                list=await objects();assert.deepEqual(list[0],original);const moved=await page.evaluate(o=>StudioPaintModel.bounds(o),list[1]);near(moved.x,bounds.x+80);near(moved.y,bounds.y+50);
                await button('Undo').click();assert.deepEqual({...((await objects())[1]),id:original.id},original);
                await button('Undo').click();assert.deepEqual(await objects(),[original]);await button('Redo').click();assert.equal((await objects()).length,2);
                await button('Select').click();await click(bounds.x+bounds.w/2,bounds.y+bounds.h/2);await button('Stamp').click();assert.equal((await objects()).length,3);
                await page.reload();assert.equal((await objects()).length,3);
            }
        });
        await check('Duplicate, flips, all four layer actions, copy/paste and Delete', async () => {
            await fresh();await draw('Rectangle');await button('Stamp').click();assert.equal((await objects()).length,2);
            await button('Flip horizontally').click();await button('Flip vertically').click();let selected=(await objects())[1];assert(selected.flipX&&selected.flipY);
            await draw('Ellipse',400,100,550,240);await button('Send to back').click();assert.equal((await objects())[0].type,'ellipse');
            await button('Bring forward').click();assert.equal((await objects())[1].type,'ellipse');await button('Bring to front').click();assert.equal((await objects())[2].type,'ellipse');
            await button('Send backward').click();assert.equal((await objects())[1].type,'ellipse');
            await page.locator('#paint-art').focus();await page.keyboard.press('Control+c');await page.keyboard.press('Control+v');assert.equal((await objects()).length,4);
            await page.keyboard.press('Delete');assert.equal((await objects()).length,3);
        });
        await check('Fill/outline colors, custom color validation, transparency and widths', async () => {
            await fresh();await draw('Rectangle');await button('Select').click();await button('#0099ff').click();assert.equal((await objects())[0].fill,'#0099ff');
            await page.locator('#paint-outline-target').click();await button('#ff0000').click();await button('Outline 10 pixels').click();assert.equal((await objects())[0].stroke,'#ff0000');assert.equal((await objects())[0].width,10);
            await page.locator('#paint-outline-width').fill('150');await page.locator('#paint-outline-width').dispatchEvent('input');assert.equal((await objects())[0].width,100);
            await button('No color').click();assert.equal((await objects())[0].stroke,'none');
            await page.locator('#paint-fill-target').click();await button('Choose custom color').click();await page.getByRole('dialog').locator('input').fill('invalid');await button('Apply color').click();assert.equal((await objects())[0].fill,'#0099ff');
            await button('Choose custom color').click();await page.getByRole('dialog').locator('input').fill('#123abc');await button('Apply color').click();assert.equal((await objects())[0].fill,'#123abc');
        });
        await check('Brush strokes, eraser pixels, separate eraser size and undo/redo', async () => {
            await fresh();await draw('Brush',100,100,280,100);assert.equal((await objects())[0].type,'brush');assert((await pixel(180,100))[3]>0);
            await draw('Rectangle',100,180,300,380);await button('Eraser').click();await page.locator('#paint-eraser-size').fill('40');await page.locator('#paint-eraser-size').dispatchEvent('input');await drag(200,210,200,350);assert.equal((await pixel(200,280))[3],0);
            await button('Undo').click();assert((await pixel(200,280))[3]>0);await button('Redo').click();assert.equal((await pixel(200,280))[3],0);
            await button('Brush').click();assert.equal(await page.locator('#paint-outline-width').inputValue(),'3');await button('Eraser').click();assert.equal(await page.locator('#paint-eraser-size').inputValue(),'40');
        });
        await check('Fill bucket recolors shapes and fills blank raster regions', async () => {
            await fresh();await draw('Rectangle');await button('Fill').click();await button('#0099ff').click();await click(170,170);assert.equal((await objects())[0].fill,'#0099ff');
            await click(500,500);await page.waitForFunction(()=>document.getElementById('paint-art').getContext('2d').getImageData(500,500,1,1).data[2]===255);assert.deepEqual(await pixel(500,500),[0,153,255,255]);
        });
        await check('Text creation, size changes and dialog cancellation', async () => {
            await fresh();await button('Text').click();await click(120,120);await page.getByRole('textbox',{name:'Edit drawing text'}).fill('Blocks Orbit');await page.getByRole('textbox',{name:'Edit drawing text'}).press('Enter');assert.equal((await objects())[0].text,'Blocks Orbit');
            await page.locator('#paint-font-size').fill('80');await page.locator('#paint-font-size').dispatchEvent('input');assert.equal((await objects())[0].fontSize,80);
            await button('Text').click();await click(500,400);await page.keyboard.press('Escape');assert.equal((await objects()).length,1);
        });
        await check('Clear/new confirmations and keyboard undo/redo restore artwork', async () => {
            await fresh();await draw('Rectangle');await file('clear');await button('Cancel').click();assert.equal((await objects()).length,1);
            await file('clear');await page.getByRole('dialog').getByRole('button',{name:'Clear painting',exact:true}).click();assert.equal((await objects()).length,0);
            await page.locator('#paint-art').focus();await page.keyboard.press('Control+z');assert.equal((await objects()).length,1);await page.keyboard.press('Control+Shift+z');assert.equal((await objects()).length,0);await button('Undo').click();
            await page.locator('#paint-new').click();await page.getByRole('dialog').getByRole('button',{name:'New drawing',exact:true}).click();assert.equal((await objects()).length,0);await button('Undo').click();assert.equal((await objects()).length,1);
        });
        await check('Zoom, fit, grid, help and drawing details', async () => {
            await fresh();const before=(await page.locator('#paint-art').boundingBox()).width;await button('Zoom in').click();assert((await page.locator('#paint-art').boundingBox()).width>before);await button('Zoom out').click();near((await page.locator('#paint-art').boundingBox()).width,before);await button('Fit canvas').click();
            await button('Toggle canvas grid').click();assert.equal(await button('Toggle canvas grid').getAttribute('aria-pressed'),'true');await button('Toggle canvas grid').click();assert.equal(await button('Toggle canvas grid').getAttribute('aria-pressed'),'false');
            await file('help');assert(await page.getByRole('heading',{name:'Paint Editor help'}).isVisible());await button('Got it').click();await button('Drawing details').click();assert(await page.getByRole('heading',{name:'Drawing details'}).isVisible());await button('Close').click();
        });
        let png, project;
        await check('PNG and editable export, project name and reload persistence', async () => {
            await fresh();await draw('Star');await page.locator('#paint-project-name').fill('Paint audit');const before=await doc();await page.reload();assert.deepEqual(await doc(),before);
            let download=page.waitForEvent('download');await file('png');let saved=await download;assert.equal(saved.suggestedFilename(),'Paint audit.png');png=fs.readFileSync(await saved.path());assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),960);assert.equal(png.readUInt32BE(20),720);
            download=page.waitForEvent('download');await button('Save editable drawing').click();saved=await download;project=fs.readFileSync(await saved.path());assert.deepEqual(JSON.parse(project),before);
        });
        await check('Image/project upload, import cancellation and corrupt input rejection', async () => {
            await fresh();const input=page.locator('input[type=file]');await input.setInputFiles({name:'drawing.png',mimeType:'image/png',buffer:png});await page.waitForFunction(()=>JSON.parse(localStorage.getItem('blocks-orbit.paint.v1'))?.objects.length===1);assert.equal((await objects())[0].type,'image');
            await input.setInputFiles({name:'drawing.paint.json',mimeType:'application/json',buffer:project});await page.getByRole('dialog').waitFor();await button('Cancel').click();assert.equal((await objects())[0].type,'image');
            await input.setInputFiles({name:'drawing.paint.json',mimeType:'application/json',buffer:project});await button('Open drawing').click();assert.equal((await objects())[0].type,'star');await button('Undo').click();assert.equal((await objects())[0].type,'image');
            const before=await doc();await input.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.locator('#paint-live-status').filter({hasText:'valid Blocks Orbit paint project'}).waitFor();assert.deepEqual(await doc(),before);
            await input.setInputFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('not an image')});await page.locator('#paint-live-status').filter({hasText:'could not be opened'}).waitFor();assert.deepEqual(await doc(),before);
        });
        await check('Camera capture, Cancel and Escape release the test video stream', async () => {
            await fresh();await page.evaluate(()=>{const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);navigator.mediaDevices.getUserMedia=async options=>{const s=await get(options);window.cameraTracks=s.getTracks();return s;};});
            for(const action of ['Capture image','Cancel','Escape']) {
                const count=(await objects()).length;await button('Camera').click();await page.waitForFunction(()=>document.querySelector('.paint-camera-dialog video')?.videoWidth>0);
                if(action==='Escape')await page.keyboard.press('Escape');else await button(action).click();await page.waitForFunction(()=>!document.querySelector('.paint-camera-dialog'));
                assert(await page.evaluate(()=>cameraTracks.every(t=>t.readyState==='ended')));assert.equal((await objects()).length,count+(action==='Capture image'?1:0));
            }
            await page.evaluate(()=>{navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('Permission denied','NotAllowedError');};});await button('Camera').click();await page.locator('#paint-live-status').filter({hasText:'Camera unavailable'}).waitFor();assert.equal(await page.locator('dialog').count(),0);
        });
        await check('Paint sends costume/backdrop artwork to all three target workspaces', async () => {
            // A same-origin host records the transfer contract without testing other editors.
            await page.route('**/paint-audit-host',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));await page.goto('http://localhost:8601/paint-audit-host');await page.evaluate(()=>{const f=document.createElement('iframe');f.src='/creative/index.html?editor=paint';f.style='width:100%;height:800px';document.body.append(f);window.transfers=[];window.addEventListener('message',e=>{if(e.source===f.contentWindow)transfers.push(e.data);});});
            const frame=page.frameLocator('iframe');await frame.locator('#paint-art').waitFor();
            for(const kind of ['costume','backdrop'])for(const [name,workspace] of [['Blocks','blocks'],['Python Editor','python'],['Python Notebook','notebook']]) {
                await frame.locator('.paint-file-menu summary').click();await frame.locator(`[data-pfile=${kind}]`).click();await frame.getByRole('dialog').getByRole('button',{name,exact:true}).click();
                const item=await page.evaluate(()=>JSON.parse(localStorage.getItem('blocks-orbit.paint-transfer')));assert.equal(item.kind,kind);assert.equal(item.workspace,workspace);assert(item.data.startsWith('data:image/png;base64,'));
                await page.waitForFunction(workspace=>transfers.at(-1)?.workspace===workspace,workspace);
            }
            await page.evaluate(()=>localStorage.removeItem('blocks-orbit.paint-transfer'));
        });
        await check('Logo returns to the Blocks Orbit welcome screen', async () => {
            await page.goto(url);await page.getByRole('link',{name:'Blocks Orbit home'}).click();await page.waitForURL('**/#welcome');await page.getByRole('button',{name:'Open Paint',exact:true}).waitFor();
        });
        assert.deepEqual(errors,[],'browser errors');
        fs.writeFileSync(path.join(root,'.cache/paint-audit-results.json'),JSON.stringify({passed:results.length,checks:results,browserErrors:errors,camera:'synthetic browser device; physical camera not tested'},null,2));
        console.log(`${results.length}/${results.length} Paint audit groups passed; no browser errors`);
    } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
