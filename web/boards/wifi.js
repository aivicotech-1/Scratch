import {Firmata} from './firmata.js';
export function bridgeURL(value){let url;try{url=new URL(value);}catch{throw Error('Paste the connection URL printed by the Blocks Orbit Wi-Fi bridge.');}if(url.protocol!=='ws:'||url.hostname!=='127.0.0.1'||url.pathname!=='/firmata'||!url.port||url.username||url.password||url.hash||(url.searchParams.get('token')||'').length<24)throw Error('Use the local ws://127.0.0.1 bridge URL, including its connection token.');return url.href;}
export class FirmataWiFi extends Firmata {
 async connectNetwork(value,timeout=10000){
  const url=bridgeURL(value),token=++this.epoch;this.clear();this.networkError='';let socket;
  try{socket=new (this.platform.WebSocket||globalThis.WebSocket)(url);socket.binaryType='arraybuffer';this.socket=socket;
   await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Wi-Fi bridge did not respond. Start the local bridge and check the allowed website origin.')),timeout);this.rejectConnection=reject;this.connectionTimer=timer;
    const done=()=>{clearTimeout(timer);this.connectionTimer=null;this.rejectConnection=null;};
    socket.onmessage=event=>{if(typeof event.data==='string'){let message;try{message=JSON.parse(event.data);}catch{reject(Error('Invalid Wi-Fi bridge response.'));done();return;}if(message.type==='error'){this.networkError=message.message;reject(Error(message.message));done();return;}if(message.type==='ready'&&message.protocol==='firmata-tcp-v1'){done();resolve();}}else if(event.data instanceof ArrayBuffer){this.feed(new Uint8Array(event.data));}};
    socket.onerror=()=>{reject(Error('Cannot connect to the local Wi-Fi bridge. Check that it is running and permits this website. In Chrome site settings, allow access to apps on this device (local/loopback network), then retry.'));done();};
    socket.onclose=()=>{reject(Error(this.networkError||'Wi-Fi connection closed.'));done();if(this.socket===socket){this.close().finally(()=>this.onLost());}};
   });
   if(token!==this.epoch)throw new DOMException('Connection cancelled.','AbortError');
   this.writer={write:async bytes=>{if(socket.readyState!==1)throw Error('Wi-Fi board disconnected.');if(socket.bufferedAmount>65536)throw Error('Wi-Fi send buffer is full. Stop and reconnect.');socket.send(bytes);},abort:async()=>{},releaseLock(){}};
   await this.verify(token,timeout,'No compatible Firmata response over Wi-Fi. Check the ESP32 firmware and port.');
  }catch(e){await this.close();throw e;}
 }
 async close(){const socket=this.socket;this.socket=null;clearTimeout(this.connectionTimer);this.connectionTimer=null;this.rejectConnection?.(new DOMException('Connection cancelled.','AbortError'));this.rejectConnection=null;let closed=Promise.resolve();if(socket){socket.onmessage=socket.onclose=null;socket.onerror=()=>{};if(socket.readyState!==3&&socket.addEventListener)closed=new Promise(resolve=>{const done=()=>{clearTimeout(timer);socket.removeEventListener('close',done);resolve();};const timer=setTimeout(done,500);socket.addEventListener('close',done,{once:true});});socket.close();}await super.close();await closed;}
}
