import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class', '[data-theme="evening"]'],
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Core sanctuary pigments
        parchment: '#FAF7F1',
        cotton: '#F3EBDD',
        stone: '#211B17',
        charcoal: '#2A221C',
        kumkum: '#C74732',
        gold: '#C59A45',
        saffron: '#D98A36',
        sandalwood: '#8B6951',
        maroon: '#7A2422',
        // Semantic tokens (switch cleanly between Day, Evening, and Admin Obsidian)
        'bg-page': 'var(--bg-page)',
        'bg-surface': 'var(--bg-surface)',
        'bg-elevated': 'var(--bg-elevated)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-muted': 'var(--text-muted)',
        'border-subtle': 'var(--border-subtle)',
        'border-strong': 'var(--border-strong)',
        'accent-primary': 'var(--accent-primary)',
        'accent-primary-hover': 'var(--accent-primary-hover)',
        'accent-gold': 'var(--accent-gold)',
        'accent-saffron': 'var(--accent-saffron)',
        'accent-sandalwood': 'var(--accent-sandalwood)',
        'accent-maroon': 'var(--accent-maroon)',
      },
      fontFamily: {
        display: ['var(--font-cormorant)', 'Georgia', 'serif'],
        serif: ['var(--font-lora)', 'Georgia', 'serif'],
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        devanagari: ['var(--font-noto-devanagari)', 'var(--font-tiro-devanagari)', 'var(--font-noto-sans-devanagari)', 'serif'],
        eczar: ['var(--font-eczar)', 'serif'],
      },
      boxShadow: {
        sanctuary: '0 6px 28px -8px rgba(33, 27, 23, 0.08), 0 1px 3px rgba(33, 27, 23, 0.04)',
        diya: '0 0 32px -6px rgba(217, 138, 54, 0.24)',
        panel: '0 12px 36px -12px rgba(18, 16, 14, 0.28)',
      },
    },
  },
  plugins: [],
};

export default config;
