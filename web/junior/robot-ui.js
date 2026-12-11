import {panel,optionsPicker,numberPicker} from './controls.js';
import {robotSpecs,robotMenus,robotColors,colorLetters,validateRobotValue} from './robot-blocks.js';
import {robotMenuImage} from './robot-art.js';
export function robotPicker(anchor,definition,block,set){
 const {op}=block,spec=robotSpecs[op],value=block.v??definition.value;
 const apply=value=>{validateRobotValue(op,value);set(value);};
 if(spec?.menu){const items=robotMenus[spec.menu].map(item=>{const image=robotMenuImage(spec.menu,item.value,op);return image?{...item,image,symbol:''}:item;});return optionsPicker(anchor,definition.label,definition.color,items,String(value),apply,spec.menu==='color'?'swatches':'robot-options');}
 if(spec?.min!==undefined)return numberPicker(anchor,definition.label,definition.color,value,v=>apply(Math.max(spec.min,Math.min(spec.max,v))));
 if(op==='q_matrix'){
  const {box,open,dismiss}=panel(anchor,'Custom pattern',definition.color);box.classList.add('robot-matrix-picker');
  const pixels=/^[a-j]{35}$/.test(value)?[...value]:Array(35).fill('j');let brush='h';
  const colors=document.createElement('div');colors.className='robot-colors';
  robotColors.forEach((color,i)=>{const b=document.createElement('button');b.style.background=color;b.setAttribute('aria-label',robotMenus.matrixColor[i].title);b.onclick=()=>{brush=colorLetters[i];colors.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));};b.setAttribute('aria-pressed',brush===colorLetters[i]);colors.append(b);});
  const grid=document.createElement('div');grid.className='robot-matrix';
  const refresh=()=>[...grid.children].forEach((b,i)=>{b.style.background=robotColors[colorLetters.indexOf(pixels[i])];b.setAttribute('aria-label','Row '+(Math.floor(i/7)+1)+', column '+(i%7+1)+': '+robotMenus.matrixColor[colorLetters.indexOf(pixels[i])].title);});
  pixels.forEach((_,i)=>{const b=document.createElement('button');b.onclick=()=>{pixels[i]=brush;refresh();};grid.append(b);});refresh();
  const clear=document.createElement('button');clear.textContent='Clear';clear.onclick=()=>{pixels.fill('j');refresh();};
  const done=document.createElement('button');done.textContent='Apply';done.onclick=()=>{dismiss();apply(pixels.join(''));};
  box.append(colors,grid,clear,done);open();return;
 }
 if(op==='q_text'||op.startsWith('h_')){
  const {box,open,dismiss}=panel(anchor,'Display text',definition.color);const input=document.createElement('input');input.value=value;input.maxLength=120;input.setAttribute('aria-label','Display text');
  const done=document.createElement('button');done.textContent='Apply';done.onclick=()=>{if(!/^[\x20-\x7e]*$/.test(input.value)){input.setCustomValidity('Use English letters, numbers and punctuation.');input.reportValidity();return;}dismiss();set(input.value);};input.oninput=()=>input.setCustomValidity('');input.onkeydown=e=>{if(e.key==='Enter')done.click();};box.append(input,done);open();
 }
}
