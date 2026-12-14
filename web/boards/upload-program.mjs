// Common, data-only subset for Blocks, Junior, the browser preview and the local compiler.
const pins={arduino:['digitalWrite','pwmWrite','servoWrite'],esp32:['digitalWrite','pwmWrite']};
const juniorOps={h_write:'digitalWrite',h_pwm:'pwmWrite',h_servo:'servoWrite',h_text:'text',h_matrix:'matrix',h_stop:'clear'};
function number(value,min,max,label){
 const n=Number(value);
 if(!['string','number'].includes(typeof value)||String(value).trim()===''||!Number.isInteger(n)||n<min||n>max)
  throw Error(label+' must be a whole number from '+min+' to '+max+'.');
 return n;
}
function wait(seconds){
 const n=Number(seconds);
 if(String(seconds).trim()===''||!Number.isFinite(n)||n<0||n>3600)throw Error('Use a wait between 0 and 3600 seconds.');
 return ['wait',Math.round(n*1000)];
}
function unsupported(op){throw Error('Unsupported in Upload mode: '+op+'. Use only standalone commands for this board.');}

export function fromJunior(scripts){
 const starts=scripts.filter(s=>s.blocks[0]?.op==='flag');
 if(starts.length!==1)throw Error('Select a character with one green flag script.');
 const commands=starts[0].blocks.slice(1);
 let pos=0;
 function read(depth){
  if(depth>8)throw Error('Too many nested loops.');
  const result=[];
  while(pos<commands.length){
   const {op,v}=commands[pos++];
   if(op==='end'){if(!depth)throw Error('Unexpected end block.');return result;}
   if(op==='repeat'||op==='forever'){result.push([op,op==='repeat'?v:0,read(depth+1)]);continue;}
   if(op==='wait'){result.push(wait(v));continue;}
   if(!Object.hasOwn(juniorOps,op))unsupported(op);
   if(['h_write','h_pwm','h_servo'].includes(op)){
    const pair=String(v).split(',');
    if(pair.length!==2)throw Error('Use pin,value in '+op+'.');
    result.push([juniorOps[op],...pair]);
   }else result.push([juniorOps[op],v]);
  }
  return result;
 }
 return read(0);
}

export function fromBlocks(blocks,board){
 const starts=blocks.getScripts().map(id=>blocks.getBlock(id)).filter(b=>b?.opcode==='event_whenflagclicked');
 if(starts.length!==1)throw Error('Select a sprite with one green flag script.');
 function input(b,key){
  if(b.fields?.[key])return b.fields[key].value;
  const child=blocks.getBlock(b.inputs?.[key]?.block);
  if(!child||!['math_number','math_integer','math_whole_number','math_positive_number','text'].includes(child.opcode))
   throw Error('Use a fixed value for '+key+' in '+b.opcode+'.');
  return Object.values(child.fields)[0].value;
 }
 const visited=new Set();
 function read(id,depth){
  const steps=[];
  while(id){
   if(depth>8||visited.size>256||visited.has(id))throw Error('Script is too complex for Upload mode.');
   visited.add(id);
   const b=blocks.getBlock(id);
   if(!b)throw Error('The script contains a missing block.');
   const op=b.opcode;
   if(op==='control_wait')steps.push(wait(input(b,'DURATION')));
   else if(op==='control_forever'||op==='control_repeat'){
    const repeat=op==='control_repeat';
    steps.push([repeat?'repeat':'forever',repeat?input(b,'TIMES'):0,read(b.inputs.SUBSTACK?.block,depth+1)]);
   }else{
    const prefix='orbit'+board+'_';
    if(!op.startsWith(prefix))unsupported(op);
    const name=op.slice(prefix.length);
    if(name==='stop'&&board==='microbit')steps.push(['clear']);
    else if(['text','matrix'].includes(name))steps.push([name,input(b,'VALUE')]);
    else if(pins[board]?.includes(name))steps.push([name,input(b,'PIN'),input(b,'VALUE')]);
    else unsupported(op);
   }
   id=b.next;
  }
  return steps;
 }
 return read(starts[0].next,0);
}

