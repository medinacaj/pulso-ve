import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: {
          DEFAULT: 'rgb(var(--surface) / <alpha-value>)',
          2: 'rgb(var(--surface-2) / <alpha-value>)',
        },
        primary: 'rgb(var(--primary) / <alpha-value>)',
        'on-primary': 'rgb(var(--on-primary) / <alpha-value>)',
        signal: '#ffd60a',
        ink: {
          DEFAULT: 'rgb(var(--ink) / <alpha-value>)',
          muted: 'rgb(var(--ink-muted) / <alpha-value>)',
        },
        border: 'rgb(var(--border) / <alpha-value>)',
        // Texto de enlace y de acento según el tema (ver globals.css).
        link: 'rgb(var(--link) / <alpha-value>)',
        accent: 'rgb(var(--accent) / <alpha-value>)',
        brand: {
          50: '#eef4f8',
          100: '#d6e6ee',
          200: '#adccdd',
          300: '#7aabc4',
          400: '#4a86a5',
          500: '#2c6483',
          600: '#1f4d68',
          700: '#173c53',
          800: '#12395b',
          900: '#0b1220',
          950: '#070c15',
        },
        // Antigua escala «pulse» reasignada a la identidad nueva: amarillo de señal
        // para trazos y barras; 700 es tinta (solo como fondo con texto claro).
        pulse: {
          400: '#ffe14d',
          500: '#ffd60a',
          600: '#e0b800',
          700: '#141414',
        },
        status: {
          normal: 'rgb(var(--status-normal) / <alpha-value>)',
          elevated: 'rgb(var(--status-elevated) / <alpha-value>)',
          incident: 'rgb(var(--status-incident) / <alpha-value>)',
          unknown: 'rgb(var(--status-unknown) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'sans-serif'],
        body: ['var(--font-body)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      animation: {
        'pulse-line': 'pulseLine 2.4s ease-in-out infinite',
      },
      keyframes: {
        pulseLine: {
          '0%, 100%': { transform: 'scaleY(1)' },
          '50%': { transform: 'scaleY(1.4)' },
        },
      },
    },
  },
  plugins: [],
};

export default config;
