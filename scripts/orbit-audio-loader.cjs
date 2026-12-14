// The VM can run without an audio engine. Keep the editor usable in WebViews
// that do not expose Web Audio and leave the upstream Scratch checkout intact.
const path = require('node:path');
const supported = '(window.AudioContext || window.webkitAudioContext)';

module.exports = function (source) {
    const file = path.basename(this.resourcePath);
    let result;
    if (file === 'shared-audio-context.js') {
        result = source.replace('if (!bowser.msie)', 'if (!bowser.msie && ' + supported + ')');
    } else if (file === 'vm-manager-hoc.jsx') {
        result = source.replace(
            /this\.audioEngine = new AudioEngine\(\);\s*this\.props\.vm\.attachAudioEngine\(this\.audioEngine\);/,
            'if ' + supported + ' { $& }'
        );
    } else if (file === 'gui.jsx') {
        result = source.replace(
            /\{soundsTabVisible \?\s*<SoundTab\b/,
            '{soundsTabVisible ? !' + supported +
            ' ? <p role="status">Sound editing needs a browser with Web Audio support.</p> : <SoundTab'
        );
    }
    if (!result || result === source) throw Error('Check Scratch audio integration in ' + file);
    return result;
};
