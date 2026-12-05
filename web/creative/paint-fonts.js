/* Bundled Scratch render fonts; upstream notices are retained in vendor/fonts. */
(() => {
    const files = {'Sans Serif':'NotoSans-Medium.ttf', Serif:'SourceSerifPro-Regular.otf',
        Handwriting:'handlee-regular.ttf', Marker:'Knewave.ttf', Curly:'Griffy-Regular.ttf', Pixel:'Grand9K-Pixel.ttf'};
    window.OrbitPaintFonts = {names:Object.keys(files), ready:Promise.all(Object.entries(files).map(async ([name,file]) => {
        const font = new FontFace(name, `url("${new URL('vendor/fonts/'+file,document.currentScript?.src || location.href).href}")`);
        document.fonts.add(await font.load());
    }))};
})();
