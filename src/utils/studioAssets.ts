export interface CuratedMediaAsset {
  id: string;
  title: string;
  subtitle: string;
  category: 'Maps & GIS' | 'Product UI' | 'Editorial';
  url: string;
}

const toSvgDataUrl = (svg: string) =>
  'data:image/svg+xml;utf8,' + encodeURIComponent(svg.replace(/\s+/g, ' ').trim());

export const GIS_MAP_LIGHT_SVG = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
  <rect width="1200" height="720" fill="#EDF2F4"/>
  <g stroke="#DCE4E8" stroke-width="1">
    <path d="M0 90 H1200 M0 180 H1200 M0 270 H1200 M0 360 H1200 M0 450 H1200 M0 540 H1200 M0 630 H1200"/>
    <path d="M120 0 V720 M240 0 V720 M360 0 V720 M480 0 V720 M600 0 V720 M720 0 V720 M840 0 V720 M960 0 V720 M1080 0 V720"/>
  </g>
  <polygon points="90,110 290,85 340,220 140,255" fill="#D8E8DC" stroke="#B7D4BE" stroke-width="2"/>
  <polygon points="790,90 1060,115 1110,270 845,250" fill="#D8E8DC" stroke="#B7D4BE" stroke-width="2"/>
  <polygon points="150,450 380,430 420,610 175,635" fill="#D8E8DC" stroke="#B7D4BE" stroke-width="2"/>
  <path d="M-20 510 C 210 470, 320 330, 560 350 C 780 370, 910 530, 1220 465 L 1220 535 C 910 600, 760 440, 550 420 C 330 400, 220 540, -20 585 Z" fill="#BDD9F2"/>
  <path d="M-20 548 C 210 505, 325 365, 555 385 C 770 405, 910 565, 1220 500" fill="none" stroke="#9AC4E8" stroke-width="3" stroke-dasharray="10 8"/>
  <g fill="#E2E8F0" stroke="#CBD5E1" stroke-width="1.5">
    <rect x="410" y="130" width="96" height="58" rx="4"/>
    <rect x="524" y="130" width="124" height="58" rx="4"/>
    <rect x="666" y="130" width="76" height="92" rx="4"/>
    <rect x="410" y="206" width="142" height="68" rx="4"/>
    <rect x="570" y="206" width="78" height="68" rx="4"/>
    <rect x="540" y="480" width="110" height="72" rx="4"/>
    <rect x="668" y="480" width="134" height="72" rx="4"/>
    <rect x="870" y="310" width="118" height="76" rx="4"/>
    <rect x="1006" y="310" width="90" height="76" rx="4"/>
  </g>
  <polygon points="455,155 685,155 715,295 430,295" fill="rgba(37,99,235,0.14)" stroke="#2563EB" stroke-width="3" stroke-dasharray="8 5"/>
  <path d="M0 300 L1200 280" fill="none" stroke="#FFFFFF" stroke-width="18"/>
  <path d="M0 300 L1200 280" fill="none" stroke="#CBD5E1" stroke-width="2"/>
  <path d="M365 0 L395 720" fill="none" stroke="#FFFFFF" stroke-width="16"/>
  <path d="M365 0 L395 720" fill="none" stroke="#CBD5E1" stroke-width="2"/>
  <path d="M775 0 L745 720" fill="none" stroke="#FFFFFF" stroke-width="14"/>
  <path d="M775 0 L745 720" fill="none" stroke="#F59E0B" stroke-width="3"/>
  <path d="M180 650 L560 220 L940 345" fill="none" stroke="#0D9488" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  <g transform="translate(560,220)">
    <circle r="18" fill="rgba(37,99,235,0.22)"/>
    <circle r="9" fill="#2563EB" stroke="#FFFFFF" stroke-width="3"/>
  </g>
  <g transform="translate(940,345)">
    <circle r="16" fill="rgba(13,148,136,0.22)"/>
    <circle r="8" fill="#0D9488" stroke="#FFFFFF" stroke-width="3"/>
  </g>
  <g transform="translate(265,535)">
    <circle r="16" fill="rgba(217,119,6,0.22)"/>
    <circle r="8" fill="#D97706" stroke="#FFFFFF" stroke-width="3"/>
  </g>
  <rect x="478" y="176" width="168" height="32" rx="6" fill="#0F172A" opacity="0.88"/>
  <text x="562" y="197" text-anchor="middle" fill="#FFFFFF" font-family="system-ui,sans-serif" font-size="13" font-weight="600">Parcel Zone A-14 · 4.2 ha</text>
  <g transform="translate(28,654)">
    <rect width="236" height="38" rx="6" fill="#FFFFFF" stroke="#CBD5E1"/>
    <text x="14" y="24" fill="#334155" font-family="monospace" font-size="12" font-weight="600">2.0469° N, 45.3182° E · Z14</text>
  </g>
  <g transform="translate(1030,654)">
    <rect width="142" height="38" rx="6" fill="#FFFFFF" stroke="#CBD5E1"/>
    <line x1="18" y1="24" x2="78" y2="24" stroke="#0F172A" stroke-width="3"/>
    <line x1="18" y1="18" x2="18" y2="26" stroke="#0F172A" stroke-width="2"/>
    <line x1="78" y1="18" x2="78" y2="26" stroke="#0F172A" stroke-width="2"/>
    <text x="88" y="25" fill="#334155" font-family="monospace" font-size="11" font-weight="600">500 m</text>
  </g>
  <g transform="translate(1134,36)">
    <circle cx="18" cy="18" r="18" fill="#FFFFFF" stroke="#CBD5E1"/>
    <polygon points="18,6 23,22 18,19 13,22" fill="#0F172A"/>
    <text x="18" y="33" text-anchor="middle" fill="#475569" font-family="sans-serif" font-size="8" font-weight="700">N</text>
  </g>
