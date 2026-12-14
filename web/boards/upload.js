import {generate,example,fromPython,fromBlocks,fromJunior} from './upload-program.mjs';
import {compileESP,espModels,pickESP,uploadESP} from './esp-serial.mjs';
import {compileAVR,directModels} from './avr-program.mjs';
import {pickArduino,uploadArduino} from './avr-serial.mjs';
import {installHex,installPython} from './micro-upload.js';

const el=(tag,text='',props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
function field(name,input){
 const label=el('label',name);label.append(input);input.setAttribute('aria-label',name);return label;
}
function download(name,bytes){
 const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'}));
 const link=el('a','',{href:url,download:name});link.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
function readProject(hub){
 const id=hub.id;
 if(hub.uploadBlocks)return fromBlocks(hub.uploadBlocks(),id);
 if(hub.uploadJunior)return fromJunior(hub.uploadJunior());
 const python=globalThis.StudioPython;
 if(!python)throw Error('Open Blocks, Junior, Python Editor or Notebook to use a project, or select the example.');
 if(python.isBusy())throw Error('Stop Python first.');
 const source=new URLSearchParams(location.search).get('editor')==='notebook'
  ?python.getNotebook().filter(cell=>cell.type==='code').map(cell=>cell.source).join('\n')
  :python.getMetadata().files[python.getActive()];
 if(!source?.trim())throw Error('Enter a program first.');
 if(id==='microbit'&&!/\borbit_boards\b/.test(source)){
  if(/\b(Sprite|Stage)\s*\(|^\s*[%!]/m.test(source))throw Error('Use MicroPython code without stage objects or notebook magic.');
  return source;
 }
 return fromPython(source,id);
}
async function request(endpoint,data){
 let url;
 try{url=new URL(endpoint);}catch{}
 if(url?.protocol!=='http:'||url.hostname!=='127.0.0.1'||!url.port||url.pathname!=='/'||url.username||url.password||url.search||!/^#[\w-]{40,60}$/.test(url.hash))
  throw Error('Paste the full helper URL printed in your terminal.');
 let response;
 try{
  response=await fetch(url.origin+'/upload',{method:'POST',credentials:'omit',redirect:'error',
   headers:{Authorization:'Bearer '+url.hash.slice(1),'Content-Type':'application/json'},body:JSON.stringify(data)});
 }catch{throw Error('Cannot reach the local helper. Check the URL, allowed site and browser local network permission.');}
 const result=await response.json();
 if(!response.ok)throw Error(result.error||'The helper rejected the request.');
 return result;
}

export function uploadPanel(hub,dialog,select,change,close,initial,baud){
 const tabs=el('div','',{className:'orbit-upload-tabs'}),body=el('section','',{className:'orbit-upload'});
 const buttons=['Live control','Upload mode','Firmware'].map((title,i)=>{
  const button=el('button',title,{type:'button'});button.onclick=()=>setMode(i);tabs.append(button);return button;
 });
 let mode=initial==='firmware'?2:initial==='upload'?1:0,model,busy=false,picking;

 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault();});
 function lock(value){
  busy=value;close.disabled=value;select.disabled=change.disabled=value;
  for(const b of buttons)b.disabled=value;
 }
 function setMode(value){
  if(busy)return;
  mode=value;
  buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(mode===i)));
  const enabled=!!mode&&!picking&&!!model;
  dialog.classList.toggle('orbit-upload-open',enabled);
  body.hidden=!enabled;body.replaceChildren();
  if(enabled)build();
  dialog.scrollTop=0;
 }
 function render(board,choose){
  tabs.hidden=choose||!board;
  if(model!==board||picking!==choose){
   if(model&&model!==board&&board)mode=0;
   model=board;picking=choose;setMode(mode);
  }
  if(busy)lock(true);
 }
 function build(previousPort){
  const {id,name}=model,firmware=mode===2,micro=id==='microbit',esp=id==='esp32';
  body.append(el('h3',firmware?(micro||!hub.generic?'Upload firmware':'Install Live Control'):'Run a standalone program'));
  if(!hub.generic){
   body.append(el('p',name+' supports live control. Its standalone uploader is unavailable. Use the manufacturer’s updater for this exact model.'));
   if(id==='quarky')body.append(el('a','Quarky firmware guide',{href:'https://ai.thestempedia.com/docs/quarky/quarky-troubleshooting/updating-quarky-firmaware-with-pictoblox/',target:'_blank',rel:'noopener noreferrer'}));
   return;
  }
  if(hub.state.phase!=='disconnected'){
   const live=el('button','Return to live control');live.onclick=()=>setMode(0);
   if((id==='arduino'||esp)&&hub.state.phase==='connected'){
    const release=el('button','End live control and continue');
    const note=el('p','The USB port is in use. End live control to continue.');
    release.onclick=async()=>{
     const previousPort=hub.generic.port;
     lock(true);release.disabled=live.disabled=true;
     try{
      await hub.disconnect();
      lock(false);body.replaceChildren();build(previousPort);
     }catch(e){note.textContent=e.message;release.disabled=live.disabled=false;}
     finally{lock(false);}
    };
    body.append(note,release,live);
   }else body.append(el('p','Stop your project and disconnect the live board before uploading.'),live);
   return;
  }
  let steps,buildId,usbPort,alternative,direct=false,connected=false;
  const device=esp?'ESP32':'Arduino',chooseUSB='Choose '+device+' USB';
  const browserButton=el('button',chooseUSB);
  const ready=el('small','',{className:'orbit-direct-ready'});
  const status=el('p','',{className:'orbit-upload-status'});status.setAttribute('aria-live','polite');
  const message=(text,error=false)=>{status.textContent=text;status.classList.toggle('orbit-board-error',error);};
  const issue=el('small','',{className:'orbit-board-error'}),source=el('select'),preview=el('textarea','',{readOnly:!micro,spellcheck:false,rows:8});
  const port=el('select'),profile=el('select'),helper=el('input','',{type:'password',autocomplete:'off',placeholder:'http://127.0.0.1:…/#…'});
  const file=el('input','',{type:'file',accept:'.hex'}),save=el('button','Download '+(micro?'main.py':'Orbit.ino'));
  const check=el('input','',{type:'checkbox'}),warning=el('label','',{className:'orbit-board-check'});
  warning.append(check,document.createTextNode('I checked the model and backed up my board. Replace its current program.'));
  const send=el('button',firmware?'Upload firmware':'Upload program',{className:'orbit-primary'});
  const compile=el('button',firmware?'Compile firmware':'Compile program');
  const form=el('fieldset'),actions=el('div','',{className:'orbit-board-actions'});
  function enable(){
   send.disabled=busy||!check.checked||(direct?((!firmware&&!steps)||!usbPort):(micro?(firmware?!file.files?.[0]||!window.showDirectoryPicker:!preview.value.trim()||!navigator.serial):!buildId||!port.value));
   save.disabled=!preview.value;compile.disabled=!firmware&&!steps;
  }
  function invalidate(){check.checked=false;buildId=null;message('');enable();}
  async function run(task){
   if(busy||hub.id!==id||hub.state.phase!=='disconnected')return;
   lock(true);form.disabled=true;
   try{await task();}catch(e){message(['AbortError','NotFoundError'].includes(e.name)?'Selection cancelled.':e.message,true);}
   finally{lock(false);form.disabled=false;check.checked=false;enable();if(connected)setMode(0);}
  }
  function load(){
   steps=null;preview.value='';issue.textContent='';invalidate();
   try{
    const program=source.value==='example'?example(id):readProject(hub);
    if(typeof program==='string')preview.value=program;
    else{
     preview.value=generate(id,program,profile.value);
     if(direct)(esp?compileESP:compileAVR)(program,profile.value);
     steps=program;
    }
   }catch(e){issue.textContent=e.message;}
   enable();
  }
  if(!firmware){
   const available=hub.uploadBlocks||hub.uploadJunior||typeof globalThis.StudioPython?.getMetadata==='function';
   if(available)source.add(new Option('Current project','current'));
   source.add(new Option(micro?'Example · scroll text':id==='esp32'?'Example · blink GPIO 2':'Example · blink built-in LED','example'));
   source.onchange=load;preview.oninput=()=>{issue.textContent='';invalidate();};
   save.onclick=()=>download(micro?'main.py':'Orbit.ino',preview.value);
   form.append(field('Program source',source),issue);
   if(!micro){
    const code=el('details');code.append(el('summary','View Arduino code'),field('Arduino sketch preview',preview),save);form.append(code);
   }else form.append(field(micro?'MicroPython · main.py':'Arduino sketch preview',preview),save);
   if(available)form.append(el('small',hub.uploadBlocks||hub.uploadJunior?'Uses one green flag script on the selected character.':'Uses the current file or notebook code cells. Stage effects stay on the computer.'));
   if(micro)load();
  }
  if(micro){
   if(firmware){
    form.append(el('p','Use a trusted MicroPython application HEX for your exact micro:bit version. Choose the MICROBIT drive when prompted. Flashing can erase all files.'),
     el('a','Get MicroPython from the micro:bit Python editor',{href:'https://python.microbit.org/',target:'_blank',rel:'noopener noreferrer'}),field('Application HEX',file));
    if(!window.showDirectoryPicker)form.append(el('p','Use desktop Chrome or Edge, or copy the HEX file to MICROBIT manually.'));
    file.onchange=invalidate;
   }else form.append(el('p','Requires MicroPython on the board. Upload interrupts the current program and downloads a backup of an existing main.py. Press Reset on the board after verification.'));
   send.onclick=()=>run(async()=>{
    if(firmware){
     await installHex(file.files[0],opts=>window.showDirectoryPicker(opts));
     message('HEX copied. Wait for the drive to reconnect and check for FAIL.TXT. Firmware is not yet verified.');
    }else{
     await installPython(preview.value,message,bytes=>download('previous-main.py',bytes));
     message('Verified main.py on the board. Press its Reset button to run.');
    }
   });
  }else{
   const targets=id==='esp32'?[['esp32','ESP32 Dev Module'],['c3','ESP32-C3 Dev Module'],['s3','ESP32-S3 Dev Module']]:
    [['uno','Arduino Uno R3'],['mega','Mega 2560'],['nano','Classic Nano · ATmega328P'],['nanoOld','Classic Nano · old bootloader']];
   for(const [value,label]of targets)profile.add(new Option(label,value));
   const instructions=el('details');instructions.append(el('summary','Set up the local helper'),
    el('a','Download Blocks Orbit USB helper',{href:'/blocks-orbit-usb-helper.zip',download:'blocks-orbit-usb-helper.zip'}),
    el('p','Extract the ZIP. Install Node.js and Arduino CLI with the board core as described in README.md. From the extracted folder or your project checkout, run the command below and paste its private URL.'),
    el('code','npm run boards:upload -- --origin '+location.origin));
   if(firmware&&esp)instructions.append(el('p','Add --target esp32, c3 or s3 and --firmware followed by a trusted Firmata .ino path to the helper command.'));
   const scan=el('button','Find USB ports');
   function clearPorts(){port.replaceChildren(new Option('Select a USB port',''));invalidate();}
   helper.oninput=clearPorts;
   const manual=el('div','',{className:'orbit-upload-method'});
   const browser=el('div','',{className:'orbit-upload-method'});
   const useHelper=el('button','Advanced · Use local compiler',{className:'orbit-upload-alternative'});
   let advanced=false;
   const resetPort=()=>{
    usbPort=null;check.checked=false;browserButton.textContent=chooseUSB;
    ready.textContent=navigator.serial?'Plug in your board with a USB data cable, then choose it below.':'USB upload needs desktop Chrome or Edge.';
    browserButton.disabled=!navigator.serial;
    enable();
   };
   profile.onchange=()=>{
    const supported=(esp?espModels:directModels).includes(profile.value);
    direct=supported&&!advanced;
    manual.hidden=direct;browser.hidden=!direct;useHelper.hidden=!supported;
    useHelper.textContent=direct?'Advanced · Use local compiler':'Use browser USB instead';
    warning.lastChild.textContent=esp&&direct?'I backed up the ESP32. Replace its program and flash layout. Saved files may be lost.':direct?'I backed up my board. Replace its program with this one.':'I checked the model and backed up my board. Replace its current program.';
    send.textContent=direct?(firmware?'Install firmware':'Upload code'):firmware?'Upload firmware':'Upload program';
    clearPorts();resetPort();if(!firmware)load();
   };
   useHelper.onclick=()=>{advanced=!advanced;profile.onchange();};
   browserButton.onclick=()=>run(async()=>{
    resetPort();message('');
    usbPort=await (esp?pickESP:pickArduino)();
    ready.textContent='USB selected. Check the board model before uploading.';
    browserButton.textContent='Change USB device';
   });
   if(firmware){
    browser.append(el('p','Install once to run blocks while your board is plugged in. Keep the cable connected until the check finishes. Uploading a standalone program replaces Live Control.'));
    if(esp)browser.append(el('small','USB only. Choose an ESP32 development board with at least 4 MB of standard SPI flash.'));
    else browser.append(el('a','StandardFirmata source and credits',{href:'/boards/live/arduino-source.zip',download:'arduino-source.zip'}));
   }else if(esp)browser.append(el('small','For development boards with 4 MB or more of standard SPI flash. The first upload installs the Blocks Orbit program runner. Keep USB connected.'));
   browser.append(ready,browserButton);
   profile.onchange();
   if(direct&&previousPort?.getInfo){
    usbPort=previousPort;
    browserButton.textContent='Change USB device';
    ready.textContent='Using your live USB board. Check the board model before uploading.';
   }
   port.onchange=()=>{check.checked=false;enable();};
   const call=data=>request(helper.value.trim(),{target:profile.value,...data});
   scan.onclick=()=>run(async()=>{
    port.replaceChildren(new Option('Select a USB port',''));message('Checking for USB boards…');
    const result=await call({action:'ports'});
    for(const p of result.ports)port.add(new Option(p.label,p.address));
    message(result.ports.length?'Select the port for your exact board.':'No compatible USB serial ports found. You can still compile.');
   });
   compile.onclick=()=>run(async()=>{
    invalidate();message('Compiling locally. No board will be written.');
    const result=await call({action:'compile',firmware,steps:firmware?undefined:steps});
    buildId=result.buildId;
    message('Compiled for '+profile.selectedOptions[0].textContent+'. '+(port.value?'Check the port before uploading.':'Find and select a USB port to upload.'));
   });
   send.onclick=()=>run(async()=>{
    if(direct){
     if(!check.checked||!usbPort||(!firmware&&!steps))return;
     try{
      await (esp?uploadESP:uploadArduino)({steps,firmware,model:profile.value,port:usbPort,confirm:check.checked,progress:message});
      if(!firmware){
       message('Upload verified. Your '+device+' can now run the program on its own.');
       return;
      }
      message('Firmware verified. Checking Live Control…');
      const baudRate=hub.defaults.baudRate;
      baud.value=baudRate;
      try{hub.savePreferences({baudRate});}catch{/* Storage may be disabled. */}
      // The USB bridge can take a moment to restart. Never open a second picker
      // in the background if the operating system gives it a new port.
      await new Promise(resolve=>setTimeout(resolve,750));
      if(hub.id!==id||hub.state.phase!=='disconnected')return;
      try{
       await hub.connect('serial',{port:usbPort,baudRate});
       connected=hub.state.phase==='connected';
       if(connected)hub.update({message:'Firmware installed. Live Control connected.'});
      }catch{
       message('Firmware verified, but the board did not reconnect. Plug it back in, then choose Live control and Connect USB. No need to install again.',true);
      }
     }finally{resetPort();}
     return;
    }
    const ticket=buildId;buildId=null;message('Uploading to '+port.value+'… Keep the USB cable connected.');
    const result=await call({action:'upload',buildId:ticket,port:port.value,confirm:true});
    if(result.uploaded!==true)throw Error('Upload was not confirmed by the helper.');
    message('Arduino CLI completed the upload. Check the board after it restarts.');
   });
   manual.append(instructions,field('Private helper URL',helper),scan,field('USB port',port),compile);
   form.prepend(field('Exact board model',profile));
   form.append(browser,manual);
   alternative=useHelper;
  }
  check.onchange=enable;actions.append(send);form.append(warning,actions);
  if(alternative)form.append(alternative);
  body.append(form,status);enable();
 }
 return {tabs,body,render};
}
