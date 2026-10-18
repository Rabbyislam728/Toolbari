// ToolBari "Precision Workbench" Design Tokens
export const workbenchTokens = {
  colors: {
    light: {
      bg: '#F4F1EA',           // Warm off-white paper
      bgAlt: '#ECE8DF',        // Secondary tactile paper
      surface: '#FAF8F5',      // Workbench tabletop
      card: '#FFFFFF',         // Card white
      border: '#E2DDD4',       // Technical rule line
      borderHover: '#C6BFB1',  // Active rule line
      ink: '#111111',          // Near-black ink
      inkSecondary: '#5A564D', // Monospace notes
      inkMuted: '#8A857A',     // Secondary details
      accent: '#FF5B1F',       // Signal Orange (1.5px focus/interactive only)
      accentHover: '#E04E18',
      accentLight: 'rgba(255, 91, 31, 0.08)',
      accentBorder: 'rgba(255, 91, 31, 0.35)',
    },
    dark: {
      bg: '#0C0C0E',           // Deep terminal ink
      bgAlt: '#141418',        // Secondary dark slab
      surface: '#18181D',      // Workbench slab
      card: '#1F1F25',         // Raised block
      border: '#2A2A33',       // Dark technical rule
      borderHover: '#42424E',  // Focused rule
      ink: '#F5F2EB',          // Warm bone white
      inkSecondary: '#A39F95', // Monospace notes
      inkMuted: '#6E6A62',     // Secondary details
      accent: '#FF5B1F',       // Signal Orange
      accentHover: '#FF733E',
      accentLight: 'rgba(255, 91, 31, 0.12)',
      accentBorder: 'rgba(255, 91, 31, 0.45)',
    },
  },
  typography: {
    fontDisplay: '"Fraunces", "Bricolage Grotesque", serif',
    fontHeading: '"Bricolage Grotesque", "Fraunces", sans-serif',
    fontMono: '"JetBrains Mono", monospace',
    fontBody: '"Inter", -apple-system, BlinkMacSystemFont, sans-serif',
  },
  motion: {
    curve: [0.22, 1, 0.36, 1] as const, // Custom crisp ease-out
    curveCss: 'cubic-bezier(0.22, 1, 0.36, 1)',
    durationFast: 0.18,
    durationBase: 0.28,
    durationSlow: 0.45,
  },
  radius: {
    sm: '4px',
    md: '6px',
    lg: '8px',
    xl: '12px',
  },
} as const;
