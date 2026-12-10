import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import { Box, Container, Divider, Grid2, Link, Stack, Typography } from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { AnimatedLogo } from '../common/AnimatedLogo.jsx';

export function Footer() {
  const { isAuthenticated } = useAuth();

  return (
    <Box
      component="footer"
      sx={{
        mt: 'auto',
        bgcolor: 'surface.heroBg',
        color: 'rgba(255, 255, 255, 0.9)',
        pt: 5,
        pb: 3,
        borderTop: '4px solid',
        borderColor: 'secondary.main',
      }}
    >
      <Container maxWidth="lg">
        <Grid2 container spacing={4}>
          <Grid2 size={{ xs: 12, md: 4 }}>
            <Box
              component={RouterLink}
              to="/"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                mb: 1.5,
                textDecoration: 'none',
              }}
            >
              <AnimatedLogo height={34} />
            </Box>
            <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.78)', lineHeight: 1.7 }}>
              Discover, borrow, and exchange books with readers near you. Built for local
              communities with privacy-first discovery, safe reservations, and direct WhatsApp
              coordination.
            </Typography>
          </Grid2>

          <Grid2 size={{ xs: 6, sm: 4, md: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} color="white" gutterBottom>
              Explore
            </Typography>
            <Stack spacing={1}>
              <Link component={RouterLink} to="/explore" color="inherit" underline="hover" variant="body2">
                Browse Nearby Books
              </Link>
              <Link component={RouterLink} to="/how-it-works" color="inherit" underline="hover" variant="body2">
                How It Works
              </Link>
              <Link
                component={RouterLink}
                to={isAuthenticated ? '/books/new' : '/register'}
                color="inherit"
                underline="hover"
                variant="body2"
              >
                {isAuthenticated ? 'Add a Book' : 'Create Free Account'}
              </Link>
              <Link
                component={RouterLink}
                to={isAuthenticated ? '/dashboard' : '/login'}
                color="inherit"
                underline="hover"
                variant="body2"
              >
                {isAuthenticated ? 'My Dashboard' : 'Sign In'}
              </Link>
            </Stack>
          </Grid2>

          <Grid2 size={{ xs: 6, sm: 4, md: 2.5 }}>
            <Typography variant="subtitle2" fontWeight={700} color="white" gutterBottom>
              Company & Help
            </Typography>
            <Stack spacing={1}>
              <Link
                component={RouterLink}
                to="/about"
                color="inherit"
                underline="hover"
                variant="body2"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <InfoOutlinedIcon sx={{ fontSize: 16 }} />
                About Us
              </Link>
              <Link
                component={RouterLink}
                to="/how-it-works"
                color="inherit"
                underline="hover"
                variant="body2"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <MapOutlinedIcon sx={{ fontSize: 16 }} />
                How It Works
              </Link>
              <Link
                component={RouterLink}
                to="/faq"
                color="inherit"
                underline="hover"
                variant="body2"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <HelpOutlineIcon sx={{ fontSize: 16 }} />
                FAQ
              </Link>
              <Link
                component={RouterLink}
                to="/contact"
                color="inherit"
                underline="hover"
                variant="body2"
                sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75 }}
              >
                <EmailOutlinedIcon sx={{ fontSize: 16 }} />
                Contact Us
              </Link>
            </Stack>
          </Grid2>

          <Grid2 size={{ xs: 12, sm: 4, md: 3 }}>
            <Typography variant="subtitle2" fontWeight={700} color="white" gutterBottom>
              Safe Sharing Promise
            </Typography>
            <Typography variant="body2" sx={{ color: 'rgba(255, 255, 255, 0.78)', lineHeight: 1.6 }}>
              Exact home coordinates are never exposed publicly. WhatsApp chat links are shared
              only when needed to coordinate a request or confirmed handover.
            </Typography>
          </Grid2>
        </Grid2>

        <Divider sx={{ my: 3, borderColor: 'rgba(255, 255, 255, 0.16)' }} />

        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1}
        >
          <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.72)' }}>
            © {new Date().getFullYear()} BookMate — Local Book Sharing, Borrowing & Exchange Platform
          </Typography>
          <Typography variant="caption" sx={{ color: 'rgba(255, 255, 255, 0.72)' }}>
            Search by LocationIQ.com · © OpenStreetMap contributors
          </Typography>
        </Stack>
      </Container>
    </Box>
  );
}
