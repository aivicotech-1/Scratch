// Local-only WebSocket -> fixed Firmata TCP target. No firmware installation.
const http=require('node:http'),net=require('node:net'),crypto=require('node:crypto'),path=require('node:path');
const WebSocket=require(require.resolve('ws',{paths:[path.join(__dirname,'../scratch-editor')]}));
const WebSocketServer=WebSocket.WebSocketServer||WebSocket.Server;
function privateIPv4(host){if(net.isIP(host)!==4)return false;const [a,b]=host.split('.').map(Number);return a===10||a===172&&b>=16&&b<=31||a===192&&b===168;}
function port(value){const n=Number(value);if(!Number.isInteger(n)||n<1||n>65535)throw Error('Port must be between 1 and 65535.');return n;}
function createBridge({host,targetPort=27016,origins=['http://localhost:8601'],token=crypto.randomBytes(24).toString('base64url'),allowLoopbackForTest=false,connectTimeout=5000}={}){
 if(!privateIPv4(host)&&!(allowLoopbackForTest&&host==='127.0.0.1'))throw Error('Use the ESP32’s private IPv4 address (10.x, 172.16–31.x, or 192.168.x).');targetPort=port(targetPort);
 const allowed=new Set(origins.map(origin=>{const u=new URL(origin);if(!['http:','https:'].includes(u.protocol)||u.origin!==origin)throw Error('Origin must be an exact http(s) origin, without a path.');return origin;}));
 if(token.length<24)throw Error('Bridge token is too short.');
 const server=http.createServer((req,res)=>{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Blocks Orbit board bridge. Connect from the Board panel.');});
 const wss=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});let active=null;
 server.on('upgrade',(req,socket,head)=>{
  let valid=false;try{const url=new URL(req.url,'http://127.0.0.1');const supplied=Buffer.from(url.searchParams.get('token')||''),expected=Buffer.from(token);valid=url.pathname==='/firmata'&&supplied.length===expected.length&&crypto.timingSafeEqual(supplied,expected)&&allowed.has(req.headers.origin)&&/^127\.0\.0\.1(?::\d+)?$/.test(req.headers.host||'');}catch{}
  if(!valid||active){socket.end(`HTTP/1.1 ${active&&valid?'409 Conflict':'403 Forbidden'}\r\nConnection: close\r\n\r\n`);return;}
  wss.handleUpgrade(req,socket,head,ws=>{active=ws;wss.emit('connection',ws);});
 });
 wss.on('connection',ws=>{
  let ready=false,closed=false,alive=true;
  const tcp=net.createConnection({host,port:targetPort});tcp.setNoDelay(true);
  const connectionTimer=setTimeout(()=>fail('ESP32 TCP connection timed out.'),connectTimeout);
  const heartbeat=setInterval(()=>{if(!alive){ws.terminate();return;}alive=false;ws.ping();},15000);heartbeat.unref();
  function cleanup(){if(closed)return;closed=true;clearTimeout(connectionTimer);clearInterval(heartbeat);if(active===ws)active=null;if(ready&&!tcp.destroyed){tcp.end(Buffer.from([255]));const timer=setTimeout(()=>tcp.destroy(),500);timer.unref();}else tcp.destroy();}
  function fail(message){if(ws.readyState===WebSocket.OPEN){ws.send(JSON.stringify({type:'error',message}));ws.close(1011,'Board connection lost');}cleanup();}
  ws.on('pong',()=>alive=true);ws.on('error',cleanup);ws.on('close',cleanup);
  tcp.on('connect',()=>{if(closed){tcp.destroy();return;}clearTimeout(connectionTimer);ready=true;ws.send(JSON.stringify({type:'ready',protocol:'firmata-tcp-v1'}));});
  tcp.on('error',()=>fail('Cannot reach the ESP32. Check its IP, port, Wi-Fi and Firmata firmware.'));
  tcp.on('close',()=>{if(!closed)fail('ESP32 disconnected. Reconnect to continue.');});
  tcp.on('data',bytes=>{if(ws.readyState!==WebSocket.OPEN)return;if(ws.bufferedAmount>65536){fail('Board receive buffer overflow.');return;}ws.send(bytes,{binary:true});});
  ws.on('message',(bytes,flags)=>{const isBinary=typeof flags==='boolean'?flags:flags?.binary??Buffer.isBuffer(bytes);if(!ready||!isBinary||!bytes.length||bytes.length>4096||tcp.writableLength>65536){fail('Invalid or excessive board traffic.');return;}tcp.write(bytes);});
 });
 return {server,token,async listen(listenPort=8766){await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(listenPort,'127.0.0.1',resolve);});return `ws://127.0.0.1:${server.address().port}/firmata?token=${token}`;},async close(){for(const ws of wss.clients)ws.terminate();await new Promise(resolve=>wss.close(resolve));await new Promise(resolve=>server.close(resolve));}};
}
module.exports={createBridge,privateIPv4};
if(require.main===module){
 const args=process.argv.slice(2),options={origins:[]};
 try{for(let i=0;i<args.length;i++){const key=args[i],value=args[++i];if(!value)throw Error('Missing option value.');if(key==='--host')options.host=value;else if(key==='--port')options.targetPort=port(value);else if(key==='--listen-port')options.listenPort=port(value);else if(key==='--origin')options.origins.push(value);else throw Error('Unknown option: '+key);}if(!options.origins.length)options.origins=['http://localhost:8601','http://127.0.0.1:8601'];const bridge=createBridge(options);bridge.listen(options.listenPort||8766).then(url=>{console.log(`Blocks Orbit Wi-Fi bridge → ${options.host}:${options.targetPort||27016}\nPaste this local connection URL into Board → ESP32 → Wi-Fi bridge:\n${url}\nKeep this terminal open. No firmware is uploaded.`);}).catch(e=>{console.error(e.message);process.exitCode=1;});for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>bridge.close().then(()=>process.exit(0)));}catch(e){console.error(e.message+'\nUsage: node scripts/board-wifi-bridge.cjs --host 192.168.1.50 [--port 27016] [--origin https://your-site.example]');process.exitCode=1;}
}
