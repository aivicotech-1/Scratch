(() => {
'use strict';
const previous=window.StudioPythonBridge;let loading;
function initialize(){return loading??=(async()=>{const {getBoardHub}=await import('../boards/hub.js'),connection=getBoardHub();connection.subscribe(s=>{if(s.board){const config=StudioPython.getConfiguration();if(!config.extensions.includes('robots')){config.extensions.push('robots');StudioPython.configure(config);}}document.getElementById('bdBtn').textContent=connection.name==='None'?'Board':connection.name;document.getElementById('cnBtn').textContent=s.phase==='connected'?'Connected':'Connect';});return {connection,runtime:connection.runtime};})();}
async function open(){const {connection}=await initialize();if(OrbitSerial.state().connected)throw Error('Disconnect the text serial monitor before connecting a board.');const {openBoardPanel}=await import('../boards/panel.js');openBoardPanel(connection);}
for(const id of ['bdBtn','cnBtn']){const b=document.getElementById(id);b.removeAttribute('data-a');b.onclick=()=>open().catch(e=>StudioPython.notify(e.message,'error'));}
window.StudioPythonBridge=async(action,args)=>{
 if(action==='board_execute'){const {connection}=await initialize();return connection.execute(args[0],args[1],args[2]||{});}
 if(action==='board_status'){const {connection}=await initialize();return {board:connection.id,connected:connection.state.phase==='connected',error:connection.error};}
 if(action==='robot_execute'){const {connection}=await initialize();const [board,command,value,extra]=args;if(typeof command!=='string'||!command.startsWith(board==='quarky'?'q_':'w_'))throw Error('This command belongs to a different robot.');return connection.execute(board,command,{VALUE:value,...extra});}
 if(action==='robot_drive'){const {connection}=await initialize();const [board,direction,speed]=args;if(connection.state.board?.id!==board||connection.state.phase!=='connected')throw Error('Choose and connect '+board+' first.');const number=(board==='wizbot'?{FORWARD:1,BACKWARD:2,LEFT:4,RIGHT:3}:{FORWARD:1,BACKWARD:2,LEFT:3,RIGHT:4})[direction];if(!number||!Number.isFinite(speed)||speed<0||speed>100)throw Error('Use FORWARD, BACKWARD, LEFT or RIGHT and speed 0–100.');await connection.command(147,[number,Math.round(speed)]);return true;}
 if(action==='robot_sensors'){const {connection}=await initialize();if(connection.state.phase!=='connected')throw Error('Connect a robot first.');return connection.sensors;}
 return previous(action,args);
};
document.addEventListener('studio:python-reset',()=>{if(loading)loading.then(({connection})=>connection.halt()).catch(e=>StudioPython.notify(e.message,'error'));});
window.OrbitPythonRobots={open,initialize};
})();
