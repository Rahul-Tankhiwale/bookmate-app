import { Box, keyframes } from '@mui/material';
import bookMateLogo from '../../assets/bookmate-logo.png';

const floatGentle = keyframes`
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-4px);
  }
`;

const sheenSweep = keyframes`
  0% {
    transform: translateX(-140%) skewX(-20deg);
  }
  45%, 100% {
    transform: translateX(240%) skewX(-20deg);
  }
`;

const pulseHalo = keyframes`
  0%, 100% {
    box-shadow: 0 4px 14px rgba(27, 67, 50, 0.16), 0 0 0 0 rgba(245, 158, 11, 0.35);
  }
  50% {
    box-shadow: 0 8px 22px rgba(27, 67, 50, 0.24), 0 0 0 6px rgba(245, 158, 11, 0);
  }
`;

export function AnimatedLogo({
  height = { xs: 24, sm: 30 },
  floating = false,
  glow = false,
  sx = {},
}) {
  return (
    <Box
      sx={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        bgcolor: '#FFFFFF',
        borderRadius: 1.75,
        px: { xs: 0.9, sm: 1.35 },
        py: 0.45,
        boxShadow: '0 2px 6px rgba(0,0,0,0.14)',
        transition: 'transform 220ms ease, box-shadow 220ms ease',
        ...(floating && {
          animation: `${floatGentle} 4s ease-in-out infinite`,
        }),
        ...(glow && {
          animation: `${floating ? `${floatGentle} 4s ease-in-out infinite, ` : ''}${pulseHalo} 3.2s ease-in-out infinite`,
        }),
        '&::after': {
          content: '""',
          position: 'absolute',
          top: 0,
          left: 0,
          width: '45%',
          height: '100%',
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.65) 50%, rgba(255,255,255,0) 100%)',
          animation: `${sheenSweep} 5.5s ease-in-out infinite`,
          pointerEvents: 'none',
        },
        '&:hover': {
          transform: 'scale(1.04) translateY(-1px)',
          boxShadow: '0 6px 16px rgba(217, 119, 6, 0.28)',
        },
        '@media (prefers-reduced-motion: reduce)': {
          animation: 'none',
          '&::after': { animation: 'none' },
          transition: 'none',
        },
        ...sx,
      }}
    >
      <Box
        component="img"
        src={bookMateLogo}
        alt="BookMate"
        sx={{
          position: 'relative',
          zIndex: 1,
          height,
          width: 'auto',
          display: 'block',
          objectFit: 'contain',
        }}
      />
    </Box>
  );
}
