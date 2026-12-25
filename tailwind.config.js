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
        obsidian: '#0B0D12',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        feed: ['"Inter Variable"', 'Inter', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'Helvetica', 'Arial', 'sans-serif'],
        display: ['"Unbounded Variable"', 'Unbounded', '"Inter Variable"', 'Inter', 'ui-sans-serif', 'sans-serif'],
        // Legacy alias: editorial headings now use the Unbounded display face.
        serif: ['"Unbounded Variable"', 'Unbounded', '"Inter Variable"', 'Inter', 'ui-sans-serif', 'sans-serif'],
        mono: ['"Spline Sans Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        card: '18px',
        control: '11px',
        tiny: '6px',
      },
      boxShadow: {
        card: '0 1px 2px rgb(24 20 18 / 0.04), 0 16px 40px -28px rgb(24 20 18 / 0.22)',
        lift: '0 2px 4px rgb(24 20 18 / 0.05), 0 24px 48px -24px rgb(24 20 18 / 0.28)',
        pop: '0 20px 60px -12px rgb(24 20 18 / 0.32)',
        vermilion: '0 8px 22px -10px rgb(181 29 4 / 0.65)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pop: {
          '0%': { opacity: '0', transform: 'translateY(-4px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'pop-up': {
          '0%': { opacity: '0', transform: 'translateY(4px) scale(0.97)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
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
        'rec-blink': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.25' },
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
        pop: 'pop 0.16s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pop-up': 'pop-up 0.16s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-in-right': 'slide-in-right 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
        'slide-up': 'slide-up 0.3s cubic-bezier(0.22, 1, 0.36, 1) both',
        'pulse-dot': 'pulse-dot 1.4s ease-in-out infinite',
        'rec-blink': 'rec-blink 1.1s steps(2, start) infinite',
      },
    },
  },
  plugins: [],
};
