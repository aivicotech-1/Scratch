# Blocks Orbit website

The current product is Blocks Orbit, a branded browser interface built on the official Scratch editor at http://localhost:8601. The base website is deployed on Vercel. The Blocks/Python/Both learning view provides a read-only Python translation alongside the original block editor.

The old PictoBlox research, Orbit prototype, REA tools, Electron host, desktop releases and desktop-only scripts have been removed. The website assets are in web/library-assets. The official source and its dependencies remain in scratch-editor; the pinned Node runtime is in tools.

Preserve upstream source, licenses, provenance, user projects and the working editor features. Keep integration helpers separate from upstream. Use E:/PictobloxREA because C: is full.

Accounts, community sharing, backpack and cloud-variable services are separate from the editor. Public release still needs corresponding-source delivery, appropriate branding and asset/dependency license review.

19 November 2026: Junior remaining work is deferred; see docs/JUNIOR-DEFERRED.md. The Python Editor is integrated from aivicotech-1/Block-Studio at b38e96a61c42004f5e7897a0507bf768a92e3f1f, under web/py-editor. It has separate browser recovery and runs Python through a worker; the original Blocks/Python/Both learning view is unchanged.
