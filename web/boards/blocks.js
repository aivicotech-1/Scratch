import {microAdvanced} from './microbit-commands.js';
import {robotGroups,robotSpecs,robotMenus} from '../junior/robot-blocks.js';
export const pinCommands=[
 ['digitalWrite','set digital pin [PIN] to [VALUE]','command',{PIN:{type:'number',defaultValue:13},VALUE:{type:'number',defaultValue:1}}],
 ['pwmWrite','set PWM pin [PIN] to [VALUE]','command',{PIN:{type:'number',defaultValue:3},VALUE:{type:'number',defaultValue:128}}],
 ['servoWrite','set servo pin [PIN] angle [VALUE]','command',{PIN:{type:'number',defaultValue:9},VALUE:{type:'number',defaultValue:90}}],
 ['digitalRead','digital pin [PIN]','reporter',{PIN:{type:'number',defaultValue:2}}],
 ['analogRead','analog channel [PIN]','reporter',{PIN:{type:'number',defaultValue:0}}],
 ['i2cWrite','I²C address [ADDRESS] write bytes [DATA]','command',{ADDRESS:{type:'number',defaultValue:60},DATA:{type:'string',defaultValue:'0,255'}}],
 ['i2cRead','I²C address [ADDRESS] register [REGISTER] read [COUNT] bytes','reporter',{ADDRESS:{type:'number',defaultValue:60},REGISTER:{type:'number',defaultValue:0},COUNT:{type:'number',defaultValue:2}}],
 ['spiTransfer','SPI CS pin [PIN] bytes [DATA] speed [SPEED] mode [MODE]','reporter',{PIN:{type:'number',defaultValue:10},DATA:{type:'string',defaultValue:'0,255'},SPEED:{type:'number',defaultValue:1000000},MODE:{type:'number',defaultValue:0}}],
 ['stop','reset board outputs','command',{}]
];
export const microCommands=[
 ['text','display text [VALUE]','command',{VALUE:{type:'string',defaultValue:'Hello!'}}],
 ['matrix','display 5 × 5 pattern [VALUE]','command',{VALUE:{type:'string',defaultValue:'0000001010000001000101110'}}],
 ['button','button [VALUE] pressed?','Boolean',{VALUE:{type:'string',menu:'buttons',defaultValue:'A'}}],
 ['acceleration','acceleration [VALUE]','reporter',{VALUE:{type:'string',menu:'axes',defaultValue:'x'}}],
 ['temperature','temperature °C','reporter',{}],...microAdvanced,['stop','clear display','command',{}]
];
export function createBoardExtension(id,hub){
 const robot=id==='quarky'||id==='wizbot',prefix=id==='quarky'?'q_':'w_';
 const rows=robot?[...new Map(robotGroups.flatMap(g=>g[3]).filter(b=>b[0].startsWith(prefix)).map(b=>[b[0],b])).values()].map(([op,,label,value])=>{
  const spec=robotSpecs[op],args=value===undefined?{}:{VALUE:{type:spec?.min!==undefined?'number':'string',defaultValue:value,...(spec?.menu?{menu:spec.menu}:{})}};
  const type=['q_button','q_touch','w_button','w_ir'].includes(op)?'Boolean':op==='w_when'?'hat':'command';
  if(op==='w_when')args.VALUE.menu='hatButtons';
  let text=label+(value===undefined?'':' [VALUE]');if(['q_forward','q_back','q_left','q_right'].includes(op))text+=' seconds';if(['w_forward','w_back','w_left','w_right'].includes(op))text+=' steps';
  if(op==='q_text'){args.COLOR={type:'color',defaultValue:'#ffc800'};text+=' color [COLOR]';}if(op==='q_pattern'){args.DELAY={type:'number',defaultValue:1};text+=' delay [DELAY] seconds';}if(op==='w_line')text='follow line until checkpoint';
  return [op,text,type,args];
 }):id==='microbit'?microCommands:pinCommands;
 const menus=robot?Object.fromEntries(Object.entries(robotMenus).map(([key,items])=>[key,{acceptReporters:true,items:items.map(o=>({text:o.title,value:o.value}))}])):{buttons:{acceptReporters:true,items:['A','B']},axes:{acceptReporters:true,items:['x','y','z']},sensors:{acceptReporters:true,items:['acceleration','magnetometer','temperature']},information:{acceptReporters:true,items:['model','firmware','manufacturer']}};
 if(robot)menus.hatButtons={acceptReporters:false,items:robotMenus.button.map(o=>({text:o.title,value:o.value}))};
 const extension={getInfo:()=>({id:'orbit'+id,name:id==='quarky'?'Quarky':id==='wizbot'?(hub.id==='maxx'?'Wizbot Maxx':'Wizbot'):id==='microbit'?'micro:bit':id==='esp32'?'ESP32':'Arduino',color1:'#087f83',color2:'#056268',color3:'#03464b',blocks:[...rows.map(([opcode,text,blockType,args])=>({opcode,text,blockType,arguments:args,...(blockType==='hat'?{isEdgeActivated:false}: {})})),{opcode:'connected',text:'board connected?',blockType:'Boolean'},{opcode:'error',text:'board error',blockType:'reporter'}],menus}),connected:()=>hub.state.board?.id===id&&hub.state.phase==='connected',error:()=>hub.error};
 for(const [op,,type]of rows)extension[op]=async(args,util)=>{try{if(op==='w_when')return true;const result=await hub.execute(id,op,{...args,color:args.COLOR,delay:args.DELAY});return Array.isArray(result)?(result.some(Array.isArray)?JSON.stringify(result):result.join(', ')):result;}catch(e){util?.stopThisScript?.();return type==='Boolean'?false:0;}};
 return extension;
}
