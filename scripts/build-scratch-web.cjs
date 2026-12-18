const path = require('node:path');
const root = path.resolve(__dirname, '..');
require('./verify-media-library.cjs').verify(root);
require('./verify-natural-sounds.cjs').verify(root);
require('./verify-ml-licenses.cjs').verify(root);
process.env.NODE_ENV = process.env.NODE_ENV === 'production' ? 'production' : 'development';
process.env.CI = '1';
const webpack = require(path.join(root, 'scratch-editor/node_modules/webpack'));
process.chdir(path.join(root, 'scratch-editor/packages/scratch-gui'));
const config = require(path.join(process.cwd(), 'webpack.config.js'));
config.entry = {gui: path.join(root,'web/render-editor.js'), 'junior-paint':path.join(root,'web/junior-paint.jsx')};
config.resolveLoader = {...config.resolveLoader, modules: ['node_modules', path.join(root, 'scratch-editor/node_modules')]};
config.output.path = path.join(root, 'web/dist');
config.output.clean = true;
if (process.env.NODE_ENV === 'production') config.devtool = false;
config.resolve.modules = [...(config.resolve.modules || ['node_modules']), path.join(root, 'scratch-editor/node_modules')];
config.plugins = config.plugins.filter(plugin =>
    plugin.constructor.name !== 'HtmlWebpackPlugin' || plugin.userOptions.chunks?.includes('gui'));
