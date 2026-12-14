// One layout for the seven workspace headers. Keep editor-owned controls and their event handlers.
(() => {
    const compact = matchMedia('(max-width: 1150px)');
    const laptop = matchMedia('(max-width: 1350px)');
    const phone = matchMedia('(max-width: 700px)');
    const headers = 'header[class*="menu-bar_menu-bar_"], .orbit-header, .orbit-navbar, .paint-header, .xr-header, .ml-header';
    let current;

    function install(bar) {
        const blocks = !!bar.querySelector('#logo_img');
        const xr = bar.matches('.xr-header');
        const brand = bar.querySelector('#logo_img, #home img, .orbit-python-home img, .paint-brand img, .xr-brand img, .ml-brand img');
        const home = bar.querySelector('.orbit-workspace-nav button, #home, .orbit-python-home, #paint-home-button, #xr-home-button, #ml-home-button');
        if (!brand || !home || (xr && !bar.querySelector('#xr-header-more'))) return;
        bar.classList.add('orbit-topbar');
        if (brand.parentElement.matches('.ml-brand, .xr-brand')) {
            const link = document.createElement('button');
            link.type = 'button';
            link.setAttribute('aria-label', 'Blocks Orbit workspace chooser');
            link.onclick = () => home.click();
            brand.replaceWith(link);
            link.append(brand);
        }
        brand.classList.add('orbit-mark');
        brand.parentElement.classList.add('orbit-brand-link');
        if (bar.matches('.orbit-header,.orbit-navbar')) {
            const label = home.querySelector('span') || home.appendChild(document.createElement('span'));
            label.classList.add('orbit-home');
            label.textContent = 'Home';
        } else {
            home.classList.add('orbit-home');
            if (blocks) home.setAttribute('aria-label', '⌂ Home');
            home.textContent = 'Home';
        }
        if (blocks) {
            const title = document.createElement('span');
            title.className = 'orbit-section';
            title.textContent = 'Blocks';
            bar.append(title);
        }
        const section = bar.querySelector('.mode-label,.orbit-python-label,.paint-brand>span,:scope>strong');
        if (section) section.classList.add('orbit-section');
        const more = bar.querySelector('#xr-header-more') || document.createElement('details');
        if (!xr) {
            more.innerHTML = '<summary aria-label="More workspace options">•••</summary><div></div>';
            bar.append(more);
        }
        more.classList.add('orbit-more');
        const panel = more.lastElementChild;
        const slots = new Map();
        // Board, Sounds and Credits may arrive after the editor has opened.
        const shortcuts = '[title="Open Blocks Orbit Junior Blocks"], [class*="menu-bar_file-group_"]:not(:has(#logo_img))';
        const secondary = [
            '.orbit-board-nav', '#board', '#connect', '#bdBtn', '#cnBtn',
            '[data-orbit-sound-library]', '#orbit-nav-sounds', '#hSet', 'a[href="/credits.html"]',
            '#learn', '#paint-new', '#paint-learn', '.paint-header-actions',
            '#ml-about', '#ml-settings', '#ml-guide', '#xr-settings',
            shortcuts
        ].join(',');
        const fields = '#name, #pname, #paint-project-name, #xr-project-name, [class*="menu-bar_growable_"]';
        function arrange() {
            for (const el of bar.querySelectorAll(secondary + ',' + fields)) {
                if (!slots.has(el)) {
                    const slot = document.createComment('Toolbar position');
                    // Lazy controls (e.g. Python board settings) may be inserted
                    // while their parent button is already in More. Keep the
                    // desktop anchor outside the menu so restoring settles.
                    if (el.parentElement === panel) {
                        const previous = slots.get(el.previousElementSibling);
                        if (previous?.isConnected) previous.after(slot);
                        else more.before(slot);
                    } else {
                        el.before(slot);
                    }
                    slots.set(el, slot);
                }
                const collapse = el.matches(fields) ? phone.matches :
                    el.matches(shortcuts) ? laptop.matches : compact.matches;
                if (collapse && el.parentElement !== panel) panel.append(el);
                if (!collapse && el.parentElement === panel) slots.get(el).after(el);
            }
            more.hidden = !xr && !(blocks ? laptop.matches : compact.matches);
        }
        function resize() {
            more.open = false;
            arrange();
        }
        function dismiss(event) {
            if (event.type === 'keydown' && event.key !== 'Escape') return;
            for (const menu of bar.querySelectorAll('details[open]')) {
                if (event.type === 'pointerdown' && menu.contains(event.target)) continue;
                menu.open = false;
                if (event.type === 'keydown') {
                    event.stopPropagation();
                    menu.querySelector('summary').focus();
                }
            }
        }
        panel.addEventListener('click', event => {
            if (event.target.closest('button,a')) more.open = false;
        });
        const observer = new MutationObserver(arrange);
        observer.observe(bar, {childList: true, subtree: true});
        compact.addEventListener('change', resize);
        laptop.addEventListener('change', resize);
        phone.addEventListener('change', resize);
        document.addEventListener('pointerdown', dismiss);
        window.addEventListener('keydown', dismiss, true);
        arrange();
        current = {bar, destroy() {
            observer.disconnect();
            compact.removeEventListener('change', resize);
            laptop.removeEventListener('change', resize);
            phone.removeEventListener('change', resize);
            document.removeEventListener('pointerdown', dismiss);
            window.removeEventListener('keydown', dismiss, true);
        }};
    }

    function findHeader() {
        if (current?.bar.isConnected) return;
        current?.destroy();
        current = null;
        const bar = document.querySelector(headers);
        if (bar) install(bar);
    }
    findHeader();
    new MutationObserver(findHeader).observe(document.body, {childList: true, subtree: true});
})();