// Translate a small explicit subset. No Python is executed by the compiler.
export function fromPython(source,board){
 const model={arduino:'Arduino',esp32:'ESP32',microbit:'Microbit'}[board];
 const out=[],instances=new Set();
 for(const line of source.split(/\r?\n/)){
  const s=line.trim();if(!s||s.startsWith('#'))continue;
  if(/^(?:from orbit_boards import [\w, ]+|import time|from time import sleep)$/.test(s))continue;
  let m=s.match(/^(\w+)\s*=\s*(Arduino|ESP32|Microbit)\(\)$/);
  if(m&&m[2]===model){instances.add(m[1]);continue;}
  m=s.match(/^(?:time\.)?sleep\(([\d.]+)\)$/);
  if(m){out.push(wait(m[1]));continue;}
  m=s.match(/^(\w+)\.(digital_write|pwm_write|servo_write)\(\s*(\d+)\s*,\s*(\d+)\s*\)$/);
  if(m&&instances.has(m[1])){out.push([m[2].replace('_w','W'),m[3],m[4]]);continue;}
  m=s.match(/^(\w+)\.(show_text|show_pattern)\((['"])([^'"]*)\3\)$/);
  if(m&&instances.has(m[1])){out.push([m[2]==='show_text'?'text':'matrix',m[4]]);continue;}
  m=s.match(/^(\w+)\.clear\(\)$/);
  if(m&&instances.has(m[1])){out.push(['clear']);continue;}
  unsupported(s.slice(0,80));
 }
 return out;
}

export function example(board){
 return board==='microbit'?[['text','Orbit']]:board==='esp32'?[['forever',0,[['digitalWrite',2,1],['wait',500],['digitalWrite',2,0],['wait',500]]]]:[['forever',0,[['digitalWrite','LED',1],['wait',500],['digitalWrite','LED',0],['wait',500]]]];
}

export function generate(board,steps,target){
 const micro=board==='microbit';
 if(!['arduino','esp32','microbit'].includes(board))throw Error('No upload profile for this board.');
 let count=0;
 const servos=new Set();
 function render(rows,depth){
  if(depth>8||!Array.isArray(rows)||!rows.length)throw Error('Include at least one supported command in each script and loop.');
  const indent='  '.repeat(depth),lines=[];
  for(const row of rows){
   if(!Array.isArray(row)||typeof row[0]!=='string'||++count>256)throw Error('Use at most 256 commands.');
   const [op,a,b]=row;
   if(op==='forever'||op==='repeat'){
    const forever=op==='forever';
    if(forever&&(depth!==(micro?0:1)||row!==rows[rows.length-1]))throw Error('Forever must be the last top-level block.');
    const n=forever?0:number(a,1,65535,'Repeat count');
    lines.push(indent+(micro?(forever?'while True:':'for i'+depth+' in range('+n+'):'):
     (forever?'while (true) {':'for (unsigned long i'+depth+' = 0; i'+depth+' < '+n+'; ++i'+depth+') {')));
    lines.push(render(b,depth+1));
    if(forever)lines.push(indent+'  '+(micro?'sleep(1)':'delay(1);'));
    if(!micro)lines.push(indent+'}');
   }else if(op==='wait'){
    lines.push(indent+(micro?'sleep(':'delay(')+number(a,0,3600000,'Milliseconds')+(micro?')':');'));
   }else if(micro){
    if(op==='text'&&typeof a==='string'&&/^[ -~]{1,120}$/.test(a))lines.push(indent+'display.scroll('+JSON.stringify(a)+')');
    else if(op==='matrix'&&typeof a==='string'&&/^[01]{25}$/.test(a))
     lines.push(indent+'display.show(Image("'+a.replace(/1/g,'9').match(/...../g).join(':')+'"))');
    else if(op==='clear')lines.push(indent+'display.clear()');
    else unsupported(op);
   }else if(pins[board].includes(op)){
    const avr=board==='arduino',mega=target==='mega';
    const pin=a==='LED'?'LED_BUILTIN':number(a,0,avr?(target&&!mega?19:69):({esp32:33,c3:21,s3:48}[target]??48),'Pin');
    // Conservative output profiles for generic dev modules with onboard flash/PSRAM.
    if(!avr&&target&&(
     target==='esp32'&&((pin>=6&&pin<=11)||[16,17,20,24,28,29,30,31].includes(pin))||
     target==='c3'&&pin>=12&&pin<=17||
     target==='s3'&&pin>=22&&pin<=37
    ))throw Error('Pin unavailable or reserved for memory on this profile. Check your board pinout.');
    if(avr&&target&&op==='pwmWrite'){
     const valid=mega?(pin>=2&&pin<=13||pin>=44&&pin<=46):[3,5,6,9,10,11].includes(pin);
     if(!valid)throw Error(mega?'Use PWM pins 2–13 or 44–46 on Mega.':'Use PWM pins 3, 5, 6, 9, 10 or 11 on Uno and classic Nano.');
    }
    if(op==='digitalWrite')lines.push(indent+'pinMode('+pin+', OUTPUT);',indent+'digitalWrite('+pin+', '+(number(b,0,1,'Digital value')?'HIGH':'LOW')+');');
    if(op==='pwmWrite')lines.push(indent+'analogWrite('+pin+', '+number(b,0,255,'PWM')+');');
    if(op==='servoWrite'){
     servos.add(pin);lines.push(indent+'servo'+pin+'.write('+number(b,0,180,'Servo angle')+');');
    }
   }else unsupported(op);
  }
  return lines.join('\n');
 }
 const body=render(steps,micro?0:1);
 if(micro)return 'from microbit import display, Image, sleep\n\n'+body+'\n';
 const include=servos.size?'#include <Servo.h>\n'+[...servos].map(pin=>'Servo servo'+pin+';\n').join(''):'';
 const attach=[...servos].map(pin=>'  servo'+pin+'.attach('+pin+');\n').join('');
 return include+'void setup() {\n'+attach+body+'\n}\n\nvoid loop() { delay(10); }\n';
}