// Keep the delayed editor bundle tied to this version of the launcher.
config.output.chunkFilename = '[name].[contenthash:12].js';
// Replace only the GUI's block-container import; keep upstream sources untouched.
config.plugins.push(new webpack.NormalModuleReplacementPlugin(
    /^\.\.\/\.\.\/containers\/blocks\.jsx$/, resource => {
        if (resource.context === path.join(root, 'scratch-editor/packages/scratch-gui/src/components/gui')) {
            resource.request = path.join(root, 'web/python-workspace.js');
        }
    }
));
config.plugins.push(new webpack.NormalModuleReplacementPlugin(
    /(?:^|[\\/])make-toolbox-xml(?:\.js)?$/, resource => {
        if (!resource.context.includes(path.join(root, 'web')) && resource.request.includes('make-toolbox-xml')) {
            resource.request = path.join(root, 'web/toolbox-xml.js');
        }
    }
));
// Override media entry points without modifying the pinned upstream checkout.
config.plugins.push(new webpack.NormalModuleReplacementPlugin(/(?:^|[\\/])libraries[\\/]sound-tags(?:\.js)?$/, path.join(root,'web/media-library/sound-tags.js')));
config.plugins.push(new webpack.NormalModuleReplacementPlugin(/(?:^|[\\/])libraries[\\/](sprites|costumes|sounds|backdrops)\.json$/, resource => {
    const name = resource.request.match(/(sprites|costumes|sounds|backdrops)\.json$/)[1];
    resource.request = path.join(root, 'web/media-library', name + '.json');
}));
config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^\.\/default-project$/, resource => {
    if (resource.context.includes('scratch-gui')) resource.request = path.join(root, 'web/media-library/default-project.js');
}));
config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^\.\/manifest$/, resource => {
    if (resource.context.endsWith('scratch3_music')) resource.request = path.join(root, 'web/media-library/music-manifest.cjs');
}));
config.module.rules.push({test:/scratch3_music[\\/]index\.js$/,enforce:'pre',use:[{loader:path.join(root,'scripts/music-availability-loader.cjs')}]});
const fs = require('node:fs');
const CopyPlugin = require(path.join(root, 'scratch-editor/node_modules/copy-webpack-plugin'));
config.plugins.push(new CopyPlugin({patterns:[{from:path.join(root,'web/boards'),to:'boards'}]}));
config.plugins.push(new CopyPlugin({
    patterns: ['workspace-nav.css', 'workspace-nav.js'].map(file => ({from: path.join(root, 'web', file), to: file})).concat([{from: path.join(root, 'web/media-library'), to: 'media-library'}, {from:path.join(root,'web/ml-licenses'),to:'ml-licenses'}, {from:path.join(root,'web/credits.html'),to:'credits.html'}, {from:path.join(root,'web/credits-link.js'),to:'credits-link.js'}, {from:path.join(root,'web/audio-library-status.js'),to:'audio-library-status.js'}, {from:path.join(root,'web/sound-library.js'),to:'sound-library.js'}, {from:path.join(root,'web/sound-library.css'),to:'sound-library.css'}, {from: path.join(root, 'web/junior'), to: 'junior',globOptions:{ignore:['**/instruments/**']}}, {from: path.join(root, 'web/py-editor'), to: 'py-editor'}, {from: path.join(root,'web/creative'), to:'creative',globOptions:{ignore:['**/tests/**']}}])
}));
config.plugins.push(new CopyPlugin({patterns:[{
    from: path.join(root,'scripts/board-upload-helper.mjs'),
    to: 'blocks-orbit-usb-helper.zip',
    transform: require('./package-upload-helper.cjs')
}]}));
const HtmlWebpackPlugin = require(path.join(root, 'scratch-editor/node_modules/html-webpack-plugin'));
config.plugins.push(new HtmlWebpackPlugin({
    filename:'junior-paint.html',chunks:['junior-paint'],
    templateContent:'<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Blocks Orbit Paint</title></head><body><div id="paint-root"></div></body></html>'
}));
config.module.rules.push({
    test: /[\\/](?:vm-manager-hoc\.jsx|shared-audio-context\.js|components[\\/]gui[\\/]gui\.jsx)$/,
    include: path.join(root, 'scratch-editor/packages/scratch-gui/src'),
    enforce: 'pre',
    use: [{loader: path.join(root, 'scripts/orbit-audio-loader.cjs')}]
});
config.module.rules.push({
    test: /(?:menu-bar|stage-header|titled-hoc)\.jsx$/,
    include: path.join(root, 'scratch-editor/packages/scratch-gui/src'),
    enforce: 'pre',
    use: [{loader: path.join(root, 'scripts/orbit-branding-loader.cjs')}]
});
config.plugins.push(new webpack.NormalModuleReplacementPlugin(
    /(?:scratch-logo(?:-android)?|nineties_logo|cat_logo|prehistoric-logo|oldtimey-logo)\.svg$/,
    resource => {
        if ((resource.context.includes('menu-bar') || resource.context.includes('stage-header'))) resource.request = path.join(root, 'web/blocks-orbit-logo.svg');
    }
));
config.plugins.push({
    apply(compiler) {
        compiler.hooks.compilation.tap('BlocksOrbitBranding', compilation => {
            HtmlWebpackPlugin.getHooks(compilation).beforeEmit.tap('BlocksOrbitBranding', data => {
                const favicon = 'data:image/svg+xml,' + encodeURIComponent(fs.readFileSync(path.join(root, 'web/orbit-icon.svg'), 'utf8'));
                data.html = data.html.replace(/<title>.*?<\/title>/, '<title>Blocks Orbit</title>')
                    .replace('href="static/favicon.ico"', 'href="' + favicon + '"');
                data.html = data.html.replace('</head>', '<link rel="stylesheet" href="/workspace-nav.css"><script src="/workspace-nav.js" defer></script></head>');
                data.html = data.html.replace('</body>', '<script src="/credits-link.js"></script><script src="/audio-library-status.js"></script></body>');
                return data;
            });
        });
    }
});

// Preserve copied standalone workspaces and audited vendor runtimes byte for byte.
// Production Terser must optimize bundled entries, not rewrite these copied files
// (which would invalidate the vendor integrity manifest and alter license notices).
for (const plugin of config.plugins) {
    if (plugin instanceof CopyPlugin) {
        plugin.patterns = plugin.patterns.map(pattern => ({
            ...(typeof pattern === 'string' ? {from: pattern} : pattern),
            info: {...(typeof pattern === 'object' ? pattern.info : {}), minimized: true}
        }));
    }
}

webpack(config, (error, stats) => {
    if (error) { console.error(error); process.exitCode = 1; return; }
    console.log(stats.toString({all: false, errors: true, warnings: true, timings: true}));
    if (stats.hasErrors()) process.exitCode = 1;
});