</svg>
`);

export const GIS_MAP_DARK_SVG = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 720">
  <rect width="1200" height="720" fill="#0F172A"/>
  <g stroke="#1E293B" stroke-width="1">
    <path d="M0 90 H1200 M0 180 H1200 M0 270 H1200 M0 360 H1200 M0 450 H1200 M0 540 H1200 M0 630 H1200"/>
    <path d="M120 0 V720 M240 0 V720 M360 0 V720 M480 0 V720 M600 0 V720 M720 0 V720 M840 0 V720 M960 0 V720 M1080 0 V720"/>
  </g>
  <polygon points="90,110 290,85 340,220 140,255" fill="#132A24" stroke="#1E4439" stroke-width="2"/>
  <polygon points="790,90 1060,115 1110,270 845,250" fill="#132A24" stroke="#1E4439" stroke-width="2"/>
  <path d="M-20 510 C 210 470, 320 330, 560 350 C 780 370, 910 530, 1220 465 L 1220 535 C 910 600, 760 440, 550 420 C 330 400, 220 540, -20 585 Z" fill="#112A46"/>
  <g fill="#1E293B" stroke="#334155" stroke-width="1.5">
    <rect x="410" y="130" width="96" height="58" rx="4"/>
    <rect x="524" y="130" width="124" height="58" rx="4"/>
    <rect x="666" y="130" width="76" height="92" rx="4"/>
    <rect x="410" y="206" width="142" height="68" rx="4"/>
    <rect x="570" y="206" width="78" height="68" rx="4"/>
    <rect x="870" y="310" width="118" height="76" rx="4"/>
  </g>
  <polygon points="455,155 685,155 715,295 430,295" fill="rgba(59,130,246,0.18)" stroke="#60A5FA" stroke-width="3" stroke-dasharray="8 5"/>
  <path d="M0 300 L1200 280" fill="none" stroke="#334155" stroke-width="14"/>
  <path d="M365 0 L395 720" fill="none" stroke="#334155" stroke-width="12"/>
  <path d="M775 0 L745 720" fill="none" stroke="#475569" stroke-width="10"/>
  <path d="M180 650 L560 220 L940 345" fill="none" stroke="#2DD4BF" stroke-width="4" stroke-linecap="round"/>
  <circle cx="560" cy="220" r="10" fill="#3B82F6" stroke="#0F172A" stroke-width="3"/>
  <circle cx="940" cy="345" r="9" fill="#14B8A6" stroke="#0F172A" stroke-width="3"/>
  <circle cx="265" cy="535" r="9" fill="#F59E0B" stroke="#0F172A" stroke-width="3"/>
  <g transform="translate(28,654)">
    <rect width="236" height="38" rx="6" fill="#1E293B" stroke="#334155"/>
    <text x="14" y="24" fill="#E2E8F0" font-family="monospace" font-size="12" font-weight="600">2.0469° N, 45.3182° E · Z14</text>
  </g>
</svg>
`);

