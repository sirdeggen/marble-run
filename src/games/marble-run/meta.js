// The hub tile (160 x 150): a lit leaf with a refractive dewdrop at its tip, a sprout at the foot.
export const meta = {
  id: 'marble-run',
  name: 'Dewdrop Run',
  tone: 'dew',
  icon: `
    <svg viewBox="0 0 160 150" aria-hidden="true">
      <defs>
        <radialGradient id="dr-bg" cx="50%" cy="42%" r="70%"><stop offset="0" stop-color="#5FC25A"/><stop offset="0.45" stop-color="#157A58"/><stop offset="1" stop-color="#0A3B3A"/></radialGradient>
        <linearGradient id="dr-leaf" x1="0.1" y1="0.1" x2="0.9" y2="0.9"><stop offset="0" stop-color="#7DCB52"/><stop offset="0.5" stop-color="#1B8F5E"/><stop offset="1" stop-color="#0C4B3E"/></linearGradient>
        <radialGradient id="dr-drop" cx="42%" cy="38%" r="62%"><stop offset="0" stop-color="#C8F6F2" stop-opacity=".9"/><stop offset="0.75" stop-color="#2E9A9A"/><stop offset="1" stop-color="#0A3C46"/></radialGradient>
        <radialGradient id="dr-caustic" cx="56%" cy="80%" r="36%"><stop offset="0" stop-color="#FFFFE0"/><stop offset="1" stop-color="#FFFFE0" stop-opacity="0"/></radialGradient>
      </defs>
      <rect x="6" y="8" width="148" height="134" rx="18" fill="#0A3B3A"/>
      <rect x="6" y="8" width="148" height="134" rx="18" fill="url(#dr-bg)"/>
      <path d="M22 108C26 60 62 30 112 34C112 78 74 112 22 108Z" fill="url(#dr-leaf)" stroke="#073A2C" stroke-width="2.4" stroke-linejoin="round"/>
      <path d="M24 106C56 86 86 62 112 34" fill="none" stroke="#D9F78A" stroke-width="3" stroke-linecap="round"/>
      <path d="M50 92C54 80 62 72 72 66M66 80C72 70 82 62 92 56M40 98C42 92 46 88 50 84" fill="none" stroke="#D9F78A" stroke-opacity=".45" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="110" y="32" width="5" height="12" rx="2" fill="#BFF3EE" opacity=".8"/>
      <circle cx="112" cy="68" r="22" fill="url(#dr-drop)"/>
      <circle cx="112" cy="68" r="22" fill="url(#dr-caustic)"/>
      <circle cx="112" cy="68" r="20.6" fill="none" stroke="#CDFAF5" stroke-width="3"/>
      <ellipse cx="104" cy="60" rx="6.2" ry="3" transform="rotate(-40 104 60)" fill="#fff"/>
      <circle cx="120" cy="72" r="1.8" fill="#fff"/>
      <path d="M128 130V116" stroke="#7DCB52" stroke-width="3" stroke-linecap="round"/>
      <path d="M128 118C120 118 116 112 116 106C124 106 128 111 128 118Z" fill="#A8DB58"/>
      <path d="M128 122C136 122 140 116 140 110C132 110 128 115 128 122Z" fill="#5FC25A"/>
      <circle cx="132" cy="22" r="6" fill="#FFE9A0" opacity=".4"/>
    </svg>
  `,
};
