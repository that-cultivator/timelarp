/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'rgb(var(--tl-ink) / <alpha-value>)',
        'ink-soft': 'rgb(var(--tl-ink-soft) / <alpha-value>)',
        muted: 'rgb(var(--tl-muted) / <alpha-value>)',
        paper: 'rgb(var(--tl-paper) / <alpha-value>)',
        surface: 'rgb(var(--tl-surface) / <alpha-value>)',
        'surface-2': 'rgb(var(--tl-surface-2) / <alpha-value>)',
        line: 'rgb(var(--tl-line) / <alpha-value>)',
        'line-strong': 'rgb(var(--tl-line-strong) / <alpha-value>)',
        clay: 'rgb(var(--tl-clay) / <alpha-value>)',
        'clay-dark': 'rgb(var(--tl-clay-dark) / <alpha-value>)',
        'clay-soft': 'rgb(var(--tl-clay-soft) / <alpha-value>)',
        moss: 'rgb(var(--tl-moss) / <alpha-value>)',
        'moss-dark': 'rgb(var(--tl-moss-dark) / <alpha-value>)',
        'moss-soft': 'rgb(var(--tl-moss-soft) / <alpha-value>)',
        butter: 'rgb(var(--tl-butter) / <alpha-value>)',
        'butter-soft': 'rgb(var(--tl-butter-soft) / <alpha-value>)',
        sky: 'rgb(var(--tl-sky) / <alpha-value>)',
        'sky-soft': 'rgb(var(--tl-sky-soft) / <alpha-value>)',
        plum: 'rgb(var(--tl-plum) / <alpha-value>)',
        'plum-soft': 'rgb(var(--tl-plum-soft) / <alpha-value>)',
        danger: 'rgb(var(--tl-danger) / <alpha-value>)',
        'danger-soft': 'rgb(var(--tl-danger-soft) / <alpha-value>)',
        success: 'rgb(var(--tl-success) / <alpha-value>)',
        'success-soft': 'rgb(var(--tl-success-soft) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"Manrope Variable"', 'Manrope', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono Variable"', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        card: '16px',
        control: '10px',
        tiny: '6px',
      },
      boxShadow: {
        card: '0 1px 2px rgb(27 26 23 / 0.04), 0 16px 40px -28px rgb(27 26 23 / 0.22)',
        lift: '0 2px 4px rgb(27 26 23 / 0.05), 0 24px 48px -24px rgb(27 26 23 / 0.28)',
        pop: '0 20px 60px -12px rgb(27 26 23 / 0.30)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.97)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'slide-in-right': {
          '0%': { transform: 'translateX(100%)' },
          '100%': { transform: 'translateX(0)' },
        },
        'slide-up': {
          '0%': { transform: 'translateY(100%)' },
          '100%': { transform: 'translateY(0)' },
        },
        'pulse-dot': {
          '0%, 100%': { opacity: '1', transform: 'scale(1)' },
          '50%': { opacity: '0.45', transform: 'scale(0.85)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.45s cubic-bezier(0.22, 1, 0.36, 1) both',
        'fade-in': 'fade-in 0.25s ease-out both',
        'scale-in': 'scale-in 0.25s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-up': 'slide-up 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-dot': 'pulse-dot 1.4s ease-in-out infinite',
      },
    },
  },
  plugins: [],
};
