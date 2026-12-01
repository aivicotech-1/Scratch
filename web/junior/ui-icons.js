const paths={
 record:'<rect x="15" y="5" width="10" height="20" rx="5"/><path d="M10 19v2a10 10 0 0 0 20 0v-2M20 31v5M15 36h10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>',
 soundLibrary:'<path d="M7 17h6l8-7v23l-8-7H7z"/><path d="M25 17q5 5 0 10M29 13q9 9 0 18M32 4v8M28 8h8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
 run:'<path d="M8 6v28" fill="none" stroke="#759565" stroke-width="2"/><path d="M9 7c8-6 14 7 23 1l-3 17c-9 6-15-7-23-1z" fill="#43b747"/>',
 stop:'<rect x="9" y="9" width="22" height="22" rx="3"/>',
 reset:'<path d="M31 15A13 13 0 1 0 32 26M31 5v11H20" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
 snapshot:'<path d="M6 13h8l3-6h9l3 6h5v21H6z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><circle cx="20" cy="23" r="6" fill="none" stroke="currentColor" stroke-width="3"/>',
 grid:'<path d="M8 8h24v24H8zM16 8v24M24 8v24M8 16h24M8 24h24" fill="none" stroke="currentColor" stroke-width="2.5"/>',
 full:'<path d="M6 15V6h9M25 6h9v9M34 25v9h-9M15 34H6v-9M6 6l10 10M34 6 24 16M34 34 24 24M6 34l10-10" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/>'
};
export function transportIcon(name){return '<svg viewBox="0 0 40 40" aria-hidden="true">'+paths[name]+'</svg>';}
