import {getBoardHub} from './boards/hub.js';
import {createBoardExtension} from './boards/blocks.js';
const states=new WeakMap();
export function installBoardBlocks(vm){if(!vm)return()=>{};const hub=getBoardHub();let state=states.get(vm);if(!state){state={};states.set(vm,state);for(const id of ['quarky','wizbot','arduino','esp32','microbit']){const extension=createBoardExtension(id,hub),key='orbit'+id;if(!vm.extensionManager.isExtensionLoaded(key)){const service=vm.extensionManager._registerInternalExtension(extension);vm.extensionManager._loadedExtensions.set(key,service);}}}
 hub.uploadBlocks=()=>{const blocks=vm.editingTarget?.blocks;if(!blocks)throw Error('Select a sprite first.');return blocks;};
 let last='';const unsubscribe=hub.subscribe(s=>{const id=s.board?.id||'';window.__orbitBoard=id;if(last!==hub.id){last=hub.id;vm.extensionManager.refreshBlocks().catch(e=>console.error('Board palette refresh:',e));}});
 const sensors=hub.onSensors((now,previous)=>{if(hub.state.board?.id!=='wizbot'||hub.state.phase!=='connected')return;if(now.stop){vm.stopAll();return;}now.buttons?.forEach((value,i)=>{if(value&&!previous.buttons?.[i])vm.runtime.startHats('orbitwizbot_w_when',{VALUE:String(i+1)});});});
 const stop=()=>hub.halt().catch(e=>{if(e.name!=='AbortError')hub.error=e.message;});vm.runtime.on('PROJECT_STOP_ALL',stop);
 const route=()=>{if(location.hash!=='#blocks'){document.querySelector('.orbit-board-panel')?.close();hub.select(null).catch(e=>{hub.error=e.message;});}};
 window.addEventListener('hashchange',route);
 return()=>{delete hub.uploadBlocks;unsubscribe();sensors();window.removeEventListener('hashchange',route);vm.runtime.removeListener('PROJECT_STOP_ALL',stop);hub.select(null).catch(()=>{});window.__orbitBoard='';};
}
