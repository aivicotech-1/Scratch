const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),cache=path.join(root,'.cache','upload-browser');
fs.mkdirSync(cache,{recursive:true});process.env.TMP=process.env.TEMP=cache;
const {chromium}=require(path.join(root,'scratch-editor/node_modules/playwright'));
const site='http://localhost:8601';
async function checkDownload(){
 const {pathToFileURL}=require('node:url');
 const JSZip=require(path.join(root,'scratch-editor/node_modules/jszip'));
 const response=await fetch(site+'/blocks-orbit-usb-helper.zip');
 assert.equal(response.status,200);
 const zip=await JSZip.loadAsync(await response.arrayBuffer(),{checkCRC32:true});
 const files=['README.md','package.json','scripts/board-upload-helper.mjs','web/boards/upload-program.mjs'];
 assert.deepEqual(Object.keys(zip.files).filter(name=>!zip.files[name].dir).sort(),files);
 const folder=fs.mkdtempSync(path.join(cache,'package-'));
 for(const name of files){
  const bytes=await zip.file(name).async('nodebuffer');
  if(name==='package.json')assert.equal(JSON.parse(bytes).scripts['boards:upload'],'node scripts/board-upload-helper.mjs');
  else assert.deepEqual(bytes,fs.readFileSync(path.join(root,name==='README.md'?'docs/UPLOAD.md':name)));
  const dest=path.join(folder,name);
  fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,bytes);
 }
 const {createHelper}=await import(pathToFileURL(path.join(folder,files[2])).href);
 const app=createHelper({run:async()=>JSON.stringify({detected_ports:[]})});
 const url=new URL(await app.listen());
 try{
  const result=await fetch(url.origin+'/upload',{method:'POST',headers:{Origin:site,Authorization:'Bearer '+url.hash.slice(1),'Content-Type':'application/json'},body:JSON.stringify({action:'ports',target:'uno'})});
  assert.deepEqual(await result.json(),{ports:[]});
 }finally{await app.close();}
 console.log('PASS downloaded ZIP contents and standalone helper startup');
}
(async()=>{
 await checkDownload();
 const {createHelper,cli}=await import('./board-upload-helper.mjs');
 const writes=[],real=process.argv.includes('--compile');
 // Even in compiler mode the USB inventory and upload operation are simulated.
 const helper=createHelper({run:async args=>{
  if(args[0]==='board')return JSON.stringify({detected_ports:[{port:{protocol:'serial',address:'COM9',properties:{vid:'0x2341',pid:'0x0043'}}}]});
  if(args[0]==='upload'){writes.push(args);return '';}
  if(args[0]==='compile'&&real)return cli(args);
  return '';
 }});
 const url=await helper.listen(),browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const p=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 p.on('pageerror',err=>errors.push(err.message));p.setDefaultTimeout(55000);
 const panel=p.locator('.orbit-board-panel'),button=name=>panel.getByRole('button',{name,exact:true});
 const field=name=>panel.getByLabel(name,{exact:true});
 const board=()=>p.getByRole('button',{name:'Select board',exact:true}).click();
 const choose=async id=>{await panel.locator('#orbit-board-select').selectOption(id);await button('Upload mode').click();};
 const status=panel.locator('.orbit-upload-status');
 async function compile(kind){
  await field('Private helper URL').fill(url);
  await button('Compile '+kind).click();
  await p.waitForFunction(()=>!document.querySelector('.orbit-upload fieldset').disabled,null,{timeout:200000});
  assert.match(await status.innerText(),/Compiled for/);
  console.log('PASS',real?'real AVR compile':'simulated compile',kind);
 }
 try{
  await p.goto(site+'/creative/index.html?editor=paint');await board();await choose('arduino');
  assert.match(await field('Arduino sketch preview').inputValue(),/LED_BUILTIN/);
  await button('Advanced · Use local compiler').click();
  await compile('program');
  await button('Find USB ports').click();
  await field('USB port').selectOption('COM9');
  assert(await button('Upload program').isDisabled());
  await panel.getByRole('checkbox',{name:/backed up/}).check();
  await button('Upload program').click();
  await status.filter({hasText:'completed the upload'}).waitFor();
  assert.equal(writes.length,1);assert(await button('Upload program').isDisabled());
  await button('Firmware').click();await button('Advanced · Use local compiler').click();await compile('firmware');
  await button('Live control').click();await button('Connect USB').waitFor();
  await choose('quarky');await panel.getByText(/standalone uploader is unavailable/).waitFor();
  await choose('esp32');await p.setViewportSize({width:390,height:740});
  assert(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await panel.screenshot({path:path.join(cache,'esp32.png')});
  await p.setViewportSize({width:1440,height:900});
  console.log('PASS one-time upload consent, live control, unavailable models and mobile panel');
  for(const mode of ['python','notebook']){
   await p.goto(site+'/py-editor/index.html?editor='+mode);
   await p.waitForFunction(()=>window.StudioPython&&window.OrbitPythonRobots);
   await p.evaluate(mode=>{
    const code="from microbit import display\ndisplay.scroll('Test')";
    if(mode==='python'){StudioPython.writeFile('device.py',code);StudioPython.openFile('device.py');}
    else{const cells=StudioPython.getNotebook();cells[0].source=code;StudioPython.setNotebook(cells);}
   },mode);
   await p.locator('#bdBtn').click();await choose('microbit');
   assert.match(await field('MicroPython · main.py').inputValue(),/display.scroll/);
   assert(await button('Upload program').isDisabled());
   await button('Firmware').click();await field('Application HEX').waitFor();
   console.log('PASS',mode,'selected code and firmware file picker');
  }
  await p.goto(site+'/junior/index.html');
  await p.evaluate(()=>localStorage.setItem('orbit.junior.project.v1',JSON.stringify({
   format:'blocks-orbit-junior',version:1,name:'Upload',scenes:[{name:'Scene',color:'#ffffff',sprites:[
    {name:'Arduino',icon:'',boardCharacter:'arduino',x:4,y:6,scripts:[{x:40,y:50,blocks:[{op:'flag'},{op:'h_write',v:'13,1'},{op:'wait',v:1}]}]}
   ]}]
  })));
  await p.reload();await p.locator('#board').click();await p.locator('.board-card').getByText('Arduino').click();
  await p.addScriptTag({content: '('+function(mock){
   Object.defineProperty(navigator,'serial',{configurable:true,value:{requestPort:async()=>{
    if(!window.chosePort){window.chosePort=true;throw new DOMException('Cancelled','NotFoundError');}
    return window.mockPort=mock();
   }}});
  }+')('+require('./mock-arduino.cjs').mockArduino+')'});
  await p.locator('.orbit-junior-upload').click();
  await button('Choose Arduino USB').waitFor();
  assert(await field('Private helper URL').isHidden());
  assert.match(await field('Arduino sketch preview').inputValue(),/digitalWrite\(13, HIGH\)/);
  await panel.screenshot({path:path.join(cache,'direct.png')});
  await button('Choose Arduino USB').click();
  await status.filter({hasText:'cancelled'}).waitFor();
  await button('Choose Arduino USB').click();
  assert(await button('Upload code').isDisabled());
  await panel.getByRole('checkbox',{name:/backed up/}).check();
  await button('Upload code').click();
  await status.filter({hasText:'Upload verified'}).waitFor({timeout:6000});
  assert(await p.evaluate(()=>window.mockPort.closed&&window.mockPort.writes===window.mockPort.reads&&window.mockPort.reads>0));
  await field('Exact board model').selectOption('mega');
  assert(await field('Private helper URL').isHidden());
  await p.addScriptTag({content:'navigator.serial.requestPort=async()=>window.mockPort=('+require('./mock-arduino.cjs').mockMega+')()'});
  await button('Choose Arduino USB').click();
  await panel.getByRole('checkbox',{name:/backed up/}).check();
  await button('Upload code').click();
  await status.filter({hasText:'Upload verified'}).waitFor({timeout:6000});
  assert(await p.evaluate(()=>window.mockPort.closed&&window.mockPort.writes===window.mockPort.reads&&window.mockPort.reads>0));
  console.log('PASS Junior direct Mega 2560 verified upload');
  await field('Exact board model').selectOption('nanoOld');
  await button('Choose Arduino USB').waitFor();
  assert(await field('Private helper URL').isHidden());
  assert(await button('Upload code').isDisabled());
  console.log('PASS Junior browser USB, cancelled picker, consent, verified flash and model changes');
  assert.match(await field('Arduino sketch preview').inputValue(),/digitalWrite\(13, HIGH\)/);
  console.log('PASS Junior script conversion');
  await button('Close board panel').click();
  await p.locator('#board').click();await p.locator('.board-card').getByText('ESP32',{exact:true}).click();
  await p.locator('.orbit-junior-upload').click();
  await field('Program source').selectOption('example');
  await p.addScriptTag({content:'window.orbitMockESP='+require('./mock-esp.cjs').mockESP});
  await p.evaluate(async()=>{
   const {flashDigest}=await import('/boards/esp/esptool.mjs');
   navigator.serial.requestPort=async()=>window.mockPort=window.orbitMockESP(document.querySelector('[aria-label="Exact board model"]').value,flashDigest);
  });
  for(const model of ['esp32','c3','s3']){
   await field('Exact board model').selectOption(model);
   await button('Choose ESP32 USB').waitFor();
   assert(await field('Private helper URL').isHidden());
   await button('Choose ESP32 USB').click();
   assert(await button('Upload code').isDisabled());
   await panel.getByRole('checkbox',{name:/backed up/}).check();
   await button('Upload code').click();
   await status.filter({hasText:'Upload verified'}).waitFor({timeout:18000});
   assert(await p.evaluate(()=>window.mockPort.closed&&window.mockPort.writes.length===4));
   console.log('PASS Junior direct',model,'browser upload and verification');
  }
  await p.goto(site+'/#blocks');
  await p.waitForFunction(()=>{for(const el of document.querySelectorAll('div')){
   let f=el[Object.keys(el).find(k=>k.startsWith('__reactFiber$'))];
   while(f){if(f.memoizedProps?.vm?.runtime?._primitives?.orbitarduino_digitalWrite)window.testVM=f.memoizedProps.vm;f=f.return;}
  }return window.testVM?.runtime.targets.some(t=>!t.isStage&&t.isOriginal);},null,{timeout:120000});
  await p.evaluate(async()=>{
   const project=JSON.parse(testVM.toJSON()),sprite=project.targets.find(t=>!t.isStage);
   sprite.blocks={hat:{opcode:'event_whenflagclicked',next:'write',parent:null,inputs:{},fields:{},shadow:false,topLevel:true,x:50,y:50},write:{opcode:'orbitarduino_digitalWrite',next:null,parent:'hat',inputs:{PIN:[1,[4,'13']],VALUE:[1,[4,'1']]},fields:{},shadow:false,topLevel:false}};
   await testVM.loadProject(project);
  });
  await board();await choose('arduino');
  assert.match(await field('Arduino sketch preview').inputValue(),/digitalWrite\(13, HIGH\)/);
  await panel.screenshot({path:path.join(cache,'blocks.png')});
  console.log('PASS Blocks VM project conversion');assert.deepEqual(errors,[]);
 }catch(e){
  console.error(errors,await status.textContent({timeout:1500}).catch(()=>''));
  await p.screenshot({path:path.join(cache,'failure.png')}).catch(()=>{});throw e;
 }finally{await browser.close();await helper.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
