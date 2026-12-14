import {boards as robotBoards,wizbotModels,boardLabel} from './robot-connection.js';
import {BoardHub,catalogue} from '../boards/hub.js';
import {openBoardPanel,installBoardSettings} from '../boards/panel.js';
const boards=[...robotBoards,...catalogue.filter(b=>['arduino','esp32','microbit'].includes(b.id)).map(b=>({...b,image:b.id+'-board.svg'}))];

export function installBoardControls(boardButton,connectButton){
 const connection=new BoardHub();let modal=null;
 const upload=document.createElement('button');
 upload.type='button';upload.className='orbit-board-nav orbit-junior-upload';
 upload.textContent='Upload code';upload.hidden=true;
 upload.onclick=()=>openBoardPanel(connection,'upload');
 connectButton.after(upload);
 installBoardSettings(boardButton,connection);
 const button=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;return b;};
 connection.subscribe(state=>{
  upload.hidden=!['arduino','esp32'].includes(connection.id);
  boardButton.textContent='Board'+(state.board?': '+boardLabel(state):'')+' ▾';
  connectButton.textContent=state.phase==='connected'?'● Connected':state.phase==='connecting'?'Connecting…':'Connect';
  connectButton.dataset.connected=String(state.phase==='connected');
  connectButton.title=state.phase==='connected'?state.deviceName:'Connect a board';
 });
 // Keep the touch picker within the Junior frame. A native top-layer modal
 // can crash Chromium when the previous editor has just released focus.
 let background=[];
 function showBoardDialog(dialog){
  if(!matchMedia('(pointer: coarse)').matches){
   document.body.append(dialog);
   dialog.showModal();
   return;
  }
  if(!background.length){
   background=Array.from(document.body.children).filter(el=>!el.inert&&!el.matches('script,style,link,dialog,.board-overlay'));
   background.forEach(el=>{el.inert=true;});
  }
  const layer=document.createElement('div');
  layer.className='board-overlay';
  layer.addEventListener('click',event=>{if(event.target===layer)dialog.close();});
  const escape=event=>{
   if(event.key==='Escape'&&modal===dialog&&dialog.open){
    event.preventDefault();
    dialog.close();
   }
  };
  document.addEventListener('keydown',escape);
  dialog.addEventListener('close',()=>{
   document.removeEventListener('keydown',escape);
   layer.remove();
   // A second picker may already be open (Wizbot model selection).
   if(modal===dialog){
    background.forEach(el=>{el.inert=false;});
    background=[];
   }
  },{once:true});
  dialog.setAttribute('aria-modal','true');
  layer.append(dialog);
  document.body.append(layer);
  dialog.show();
 }
 function open(title,origin){
  if(modal?.open)modal.close();
  const dialog=document.createElement('dialog');dialog.className='board-dialog';dialog.setAttribute('aria-labelledby','board-dialog-title');
  const header=document.createElement('div');header.className='board-dialog-header';
  const h=document.createElement('h2');h.id='board-dialog-title';h.textContent=title;
  const close=button('×',()=>dialog.close());close.setAttribute('aria-label','Close '+title);
  header.append(h,close);const body=document.createElement('div');body.className='board-dialog-body';dialog.append(header,body);
  let outside=false;const isOutside=e=>{const r=dialog.getBoundingClientRect();return e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom;};
  dialog.addEventListener('pointerdown',e=>outside=e.target===dialog&&isOutside(e));
  dialog.addEventListener('click',e=>{if(outside&&e.target===dialog&&isOutside(e))dialog.close();outside=false;});
  modal=dialog;showBoardDialog(dialog);
  dialog.addEventListener('close',()=>{if(connection.state.phase==='connecting')connection.disconnect();dialog.remove();if(modal===dialog){modal=null;const more=origin?.closest('details:not([open])');(more?.querySelector('summary')||origin)?.focus();}},{once:true});
  return {dialog,body};
 }
 function chooseBoard(afterSelect){
  const {dialog,body}=open('Select Board',boardButton),grid=document.createElement('div');grid.className='board-grid';
  const status=document.createElement('p');status.className='board-status';status.setAttribute('role','status');
  for(const board of boards){
   const card=button('',async()=>{
    if(board.id==='wizbot'){dialog.close();queueMicrotask(()=>chooseWizbot(afterSelect));return;}
    grid.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{await connection.select(board.id);dialog.close();if(afterSelect)queueMicrotask(afterSelect);}catch(error){status.textContent=error.message;grid.querySelectorAll('button').forEach(b=>b.disabled=false);}
   });card.className='board-card';card.setAttribute('aria-label',board.name);card.setAttribute('aria-pressed',String(connection.state.board?.id===board.id));
   const name=document.createElement('span');name.textContent=board.name;if(board.image){const image=new Image();image.src='./art/'+board.image;image.alt='';card.append(image);}card.append(name);grid.append(card);
  }
  const none=button('No board',async()=>{try{await connection.select(null);dialog.close();}catch(error){status.textContent=error.message;}});
  none.setAttribute('aria-pressed',String(!connection.state.board));
  body.append(grid,status,none);
  if(connection.state.phase==='connected'){const note=document.createElement('p');note.textContent='Choosing a different board disconnects the current device.';body.append(note);}
 }
 function chooseWizbot(afterSelect){
  const {dialog,body}=open('Select wizbot Type',boardButton),grid=document.createElement('div');grid.className='board-grid wizbot-model-grid';
  const status=document.createElement('p');status.className='board-status';status.setAttribute('role','status');
  for(const model of wizbotModels){
   const card=button('',async()=>{
    grid.querySelectorAll('button').forEach(b=>b.disabled=true);
    try{await connection.select('wizbot',model.id);dialog.close();if(afterSelect)queueMicrotask(afterSelect);}
    catch(error){status.textContent=error.message;grid.querySelectorAll('button').forEach(b=>b.disabled=false);}
   });
   card.className='board-card';card.setAttribute('aria-label',model.name);card.setAttribute('aria-pressed',String(connection.id===model.id));
   const image=new Image();image.src='./art/'+model.image;image.alt='';const name=document.createElement('span');name.textContent=model.name;card.append(image,name);grid.append(card);
  }
  const back=button('← Back',()=>{dialog.close();queueMicrotask(()=>chooseBoard(afterSelect));});back.setAttribute('aria-label','Back to boards');
  body.append(grid,status,back);
 }
 function connect(){
  if(connection.generic){openBoardPanel(connection,'connect');return;}
  if(!connection.state.board){chooseBoard(connect);return;}
  const {dialog,body}=open('Connect to Port',connectButton);
  const selected=document.createElement('p');selected.textContent='Selected board: '+boardLabel(connection.state);
  const tabs=document.createElement('div');tabs.className='board-tabs';tabs.setAttribute('role','tablist');tabs.setAttribute('aria-label','Connection method');
  const panel=document.createElement('section');panel.id='board-port-panel';panel.setAttribute('role','tabpanel');
  const instructions=document.createElement('p'),status=document.createElement('p');status.className='board-status';status.setAttribute('role','status');
  const serialOptions=document.createElement('label');serialOptions.textContent='Baud rate ';const baud=document.createElement('select');baud.setAttribute('aria-label','Baud rate');
  for(const rate of [115200,57600,38400,19200,9600]){const option=document.createElement('option');option.value=rate;option.textContent=rate;baud.append(option);}serialOptions.append(baud);
  const allLabel=document.createElement('label'),all=document.createElement('input');all.type='checkbox';allLabel.append(all,document.createTextNode(' Show all Bluetooth devices (for renamed boards)'));
  const prefs=connection.preferences;
  if(!Array.from(baud.options).some(opt=>Number(opt.value)===prefs.baudRate))baud.add(new Option(prefs.baudRate,prefs.baudRate));
  baud.value=String(prefs.baudRate);all.checked=prefs.showAll;
  const start=button('Choose device',()=>connection.connect(method,{showAll:all.checked,baudRate:Number(baud.value)}));start.className='board-primary';
  const disconnect=button('Disconnect',()=>connection.disconnect().catch(error=>status.textContent=error.message));
  const change=button('Change board',()=>{dialog.close();queueMicrotask(()=>chooseBoard(connect));});
  let method=connection.state.method||'serial';
  const selectTab=value=>{method=value;render(connection.state);};
  const serial=button('Serial Ports (USB)',()=>selectTab('serial')),bluetooth=button('Bluetooth Ports',()=>selectTab('bluetooth'));
  for(const [tab,value] of [[serial,'serial'],[bluetooth,'bluetooth']]){
   tab.setAttribute('role','tab');tab.id='board-tab-'+value;tab.setAttribute('aria-controls',panel.id);
   tab.onkeydown=e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();const target=e.key==='Home'?'serial':e.key==='End'?'bluetooth':method==='serial'?'bluetooth':'serial';selectTab(target);(target==='serial'?serial:bluetooth).focus();}};
  }
  tabs.append(serial,bluetooth);
  const note=document.createElement('p');note.className='board-note';note.textContent='Requires compatible live-mode firmware. Stop cancels robot programs; stopping during a pending movement also disconnects the board to discard its late reply.';
  const actions=document.createElement('div');actions.className='board-actions';actions.append(start,disconnect,change);
  panel.append(instructions,serialOptions,allLabel,status,actions,note);body.append(selected,tabs,panel);
  function render(state){
   const busy=state.phase==='connecting'||state.phase==='disconnecting',connected=state.phase==='connected';
   for(const [tab,value] of [[serial,'serial'],[bluetooth,'bluetooth']]){tab.setAttribute('aria-selected',String(method===value));tab.tabIndex=method===value?0:-1;tab.disabled=busy||connected;}
   panel.setAttribute('aria-labelledby','board-tab-'+method);
   serialOptions.hidden=method!=='serial';allLabel.hidden=method!=='bluetooth';baud.disabled=all.disabled=busy||connected;
   instructions.textContent=method==='serial'?'Connect your board with a USB data cable, then choose its port. Use the baud rate required by your board firmware.':'Turn on your board and Bluetooth, then choose your device in the browser window.';
   const supported=Boolean(navigator[method])&&window.isSecureContext;
   start.disabled=!supported||busy||connected;start.textContent=method==='serial'?'Choose serial port':'Choose Bluetooth device';
   disconnect.hidden=!connected&&!busy;disconnect.disabled=state.phase==='disconnecting';disconnect.textContent=state.phase==='connecting'?'Cancel connection':'Disconnect';
   change.disabled=busy;
   status.textContent=!supported?'This connection method is unavailable here. Use Chrome or Edge on localhost or HTTPS.':connected?state.deviceName+' — '+state.message:state.message||'Not connected';
  }
  const unsubscribe=connection.subscribe(render);dialog.addEventListener('close',unsubscribe,{once:true});
 }
 boardButton.onclick=()=>chooseBoard();connectButton.onclick=connect;
 window.addEventListener('pagehide',()=>connection.disconnect().catch(()=>{}));
 return connection;
}
