// Historical command name retained for the deployment pipeline. No remote Scratch media is downloaded.
const path=require('node:path');
const manifest=require('./verify-media-library.cjs').verify(path.resolve(__dirname,'..'));
console.log('Reviewed local media ready: '+manifest.assets.length+' assets.');
