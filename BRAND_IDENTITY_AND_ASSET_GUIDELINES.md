# Brand Identity & Authentic Asset Guidelines

## 1. Strict Real Logo Policy
NityaDham enforces a zero-tolerance policy against AI-generated logos and fabricated official brand marks across both the User Portal and the Superadmin Portal:
- **Zero AI-generated logos** or invented emblems are presented as official brand identities.
- **Zero fake third-party logos** for Google, OpenAI, Gemini, or any external organization.
- All brand assets are centralized in [brand.ts](file:///e:/Industry%20Grade%20projects/Spritual/src/config/brand.ts) via `BRAND_CONFIG` and `BRAND_ASSET_REGISTRY`.

## 2. Centralized Brand Configuration
- Product Name: **NityaDham** (`नित्यधाम`)
- Tagline: **Digital Pooja Ghar**
- Logo Status: `typographic_wordmark_pending_human_design`
- Replacement Hook: Set `BRAND_CONFIG.customLogoUrl` to a local path under `/public/brand/...` once an owner-approved, human-designed vector emblem is delivered.

## 3. Verified Asset Registry
Exact mirror of `BRAND_ASSET_REGISTRY` in [brand.ts](file:///e:/Industry%20Grade%20projects/Spritual/src/config/brand.ts):

| ID | Asset Name | Path / Package | Source | License / Usage | Format & Dimensions | Used In |
|---|---|---|---|---|---|---|
| `nityadham-wordmark` | NityaDham Editorial Wordmark | Live typography (`null`) | Cormorant Garamond / Noto Serif Devanagari | Google Fonts OFL 1.1 | Scalable vector text | `UserShell`, `PublicSanctuaryLayout`, `AdminShell`, `SuperadminLogin` |
| `diya-app-icon` | Minimal Diya Geometric Favicon & PWA Icon | `/icons/diya.svg` | First-party repository asset (also `src/app/icon.svg`) | First-party | SVG, 128×128 (scalable) | `manifest.webmanifest`, `layout.tsx`, `icon.svg` |
| `google-g-mark` | Google "G" Identity Mark | Inline SVG (`null`) | Official Google Identity Brand Guidelines (standard 4-color paths) | Google Brand Resource usage — Google Sign-In button only | Inline SVG, 18×18 | `(public)/login/page.tsx`, `(public)/register/page.tsx` |
| `lucide-icons` | Lucide UI Icon Library | `lucide-react` | Open-source package (`lucide-react`) | ISC License | React SVG, 14–24px | User Portal, Superadmin Portal |

Third-party AI providers (`OpenAI`, `Gemini`) are displayed via honest typographic badges (`ProviderBadge` in [BrandLogos.tsx](file:///e:/Industry%20Grade%20projects/Spritual/src/components/ui/BrandLogos.tsx)) until official downloadable SVG marks are cleared and stored locally.

## 4. Human Brand Designer Brief (For Future Official Emblem)
When commissioning the permanent official NityaDham logo from a human brand designer, provide this brief:
- **Concept**: A serene, timeless emblem blending architectural Indian simplicity (a subtle sanctum arch, lotus petal geometry, or minimal flame silhouette) with modern editorial restraint.
- **Required Deliverables**:
  1. Monochrome vector lockups (light background `#FAF7F1`, dark obsidian `#12100E`, and single-color embossing).
  2. Primary horizontal wordmark pairing the emblem with `NityaDham` (English) and `नित्यधाम` (Devanagari).
  3. Square app icon master (`1024×1024`) legible down to `16×16` favicon size.
  4. SVG masters with outlined strokes, no raster embeds, and no gradients required for legibility.
- **Integration**: Drop approved SVGs into `public/brand/` and point `BRAND_CONFIG.customLogoUrl` in [brand.ts](file:///e:/Industry%20Grade%20projects/Spritual/src/config/brand.ts) to the local file. No component rewrites required.
