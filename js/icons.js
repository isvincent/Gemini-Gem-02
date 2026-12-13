// All line icons use a 24 × 24 viewBox.
const paths = {
  compass:'<circle cx="12" cy="12" r="9.5"/><path d="m16.5 7.5-2.8 6.2-6.2 2.8 2.8-6.2z"/>',
  bookmark:'<path d="M6.5 3h11A1.5 1.5 0 0 1 19 4.5V21l-7-4.5L5 21V4.5A1.5 1.5 0 0 1 6.5 3Z"/>',
  history:'<path d="M3 4v5h5M3 9a9.3 9.3 0 1 1 .5 7M12 7v5l3.5 2"/>',
  volume:'<path d="M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14"/>',
  mute:'<path d="M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6"/>',
  settings:'<path d="m10 2-.6 2.3-2.2 1.3L5 5l-2.1 3.5L4.6 10v3.6L3 15.5 5 19l2.4-.7 2 1.2.6 2.5h4l.6-2.5 2-1.2 2.4.7 2-3.5-1.6-1.9V10l1.7-1.5L19 5l-2.2.6-2.2-1.3L14 2Z"/><circle cx="12" cy="12" r="3.4"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
  bolt:'<path d="M14 2 3.5 14h7.7L10 22 21 9.5h-8Z"/>',
  cap:'<path d="M1 9 12 4l11 5-11 5zM5 11v6q7 5 14 0v-6M22 10v6"/>',
  pen:'<path d="m4 15 12-12q1.5-1.5 3 0l2 2q1.5 1.5 0 3L9 20l-7 2zM14 5l5 5M4 15l5 5"/>',
  palette:'<path d="M13 22a10 10 0 1 1 9-11c0 4-3 4-5 4s-3 1-2.3 3c1 2.4.2 4-1.7 4Z"/><path stroke-width="3" d="M7 13h0m2-5h0m5-1h0m3.5 4h0"/>',
  code:'<path d="m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16"/>',
  heart:'<path d="M12 21C8 17 2 14 2 9a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-6 8-10 12Z"/>',
  sort:'<path d="M7 3v18m-4-4 4 4 4-4M17 21V3m-4 4 4-4 4 4"/>',
  down:'<path d="m6 9 6 6 6-6"/>', right:'<path d="m9 5 7 7-7 7"/>',
  left:'<path d="m15 5-7 7 7 7"/>',arrow:'<path d="M3 12h17m-7-7 7 7-7 7"/>',
  up:'<path d="M12 20V4m-7 7 7-7 7 7"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M15 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v9q0 2 2 2h1"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  full:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
  device:'<rect x="2" y="4" width="16" height="12" rx="2"/><path d="M6 20h5m-2-4v4"/><rect x="14" y="9" width="8" height="12" rx="1.5" fill="var(--surface)"/>',
  layout:'<rect x="2" y="3" width="20" height="18" rx="2"/><path d="M2 9h20m-13 0v12"/>',
  globe:'<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.2" ry="10"/><path d="M2 12h20"/>',
  type:'<path d="m2 20 6-16 6 16M4 15h8m3-4q6-3 6 2v7m0-5c-10-2-7 8 0 4"/>',
  theme:'<circle cx="12" cy="12" r="9.5"/><path fill="currentColor" d="M12 2.5a9.5 9.5 0 0 1 0 19Z"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v5m10-5v5M3 11h18m-12 5 2 2 4-4"/>',
  sheet:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18m-18 5h18M9 9v11m6-11v11"/>',
  note:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h4"/>',
  brief:'<rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V4h8v3M2 12q10 4 20 0m-10 0v4"/>',
  people:'<circle cx="9" cy="8" r="4"/><path d="M2 21q0-6 7-6t7 6m0-17q7 4 0 8m2 3q4 1 4 6"/>',
  image:'<rect x="2" y="3" width="20" height="18" rx="3"/><circle cx="8" cy="9" r="2"/><path d="m3 19 5-5 3 3 5-6 6 7"/>',
  play:'<rect x="2" y="5" width="20" height="14" rx="4"/><path fill="currentColor" d="m10 9 5 3-5 3z"/>',
  bulb:'<path d="M9 18c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zm1 3h4"/>',
  spark:'<path d="M10 4q1 9 9 9-8 1-9 9-1-8-9-9 8-1 9-9Zm9-3v6m-3-3h6"/>'
};
paths.news = paths.note;
Object.assign(paths, {
  dice:'<rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="8" cy="8" r="1.3" fill="currentColor"/><circle cx="16" cy="8" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="8" cy="16" r="1.3" fill="currentColor"/><circle cx="16" cy="16" r="1.3" fill="currentColor"/>',
  share:'<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', minus:'<path d="M5 12h14"/>',
  trophy:'<path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H3q0 5 4.5 5M17 6h4q0 5-4.5 5"/>',
  star:'<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  wand:'<path d="m3 21 12-12m-3-3 3 3M17 2v3m0 6v3m-6-11h3m6 0h3m-2 4 2-2"/>',
  school:'<path d="M2 9.5 12 4l10 5.5-10 5.5z"/><path d="M6 11.8V17q6 4 12 0v-5.2M22 9.5V15"/>',
  link:'<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  key:'<rect x="2" y="6" width="20" height="13" rx="2.5"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 15h10"/>',
  info:'<circle cx="12" cy="12" r="9.5"/><path d="M12 11v6m0-9.5h.01"/>',
  tool:'<path d="M14.7 6.3a4 4 0 0 0 5 5L22 14l-8 8-2.5-2.5-6 1 1-6L4 12l8-8z"/>',
  clip:'<path d="m21 11-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8L13.2 3a3.7 3.7 0 0 1 5.2 5.2L9.8 17a1.8 1.8 0 0 1-2.6-2.6L15 6.6"/>',
  chat:'<path d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>',
  rocket:'<path d="M5 15c-2 1-2 4-2 6 2 0 5 0 6-2m-2-5 4 4m9-15c-6 0-11 5-12 9l3 3c4-1 9-6 9-12zM14 10a1.5 1.5 0 1 0 0-.01"/>'
});

