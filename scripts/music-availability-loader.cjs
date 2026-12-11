module.exports = function(source) {
 const marker="default: 'Music',";
 if(!source.includes(marker))throw Error('Music extension label changed');
 return source.replace(marker,"default: 'Music (samples unavailable)',");
};
