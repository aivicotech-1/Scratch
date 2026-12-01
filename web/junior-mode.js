import React, {useEffect, useState} from 'react';
import {getMainWorkspace} from 'scratch-blocks';
import {makeJuniorToolboxXML} from './toolbox-xml.js';
import '!style-loader!css-loader!./junior-mode.css';

const h = React.createElement;

const juniorCategories = ['Events', 'Motion', 'Looks', 'Sound', 'Control', 'Pen'];

const buttonDetails = [
    {category: 'Events', label: 'Start', icon: '⚑'},
    {category: 'Motion', label: 'Move', icon: '➜'},
    {category: 'Looks', label: 'Looks', icon: '★'},
    {category: 'Sound', label: 'Sound', icon: '♫'},
    {category: 'Control', label: 'Repeat', icon: '↻'},
    {category: 'Pen', label: 'Draw', icon: '✎'}
];

const chooseCategory = categoryName => {
    const items = [...document.querySelectorAll('.blocklyToolboxCategory')];
    const item = items.find(el => {
        const text = el.textContent.trim().toLowerCase();
        return text.startsWith(categoryName.toLowerCase()) || text.includes(categoryName.toLowerCase());
    });
    if (item) {
        item.click();
        item.scrollIntoView({behavior: 'smooth', block: 'nearest'});
    }
};

const simplifyPalette = () => {
    for (const item of document.querySelectorAll('.blocklyToolboxCategory')) {
        const text = item.textContent.trim().toLowerCase();
        const visible = juniorCategories.some(cat => text.startsWith(cat.toLowerCase()) || text.includes(cat.toLowerCase()));
        item.classList.toggle('orbit-junior-hidden', !visible);
        item.classList.add('orbit-junior-palette-item');
    }
};

export default function JuniorMode({Editor, editorProps, onOpenHome, onOpenBlocks}) {
    const [activeCategory, setActiveCategory] = useState('Events');

    useEffect(() => {
        window.__orbitJuniorMode = true;
        document.body.classList.add('blocks-orbit-junior');

        const applyToolbox = () => {
            simplifyPalette();
            const ws = getMainWorkspace();
            if (ws && typeof ws.updateToolbox === 'function' && !ws.__juniorToolboxActive) {
                ws.__juniorToolboxActive = true;
                ws.updateToolbox(makeJuniorToolboxXML(false, false));
                simplifyPalette();
                setTimeout(() => chooseCategory('Events'), 100);
            }
        };

        applyToolbox();
        const toolboxInterval = setInterval(applyToolbox, 250);

        // Inject Home button and Junior badge into the top menu bar next to logo
        const injectNav = () => {
            const logo = document.getElementById('logo_img');
            if (logo && !document.getElementById('orbit-junior-nav-cluster')) {
                const cluster = document.createElement('div');
                cluster.id = 'orbit-junior-nav-cluster';
                cluster.className = 'orbit-junior-nav-cluster';

                const homeBtn = document.createElement('button');
                homeBtn.type = 'button';
                homeBtn.className = 'orbit-junior-home-btn';
                homeBtn.innerText = '⌂ Home';
                homeBtn.title = 'Back to Welcome Screen';
                homeBtn.onclick = onOpenHome;
                cluster.appendChild(homeBtn);

                const badge = document.createElement('span');
                badge.className = 'orbit-junior-badge';
                badge.innerText = 'Junior Blocks (Ages 4+)';
                cluster.appendChild(badge);

                if (onOpenBlocks) {
                    const switchBtn = document.createElement('button');
                    switchBtn.type = 'button';
                    switchBtn.className = 'orbit-junior-switch-btn';
                    switchBtn.innerText = 'Regular Blocks';
                    switchBtn.title = 'Switch to Regular Blocks Mode';
                    switchBtn.onclick = onOpenBlocks;
                    cluster.appendChild(switchBtn);
                }

                const targetEl = logo.closest('button') || logo;
                targetEl.insertAdjacentElement('afterend', cluster);
            }
        };

        injectNav();
        const navInterval = setInterval(injectNav, 200);

        const handleCategoryClick = event => {
            const cat = event.target.closest('.blocklyToolboxCategory');
            if (cat) {
                const text = cat.textContent.trim().toLowerCase();
                const matched = juniorCategories.find(c => text.startsWith(c.toLowerCase()) || text.includes(c.toLowerCase()));
                if (matched) setActiveCategory(matched);
            }
        };
        document.addEventListener('click', handleCategoryClick);

        return () => {
            clearInterval(toolboxInterval);
            clearInterval(navInterval);
            document.removeEventListener('click', handleCategoryClick);

            const cluster = document.getElementById('orbit-junior-nav-cluster');
            if (cluster) cluster.remove();

            window.__orbitJuniorMode = false;
            document.body.classList.remove('blocks-orbit-junior');
            const ws = getMainWorkspace();
            if (ws) ws.__juniorToolboxActive = false;
        };
    }, [onOpenHome, onOpenBlocks]);

    const onSelect = cat => {
        setActiveCategory(cat);
        chooseCategory(cat);
    };

    return h(React.Fragment, null,
        h(Editor, {
            ...editorProps,
            onClickLogo: onOpenHome,
            onVmInit: vm => {
                vm.extensionManager.loadExtensionURL('pen')
                    .then(() => {
                        const ws = getMainWorkspace();
                        if (ws && typeof ws.updateToolbox === 'function') {
                            ws.updateToolbox(makeJuniorToolboxXML(false, false));
                            simplifyPalette();
                        }
                    })
                    .catch(() => {});
                editorProps.onVmInit?.(vm);
            }
        }),
        h('div', {className: 'orbit-junior-toolbar-wrapper'},
            h('nav', {className: 'orbit-junior-toolbar', 'aria-label': 'PictoBlox Junior palettes'},
                h('span', {className: 'orbit-junior-toolbar-label'}, 'Blocks:'),
                ...buttonDetails.map(({category, label, icon}) => h('button', {
                    type: 'button',
                    key: category,
                    onClick: () => onSelect(category),
                    className: `orbit-junior-tool orbit-junior-${category.toLowerCase()}${activeCategory === category ? ' orbit-junior-tool-active' : ''}`,
                    'aria-pressed': activeCategory === category,
                    title: `Open ${category} blocks`
                },
                h('span', {'aria-hidden': true}, icon),
                label
                ))
            )
        )
    );
}