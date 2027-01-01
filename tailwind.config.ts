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
        parchment: '#FAF6F0',
        cotton: '#F5EFE6',
        stone: '#1A1512',
        charcoal: '#241D18',
        kumkum: '#C83E2B',
        gold: '#D99B26',
        saffron: '#E86A17',
        sandalwood: '#B99A62',
        'bg-page': 'var(--bg-page)',
        'bg-surface': 'var(--bg-surface)',
        'bg-elevated': 'var(--bg-elevated)',
        'text-primary': 'var(--text-primary)',
        'text-secondary': 'var(--text-secondary)',
        'text-muted': 'var(--text-muted)',
        'border-subtle': 'var(--border-subtle)',
        'accent-primary': 'var(--accent-primary)',
        'accent-gold': 'var(--accent-gold)',
        'accent-saffron': 'var(--accent-saffron)',
      },
      fontFamily: {
        display: ['var(--font-cormorant)', 'Georgia', 'serif'],
        serif: ['var(--font-lora)', 'Georgia', 'serif'],
        sans: ['var(--font-jakarta)', 'system-ui', 'sans-serif'],
        devanagari: ['var(--font-noto-devanagari)', 'var(--font-tiro-devanagari)', 'serif'],
        eczar: ['var(--font-eczar)', 'serif'],
      },
      boxShadow: {
        sanctuary: '0 4px 24px -4px rgba(26, 21, 18, 0.08)',
        diya: '0 0 28px -4px rgba(232, 106, 23, 0.28)',
      },
    },
  },
  plugins: [],
};

export default config;
