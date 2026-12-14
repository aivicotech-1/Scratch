// Isolated USB devices only. The test replaces Web Serial before loading the UI.
const assert=require('node:assert/strict');
const {chromium}=require('../scratch-editor/node_modules/playwright');
const {mockArduino,mockMega}=require('./mock-arduino.cjs');
const {mockESP}=require('./mock-esp.cjs');
const site='http://localhost:8601';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[],external=[];
  page.setDefaultTimeout(15000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().includes('/upload')&&r.method()==='POST')external.push(r.url());});
  await page.addInitScript({content:[mockArduino,mockMega,mockESP].join('\n')+'\n('+function(){
   window.picks=0;
   Object.defineProperty(navigator,'serial',{value:Object.assign(new EventTarget(),{getPorts:async()=>[],requestPort:async()=>{
    window.picks++;
    const model=document.querySelector('[aria-label="Exact board model"]').value;
    const {flashDigest}=await import('/boards/esp/esptool.mjs');
    const port=window.testBoard=model==='mega'?mockMega():['uno','nano','nanoOld'].includes(model)?mockArduino():mockESP(model,flashDigest);
    const open=port.open;
    port.live=[];
    port.open=async options=>{
     if(!port.closed)return open(options);
     if(window.unplug)throw Error('Port changed');
     port.liveBaud=options.baudRate;
     let output;
     port.readable=new ReadableStream({start(c){output=c;}});
     port.writable=new WritableStream({write(data){
      port.live.push(Array.from(data));
      if(data[0]===249){
       output.enqueue(Uint8Array.of(249,2,5,240,108,127,127,0,1,1,1,127,247));
       output.enqueue(Uint8Array.of(240,106,127,127,127,247));
      }
     }});
    };
    return port;
   }})});
  }+')()'});
  const panel=page.locator('.orbit-board-panel');
  const button=name=>panel.getByRole('button',{name,exact:true});
  const field=name=>panel.getByLabel(name,{exact:true});
  async function check(model,unplug=false){
   const esp=['esp32','s3','c3'].includes(model),device=esp?'ESP32':'Arduino';
   await page.goto(site+'/junior/index.html');
   await page.locator('#board').click();
   await page.locator('.board-card').getByText(device,{exact:true}).click();
   await page.locator('.orbit-board-gear').click();
   await button('Firmware').click();
   await field('Exact board model').selectOption(model);
   assert(await field('Private helper URL').isHidden());
   const install=button('Install firmware');
   assert(await install.isDisabled());
   await page.evaluate(flag=>window.unplug=flag,unplug);
   await button('Choose '+device+' USB').click();
   await button('Change USB device').waitFor();
   assert(await install.isDisabled());
   await panel.locator('.orbit-upload .orbit-board-check input').check();
   await install.click();
   await page.waitForFunction(()=>document.querySelector('.orbit-board-panel [role=status]')?.textContent.includes('Firmware installed')||
    document.querySelector('.orbit-upload-status.orbit-board-error')?.textContent,null,{timeout:35000});
   const msg=await panel.locator('.orbit-upload-status').allTextContents();
   if(unplug){
    assert.match(msg.join(''),/Firmware verified.*did not reconnect/);
    assert(await install.isDisabled());
    await button('Live control').click();
    assert(await button('Connect USB').isEnabled());
    console.log('PASS verified install with USB re-enumeration');return;
   }
   assert.equal(msg.length,0,msg.join(''));
   assert.equal(await page.evaluate(()=>window.picks),1);
   assert.equal(await page.evaluate(()=>window.testBoard.liveBaud),esp?115200:57600);
   assert.equal(await field('Baud rate').inputValue(),esp?'115200':'57600');
   await field('Board command').selectOption('digitalWrite');
   await field('Pin or analog channel').fill('2');
   await field('Command value').fill('1');
   await button('Run command').click();
   await page.waitForFunction(()=>testBoard.live.some(data=>data.join()==='144,4,0'));
   await button('Disconnect').click();
   await page.waitForFunction(()=>!Array.from(document.querySelectorAll('.orbit-board-panel button')).find(b=>b.textContent==='Connect USB').disabled);
   console.log('PASS Junior firmware, automatic connection, GPIO 2 and disconnect',model);
  }
  for(const model of ['uno','nano','nanoOld','mega','esp32','c3','s3'])await check(model);
  await check('uno',true);
  for(const name of ['paint','ml','xr','python','notebook','blocks']){
   const python=name==='python'||name==='notebook';
   await page.goto(site+(name==='blocks'?'/#blocks':(python?'/py-editor/':'/creative/')+'index.html?editor='+name),{waitUntil:'domcontentloaded'});
   await page.locator(python?'#bdBtn':'[aria-label="Select board"]').click({timeout:90000});
   for(const device of ['arduino','esp32']){
    await panel.locator('#orbit-board-select').selectOption(device);
    await button('Firmware').click();
    await button('Install firmware').waitFor();
    assert(await field('Private helper URL').isHidden());
    assert(await button('Install firmware').isDisabled());
    assert.equal(await field('Exact board model').locator('option').count(),device==='arduino'?4:3);
    assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
    await button('Change board').click();
   }
   console.log('PASS Firmware panel for both board families',name);
  }
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
