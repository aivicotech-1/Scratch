/* Shared project-file validation for the editor and Python worker. */
(() => {
  'use strict';
  const maxFile = 8 * 1024 * 1024, maxTotal = 16 * 1024 * 1024;
  function path(name) {
    return typeof name === 'string' && name.length <= 240 && name.split('/').every(part =>
      /^[A-Za-z0-9_][A-Za-z0-9_ .-]*$/.test(part) && !part.endsWith('.') && !part.endsWith(' ') &&
      !['__proto__','constructor','prototype'].includes(part));
  }
  function normalize(value = {}, files = {}) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid project assets.');
    const result = Object.create(null), names = Object.keys(value);
    if (names.length > 100) throw Error('Use at most 100 project assets.');
    let total = 0;
    for (const name of names) {
      const item = value[name];
      if (!path(name) || name.endsWith('.py') || Object.hasOwn(files, name)) throw Error('Invalid or conflicting asset path: ' + name);
      if (!item || typeof item.data !== 'string' || item.data.length > Math.ceil(maxFile / 3) * 4 ||
          item.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(item.data)) throw Error('Invalid or oversized asset: ' + name);
      const size = item.data.length / 4 * 3 - (item.data.endsWith('==') ? 2 : item.data.endsWith('=') ? 1 : 0);
      total += size;
      if (size > maxFile || total > maxTotal) throw Error('Assets exceed the 8 MB per-file or 16 MB project limit.');
      result[name] = {data:item.data, type:typeof item.type === 'string' ? item.type.slice(0,100) : 'application/octet-stream'};
    }
    const all = [...Object.keys(files), ...names];
    for (const name of all) if (all.some(other => other !== name && other.startsWith(name + '/'))) throw Error('A file conflicts with a folder: ' + name);
    return result;
  }
  function encode(bytes) {
    let result = '';
    for (let i = 0; i < bytes.length; i += 16384) result += String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(result);
  }
  const decode = data => Uint8Array.from(atob(data), c => c.charCodeAt(0));
  globalThis.OrbitProjectAssets = {path, normalize, encode, decode, maxFile, maxTotal};
  if(typeof module==='object'&&module.exports)module.exports=globalThis.OrbitProjectAssets;
})();
