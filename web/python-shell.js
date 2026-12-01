import React, {useEffect, useRef} from 'react';

export default function PythonEditor({onOpenHome, notebook = false}) {
    const frame = useRef(null);
    useEffect(() => {
        const navigate = event => {
            if (event.origin === location.origin && event.source === frame.current?.contentWindow &&
                event.data === 'orbit-python-home') onOpenHome();
        };
        window.addEventListener('message', navigate);
        return () => window.removeEventListener('message', navigate);
    }, [onOpenHome]);
    return React.createElement('iframe', {
        ref: frame,
        title: notebook ? 'Blocks Orbit Python Notebook' : 'Blocks Orbit Python Editor',
        src: './py-editor/index.html?editor=' + (notebook ? 'notebook' : 'python'),
        allow: 'camera; microphone; serial; bluetooth; fullscreen',
        allowFullScreen: true,
        style: {position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0}
    });
}
