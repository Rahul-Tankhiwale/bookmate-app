import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import AutoStoriesOutlinedIcon from '@mui/icons-material/AutoStoriesOutlined';
import CameraAltOutlinedIcon from '@mui/icons-material/CameraAltOutlined';
import ExploreOutlinedIcon from '@mui/icons-material/ExploreOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import MapOutlinedIcon from '@mui/icons-material/MapOutlined';
import PeopleOutlineIcon from '@mui/icons-material/PeopleOutline';
import QrCode2Icon from '@mui/icons-material/QrCode2';
import SavingsOutlinedIcon from '@mui/icons-material/SavingsOutlined';
import StarOutlinedIcon from '@mui/icons-material/StarOutlined';
import VerifiedUserOutlinedIcon from '@mui/icons-material/VerifiedUserOutlined';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid2,
  Stack,
  Typography,
  keyframes,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import step3Img from '../assets/how-it-works/step3-communicate.jpg';
import { AnimatedLogo } from '../components/common/AnimatedLogo.jsx';
import { PageSeo } from '../components/common/PageSeo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const fadeSlideUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(18px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

const floatCardSlow = keyframes`
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(-7px);
  }
`;

const floatCardReverse = keyframes`
  0%, 100% {
    transform: translateY(0px);
  }
  50% {
    transform: translateY(6px);
  }
`;

const FEATURES = [
  {
    icon: <MapOutlinedIcon color="primary" fontSize="large" />,
    title: 'Privacy-Safe Neighborhood Map',
    desc: 'Switch between Grid and Leaflet OpenStreetMap views with blurred ~900 m zones and Same PIN / Same City badges—never exact home pins.',
  },
  {
    icon: <CameraAltOutlinedIcon color="secondary" fontSize="large" />,
    title: 'Live Camera AI Scan & ISBN Auto-Fill',
    desc: 'Point your camera at any book cover (even regional books without an ISBN) or look up an ISBN to auto-fill details and catch duplicate listings.',
  },
  {
    icon: <QrCode2Icon color="primary" fontSize="large" />,
    title: '4-Digit OTP & QR Handover Proof',
    desc: 'Confirm physical handovers and returns with unique 4-digit OTP codes and scannable QR codes backed by atomic reservations.',
  },
  {
    icon: <AutoAwesomeOutlinedIcon color="secondary" fontSize="large" />,
    title: 'Quick AI Overview & Request Notes',
    desc: 'Read cached Reading Vibe & Pace summaries on any book and send polite, tailored borrow or exchange notes in one click.',
  },
  {
    icon: <WhatsAppIcon color="success" fontSize="large" />,
    title: 'Privacy-First WhatsApp & Email',
    desc: 'Instant platform + email alerts and 1-click WhatsApp chat unlocked strictly when needed—never exposed publicly or after rejection.',
  },
  {
    icon: <StarOutlinedIcon color="secondary" fontSize="large" />,
    title: 'Public Shelves, Reviews & Disputes',
    desc: 'Share your personal Public Reader Shelf QR code in local groups, build 1–5 star Trust Badges, and rely on moderated dispute resolution.',
  },
];

const HIGHLIGHTS = [
  { label: 'Discovery Radius', value: '10 km Default' },
  { label: 'Map Privacy', value: '~900 m Zones' },
  { label: 'In-Person Proof', value: 'OTP & QR' },
  { label: 'Community Cost', value: '₹0 Free' },
];

const QUICK_FLOW = [
  { num: '01', title: 'Set PIN or GPS', desc: 'Join free with blurred area privacy & WhatsApp guard.' },
  { num: '02', title: 'Scan & List', desc: 'Live camera AI cover scan, ISBN auto-fill & duplicate check.' },
  { num: '03', title: 'Connect Safely', desc: 'Draft request notes, get email alerts & unlock WhatsApp.' },
  { num: '04', title: 'Verify & Review', desc: 'Confirm handover/return with 4-digit OTP & earn trust stars.' },
];

