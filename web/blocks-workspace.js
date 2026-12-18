import React, {useEffect, useState} from 'react';
import ReactDOM from 'react-dom';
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

GUI.setAppElement(document.getElementById('app'));

export default function BlocksWorkspace({onOpenHome, onOpenJunior}) {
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

    return React.createElement(React.Fragment, null, nav, React.createElement(Editor, {...editorProps, onClickLogo: onOpenHome}));
}
