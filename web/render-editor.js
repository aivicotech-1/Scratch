import '!style-loader!css-loader!./orbit.css';
import React, {useEffect, useState} from 'react';
import ReactDOM from 'react-dom';
import ReactDOMClient from 'react-dom/client';
import WelcomeScreen from './welcome-screen.js';
import JuniorMode from './junior-shell.js';
import PythonEditor from './python-shell.js';
import CreativeWorkspace from './creative-shell.js';
import {installBoardButtons} from './boards/panel.js';
import AppStateHOC from '../scratch-editor/packages/scratch-gui/src/lib/app-state-hoc.jsx';
import GUI from '../scratch-editor/packages/scratch-gui/src/containers/gui.jsx';
import {LegacyStorage} from '../scratch-editor/packages/scratch-gui/src/lib/legacy-storage';

const createConfig = () => {
    const storage = new LegacyStorage();
    storage.getLibraryAssetUrl = (id, format) =>
        window.location.origin + '/internalapi/asset/' + id + '.' + format + '/get/';
    return {storage};
};

// Hashes identify Blocks Orbit workspaces, not remote Scratch project IDs.
const Editor = AppStateHOC(GUI, false, createConfig);

const editorProps = {
    projectId: '0',
    canEditTitle: true,
    canCreateNew: false,
    canSave: false,
    canShare: false,
    canUseCloud: false,
    enableCommunity: false,
    backpackVisible: false,
    showComingSoon: false,
    username: '',
    assetHost: window.location.origin,
    projectHost: window.location.origin + '/projects'
};

const BlocksWorkspaceWrapper = ({EditorComponent, props, onOpenHome, onOpenJunior}) => {
    const [menuTarget, setMenuTarget] = useState(null);
    useEffect(() => menuTarget ? installBoardButtons(menuTarget) : undefined, [menuTarget]);

    useEffect(() => {
        const observer = new MutationObserver(() => {
            const menu = document.querySelector('[class*="menu-bar_main-menu_"]') ||
                document.querySelector('[class*="menu-bar_menu-bar_"]');
            if (menu && menu !== menuTarget) {
                setMenuTarget(menu);
            }
        });
        observer.observe(document.body, {childList: true, subtree: true});
        return () => observer.disconnect();
    }, [menuTarget]);

    const nav = menuTarget ? ReactDOM.createPortal(
        React.createElement('div', {
            className: 'orbit-workspace-nav',
            style: {display: 'inline-flex', alignItems: 'center', gap: '8px', marginLeft: '12px'}
        },
        React.createElement('button', {
            type: 'button',
            onClick: onOpenHome,
            title: 'Go to Welcome Screen',
            style: {
                background: 'rgba(255, 255, 255, 0.16)',
                color: '#ffffff',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                borderRadius: '16px',
                padding: '4px 12px',
                fontSize: '12px',
                fontWeight: '650',
                cursor: 'pointer',
                fontFamily: 'inherit'
            }
        }, '⌂ Home'),
        React.createElement('button', {
            type: 'button',
            onClick: onOpenJunior,
            title: 'Open Blocks Orbit Junior Blocks',
            style: {
                background: '#9B5DE5',
                color: '#ffffff',
                border: '0',
                borderRadius: '16px',
                padding: '4px 12px',
                fontSize: '12px',
                fontWeight: '750',
                cursor: 'pointer',
                fontFamily: 'inherit',
                boxShadow: '0 2px 8px rgba(155, 93, 229, 0.35)'
            }
        }, '★ Junior Blocks')
        ),
        menuTarget
    ) : null;

    return React.createElement(React.Fragment, null, nav, React.createElement(EditorComponent, {...props, onClickLogo: onOpenHome}));
};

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
        GUI.setAppElement(document.getElementById('app'));
        window.location.hash = '#' + workspaceName;
        setWorkspace(workspaceName);
    };

    const renderWorkspace = () => {
    if (['paint','xr','ml'].includes(workspace)) return React.createElement(CreativeWorkspace, {workspace,onNavigate:openWorkspace});
    if (workspace === 'notebook') return React.createElement(PythonEditor, {notebook: true, onOpenHome: () => openWorkspace('welcome')});
    if (workspace === 'python') return React.createElement(PythonEditor, {onOpenHome: () => openWorkspace('welcome')});

    if (workspace === 'junior') {
        return React.createElement(JuniorMode, {
            Editor,
            editorProps,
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
            React.createElement(BlocksWorkspaceWrapper, {EditorComponent:Editor,props:editorProps,
                onOpenHome:()=>openWorkspace('welcome'),onOpenJunior:()=>openWorkspace('junior')})),
        renderWorkspace());
};

export default function renderEditor(target) {
    document.body.classList.add('blocks-orbit');
    document.title = 'Blocks Orbit';
    target.id = 'app';
    ReactDOMClient.createRoot(target).render(React.createElement(Application));
}
