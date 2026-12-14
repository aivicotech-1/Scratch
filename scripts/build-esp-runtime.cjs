// Developer-only build using the Arduino ESP32 2.0.17 package's ESP-IDF SDK.
// Does not use Arduino core code or require any tools on the student's computer.
const fs=require('node:fs'),path=require('node:path'),{execFileSync:run}=require('node:child_process');
const live=process.argv.includes('--live');
const root=path.resolve(__dirname,'..');
const cache=path.join(root,'.cache/esp-dev');
const platform=path.join(cache,'core/esp32-2.0.17');
const out=path.join(root,'web/boards/esp');
fs.mkdirSync(out,{recursive:true});
const text=fs.readFileSync(path.join(platform,'platform.txt'),'utf8').split(/\r?\n/);
const espTool=path.join(cache,'esptool_py/esptool/esptool.exe');
const options={cwd:cache,stdio:'inherit',windowsHide:true};
for(const chip of ['esp32','esp32c3','esp32s3']){
 const sdk=path.join(platform,'tools/sdk',chip).replaceAll('\\','/');
 const name=chip==='esp32c3'?'riscv32-esp-elf':'xtensa-'+chip+'-elf';
 const prefix=path.join(cache,name+'-gcc',name,'bin',name+'-');
 const prop=key=>text.find(s=>s.startsWith('compiler.'+key+'.'+chip+'=')).split(/=(.*)/s)[1].replaceAll('{compiler.sdk.path}',sdk);
 const flags=prop('c.elf.flags').replace(/-u _Z[45](?:loop|setup)v/g,'');
 fs.writeFileSync(path.join(cache,'compile.args'),prop('cpreprocessor.flags')+' '+prop('c.flags')+' -Os -I"'+sdk+'/dio_qspi/include"');
 const src=path.join(root,live?'scripts/esp-live.c':'scripts/esp-orbit.c');
 run(prefix+'gcc.exe',['@compile.args',src,'-o','orbit.o'],options);
 fs.writeFileSync(path.join(cache,'link.args'),['lib','ld','dio_qspi'].map(d=>'-L"'+sdk+'/'+d+'"').join(' ')+' '+flags+
  ' -Wl,--start-group orbit.o '+prop('c.elf.libs')+' -Wl,--end-group -Wl,-EL -Wl,--Map='+chip+'.map');
 run(prefix+'g++.exe',['@link.args','-o',chip+'.elf'],options);
 const freq=chip==='esp32s3'?'80m':'40m';
 const args=['--chip',chip,'elf2image','--flash_mode','dio','--flash_freq',freq,'--flash_size','4MB'];
 run(espTool,[...args,'--elf-sha256-offset','0xb0','-o',path.join(out,chip+(live?'-live':'')+'.bin'),chip+'.elf'],options);
 if(live)continue;
 run(espTool,[...args,'-o',path.join(out,chip+'-boot.bin'),sdk+'/bin/bootloader_dio_'+freq+'.elf'],options);
}
if(!live){
fs.writeFileSync(path.join(cache,'orbit.csv'),'nvs,data,nvs,0x9000,0x6000,\nfactory,app,factory,0x10000,0x80000,\norbit,data,0x40,0x90000,0x1000,\n');
run(path.join(platform,'tools/gen_esp32part.exe'),['-q','orbit.csv',path.join(out,'partitions.bin')],options);
}
const hashes={};
for(const file of fs.readdirSync(out).filter(n=>n.endsWith('.bin'))){
 const data=fs.readFileSync(path.join(out,file));
 hashes[file]=require('node:crypto').createHash('sha256').update(data).digest('hex');
 console.log(file,data.length);
}
fs.writeFileSync(path.join(out,'images.mjs'),'export const images='+JSON.stringify(hashes,null,2)+';\n');
