/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Revora 2026 Editorial Esports Palette (mirrored from Android Theme.kt / Color.kt)
        canvas: '#0A0E14',
        surface: '#111722',
        elevated: '#18202F',
        line: '#1F2A3D',
        'line-strong': '#2A374E',
        ink: {
          DEFAULT: '#F4F7FB',
          secondary: '#9BA8BE',
          muted: '#64748B',
        },
        accent: {
          DEFAULT: '#0095F6',
          hover: '#1A9FF7',
          subtle: 'rgba(0, 149, 246, 0.12)',
        },
        status: {
          success: '#10B981',
          warning: '#F59E0B',
          danger: '#EF4444',
          neutral: '#9CA3AF',
        },
      },
      fontFamily: {
        sans: [
          'Inter',
          'ui-sans-serif',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'Roboto',
          'sans-serif',
        ],
        mono: [
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'Monaco',
          'Consolas',
          'monospace',
        ],
      },
      borderRadius: {
        card: '10px',
        control: '8px',
      },
      maxWidth: {
        shell: '1240px',
      },
    },
  },
  plugins: [],
};
