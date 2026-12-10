import { createTheme, responsiveFontSizes } from '@mui/material/styles';

export function createAppTheme(mode = 'light') {
  const isDark = mode === 'dark';

  const baseTheme = createTheme({
    palette: {
      mode,
      primary: isDark
        ? {
            main: '#52B788',
            light: '#74C69D',
            dark: '#2D6A4F',
            contrastText: '#081C15',
          }
        : {
            main: '#1B4332',
            light: '#2D6A4F',
            dark: '#081C15',
            contrastText: '#FFFFFF',
          },
      secondary: {
        main: isDark ? '#F59E0B' : '#D97706',
        light: isDark ? '#FBBF24' : '#F59E0B',
        dark: '#B45309',
      },
      background: isDark
        ? {
            default: '#0F1714',
            paper: '#16221D',
          }
        : {
            default: '#FAF9F6',
            paper: '#FFFFFF',
          },
      text: isDark
        ? {
            primary: '#F3F4F6',
            secondary: '#A3B1AB',
          }
        : {
            primary: '#1F2937',
            secondary: '#4B5563',
          },
      divider: isDark ? 'rgba(255, 255, 255, 0.12)' : '#EAE7E1',
      surface: isDark
        ? {
            heroBg: '#133124',
            muted: '#1E2D27',
            accent: '#1A2B24',
            accentBorder: '#2D4A3E',
            warmBg: '#2B2313',
            warmBorder: '#5C481C',
            warmText: '#FCD34D',
            mintBg: '#132A21',
            mintBorder: '#245240',
            unread: '#192E25',
            border: 'rgba(255, 255, 255, 0.12)',
          }
        : {
            heroBg: '#1B4332',
            muted: '#EEF2EF',
            accent: '#F0F5F1',
            accentBorder: '#D8E6DC',
            warmBg: '#FFFBEB',
            warmBorder: '#FCD34D',
            warmText: '#92400E',
            mintBg: '#ECFDF5',
            mintBorder: '#A7F3D0',
            unread: '#F0FDF4',
            border: '#EAE7E1',
          },
    },
    typography: {
      fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      h1: { fontFamily: '"Merriweather", Georgia, serif', fontWeight: 700 },
      h2: { fontFamily: '"Merriweather", Georgia, serif', fontWeight: 700 },
      h3: { fontFamily: '"Merriweather", Georgia, serif', fontWeight: 700 },
      h4: { fontFamily: '"Merriweather", Georgia, serif', fontWeight: 700 },
      h5: { fontWeight: 600 },
      h6: { fontWeight: 600 },
    },
    shape: {
      borderRadius: 10,
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          'html, body': {
            overflowX: 'clip',
            maxWidth: '100%',
          },
          img: {
            maxWidth: '100%',
          },
        },
      },
      MuiAppBar: {
        styleOverrides: {
          root: {
            backgroundColor: isDark ? '#133124' : '#1B4332',
            color: '#FFFFFF',
            backgroundImage: 'none',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            textTransform: 'none',
            fontWeight: 600,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            boxShadow: isDark
              ? '0 2px 12px rgba(0,0,0,0.35)'
              : '0 2px 10px rgba(0,0,0,0.06)',
            border: isDark
              ? '1px solid rgba(255, 255, 255, 0.1)'
              : '1px solid #EAE7E1',
            backgroundImage: 'none',
          },
        },
      },
    },
  });

  return responsiveFontSizes(baseTheme);
}

export const theme = createAppTheme('light');
