import styles from '../scratch-editor/packages/scratch-gui/src/playground/index.css';
import '!style-loader!css-loader!./orbit.css';
import React, {useEffect, useState} from 'react';
import ReactDOMClient from 'react-dom/client';
import WelcomeScreen from './welcome-screen.js';
import JuniorMode from './junior-shell.js';
import PythonEditor from './python-shell.js';
import CreativeWorkspace from './creative-shell.js';
// Fetch the VM, Blockly and Scratch GUI only on the first visit to Blocks.
// Keep the mounted editor when navigating Home so unsaved scripts survive.
function BlocksLoader({onOpenHome, onOpenJunior}) {
    const [Editor, setEditor] = useState(null);
    const [failed, setFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        import(/* webpackChunkName: "orbit-blocks" */ './blocks-workspace.js').then(
            module => { if (active) setEditor(() => module.default); },
            () => { if (active) setFailed(true); }
        );
        return () => { active = false; };
    }, [attempt]);
    if (Editor) return React.createElement(Editor, {onOpenHome, onOpenJunior});
    return React.createElement('main', {className: 'orbit-blocks-loading'},
        React.createElement('p', {role: 'status'}, failed ?
            'Blocks could not load. Check your connection and try again.' : 'Opening Blocks…'),
        failed && React.createElement('button', {type: 'button', onClick: () => {
            setFailed(false);
            setAttempt(n => n + 1);
        }}, 'Try again'),
        React.createElement('button', {type: 'button', onClick: onOpenHome}, 'Home')
    );
}

const Application = () => {
    const getInitialWorkspace = () => {
        const hash = (window.location.hash || '').toLowerCase();
        const search = new URLSearchParams(window.location.search);
        const mode = search.get('mode') || '';
        for (const creative of ['paint','xr','ml']) if (mode === creative || hash === '#' + creative) return creative;
        if (mode === 'python' || mode === 'py-editor' || hash === '#python' || hash === '#py-editor') return 'python';
        if (mode === 'notebook' || hash === '#notebook') return 'notebook';
        if (mode === 'junior' || hash === '#junior') return 'junior';
        if (mode === 'blocks' || hash === '#blocks') return 'blocks';
        if (mode === 'welcome' || hash === '#welcome') return 'welcome';
        return 'welcome';
    };

    const [workspace, setWorkspace] = useState(getInitialWorkspace);
    const [blocksOpened, setBlocksOpened] = useState(workspace === 'blocks');
    useEffect(() => { if (workspace === 'blocks') setBlocksOpened(true); }, [workspace]);

    useEffect(() => {
        const onHashChange = () => {
            const hash = (window.location.hash || '').toLowerCase();
            if (['#paint','#xr','#ml'].includes(hash)) {setWorkspace(hash.slice(1));return;}
            if (hash === '#python' || hash === '#py-editor') setWorkspace('python');
            else if (hash === '#notebook') setWorkspace('notebook');
            else if (hash === '#junior') setWorkspace('junior');
            else if (hash === '#blocks') setWorkspace('blocks');
            else if (hash === '#welcome') setWorkspace('welcome');
        };
        window.addEventListener('hashchange', onHashChange);
        return () => window.removeEventListener('hashchange', onHashChange);
    }, []);

    const openWorkspace = workspaceName => {
        window.location.hash = '#' + workspaceName;
        setWorkspace(workspaceName);
    };

    const renderWorkspace = () => {
    if (['paint','xr','ml'].includes(workspace)) return React.createElement(CreativeWorkspace, {workspace,onNavigate:openWorkspace});
    if (workspace === 'notebook') return React.createElement(PythonEditor, {notebook: true, onOpenHome: () => openWorkspace('welcome')});
    if (workspace === 'python') return React.createElement(PythonEditor, {onOpenHome: () => openWorkspace('welcome')});

    if (workspace === 'junior') {
        return React.createElement(JuniorMode, {
            onOpenHome: () => openWorkspace('welcome'),
            onOpenBlocks: () => openWorkspace('blocks')
        });
    }

    if (workspace === 'blocks') {
        return null;
    }

    return React.createElement(WelcomeScreen, {
        onOpenPaint: () => openWorkspace('paint'),
        onOpenXR: () => openWorkspace('xr'),
        onOpenML: () => openWorkspace('ml'),
        onOpenPython: () => openWorkspace('python'),
        onOpenNotebook: () => openWorkspace('notebook'),
        onOpenBlocks: () => openWorkspace('blocks'),
        onOpenJunior: () => openWorkspace('junior')
    });
    };
    return React.createElement(React.Fragment, null,
        blocksOpened && React.createElement('section', {style:{display:workspace === 'blocks'?'contents':'none'},'aria-hidden':workspace !== 'blocks'},
            React.createElement(BlocksLoader, {
                onOpenHome:()=>openWorkspace('welcome'),onOpenJunior:()=>openWorkspace('junior')})),
        renderWorkspace());
};

function renderEditor(target) {
    document.body.classList.add('blocks-orbit');
    document.title = 'Blocks Orbit';
    target.id = 'app';
    ReactDOMClient.createRoot(target).render(React.createElement(Application));
}

const target = document.createElement('div');
target.className = styles.app;
document.body.appendChild(target);
renderEditor(target);
