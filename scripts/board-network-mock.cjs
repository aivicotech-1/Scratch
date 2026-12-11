const net=require('node:net');
module.exports=async function networkMock(){const writes=[],sockets=new Set();const server=net.createServer(socket=>{
 sockets.add(socket);socket.on('close',()=>sockets.delete(socket));let pending=[];
 const send=data=>socket.write(Buffer.from(data));
 const caps=Array.from({length:40},()=>[0,1,1,1,2,10,3,8,6,1,12,1,127]).flat(),map=Array.from({length:40},(_,i)=>i>=14&&i<20?i-14:127);
 function frame(b){writes.push(b);if(b[0]===249)send([249,2,8]);else if(b[0]===240){if(b[1]===107)send([240,108,...caps,247]);if(b[1]===105)send([240,106,...map,247]);if(b[1]===118&&b[3]===8){const reg=b.length===9?b.slice(4,6):[0,0],count=b[b.length-3];send([240,119,b[2],0,...reg,...Array.from({length:count},(_,i)=>[i===0?127:0,1]).flat(),247]);}if(b[1]===104&&b[2]===2)send([240,104,5,0,b[4],b[6],...b.slice(7,-1),247]);}else if((b[0]&240)===192)send([224|(b[0]&15),5,4]);else if((b[0]&240)===208)send([144|(b[0]&15),5,4]);}
 socket.on('data',data=>{for(const byte of data){if(!pending.length){if(byte===249||byte===255){frame([byte]);continue;}pending=[byte];}else pending.push(byte);if(pending[0]===240){if(byte===247){frame(pending);pending=[];}}else if(pending.length===((pending[0]&240)===192||(pending[0]&240)===208?2:3)){frame(pending);pending=[];}}});
 });await new Promise(r=>server.listen(0,'127.0.0.1',r));return {port:server.address().port,writes,sockets,async close(){for(const socket of sockets)socket.destroy();await new Promise(r=>server.close(r));}};
};
