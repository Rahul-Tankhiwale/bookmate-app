import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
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
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import step1Img from '../assets/how-it-works/step1-location.jpg';
import step2Img from '../assets/how-it-works/step2-discover.jpg';
import step3Img from '../assets/how-it-works/step3-communicate.jpg';
import step4Img from '../assets/how-it-works/step4-exchange.jpg';
import { PageSeo } from '../components/common/PageSeo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const WORKFLOW_STEPS = [
  {
    step: 'Step 1',
    badge: 'Account & Local Match',
    title: 'Sign Up With Your Neighborhood & WhatsApp Number',
    image: step1Img,
    alt: 'Reader setting neighborhood location and privacy shield on BookMate',
    summary:
      'Create a free account using your Country, State, City, PIN code, and WhatsApp number (or allow browser GPS).',
    points: [
      'Your exact home coordinates and WhatsApp number are kept private on registration.',
      'Other readers only see approximate distance (e.g. 2.4 km away) or Same PIN / Same City badges.',
      'One BookMate account lets you both lend books from your shelf and borrow from neighbors.',
    ],
  },
  {
    step: 'Step 2',
    badge: 'List & Discover Nearby',
    title: 'Add Your Books & Explore Within 10 km',
    image: step2Img,
    alt: 'Neighbors discovering books within a 10 km local radius',
    summary:
      'Upload books you have already read in My Library, or browse available books near your PIN or GPS location.',
    points: [
      'Filter nearby listings by title, author, category, condition, or search radius.',
      'Spot local matches instantly with Same PIN, Same City, and Same State badges.',
      'Every physical book copy has live status: Available, Reserved, Borrowed, or Inactive.',
    ],
  },
  {
    step: 'Step 3',
    badge: 'Notify & Chat Safely',
    title: 'Send a Request & Communicate via Notifications, Email & WhatsApp',
    image: step3Img,
    alt: 'Two BookMate users communicating via notifications, email, and WhatsApp',
    summary:
      'Request to Borrow or Exchange a book with a short message. BookMate notifies both users and unlocks WhatsApp safely.',
    points: [
      'When you send a request, the owner gets an in-app notification + email immediately.',
      'While Pending, only the owner sees a Chat on WhatsApp button on Incoming Requests to coordinate before accepting.',
      'Once Accepted, BookMate atomically reserves the book, emails you, and unlocks Chat on WhatsApp for both users on Requests & Transactions.',
      'If Rejected or Cancelled, WhatsApp numbers stay hidden on both sides.',
    ],
  },
  {
    step: 'Step 4',
    badge: 'Handover & Return',
    title: 'Meet Locally, Hand Over & Confirm Return',
    image: step4Img,
    alt: 'Two readers exchanging hardcover books outside a neighborhood cafe',
    summary:
      'Coordinate pickup at a safe public spot within the 72-hour reservation window and track every milestone in Transactions.',
    points: [
      'Owner clicks Confirm Handover when the book changes hands (status becomes Borrowed).',
      'Both receive email + platform alerts for handovers, return initiation, and completion.',
      'Borrower clicks Mark as Returned when done; Owner clicks Confirm Return to make the book Available again.',
    ],
  },
];

const COMMUNICATION_CHANNELS = [
  {
    icon: <NotificationsActiveOutlinedIcon color="primary" />,
    title: 'In-App Notifications',
    desc: 'Instant alerts in the navbar bell for new requests, acceptances, rejections, handovers, and returns.',
  },
  {
    icon: <MarkEmailReadOutlinedIcon color="secondary" />,
    title: 'Email Alerts',
    desc: 'Automatic emails whenever a request arrives, gets accepted/rejected, is handed over, or is returned.',
  },
  {
    icon: <WhatsAppIcon color="success" />,
    title: '1-Click WhatsApp Chat',
    desc: 'Pre-filled wa.me chat links appear for the owner on Pending requests, and for both users once Accepted.',
  },
  {
    icon: <LockOutlinedIcon color="primary" />,
    title: 'Privacy First (Option A)',
    desc: 'WhatsApp numbers are never shown on public Explore pages or after a request is rejected/cancelled.',
  },
];

