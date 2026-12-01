(() => {
'use strict';
let connection,runtime,loading,dialog;
const previous=window.StudioPythonBridge;
async function initialize(){
 if(!loading)loading=Promise.all([import('../junior/robot-connection.js'),import('../junior/robot-runtime.js')]).then(([c,r])=>{
  connection=new c.BoardConnection(navigator,{getItem:()=>null,setItem(){},removeItem(){}});
  runtime=new r.RobotRuntime(connection);return {connection,runtime};
 }).catch(e=>{loading=null;throw e;});
 return loading;
}
async function open(){
 await initialize();
 if(dialog?.isConnected)return dialog.focus();
 dialog=document.createElement('dialog');dialog.className='studio-dialog orbit-robot-connect';
 dialog.innerHTML='<header><h2>Robot connection</h2><button id="robot-close" aria-label="Close robot connection">×</button></header><p>Select a robot, then connect over USB or Bluetooth. It must already have compatible live-mode firmware.</p><label>Board <select id="robot-board"><option value="">None</option><option value="quarky">Quarky</option><option value="wizbot">Wizbot</option><option value="maxx">Wizbot Maxx</option></select></label><div class="serial-settings"><button id="robot-usb">Connect USB</button><button id="robot-bluetooth">Connect Bluetooth</button><button id="robot-disconnect">Disconnect</button><button id="robot-stop">Stop robot</button><button id="robot-serial">Text serial monitor</button></div><p id="robot-status" role="status"></p>';
 document.body.append(dialog);const $=id=>dialog.querySelector('#'+id);
 $('robot-board').value=connection.state.board?.id==='wizbot'&&connection.state.wizbotModel.id==='maxx'?'maxx':connection.state.board?.id||'';
 const unsubscribe=connection.subscribe(s=>{
  $('robot-status').textContent=(s.board?.name||'No board')+' · '+s.phase+(s.message?' · '+s.message:'');
  const busy=s.phase!=='disconnected';$('robot-board').disabled=busy;$('robot-usb').disabled=$('robot-bluetooth').disabled=busy||!s.board;$('robot-disconnect').disabled=!busy;$('robot-stop').disabled=s.phase!=='connected';
  document.getElementById('bdBtn').textContent=s.board?(s.wizbotModel.id==='maxx'&&s.board.id==='wizbot'?'Wizbot Maxx':s.board.name):'Board';
 });
 const error=e=>{$('robot-status').textContent=e.message;};
 $('robot-board').onchange=()=>{const value=$('robot-board').value;connection.select(!value?null:value==='quarky'?'quarky':'wizbot',value==='maxx'?'maxx':'wizbot').catch(error);};
 for(const [id,method]of [['robot-usb','serial'],['robot-bluetooth','bluetooth']])$(id).onclick=()=>{if(OrbitSerial.state().connected){error(Error('Disconnect the text serial monitor before connecting a robot.'));return;}connection.connect(method).catch(error);};
 $('robot-disconnect').onclick=()=>connection.disconnect().catch(error);$('robot-stop').onclick=()=>runtime.stop().catch(error);
 $('robot-close').onclick=()=>dialog.close();$('robot-serial').onclick=()=>{if(connection.state.phase!=='disconnected'){error(Error('Disconnect the robot before opening a text serial connection.'));return;}dialog.close();OrbitSerial.open();};
 dialog.addEventListener('close',()=>{unsubscribe();dialog.remove();dialog=null;},{once:true});dialog.showModal();
}
for(const id of ['bdBtn','cnBtn']){const b=document.getElementById(id);b.removeAttribute('data-a');b.onclick=()=>open().catch(e=>StudioPython.notify(e.message,'error'));}
window.StudioPythonBridge=async(action,args)=>{
 if(action==='robot_execute'){
  await initialize();const [board,command,value,extra]=args;
  if(connection.state.board?.id!==board)throw Error('Select '+board+' from Board and connect it first.');
  if(typeof command!=='string'||!command.startsWith(board==='quarky'?'q_':'w_'))throw Error('This command belongs to a different robot.');
  return (await runtime.execute(command,value,extra))??true;
 }
 if(action==='robot_drive'){
  await initialize();const [board,direction,speed]=args;
  if(connection.state.board?.id!==board||connection.state.phase!=='connected')throw Error('Choose and connect '+board+' first.');
  const number={FORWARD:1,BACKWARD:2,LEFT:3,RIGHT:4}[direction];
  if(!number||!Number.isFinite(speed)||speed<0||speed>100)throw Error('Use FORWARD, BACKWARD, LEFT or RIGHT and speed 0–100.');
  await connection.command(147,[number,Math.round(speed)]);return true;
 }
 if(action==='robot_sensors'){await initialize();if(connection.state.phase!=='connected')throw Error('Connect a robot first.');return connection.sensors;}
 return previous(action,args);
};
document.addEventListener('studio:python-reset',()=>runtime?.stop().catch(e=>StudioPython.notify(e.message,'error')));
window.addEventListener('pagehide',()=>connection?.disconnect().catch(()=>{}));
window.OrbitPythonRobots={open,initialize};
})();