export const ANALYTICS_BANNER_SVG = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1E3A8A"/>
      <stop offset="100%" stop-color="#0D9488"/>
    </linearGradient>
  </defs>
  <rect width="800" height="450" fill="url(#g1)"/>
  <rect x="60" y="70" width="680" height="310" rx="18" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.28)"/>
  <rect x="100" y="120" width="190" height="80" rx="12" fill="rgba(255,255,255,0.2)"/>
  <rect x="310" y="120" width="190" height="80" rx="12" fill="rgba(255,255,255,0.2)"/>
  <rect x="520" y="120" width="180" height="80" rx="12" fill="rgba(255,255,255,0.2)"/>
  <path d="M100 330 L210 270 L320 295 L440 230 L560 250 L690 190" fill="none" stroke="#93C5FD" stroke-width="8" stroke-linecap="round"/>
</svg>
`);

export const EDITORIAL_SHOWCASE_SVG = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
  <defs>
    <linearGradient id="g2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#1E293B"/>
      <stop offset="100%" stop-color="#334155"/>
    </linearGradient>
  </defs>
  <rect width="800" height="450" fill="url(#g2)"/>
  <circle cx="590" cy="180" r="128" fill="rgba(59,130,246,0.26)"/>
  <circle cx="520" cy="270" r="96" fill="rgba(13,148,136,0.24)"/>
  <rect x="92" y="116" width="320" height="218" rx="16" fill="rgba(255,255,255,0.08)" stroke="rgba(255,255,255,0.22)"/>
  <rect x="128" y="156" width="180" height="18" rx="4" fill="rgba(255,255,255,0.85)"/>
  <rect x="128" y="192" width="236" height="10" rx="3" fill="rgba(255,255,255,0.4)"/>
  <rect x="128" y="214" width="204" height="10" rx="3" fill="rgba(255,255,255,0.4)"/>
  <rect x="128" y="256" width="112" height="36" rx="8" fill="#2563EB"/>
</svg>
`);

export const MOBILE_HARDWARE_SVG = toSvgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450">
  <rect width="800" height="450" fill="#F1F5F9"/>
  <rect x="90" y="64" width="620" height="322" rx="22" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="2"/>
  <rect x="295" y="96" width="210" height="258" rx="28" fill="#0F172A"/>
  <rect x="311" y="114" width="178" height="222" rx="18" fill="#F8FAFC"/>
  <rect x="327" y="134" width="146" height="84" rx="10" fill="#2563EB"/>
  <rect x="327" y="232" width="68" height="42" rx="8" fill="#E2E8F0"/>
  <rect x="405" y="232" width="68" height="42" rx="8" fill="#E2E8F0"/>
  <rect x="327" y="286" width="146" height="34" rx="8" fill="#0F172A"/>
</svg>
`);

export const CURATED_MEDIA_ASSETS: CuratedMediaAsset[] = [
  {
    id: 'asset_gis_map_light',
    title: 'GIS Parcel Map (Light)',
    subtitle: 'Vector Map UI Mockup',
    category: 'Maps & GIS',
    url: GIS_MAP_LIGHT_SVG,
  },
  {
    id: 'asset_gis_map_dark',
    title: 'GIS Night Basemap (Dark)',
    subtitle: 'Dark Vector Map UI',
    category: 'Maps & GIS',
    url: GIS_MAP_DARK_SVG,
  },
  {
    id: 'asset_analytics',
    title: 'Analytics Banner',
    subtitle: 'Dashboard Illustration',
    category: 'Product UI',
    url: ANALYTICS_BANNER_SVG,
  },
  {
    id: 'asset_mobile_ui',
    title: 'Mobile App Showcase',
    subtitle: 'Device Frame Artwork',
    category: 'Product UI',
    url: MOBILE_HARDWARE_SVG,
  },
  {
    id: 'asset_editorial',
    title: 'Editorial Composition',
    subtitle: 'Geometric Studio Visual',
    category: 'Editorial',
    url: EDITORIAL_SHOWCASE_SVG,
  },
];
