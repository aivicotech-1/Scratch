// Native 16 MHz ATmega328P / ATmega2560 program generator. No external tools or runtime.
// The normal sketch generator validates the same typed steps before emission.
import {generate} from './upload-program.mjs';

export const directModels = ['uno','nano','nanoOld','mega'];
// [timer control A, compare high-bit shift, output compare register]
const pwm={
 3:[0xb0,4,0xb4],5:[0x44,4,0x48],6:[0x44,6,0x47],
 9:[0x80,6,0x88],10:[0x80,4,0x8a],11:[0xb0,6,0xb3]
};

// Mega pins in Arduino header order. Extended GPIO banks H–L need LDS/STS.
const megaPins=('E0 E1 E4 E5 G5 E3 H3 H4 H5 H6 B4 B5 B6 B7 J1 J0 H1 H0 D3 D2 D1 D0 '+
 'A0 A1 A2 A3 A4 A5 A6 A7 C7 C6 C5 C4 C3 C2 C1 C0 D7 G2 G1 G0 '+
 'L7 L6 L5 L4 L3 L2 L1 L0 B3 B2 B1 B0 F0 F1 F2 F3 F4 F5 F6 F7 K0 K1 K2 K3 K4 K5 K6 K7').split(' ');
const megaDDR={A:1,B:4,C:7,D:10,E:13,F:16,G:19,H:0x101,J:0x104,K:0x107,L:0x10a};
const megaPWM={
 2:[0x90,4,0x9a],3:[0x90,2,0x9c],4:pwm[5],5:[0x90,6,0x98],
 6:[0xa0,6,0xa8],7:[0xa0,4,0xaa],8:[0xa0,2,0xac],9:pwm[3],10:pwm[11],
 11:pwm[9],12:pwm[10],13:pwm[6],
 44:[0x120,2,0x12c],45:[0x120,4,0x12a],46:[0x120,6,0x128]
};

export function compileAVR(steps,model){
 if(!directModels.includes(model))throw Error('Choose an Uno R3, classic Nano or Mega 2560.');
 const mega=model==='mega';
 generate('arduino',steps,model);
 const words=[];
 const emit=(...ops)=>words.push(...ops);
 // Immediate instructions use r16..r31 and split the constant between nibbles.
 const imm=(op,r,k)=>emit(op|((r-16)<<4)|((k&240)<<4)|(k&15));
 const ldi=(r,k)=>imm(0xe000,r,k);
 const store=(address,k)=>{ldi(16,k);emit(0x9300,address);};
 const store16=(address,k)=>{store(address+1,k>>8);store(address,k);};
 const modify=(address,clear,set)=>{
  emit(0x9100,address); // LDS r16
  imm(0x7000,16,~clear);
  imm(0x6000,16,set);
  emit(0x9300,address);
 };
 const bit=(port,n,high)=>{
  if(port<32)emit((high?0x9a00:0x9800)|(port<<3)|n);
  else modify(port,1<<n,high?1<<n:0);
 };
 const timers=new Map();
 function output(op,pin,value){
  const ddr=mega?megaDDR[megaPins[pin][0]]:pin<8?10:pin<14?4:7;
  const n=mega?Number(megaPins[pin][1]):pin<8?pin:pin<14?pin-8:pin-14;
  const [control,shift,compare]=(mega?megaPWM:pwm)[pin]||[];
  const wide=control!==undefined&&control!==0x44&&control!==0xb0;
  if(op==='servoWrite'&&!wide)
   throw Error(mega?'For a Mega servo use pin 2, 3, 5–8, 11, 12 or 44–46.':'For a direct servo upload, use pin 9 or 10.');
  bit(ddr,n,true);
  if(op==='digitalWrite'||(op==='pwmWrite'&&(value===0||value===255))){
   if(control)modify(control,3<<shift,0);
   bit(ddr+1,n,value!==0);
   return;
  }
  if(wide){
   if(timers.has(control)&&timers.get(control)!==op)throw Error('These pins share a timer. Use another pin for PWM when using a servo.');
   timers.set(control,op);
  }
  if(op==='servoWrite'){
   // 16-bit timer fast PWM, ICR1 top, divide by 8. One tick is half a microsecond.
   store16(control+6,39999);
   store16(compare,Math.round(1088+value*3712/180));
   modify(control,(3<<shift)|3,(2<<shift)|2);
   store(control+1,0x1a);
  }else{
   if(wide)store16(compare,value);else store(compare,value);
   // Arduino defaults: timer 0 fast PWM, timers 1 and 2 phase correct.
   modify(control,(3<<shift)|3,(2<<shift)|(control===0x44?3:1));
   store(control+1,control===0xb0?4:3);
  }
 }
 function delay(ms){
  // Four-byte decrement with carry and BRNE takes 6 cycles per iteration.
  // Split long waits to keep each count within 32 bits.
  while(ms>0){
   const part=Math.min(ms,1500000);
   const count=Math.round(part*16000/6);
   for(let i=0;i<4;i++)ldi(16+i,count>>>(8*i));
   imm(0x5000,16,1);
   for(let i=1;i<4;i++)imm(0x4000,16+i,0);
   emit(0xf7d9); // BRNE -5
   ms-=part;
  }
 }
 function block(rows){
  for(const [op,a,b] of rows){
   if(op==='wait')delay(Number(a));
   else if(op==='forever'){
    const start=words.length;block(b);delay(1);emit(0x940c,start);
   }else if(op==='repeat'){
    ldi(24,Number(a));ldi(25,Number(a)>>8);
    const start=words.length;
    emit(0x938f,0x939f); // preserve parent count on stack
    block(b);
    emit(0x919f,0x918f,0x9701,0xf011,0x940c,start); // pop, SBIW, BREQ +2, JMP
   }else if(['digitalWrite','pwmWrite','servoWrite'].includes(op)){
    if(a==='LED'&&op!=='digitalWrite')throw Error('Use the built-in LED for digital writes only.');
    output(op,a==='LED'?13:Number(a),Number(b));
   }else throw Error('This block cannot run on the Arduino.');
  }
 }
 emit(0x94f8); // CLI, interrupts stay off
 store16(0x5d,mega?0x21ff:0x08ff); // stack at RAMEND
 store(0xc1,0); // release USART pins after the bootloader
 block(steps);
 emit(0xcfff); // hold final outputs
 const page=mega?256:128;
 const size=Math.ceil(words.length*2/page)*page;
 if(size>(mega?253952:30720))throw Error('This program is too big for the board. Try using repeat blocks.');
 const image=new Uint8Array(size).fill(255);
 words.forEach((word,i)=>{image[2*i]=word;image[2*i+1]=word>>8;});
 return image;
}
