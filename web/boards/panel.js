import {microAdvanced} from './microbit-commands.js';
import {getBoardHub,catalogue} from './hub.js';
import {boardDashboard} from './advanced.js';
import {boardImage,boardSettings} from './settings.js';
import {uploadPanel} from './upload.js';
let dialog;
const element=(tag,text,props={})=>Object.assign(document.createElement(tag),{textContent:text,...props});
export function installBoardSettings(board,hub,open=()=>openBoardPanel(hub,'settings')){
 const gear=element('button','',{type:'button',className:'orbit-board-nav orbit-board-gear',hidden:true});
 gear.setAttribute('aria-label','Board settings');
 gear.setAttribute('aria-haspopup','dialog');
 gear.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M9.6 2h4.8l.6 2.8 2 .9 2.5-1.4 2.4 4.2-2.2 1.9v3.2l2.2 1.9-2.4 4.2-2.5-1.4-2 .9-.6 2.8H9.6L9 19.2l-2-.9-2.5 1.4-2.4-4.2 2.2-1.9v-3.2L2.1 8.5l2.4-4.2L7 5.7l2-.9z"/><circle cx="12" cy="12" r="3.4"/></svg>';
 gear.onclick=open;board.after(gear);
 const unsubscribe=hub.subscribe(()=>{gear.hidden=!hub.id;gear.title=hub.name+' settings';});
 return ()=>{unsubscribe();gear.remove();};
}
export function openBoardPanel(hub=getBoardHub(),view='boards'){
 if(dialog?.isConnected){dialog.focus();return;}
 if(!document.querySelector('link[data-orbit-boards]')){const css=element('link','',{rel:'stylesheet',href:new URL('/boards/panel.css',location.href).href});css.dataset.orbitBoards='';document.head.append(css);}
 dialog=element('dialog','');dialog.className='orbit-board-panel';dialog.setAttribute('aria-label','Blocks Orbit boards');const current=dialog;
 const header=element('header',''),title=element('h2','Boards & connection'),close=element('button','×',{type:'button'});close.setAttribute('aria-label','Close board panel');close.onclick=()=>current.close();header.append(title,close);
 const select=element('select','',{id:'orbit-board-select'});select.setAttribute('aria-label','Board');select.append(element('option','No board',{value:''}),...catalogue.map(b=>element('option',b.name,{value:b.id})));select.value=hub.id||'';
 const grid=element('div','',{className:'orbit-board-grid'});
 grid.setAttribute('role','group');grid.setAttribute('aria-label','Choose a board');
 let picking=view==='boards'||!hub.id;
 const choose=async id=>{
  if(select.disabled)return;
  picking=!id;
  if(id===hub.id){render(hub.state);return;}
  select.disabled=true;
  try{await hub.select(id);}finally{render(hub.state);}
 };
 for(const board of catalogue){
  const tile=element('button','',{type:'button',value:board.id});
  tile.append(boardImage(board.id),element('span',board.name));
  tile.onclick=()=>invoke(()=>choose(board.id));grid.append(tile);
 }
 const change=element('button','Change board',{type:'button'});
 change.onclick=()=>{picking=true;render(hub.state);};
 const help=element('p',''),status=element('p','');status.setAttribute('role','status');const baud=element('input','',{type:'number',value:'57600',min:'1200',max:'1000000'});baud.setAttribute('aria-label','Baud rate');const baudLabel=element('label','Baud rate ');baudLabel.append(baud);
 const actions=element('div',''),usb=element('button','Connect USB'),ble=element('button','Connect Bluetooth'),disconnect=element('button','Disconnect'),stop=element('button','Stop outputs');actions.className='orbit-board-actions';const wifi=element('button','Connect Wi-Fi');actions.append(usb,ble,wifi,disconnect,stop);
 const network=element('div',''),networkLabel=element('label','Wi-Fi bridge URL'),networkURL=element('input','',{type:'url',placeholder:'Paste the local bridge connection URL',autocomplete:'off'}),networkHelp=element('small','Run: node scripts/board-wifi-bridge.cjs --host YOUR_ESP32_IP. Paste the URL printed by that terminal. The ESP32 must already run Wi-Fi Firmata; keep the bridge running. When using the deployed website, allow Chrome’s access to apps on this device (local/loopback network).');networkURL.setAttribute('aria-label','Wi-Fi bridge URL');networkLabel.append(networkURL);network.append(networkLabel,networkHelp);network.className='orbit-board-network';
 const controls=element('fieldset',''),legend=element('legend','Try a command'),command=element('select',''),pin=element('input','',{value:'13',type:'number',min:'0',max:'127'}),value=element('input','',{value:'1'}),run=element('button','Run command'),result=element('output','');command.setAttribute('aria-label','Board command');pin.setAttribute('aria-label','Pin or analog channel');value.setAttribute('aria-label','Command value');controls.append(legend,command,pin,value,run,result);
 const extra=element('div',''),fields={};extra.className='orbit-board-fields';
 for(const [key,label,initial]of [['ADDRESS','I²C address','60'],['REGISTER','Register (-1 for none)','0'],['COUNT','Read bytes','2'],['DATA','Bytes (comma separated)','0,255'],['SPEED','SPI speed Hz','1000000'],['MODE','SPI mode (0–3)','0'],['SENSOR','Sensor (acceleration / magnetometer / temperature)','acceleration'],['TYPE','Event type (0 = any)','0'],['PERIOD','PWM period µs','20000']]){const row=element('label',label),input=element('input','',{value:initial,type:['DATA','SENSOR'].includes(key)?'text':'number'});input.setAttribute('aria-label',label);row.append(input);extra.append(row);fields[key]={row,input};}
 controls.insertBefore(extra,run);
 const refreshFields=()=>{const op=command.value,definition=hub.id==='microbit'?microAdvanced.find(row=>row[0]===op):null,bus=['i2cWrite','i2cRead','spiTransfer'].includes(op);pin.hidden=definition?!definition[3].PIN:!hub.generic||hub.id==='microbit'||bus&&op!=='spiTransfer';value.hidden=definition?!definition[3].VALUE:bus||['digitalRead','analogRead','temperature','stop','clear','off','grid','draw','calibrate'].includes(op);const visible=definition?Object.keys(definition[3]):({i2cWrite:['ADDRESS','DATA'],i2cRead:['ADDRESS','REGISTER','COUNT'],spiTransfer:['DATA','SPEED','MODE']}[op]||[]);for(const [key,f]of Object.entries(fields))f.row.hidden=!visible.includes(key);extra.hidden=!Object.values(fields).some(f=>!f.row.hidden);};
 const details=element('details',''),summary=element('summary','Supported pins and connection details'),diagnostics=element('pre','');details.append(summary,diagnostics);
 const invoke=async fn=>{try{await fn();}catch(e){result.textContent='';status.textContent=e.message;}};
 const upload=uploadPanel(hub,current,select,change,close,view,baud);
 const dashboard=boardDashboard(hub);
 const settings=boardSettings(hub,baudLabel,baud,pin,invoke);
 select.onchange=()=>invoke(()=>choose(select.value||null));
 usb.onclick=()=>invoke(async()=>{
  if(!baudLabel.hidden&&!baud.reportValidity())return;
  await hub.connect('serial',{baudRate:Number(baud.value)});
 });
 ble.onclick=()=>invoke(()=>hub.connect('bluetooth',{showAll:settings.all.checked}));
 wifi.onclick=()=>invoke(()=>hub.connect('wifi',{url:networkURL.value.trim()}));disconnect.onclick=()=>invoke(()=>hub.disconnect());stop.onclick=()=>{dashboard.stop();invoke(()=>hub.halt());};
 let last;function render(s){select.value=hub.id||'';const board=catalogue.find(b=>b.id===hub.id);
 const caps=hub.generic?.capabilities;
 const modes={0:'input',1:'output',2:'analog',3:'PWM',4:'servo',6:'I²C',12:'SPI'};
 diagnostics.textContent=s.phase!=='connected'?'Connect a board to inspect its capabilities.':caps?`Firmata ${hub.generic.version.join('.')}\n`+caps.map((p,i)=>Object.keys(p).length?`Pin ${i}: `+Object.entries(p).map(([m,bits])=>`${modes[m]||'mode '+m} (${bits} bit)`).join(', '):'').filter(Boolean).join('\n'):hub.id==='microbit'?s.method==='serial'?'USB · micro:bit MicroPython\nLED text, matrix, buttons, acceleration, temperature.':'Bluetooth · enabled services: '+[...hub.generic.chars.keys()].join(', '):hub.name+' · '+s.method+' · live robot protocol';
 help.textContent=board?.help||'Choose a board to see its controls and connection requirements.';status.textContent=s.message||`${hub.name} · ${s.phase}`;select.disabled=s.phase==='connecting'||s.phase==='disconnecting';usb.hidden=!board?.methods.includes('serial');ble.hidden=!board?.methods.includes('bluetooth');wifi.hidden=network.hidden=!board?.methods.includes('wifi');networkURL.disabled=s.phase!=='disconnected';usb.disabled=ble.disabled=wifi.disabled=s.phase!=='disconnected';
 grid.hidden=!picking;
 change.hidden=picking;
 change.disabled=select.disabled;
 for(const tile of grid.children){
  tile.disabled=select.disabled;
  tile.setAttribute('aria-pressed',String(tile.value===hub.id));
 }
 title.textContent=picking?'Select Board':hub.name+' Settings';
 settings.render(board,s);upload.render(board,picking);dashboard.render(board,s,picking||!board);
 if(picking){
  settings.root.hidden=network.hidden=actions.hidden=controls.hidden=details.hidden=true;
  help.textContent=s.phase==='connected'?'Changing the board disconnects your current device.':'Select a board to open its settings and connection options.';
 }else actions.hidden=details.hidden=false;
 disconnect.disabled=s.phase==='disconnected';stop.disabled=controls.disabled=s.phase!=='connected';controls.hidden=picking||!board;if(last!==hub.id){last=hub.id;networkURL.value='';result.textContent='';const list=hub.id==='microbit'?[['text','Display text'],['matrix','Display 5×5 pattern'],['button','Read button A/B'],['acceleration','Read acceleration x/y/z'],['temperature','Read temperature'],...microAdvanced.map(row=>[row[0],row[4]+' · Bluetooth']),['stop','Clear display']]:hub.generic?[['digitalWrite','Set digital pin'],['pwmWrite','Set PWM pin'],['servoWrite','Set servo angle'],['digitalRead','Read digital pin'],['analogRead','Read analog channel'],['i2cWrite','I²C write bytes'],['i2cRead','I²C read bytes'],['spiTransfer','SPI transfer bytes'],['stop','Reset outputs']]:[['color','Set LEDs'],['forward','Move forward'],...(hub.id==='quarky'?[['clear','Clear LEDs']]:[['servo','Move servo (0–180°)'],['grid','Grid mode'],['draw','Draw mode'],['speed','Set speed (2 normal, 3 fast)'],['calibrate','Calibrate IR sensors'],['off','Turn off LEDs']]),['stop','Stop robot']];command.replaceChildren(...list.map(([v,t])=>element('option',t,{value:v})));value.value=hub.id==='microbit'?'Hello!':hub.generic?'1':'#00ffff';refreshFields();}
 for(const option of command.options){
  option.disabled=hub.id==='microbit'&&s.phase==='connected'&&s.method==='serial'&&microAdvanced.some(row=>row[0]===option.value);
 }
 if(command.selectedOptions[0]?.disabled){command.selectedIndex=0;command.onchange?.();}
 }
 const unsubscribe=hub.subscribe(render);
 command.onchange=()=>{const defaults={text:'Hello!',matrix:'0000001010000001000101110',button:'A',acceleration:'x',servoWrite:'90',servo:'90',color:'#00ffff',forward:'1',speed:'2'};if(command.value==='servoWrite')pin.value=hub.preferences.servoPin;const definition=hub.id==='microbit'?microAdvanced.find(row=>row[0]===command.value):null;value.value=command.value==='scrollDelay'?hub.preferences.scrollDelay:definition?.[3].VALUE?.defaultValue??defaults[command.value]??'1';if(definition)for(const [key,arg]of Object.entries(definition[3])){if(key==='PIN')pin.value=arg.defaultValue;if(fields[key])fields[key].input.value=arg.defaultValue;}refreshFields();};
 function clearResult(){
  result.classList.remove('orbit-board-error');
  result.textContent='';
 }
 controls.addEventListener('input',clearResult);
 run.onclick=async()=>{
  clearResult();
  dashboard.stop();
  const op=hub.generic?command.value:(hub.id==='quarky'?'q_':'w_')+command.value;
  const args={PIN:pin.value,VALUE:value.value,...Object.fromEntries(Object.entries(fields).map(([key,f])=>[key,f.input.value]))};
  try{
   const r=await hub.execute(hub.id,op,args);
   if(Array.isArray(r))result.textContent=r.some(Array.isArray)?'Events: '+JSON.stringify(r):'Bytes: '+r.join(', ');
   else if((r===true&&command.value!=='button')||(r===''&&command.value!=='uartRead'))result.textContent='Command sent.';
   else result.textContent='Result: '+r;
  }catch(e){
   let message=e.message;
   const caps=hub.generic?.capabilities;
   if(op==='pwmWrite'&&caps&&caps[args.PIN]?.[3]===undefined){
    const pins=caps.flatMap((modes,index)=>modes[3]===undefined?[]:[index]);
    if(pins.length)message+=' PWM pins: '+pins.join(', ')+'.';
   }
   result.classList.add('orbit-board-error');
   result.textContent=message;
  }
  result.scrollIntoView({block:'nearest',inline:'nearest'});
 };
 const note=element('small','Live control needs the browser. Upload mode replaces the stored program on supported boards.');current.append(header,select,grid,upload.tabs,change,upload.body,settings.root,network,actions,status,dashboard.sensors,dashboard.diagnostics,help,controls,details,note);current.addEventListener('close',()=>{unsubscribe();dashboard.destroy();if(hub.state.phase==='connecting')hub.disconnect().catch(()=>{});current.remove();if(dialog===current)dialog=null;},{once:true});document.body.append(current);current.showModal();
}
export function installBoardButtons(host,{hub=getBoardHub()}={}){if(!document.querySelector('link[data-orbit-boards]')){const css=element('link','',{rel:'stylesheet',href:new URL('/boards/panel.css',location.href).href});css.dataset.orbitBoards='';document.head.append(css);}const board=element('button','Board',{type:'button'}),connect=element('button','Connect',{type:'button'});board.className=connect.className='orbit-board-nav';board.onclick=()=>openBoardPanel(hub);connect.onclick=()=>openBoardPanel(hub,'connect');host.append(board,connect);const removeSettings=installBoardSettings(board,hub);const unsubscribe=hub.subscribe(s=>{board.textContent=s.board?hub.name:'Board';board.setAttribute('aria-label','Select board');connect.textContent=s.phase==='connected'?'Connected':s.phase==='connecting'?'Connecting…':'Connect';connect.setAttribute('aria-label','Connect board');});return()=>{unsubscribe();removeSettings();board.remove();connect.remove();hub.disconnect().catch(()=>{});};}
