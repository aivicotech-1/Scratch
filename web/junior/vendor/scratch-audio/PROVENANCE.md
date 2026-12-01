# Scratch audio decoder

`ADPCMSoundDecoder.js` and `ArrayBufferStream.js` come from the installed
`scratch-audio` 2.0.272 package (`src/`) in the pinned Scratch checkout.
Upstream: https://github.com/scratchfoundation/scratch-audio

License: AGPL-3.0-only; the package's original LICENSE is included.
Local changes replace CommonJS imports/exports with browser ES modules and
replace the logging dependency with `console`. The decoding algorithm is unchanged.

Junior uses this decoder for legacy mono IMA ADPCM WAV assets that native browser
audio decoders cannot read. Other formats use the browser's native decoder.