export default function LandingPage() {
  const { isAuthenticated } = useAuth();
  const origin =
    import.meta.env.VITE_SITE_URL?.trim().replace(/\/+$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://bookmate-app.pages.dev');

  return (
    <Stack spacing={5}>
      <PageSeo
        title="BookMate — Discover, Borrow & Exchange Nearby Books"
        description="Discover, borrow, and exchange physical books with verified readers near you. Features AI cover scanning, blurred neighborhood map zones, 4-digit OTP/QR handovers, and WhatsApp coordination."
        canonicalPath="/"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'WebSite',
          name: 'BookMate',
          url: origin,
          description:
            'Local peer-to-peer book sharing, borrowing, and exchange platform with AI cover scanning, OTP/QR handover verification, and privacy-safe neighborhood discovery.',
          potentialAction: {
            '@type': 'SearchAction',
            target: `${origin}/explore?q={search_term_string}`,
            'query-input': 'required name=search_term_string',
          },
        }}
      />

      <Box
        sx={{
          position: 'relative',
          overflow: 'hidden',
          bgcolor: 'surface.heroBg',
          color: 'white',
          borderRadius: 4,
          p: { xs: 3, sm: 4.5, md: 6 },
          backgroundImage:
            'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.24) 0%, transparent 45%), radial-gradient(circle at 12% 85%, rgba(82, 183, 136, 0.26) 0%, transparent 45%)',
        }}
      >
        <Grid2 container spacing={4} alignItems="center">
          <Grid2
            size={{ xs: 12, md: 7 }}
            sx={{
              animation: `${fadeSlideUp} 0.65s ease-out both`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          >
            <Chip
              icon={<LocationOnOutlinedIcon sx={{ color: '#FCD34D !important' }} />}
              label="Smart Local Book Sharing · Borrow & Exchange"
              sx={{
                mb: 2,
                bgcolor: 'rgba(255,255,255,0.12)',
                color: '#FEF3C7',
                border: '1px solid rgba(252, 211, 77, 0.35)',
                fontWeight: 600,
              }}
            />

            <Typography variant="h3" component="h1" gutterBottom sx={{ lineHeight: 1.18 }}>
              Discover, Borrow &amp; Exchange Books Near You
            </Typography>

            <Typography
              variant="h6"
              sx={{
                opacity: 0.92,
                mb: 3,
                fontWeight: 400,
                fontSize: { xs: '1rem', md: '1.14rem' },
                maxWidth: 610,
              }}
            >
              Turn idle bookshelves into a trusted neighborhood library. Scan covers with AI in
              seconds, explore neighbors in your PIN code, verify meetups with 4-digit OTPs, and
              save money on every read.
            </Typography>

            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 3 }}>
              <Chip
                size="small"
                icon={<CameraAltOutlinedIcon sx={{ color: '#FDE68A !important' }} />}
                label="Live AI Cover Scan"
                sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: 'white' }}
              />
              <Chip
                size="small"
                icon={<QrCode2Icon sx={{ color: '#A7F3D0 !important' }} />}
                label="OTP & QR Handovers"
                sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: 'white' }}
              />
              <Chip
                size="small"
                icon={<PeopleOutlineIcon sx={{ color: '#BFDBFE !important' }} />}
                label="Shareable Reader Shelves"
                sx={{ bgcolor: 'rgba(255,255,255,0.12)', color: 'white' }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
              <Button
                variant="contained"
                color="secondary"
                size="large"
                startIcon={<ExploreOutlinedIcon />}
                component={RouterLink}
                to="/explore"
                sx={{
                  px: 3,
                  py: 1.25,
                  transition: 'transform 180ms ease',
                  '&:hover': { transform: 'translateY(-2px)' },
                }}
              >
                Explore Nearby Books
              </Button>

              <Button
                variant="outlined"
                color="inherit"
                size="large"
                endIcon={<ArrowForwardIcon />}
                component={RouterLink}
                to={isAuthenticated ? '/dashboard' : '/register'}
                sx={{
                  borderColor: 'rgba(255,255,255,0.5)',
                  '&:hover': { borderColor: '#FFFFFF', bgcolor: 'rgba(255,255,255,0.08)' },
                }}
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Account'}
              </Button>

              <Button
                variant="text"
                color="inherit"
                size="large"
                component={RouterLink}
                to="/how-it-works"
              >
                How This Platform Works
              </Button>
            </Stack>
          </Grid2>

          <Grid2
            size={{ xs: 12, md: 5 }}
            sx={{
              animation: `${fadeSlideUp} 0.85s ease-out 0.12s both`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          >
            <Box
              sx={{
                p: { xs: 2.5, sm: 3 },
                borderRadius: 3,
                bgcolor: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                backdropFilter: 'blur(8px)',
              }}
            >
              <Stack spacing={2} alignItems="center">
                <AnimatedLogo
                  height={{ xs: 36, sm: 44 }}
                  floating
                  glow
                  sx={{ px: 2, py: 1, borderRadius: 2 }}
                />

                <Box
                  sx={{
                    width: '100%',
                    p: 2,
                    borderRadius: 2.5,
                    bgcolor: 'background.paper',
                    color: 'text.primary',
                    boxShadow: '0 10px 26px rgba(0,0,0,0.22)',
                    animation: `${floatCardSlow} 5s ease-in-out infinite`,
                    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                  }}
                >
                  <Stack
                    direction="row"
                    justifyContent="space-between"
                    alignItems="center"
                    flexWrap="wrap"
                    gap={0.5}
                    sx={{ mb: 0.75 }}
                  >
                    <Chip label="Available · 1.4 km · Same PIN" size="small" color="success" />
                    <Chip
                      icon={<VerifiedUserOutlinedIcon sx={{ fontSize: 14 }} />}
                      label="4.9 ★ Trusted"
                      size="small"
                      color="secondary"
                      variant="outlined"
                    />
                  </Stack>
                  <Typography variant="subtitle1" fontWeight={700}>
                    Effective Java (3rd Edition)
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    Shared by Priya · Like New · Borrow or Exchange
                  </Typography>
                  <Stack direction="row" spacing={0.75} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={<AutoAwesomeOutlinedIcon sx={{ fontSize: 14 }} />}
                      label="Quick AI Overview"
                    />
                    <Chip
                      size="small"
                      variant="outlined"
                      icon={<QrCode2Icon sx={{ fontSize: 14 }} />}
                      label="OTP Verified"
                    />
                  </Stack>
                </Box>

                <Box
                  sx={{
                    width: '100%',
                    p: 1.75,
                    borderRadius: 2.5,
                    bgcolor: 'surface.mintBg',
                    color: 'text.primary',
                    border: '1px solid',
                    borderColor: 'surface.mintBorder',
                    animation: `${floatCardReverse} 5.4s ease-in-out infinite`,
                    '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
                  }}
                >
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <WhatsAppIcon color="success" />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={700}>
                        Reserved · Handover Code: 4821
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        72h reservation active · 1-click WhatsApp handover chat unlocked.
                      </Typography>
                    </Box>
                  </Stack>
                </Box>
              </Stack>
            </Box>
          </Grid2>
        </Grid2>
      </Box>

      <Grid2 container spacing={2}>
        {HIGHLIGHTS.map((item, idx) => (
          <Grid2
            key={item.label}
            size={{ xs: 6, md: 3 }}
            sx={{
              animation: `${fadeSlideUp} 0.55s ease-out ${0.08 * (idx + 1)}s both`,
              '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
            }}
          >
            <Card sx={{ textAlign: 'center', height: '100%' }}>
              <CardContent sx={{ py: 2.5 }}>
                <Typography variant="h5" fontWeight={700} color="primary.main">
                  {item.value}
                </Typography>
                <Typography variant="caption" color="text.secondary" fontWeight={600}>
                  {item.label}
                </Typography>
              </CardContent>
            </Card>
          </Grid2>
        ))}
      </Grid2>

      <Grid2 container spacing={3}>
        <Grid2 size={{ xs: 12, md: 6 }}>
          <Card
            sx={{
              height: '100%',
              bgcolor: 'surface.accent',
              borderColor: 'surface.accentBorder',
            }}
          >
            <CardContent sx={{ p: { xs: 3, md: 3.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <AutoFixHighIcon color="secondary" />
                <Chip label="AI + Open Library" size="small" color="secondary" />
              </Stack>
              <Typography variant="h5" gutterBottom>
                List Books in Seconds With AI &amp; Duplicate Guard
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.7 }}>
                Point your live camera or upload a cover photo—even for local textbooks without an
                ISBN—and BookMate fills Title, Author, Category, Description, and Condition. Plus,
                smart duplicate detection checks ISBN-10/13, similar titles, and Inactive copies
                before you submit.
              </Typography>
              <Button
                variant="outlined"
                color="primary"
                component={RouterLink}
                to={isAuthenticated ? '/books/new' : '/register'}
              >
                {isAuthenticated ? 'Try Smart Book Listing' : 'Start Listing Free'}
              </Button>
            </CardContent>
          </Card>
        </Grid2>

        <Grid2 size={{ xs: 12, md: 6 }}>
          <Card
            sx={{
              height: '100%',
              bgcolor: 'surface.warmBg',
              borderColor: 'surface.warmBorder',
            }}
          >
            <CardContent sx={{ p: { xs: 3, md: 3.5 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                <SavingsOutlinedIcon color="primary" />
                <Chip label="Local Impact & Shelves" size="small" color="primary" />
              </Stack>
              <Typography variant="h5" gutterBottom>
                Track Savings, Deadlines &amp; Neighbors Near You
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.7 }}>
                On login, your Dashboard highlights Active Readers Near You in your PIN or city,
                clickable nearby genre chips, 72-hour handover countdowns, due-date reminders, and
                your personal money saved—while every reader gets a shareable Public Shelf QR code.
              </Typography>
              <Button variant="outlined" color="secondary" component={RouterLink} to="/explore">
                Discover Nearby Shelves
              </Button>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>

      <Box>
        <Box sx={{ textAlign: 'center', mb: 3 }}>
          <Typography variant="h4" gutterBottom>
            Built for Safe Local Book Sharing
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 660, mx: 'auto' }}>
            Every workflow is engineered for real-world trust—from privacy-safe map discovery and
            AI cover scanning to 4-digit OTP handovers and peer reviews.
          </Typography>
        </Box>

        <Grid2 container spacing={3}>
          {FEATURES.map((feature, idx) => (
            <Grid2
              key={feature.title}
              size={{ xs: 12, sm: 6, md: 4 }}
              sx={{
                animation: `${fadeSlideUp} 0.6s ease-out ${0.07 * (idx + 1)}s both`,
                '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
              }}
            >
              <Card
                sx={{
                  height: '100%',
                  transition: 'transform 220ms ease, box-shadow 220ms ease, border-color 220ms ease',
                  '&:hover': {
                    transform: 'translateY(-6px)',
                    borderColor: 'secondary.main',
                    boxShadow: '0 10px 24px rgba(0,0,0,0.1)',
                  },
                  '@media (prefers-reduced-motion: reduce)': {
                    transition: 'none',
                    '&:hover': { transform: 'none' },
                  },
                }}
              >
                <CardContent sx={{ p: 3 }}>
                  {feature.icon}
                  <Typography variant="h6" sx={{ mt: 1.5 }} gutterBottom>
                    {feature.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.65 }}>
                    {feature.desc}
                  </Typography>
                </CardContent>
              </Card>
            </Grid2>
          ))}
        </Grid2>
      </Box>

      <Box>
        <Typography variant="h5" align="center" gutterBottom>
          From Shelf to Handover in 4 Simple Steps
        </Typography>
        <Grid2 container spacing={2} sx={{ mt: 1 }}>
          {QUICK_FLOW.map((step) => (
            <Grid2 key={step.num} size={{ xs: 12, sm: 6, md: 3 }}>
              <Card sx={{ height: '100%' }}>
                <CardContent>
                  <Typography variant="overline" color="secondary.main" fontWeight={800}>
                    Step {step.num}
                  </Typography>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    {step.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {step.desc}
                  </Typography>
                </CardContent>
              </Card>
            </Grid2>
          ))}
        </Grid2>
      </Box>

      <Card
        sx={{
          overflow: 'hidden',
          bgcolor: 'surface.accent',
          borderColor: 'surface.accentBorder',
        }}
      >
        <Grid2 container alignItems="center">
          <Grid2 size={{ xs: 12, md: 5 }}>
            <Box
              component="img"
              src={step3Img}
              alt="Readers communicating safely via BookMate notifications, email, and WhatsApp"
              sx={{
                width: '100%',
                height: { xs: 210, md: 260 },
                objectFit: 'cover',
                display: 'block',
              }}
            />
          </Grid2>
          <Grid2 size={{ xs: 12, md: 7 }}>
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                <AutoStoriesOutlinedIcon color="primary" />
                <Typography variant="overline" color="primary.main" fontWeight={700}>
                  Complete Illustrated Walkthrough
                </Typography>
              </Stack>
              <Typography variant="h5" gutterBottom>
                New to BookMate? See Every Step in Detail
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5, lineHeight: 1.7 }}>
                Walk through our 4 illustrated steps covering neighborhood matching, AI cover
                scanning, privacy-safe WhatsApp handovers, 4-digit OTP &amp; QR verification, and
                peer trust ratings.
              </Typography>
              <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
                <Button
                  variant="contained"
                  color="primary"
                  endIcon={<ArrowForwardIcon />}
                  component={RouterLink}
                  to="/how-it-works"
                >
                  View How It Works
                </Button>
                <Button variant="outlined" component={RouterLink} to="/explore">
                  Browse Books
                </Button>
              </Stack>
            </CardContent>
          </Grid2>
        </Grid2>
      </Card>
    </Stack>
  );
}
