// Stable project opcodes; menu values follow the Junior firmware command enums.
const items=(names,symbols=[])=>names.map((title,i)=>({value:String(i+1),title,symbol:symbols[i]||title}));
const order=(options,values)=>values.map(value=>options.find(o=>o.value===String(value)));
export const robotColors=['#ffffff','#ffc800','#ff0000','#ff00ff','#00ffff','#0000ff','#00ff00','#ffa500','#00c735','#000000'];
export const colorLetters='ahbgfdceij';
export const robotMenus={
 direction:order(items(['Forward','Back','Left','Right'],['↑','↓','↶','↷']),[3,1,4,2]),
 wizdirection:order(items(['Forward','Back','Right','Left'],['↑','↓','↷','↶']),[4,1,3,2]),
 speed:items(['Slow','Normal','Fast'],['–','═','≡']),
 qbutton:items(['Left button','Right button'],['L','R']),
 wizspeed:[{value:'2',title:'Normal',symbol:'═'},{value:'3',title:'Fast',symbol:'≡'}],
 touch:[15,13,12,14,27].map((value,i)=>({value:String(value),title:'T'+(i+1),symbol:'T'+(i+1)})),
 button:order(items(['Left','Forward','Right','Back','Repeat','!','Execute','Play'],['←','↑','→','↓','⟳','!','▶','▶']),[1,2,3,5,4,8,6]),
 motor:[{value:'1',title:'Forward',symbol:'↻'},{value:'2',title:'Back',symbol:'↺'}],
 arc:order(items(['R clockwise forward','R clockwise back','R anticlockwise forward','R anticlockwise back','2R clockwise forward','2R clockwise back','2R anticlockwise forward','2R anticlockwise back'],['◜','◝','◞','◟','⤹','⤸','⤴','⤵']),[1,3,5,7,4,2,8,6]),
 ir:['inactive-active','active-inactive','inactive-inactive','active-active'].map(value=>({value,title:value.replaceAll('-',' / '),symbol:value.split('-').map(v=>v==='active'?'●':'○').join(' ')})),
 color:robotColors.map((color,i)=>({value:color,title:['White','Yellow','Red','Magenta','Cyan','Blue','Green','Orange','Dark green','Off'][i],symbol:'',color})),
 emotion:[1,9,13,2,6,4].map((value,i)=>({value:String(value),title:['Happy','Nerdy','Thinking','Angry','Blink','Crying'][i],symbol:['☺','🤓','🤔','☹','◡','😢'][i]})),
 animation:order(items(['Happy','Nerdy','Thinking','Angry','Contempt','Blink','Fear','Surprise','Wink','Wave','Crying']),[1,2,3,4,6,11]),
 pattern:order(items(['Rainbow','Rainbow strip','Cloud colors','Party colors','Forest colors','Lava colors','Ocean colors']),[1,2,5,6,7,3,4]),
 sound:['QuarkyIntro','turningLeft','turningRight','goStraight','UTurnDetected','QuarkyBootUp'].map((value,i)=>({value,title:['Quarky intro','Turning left','Turning right','Go straight','U turn detected','Quarky boot up'][i],symbol:['👋','↶','↷','↑','↩','♫'][i]})),
 tone:[65,73,82,87,98,110].map((value,i)=>({value:String(value),title:'Sound '+(i+1),symbol:'♫ '+(i+1)}))
};
robotMenus.matrixColor=robotMenus.color;
robotMenus.color=order(robotMenus.color,['#0000ff','#ffffff','#ffc800','#ff0000','#ff00ff','#00ffff','#00ff00','#ffa500','#00c735']);
export const robotGroups=[
 ['Quarky','🤖','#5372e5',[
 ['q_forward','↑','Forward',1],['q_back','↓','Back',1],['q_left','↶','Turn left',1],['q_right','↷','Turn right',1],
 ['q_run','⇧','Move forever','1'],['q_speed','≡','Set speed','1'],['q_stop','■','Stop robot'],
 ['q_button','⌘','When button pressed','1'],['q_touch','☝','When pin touched','15'],['q_sound','♫','Play sound','QuarkyIntro']]],
 ['Quarky LED','▦','#f75252',[
 ['q_color','▦','Set LED color','#ffc800'],['q_text','T','Display text','Hello!'],['q_animation','✧','Show animation','1'],['q_emotion','☺','Show emotions','1'],
 ['q_pattern','▥','Display pattern','1'],['q_matrix','▦','Custom pattern',['jbbjbbj','bbbbbbb','jbbbbbj','jjbbbjj','jjjbjjj'].join('')],['q_clear','▧','Clear screen']]],
 ['Wizbot','🤖','#5372e5',[
 ['w_grid','▦','Grid mode'],['w_draw','✎','Draw mode'],['w_when','⌘','When button pressed','1'],
 ['w_forward','↑','Forward',1],['w_back','↓','Back',1],['w_left','↶','Turn left',1],['w_right','↷','Turn right',1],
 ['w_color','☀','Set LED','#0000ff'],['w_off','◌','Off LED'],['w_note','♫','Play note','65'],['w_stop','■','Stop robot']]],
 ['Wizbot Advanced','⚙','#5372e5',[
 ['w_grid','▦','Grid mode'],['w_draw','✎','Draw mode'],['w_run','⇧','Run robot','1'],
 ['w_angleleft','↶','Rotate left',90],['w_angleright','↷','Rotate right',90],['w_button','⌘','Button pressed','1'],['w_speed','≡','Set speed','2'],
 ['w_motorleft','◧','Run left motor','1'],['w_motorright','◨','Run right motor','1'],['w_arc','◜','Draw arc','1'],
 ['w_diagonalforward','↗','Diagonal forward',1],['w_diagonalback','↙','Diagonal back',1]]],
 ['Wizbot Line Following','⌁','#5372e5',[
 ['w_calibrate','⌖','Calibrate IR'],['w_line','⌁','Line following'],['w_ir','◉','IR detection','inactive-active'],['w_servo','↗','Move servo',30]]]
];
export const robotConditions=new Set(['q_button','q_touch','w_button','w_ir','w_line']);
export const robotSpecs={
 q_run:{menu:'direction'},w_run:{menu:'wizdirection'},q_speed:{menu:'speed'},w_speed:{menu:'wizspeed'},q_button:{menu:'qbutton'},q_touch:{menu:'touch'},q_sound:{menu:'sound'},
 q_color:{menu:'color'},w_color:{menu:'color'},q_emotion:{menu:'emotion'},q_animation:{menu:'animation'},q_pattern:{menu:'pattern'},
 w_when:{menu:'button'},w_button:{menu:'button'},w_motorleft:{menu:'motor'},w_motorright:{menu:'motor'},w_arc:{menu:'arc'},w_ir:{menu:'ir'},w_note:{menu:'tone'},
 q_forward:{min:0,max:999},q_back:{min:0,max:999},q_left:{min:0,max:999},q_right:{min:0,max:999},
 w_forward:{min:0,max:999},w_back:{min:0,max:999},w_left:{min:0,max:999},w_right:{min:0,max:999},
 w_angleleft:{min:0,max:360},w_angleright:{min:0,max:360},w_servo:{min:0,max:180},w_diagonalforward:{min:0,max:999},w_diagonalback:{min:0,max:999}
};
const pinBlocks=[['h_write','01','Set pin,value','13,1'],['h_pwm','~','Set PWM pin,value','3,128'],['h_servo','↗','Set servo pin,angle','9,90'],['h_read','?','Read digital pin','2'],['h_analog','~?','Read analog channel','0'],['h_stop','■','Reset outputs']];
robotGroups.push(['Arduino','▣','#087f83',pinBlocks],['ESP32','▣','#087f83',pinBlocks],['micro:bit','▦','#087f83',[
 ['h_text','T','Display text','Hello!'],['h_matrix','▦','Display 25 LEDs','0000001010000001000101110'],['h_button','?','Read button','A'],['h_accel','↔','Read acceleration','x'],['h_temperature','°','Read temperature'],['h_stop','■','Clear display']
]]);
export const isRobot=op=>/^[qwh]_/.test(op);
export function robotValue(op,value){const options=robotMenus[robotSpecs[op]?.menu];return options?.find(o=>o.value===String(value))?.symbol||(op==='q_matrix'?'▦':String(value));}
export function validateRobotValue(op,value){
 const spec=robotSpecs[op];
 if(spec?.menu&&!robotMenus[spec.menu].some(o=>o.value===String(value)))throw Error('Choose a valid '+spec.menu+' option.');
 if(spec?.min!==undefined&&(!Number.isFinite(Number(value))||Number(value)<spec.min||Number(value)>spec.max))throw Error('Enter a value between '+spec.min+' and '+spec.max+'.');
 if(op==='q_matrix'&&!/^[a-j]{35}$/.test(value))throw Error('Choose colors for all 35 LEDs.');
}
