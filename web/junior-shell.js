import React, {useEffect, useRef} from 'react';

export default function JuniorStudio({onOpenHome}) {
    const frame = useRef(null);
    useEffect(() => {
        const navigate = event => {
            if (event.origin === location.origin && event.source === frame.current?.contentWindow &&
                event.data === 'orbit-junior-home') onOpenHome();
        };
        window.addEventListener('message', navigate);
        return () => window.removeEventListener('message', navigate);
    }, [onOpenHome]);
    return React.createElement('iframe', {
        ref: frame,
        title: 'Blocks Orbit Junior',
        src: './junior/index.html',
        allowFullScreen: true,
        style: {position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0}
    });
}
