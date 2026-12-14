// Publish only the helper, generator and setup guide. No system tools,
// cached boards, credentials, user sketches or node_modules go in the ZIP.
const path=require('node:path');
const fs=require('node:fs');
const root=path.resolve(__dirname,'..');
const JSZip=require(path.join(root,'scratch-editor/node_modules/jszip'));
module.exports=async function pack(helper){
 const archive=new JSZip();
 archive.file('scripts/board-upload-helper.mjs',helper);
 archive.file('web/boards/upload-program.mjs',fs.readFileSync(path.join(root,'web/boards/upload-program.mjs')));
 archive.file('README.md',fs.readFileSync(path.join(root,'docs/UPLOAD.md')));
 archive.file('package.json',JSON.stringify({name:'blocks-orbit-usb-helper',private:true,
  scripts:{'boards:upload':'node scripts/board-upload-helper.mjs'}},null,2));
 return archive.generateAsync({type:'nodebuffer',compression:'DEFLATE'});
};
