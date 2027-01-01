/**
 * Centralized Brand Identity & Authentic Asset Registry
 *
 * STRICT BRAND POLICY:
 * - No AI-generated logos or fabricated official brand marks are used anywhere.
 * - NityaDham uses a clean typography-led wordmark until a human-designed,
 *   owner-approved official emblem is supplied.
 * - Third-party marks (Google Sign-In) follow official vendor guidelines.
 */

export interface BrandAssetRecord {
  id: string;
  name: string;
  path: string | null;
  source: string;
  license: string;
  format: string;
  dimensions: string;
  purpose: string;
  usedIn: string[];
}

export const BRAND_CONFIG = {
  name: 'NityaDham',
  nativeName: 'नित्यधाम',
  tagline: 'Digital Pooja Ghar',
  logoStatus: 'typographic_wordmark_pending_human_design' as const,
  // Set to a local path under /public/brand/... once a human-designed approved logo is provided
  customLogoUrl: null as string | null,
} as const;

export const BRAND_ASSET_REGISTRY: BrandAssetRecord[] = [
  {
    id: 'nityadham-wordmark',
    name: 'NityaDham Editorial Wordmark',
    path: null,
    source: 'First-party typography (Cormorant Garamond / Noto Serif Devanagari)',
    license: 'Google Fonts OFL 1.1',
    format: 'Live Webfont Typography',
    dimensions: 'Scalable vector text',
    purpose: 'Primary temporary product identity (pending human-designed official emblem)',
    usedIn: ['UserShell', 'PublicSanctuaryLayout', 'AdminShell', 'SuperadminLogin'],
  },
  {
    id: 'diya-app-icon',
    name: 'Minimal Diya Geometric Favicon & PWA Icon',
    path: '/icons/diya.svg',
    source: 'Existing repository local asset (public/icons/diya.svg, copied to src/app/icon.svg)',
    license: 'First-party repository asset',
    format: 'SVG',
    dimensions: '128×128 (scalable)',
    purpose: 'Browser favicon and PWA manifest icon (not presented as a third-party brand logo)',
    usedIn: ['public/manifest.webmanifest', 'src/app/layout.tsx', 'src/app/icon.svg'],
  },
  {
    id: 'google-g-mark',
    name: 'Google "G" Identity Mark',
    path: null,
    source: 'Official Google Identity Brand Guidelines (standard 4-color SVG paths)',
    license: 'Google Brand Resource usage — permitted exclusively for Google Sign-In button',
    format: 'Inline SVG',
    dimensions: '18×18',
    purpose: 'Google OAuth 2.0 / OIDC sign-in button only',
    usedIn: ['src/app/(public)/login/page.tsx', 'src/app/(public)/register/page.tsx'],
  },
  {
    id: 'lucide-icons',
    name: 'Lucide UI Icon Library',
    path: 'lucide-react',
    source: 'Maintained open-source icon package (lucide-react)',
    license: 'ISC License',
    format: 'React SVG Components',
    dimensions: '14–24px stroke icons',
    purpose: 'Standard interface navigation, controls, and status iconography',
    usedIn: ['User Portal', 'Superadmin Portal'],
  },
];
