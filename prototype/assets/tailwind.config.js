// Shared Tailwind (Play CDN) config for the UI prototype.
// Brand colours mirror the app's green primary (oklch 0.65 0.15 150).
tailwind.config = {
    darkMode: 'class',
    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'system-ui', 'sans-serif'],
                mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
            },
            colors: {
                brand: {
                    50: '#effaf3',
                    100: '#d8f3e2',
                    200: '#b3e6c8',
                    300: '#80d2a6',
                    400: '#4cb880',
                    500: '#2f9e66',
                    600: '#21804f',
                    700: '#1c6642',
                    800: '#195137',
                    900: '#16432f',
                    950: '#0a251a',
                },
            },
            boxShadow: {
                soft: '0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px -4px rgb(0 0 0 / 0.08)',
            },
        },
    },
};