function icon(key, size=21) {
  return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${paths[key]}</svg>`;
}

// Original miniature illustrations for the collection.
const drawings = {
  cloud: ['#e1f1ff','#68cfff','#2465ee', '<path d="M16 45a12 12 0 0 1-1-24q4-13 17-13 14 0 18 15a11 11 0 0 1 0 22Z"/><path d="M15 21q4-13 17-13 12 0 17 12-13-9-22 4-6-4-12-3" fill="white" opacity=".17"/><path d="M32 28v23m-10-9 10 10 10-10" stroke="#2468ef" stroke-width="10" fill="none"/><path d="M32 27v21m-9-9 9 9 9-9" stroke="white" stroke-width="5" fill="none"/>'],
  bolt: ['#fff2d4','#ffde42','#ff8316','<path d="M35 5c3-3 7-1 6 3l-5 17h14q7 0 3 6L27 59c-3 3-7 1-6-4l5-17H13q-6 0-3-6z"/><path fill="#ffffba" opacity=".55" d="m37 7-9 23-15 4Z"/><path fill="#ef711b" opacity=".43" d="M34 34 52 28 24 57Z"/>'],
  cap: ['#eee7ff','#b897ff','#6b38eb','<path d="M13 26h38v17q-19 15-38 0Z"/><path d="M32 28h19v15q-10 8-19 7Z" fill="#6028df"/><path d="M3 23v5l29 14 29-14v-5" fill="#5624cc"/><path d="M3 24 32 9l29 15-29 14Z"/><path d="m32 24 22 7v12" stroke="#ffce5a" stroke-width="3" fill="none"/><path d="m54 40-3 9h6Z" stroke="#ffae22" stroke-width="2" fill="#ffc825"/>'],
  heart: ['#ffe8ef','#ff9bb6','#f32f70','<path d="M10 56 14 46C-4 32 9 8 32 8c34 0 36 43 0 43q-4 0-8-1Z"/><path fill="white" d="M32 41C9 27 25 15 32 25c8-10 23 2 0 16"/>'],
  book: ['#d7f9f3','#46dfc6','#029b93','<path d="M3 14q15-4 29 6 14-10 29-6v36q-15-3-29 6-14-9-29-6Z" fill="#029384"/><path d="M7 9q14-1 25 8Q43 8 57 9v36q-15 0-25 8-10-8-25-8Z"/><path d="M32 17v35M13 19l12 4m-12 5 12 4m14-9 12-4m-12 13 12-4" stroke="#d4fff8" stroke-width="3"/>'],
  compass: ['#e0f2ff','#60cbff','#366af3','<circle cx="32" cy="32" r="27"/><circle cx="32" cy="32" r="22" fill="none" stroke="#bfeaff" stroke-width="2"/><path fill="#fff" d="m18 46 8-20 20-8-8 20Z"/><path fill="#ff676f" d="m26 26 20-8-8 20Z"/><circle cx="32" cy="32" r="3" fill="#384e9b"/>']
};
function artwork(g, prefix='p') {
  const a = drawings[g.icon];
  if (!a) return `<span class="tile plain">${icon(g.icon,34)}</span>`;
  const id = prefix+'paint'+g.id;
  return `<span class="tile" style="--pastel:${a[0]}"><svg aria-hidden="true" width="80%" height="80%" viewBox="0 0 64 64"><defs><linearGradient id="${id}" x1="0" y1="0" x2=".45" y2="1"><stop stop-color="${a[1]}"/><stop offset="1" stop-color="${a[2]}"/></linearGradient></defs><g stroke-linejoin="round" stroke-linecap="round" fill="url(#${id})">${a[3]}</g></svg></span>`;
}
