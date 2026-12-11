/* One owner for USB serial streams; monitor and Python share the connection. */
(() => {
'use strict';
const $=id=>document.getElementById(id);
let port=null,reader=null,writer=null,reading=null,closing=false,connecting=false,rate=9600;
let history='',received='',dialog=null,sendQueue=Promise.resolve();
const listeners=new Set();
function report(text,direction='info'){
 const row={text:String(text),direction,time:new Date().toLocaleTimeString()};
 history+=(direction==='info'?'• ':direction==='tx'?'→ ':'← ')+row.text;
 if(!row.text.endsWith('\n'))history+='\n';
 history=history.slice(-200000);
 for(const fn of listeners)fn(row);
}
function state(){return {connected:!!writer,connecting,baudRate:rate};}
function update(){document.dispatchEvent(new CustomEvent('orbit:serial-state',{detail:state()}));}
async function readLoop(){
 const decoder=new TextDecoder();
 try{
  while(!closing&&port?.readable){
   reader=port.readable.getReader();
   try{while(!closing){const {value,done}=await reader.read();if(done)break;if(value){const text=decoder.decode(value,{stream:true});received=(received+text).slice(-200000);report(text,'rx');}}}
   finally{reader.releaseLock();reader=null;}
   break;
  }
 }catch(e){if(!closing)report('Read failed: '+e.message+'\n');}
 finally{if(!closing&&port)queueMicrotask(()=>disconnect().catch(e=>report(e.message+'\n')));}
}
async function connect(baudRate=9600){
 if(window.OrbitPythonRobots){const {connection}=await OrbitPythonRobots.initialize();if(connection.state.phase!=='disconnected')throw Error('Disconnect the board before connecting the text serial monitor.');}
 if(port||connecting)throw Error('Disconnect the current serial port first.');
 if(!navigator.serial)throw Error('USB serial requires Chrome or Edge on HTTPS or localhost.');
 const value=Number(baudRate);if(!Number.isInteger(value)||value<300||value>2000000)throw Error('Choose a valid baud rate.');
 connecting=true;update();let selected;
 try{
  selected=await navigator.serial.requestPort();
  await selected.open({baudRate:value});
  writer=selected.writable.getWriter();port=selected;rate=value;closing=false;received='';
  wr={write:bytes=>enqueue(bytes)};
  report('USB connected at '+rate+' baud.\n');reading=readLoop();
 }catch(e){if(selected&&!port)try{await selected.close();}catch(_){}throw e;}
 finally{connecting=false;update();}
}
function enqueue(bytes){
 if(!writer||closing)return Promise.reject(Error('Connect USB serial first.'));
 const target=writer;
 const task=sendQueue.then(()=>{if(target!==writer||closing)throw Error('Serial connection was closed.');return target.write(bytes);});
 sendQueue=task.catch(()=>{});return task;
}
async function send(text,ending='\n'){
 if(!['','\n','\r','\r\n'].includes(ending))throw Error('Invalid line ending.');
 await enqueue(new TextEncoder().encode(String(text)+ending));report(String(text)+ending,'tx');return true;
}
async function disconnect(){
 if(closing)return;
 closing=true;
 try{
  if(reader)await reader.cancel();
  if(reading)await reading;
  await sendQueue;
  if(writer){writer.releaseLock();writer=null;}wr=null;
  if(port)await port.close();
 }finally{port=null;writer=null;reader=null;reading=null;wr=null;closing=false;report('USB disconnected.\n');update();}
}
function read(){const text=received;received='';return text;}
function open(){
 if(dialog?.isConnected){dialog.focus();return;}
 dialog=document.createElement('dialog');dialog.className='studio-dialog orbit-serial';
 dialog.innerHTML='<header><h2>Serial monitor</h2><button data-action="close" aria-label="Close serial monitor">×</button></header><p>Receive and send USB serial data. Closing this panel keeps the connection open.</p><div class="serial-settings"><label>Baud rate <select id="serial-baud">'+[300,1200,2400,4800,9600,19200,38400,57600,115200,230400,460800,921600].map(n=>'<option>'+n+'</option>').join('')+'</select></label><button id="serial-connect">Connect USB</button><button id="serial-disconnect">Disconnect</button><label><input id="serial-timestamps" type="checkbox"> Timestamps</label><label><input id="serial-scroll" type="checkbox" checked> Auto-scroll</label></div><p id="serial-status" role="status"></p><pre id="serial-output" role="log" aria-label="Serial output"></pre><form id="serial-send"><input id="serial-text" aria-label="Serial message" placeholder="Message to board" maxlength="8192"><select id="serial-ending" aria-label="Line ending"><option value="lf">Newline (LF)</option><option value="crlf">CR + LF</option><option value="cr">Carriage return</option><option value="none">No line ending</option></select><button id="serial-send-button">Send</button></form><div class="serial-settings"><button id="serial-clear">Clear</button><button id="serial-copy">Copy</button><button id="serial-export">Export log</button></div>';
 document.body.append(dialog);$('serial-baud').value=String(rate);$('serial-output').textContent=history;
 const refresh=()=>{const s=state();$('serial-status').textContent=s.connected?'Connected · '+s.baudRate+' baud':s.connecting?'Choosing USB device…':'Disconnected';$('serial-connect').disabled=s.connected||s.connecting;$('serial-disconnect').disabled=!s.connected;$('serial-send-button').disabled=!s.connected;$('serial-baud').disabled=s.connected||s.connecting;};
 const error=e=>{$('serial-status').textContent=e.message;};
 const add=row=>{const el=$('serial-output');el.textContent=(el.textContent+($('serial-timestamps').checked?'['+row.time+'] ':'')+(row.direction==='tx'?'→ ':row.direction==='info'?'• ':'')+row.text).slice(-200000);if($('serial-scroll').checked)el.scrollTop=el.scrollHeight;};
 listeners.add(add);document.addEventListener('orbit:serial-state',refresh);
 dialog.addEventListener('close',()=>{listeners.delete(add);document.removeEventListener('orbit:serial-state',refresh);dialog.remove();dialog=null;},{once:true});
 dialog.querySelector('[data-action="close"]').onclick=()=>dialog.close();
 $('serial-connect').onclick=()=>connect($('serial-baud').value).catch(error);
 $('serial-disconnect').onclick=()=>disconnect().catch(error);
 $('serial-send').onsubmit=async e=>{e.preventDefault();try{await send($('serial-text').value,{lf:'\n',cr:'\r',crlf:'\r\n',none:''}[$('serial-ending').value]);$('serial-text').value='';}catch(e){error(e);}};
 $('serial-clear').onclick=()=>{history='';$('serial-output').textContent='';};
 $('serial-copy').onclick=()=>navigator.clipboard.writeText($('serial-output').textContent).catch(error);
 $('serial-export').onclick=()=>StudioPython.download('serial-monitor.txt',$('serial-output').textContent);
 refresh();dialog.showModal();
}
window.OrbitSerial={connect,disconnect,send,read,state,open};
$('hser').onclick=open;
const button=document.createElement('button');button.id='orbit-serial-monitor';button.textContent='Serial monitor';button.onclick=open;document.querySelector('.orbit-tools-panel').append(button);
const original=window.StudioPythonBridge;
window.StudioPythonBridge=async(action,args)=>{
 if(action==='serial_read')return read();
 if(action==='serial_connected')return state().connected;
 if(action==='serial_write')return send(args[0],args[1]??'\n');
 if(action==='board_write'&&writer)return send(args[0]);
 return original(action,args);
};
navigator.serial?.addEventListener('disconnect',e=>{if(e.target===port||e.port===port)disconnect().catch(()=>{});});
window.addEventListener('pagehide',()=>{disconnect().catch(()=>{});});
})();