export default function HowItWorksPage() {
  const { isAuthenticated } = useAuth();

  return (
    <Stack spacing={5}>
      <PageSeo
        title="How BookMate Works"
        description="Learn how BookMate works in 4 steps: set your neighborhood location, discover nearby books safely, chat via WhatsApp when unlocked, and complete tracked handovers."
        canonicalPath="/how-it-works"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: 'How to Borrow and Exchange Local Books on BookMate',
          description: '4-step guide to safe neighborhood book sharing on BookMate.',
          step: WORKFLOW_STEPS.map((item, idx) => ({
            '@type': 'HowToStep',
            position: idx + 1,
            name: item.title,
            text: item.summary,
          })),
        }}
      />
      <Box
        sx={{
          bgcolor: 'surface.heroBg',
          color: 'white',
          borderRadius: 4,
          p: { xs: 3.5, md: 6 },
          textAlign: 'center',
        }}
      >
        <Chip
          label="Visual Walkthrough"
          color="secondary"
          size="small"
          sx={{ mb: 1.5, fontWeight: 600 }}
        />
        <Typography variant="h3" component="h1" gutterBottom>
          How This Platform Works
        </Typography>
        <Typography variant="h6" sx={{ opacity: 0.92, maxWidth: 720, mx: 'auto', fontWeight: 400 }}>
          From listing a book on your shelf to chatting safely on WhatsApp and completing a return —
          here is the complete BookMate workflow in 4 simple visual steps.
        </Typography>
      </Box>

      <Stack spacing={3.5}>
        {WORKFLOW_STEPS.map((item, idx) => {
          const imageFirstOnDesktop = idx % 2 === 0;
          return (
            <Card key={item.step} sx={{ overflow: 'hidden' }}>
              <Grid2 container alignItems="center">
                <Grid2
                  size={{ xs: 12, md: 6 }}
                  order={{ xs: 1, md: imageFirstOnDesktop ? 1 : 2 }}
                >
                  <Box
                    component="img"
                    src={item.image}
                    alt={item.alt}
                    sx={{
                      width: '100%',
                      height: { xs: 220, sm: 280, md: 320 },
                      objectFit: 'cover',
                      display: 'block',
                      bgcolor: 'surface.muted',
                    }}
                  />
                </Grid2>

                <Grid2
                  size={{ xs: 12, md: 6 }}
                  order={{ xs: 2, md: imageFirstOnDesktop ? 2 : 1 }}
                >
                  <CardContent sx={{ p: { xs: 3, md: 4 } }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5 }}>
                      <Chip label={item.step} color="primary" size="small" />
                      <Chip label={item.badge} color="secondary" variant="outlined" size="small" />
                    </Stack>

                    <Typography variant="h5" gutterBottom>
                      {item.title}
                    </Typography>

                    <Typography variant="body1" color="text.secondary" sx={{ mb: 2 }}>
                      {item.summary}
                    </Typography>

                    <Stack spacing={1}>
                      {item.points.map((point) => (
                        <Stack key={point} direction="row" spacing={1} alignItems="flex-start">
                          <CheckCircleOutlineIcon
                            color="primary"
                            fontSize="small"
                            sx={{ mt: 0.3, flexShrink: 0 }}
                          />
                          <Typography variant="body2" color="text.secondary">
                            {point}
                          </Typography>
                        </Stack>
                      ))}
                    </Stack>
                  </CardContent>
                </Grid2>
              </Grid2>
            </Card>
          );
        })}
      </Stack>

      <Card>
        <CardContent sx={{ p: { xs: 3, md: 4 } }}>
          <Typography variant="h5" gutterBottom>
            How Communication Works Between Readers
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            BookMate combines instant alerts with privacy-safe direct chat so you can coordinate
            easily without exposing your contact number publicly.
          </Typography>

          <Grid2 container spacing={2.5}>
            {COMMUNICATION_CHANNELS.map((ch) => (
              <Grid2 key={ch.title} size={{ xs: 12, sm: 6, md: 3 }}>
                <Box
                  sx={{
                    p: 2,
                    height: '100%',
                    borderRadius: 2,
                    bgcolor: 'background.default',
                    border: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Box sx={{ mb: 1 }}>{ch.icon}</Box>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    {ch.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {ch.desc}
                  </Typography>
                </Box>
              </Grid2>
            ))}
          </Grid2>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ mt: 3, pt: 2.5, borderTop: '1px solid', borderColor: 'divider' }}
          >
            <Typography variant="subtitle2" color="text.secondary" sx={{ mr: 1 }}>
              Book Status Flow:
            </Typography>
            <Chip label="1. Available" size="small" color="success" variant="outlined" />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="2. Request Pending (Owner sees WhatsApp)" size="small" color="warning" />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="3. Reserved (Both chat on WhatsApp)" size="small" color="primary" />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="4. Borrowed" size="small" color="info" />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="5. Returned & Available Again" size="small" color="success" />
          </Stack>
        </CardContent>
      </Card>

      <Box
        sx={{
          textAlign: 'center',
          p: { xs: 3, md: 4 },
          borderRadius: 3,
          bgcolor: 'surface.accent',
          border: '1px solid',
          borderColor: 'surface.accentBorder',
        }}
      >
        <Typography variant="h5" gutterBottom>
          Ready to Share or Borrow Your Next Read?
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          Browse nearby books in your PIN code or list a book from your shelf in under a minute.
        </Typography>
        <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" useFlexGap>
          <Button variant="contained" color="primary" component={RouterLink} to="/explore">
            Explore Nearby Books
          </Button>
          <Button
            variant="contained"
            color="secondary"
            component={RouterLink}
            to={isAuthenticated ? '/books/new' : '/register'}
          >
            {isAuthenticated ? 'Add a Book' : 'Create Free Account'}
          </Button>
        </Stack>
      </Box>
    </Stack>
  );
}
