/** Цвета берутся из CSS-переменных — тех же, что и переменные в Figma (Theme · Light / Theme · Dark). */
const v = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        app: v('bg-app'), surface: v('bg-surface'), subtle: v('bg-subtle'),
        brand: { DEFAULT: v('bg-brand'), subtle: v('bg-brand-subtle'), text: v('text-brand') },
        success: { DEFAULT: v('status-success'), subtle: v('bg-success-subtle') },
        danger: { DEFAULT: v('status-danger'), subtle: v('bg-danger-subtle') },
        warning: { DEFAULT: v('status-warning'), subtle: v('bg-warning-subtle') },
        ink: { DEFAULT: v('text-primary'), muted: v('text-secondary'), 'on-brand': v('text-on-brand') },
        line: { DEFAULT: v('border-default'), strong: v('border-strong'), focus: v('border-focus') },
        chart: { 1: v('chart-1'), 2: v('chart-2'), 3: v('chart-3'), 4: v('chart-4') },
      },
      borderRadius: { sm: '6px', md: '10px', lg: '14px', xl: '20px' },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
      boxShadow: {
        card: '0 1px 3px rgb(15 23 42 / 0.06), 0 4px 12px -2px rgb(15 23 42 / 0.06)',
        modal: '0 20px 40px -8px rgb(15 23 42 / 0.18)',
      },
    },
  },
  plugins: [],
};
