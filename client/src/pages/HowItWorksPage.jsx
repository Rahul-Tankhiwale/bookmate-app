import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import CameraAltOutlinedIcon from '@mui/icons-material/CameraAltOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import GavelOutlinedIcon from '@mui/icons-material/GavelOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import MarkEmailReadOutlinedIcon from '@mui/icons-material/MarkEmailReadOutlined';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import QrCode2Icon from '@mui/icons-material/QrCode2';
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
    id: 'step-1',
    step: 'Step 1',
    badge: 'Account & Local Match',
    title: 'Sign Up With Your Neighborhood, WhatsApp & Public Shelf',
    image: step1Img,
    alt: 'Reader setting neighborhood location and privacy shield on BookMate',
    summary:
      'Create a free account with your Country, State, City, PIN code, and WhatsApp number (or browser GPS) to unlock local discovery and your personal Reader Shelf.',
    points: [
      'Your exact home coordinates and WhatsApp number stay private on registration.',
      'Other readers see only blurred ~900 m map zones, approximate distance, and Same PIN / Same City badges.',
      'Every member gets a shareable Public Reader Shelf (/readers/:id) with a downloadable QR code for college or society groups.',
    ],
  },
  {
    id: 'step-2',
    step: 'Step 2',
    badge: 'AI Scan, List & Explore',
    title: 'List Books in Seconds & Discover Shelves Within 10 km',
    image: step2Img,
    alt: 'Neighbors discovering books within a 10 km local radius',
    summary:
      'Scan covers using your live camera or photo upload, auto-fill from Open Library ISBN, and browse neighbors or genres right from Dashboard & Explore.',
    points: [
      'Live Camera Scan & AI Cover Photo Scan auto-fill Title, Author, Category, Description, and Condition—even without an ISBN.',
      'Smart Duplicate Detection checks ISBN-10/13 equivalents, similar Title+Author names, and Inactive copies before you list.',
      'Use Explore Grid/Map toggle, Dashboard Active Readers Near You, and clickable Genre Quick-Filters (e.g. Technology, Fiction).',
    ],
  },
  {
    id: 'step-3',
    step: 'Step 3',
    badge: 'AI Overview, Request & Chat',
    title: 'Send a Polite Request & Coordinate via Alerts, Email & WhatsApp',
    image: step3Img,
    alt: 'Two BookMate users communicating via notifications, email, and WhatsApp',
    summary:
      'Check Quick AI Overview (Reading Vibe & Pace), pick a suggested Borrow/Exchange note, and communicate safely with progressive WhatsApp unlocking.',
    points: [
      'Tap Quick AI Overview on any book page to view a cached 3-bullet summary, Reading Vibe & Pace, and similar reads.',
      'Draft requests faster with 1-click suggested Borrow or Exchange message templates you can customize.',
      'Pending requests show Chat on WhatsApp to the owner first; once Accepted, the book is atomically Reserved and WhatsApp unlocks for both readers.',
      'If Rejected or Cancelled, WhatsApp numbers remain hidden on both sides.',
    ],
  },
  {
    id: 'step-4',
    step: 'Step 4',
    badge: 'OTP / QR Handover & Reviews',
    title: 'Verify Handover & Return With 4-Digit OTPs, Then Rate',
    image: step4Img,
    alt: 'Two readers exchanging hardcover books outside a neighborhood cafe',
    summary:
      'Meet at a safe public spot within the 72-hour reservation window, verify in-person handovers & returns with 4-digit OTP/QR codes, and earn peer reviews.',
    points: [
      'During meetup, the borrower shows their 4-digit Handover Code (or QR) and the owner enters it to mark the book Borrowed.',
      'Dashboard Due & Handover Alerts track your 72h pickup countdowns, active due dates, and return codes in one place.',
      'When returning, use the Return Code to complete the transaction, restore the book to Available, and leave 1–5 star Trust Reviews.',
      'If an issue arises (overdue or damaged copy), open a Dispute for moderated Admin resolution.',
    ],
  },
];

const SMART_TOOLS = [
  {
    icon: <CameraAltOutlinedIcon color="primary" />,
    title: 'Live Camera & AI Cover Scan',
    desc: 'Scan front covers in real time or upload compressed photos—works even for local textbooks without an ISBN.',
  },
  {
    icon: <ContentCopyOutlinedIcon color="secondary" />,
    title: 'Smart Duplicate Guard',
    desc: 'Warns you live before listing duplicate ISBN-10/13s, matching titles, or lets you reactivate Inactive copies in 1 click.',
  },
  {
    icon: <QrCode2Icon color="primary" />,
    title: '4-Digit OTP & QR Proof',
    desc: 'Prevents accidental or fake status clicks by requiring in-person handover and return confirmation codes.',
  },
  {
    icon: <AutoAwesomeOutlinedIcon color="secondary" />,
    title: 'Quick AI Overview & Notes',
    desc: 'Cached Reading Vibe & Pace summaries plus editable borrow/exchange request templates save time on every book.',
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
        description="Learn how BookMate works in 4 steps: set your neighborhood location, scan books with AI, discover nearby shelves safely, chat via WhatsApp when unlocked, and verify handovers with 4-digit OTPs."
        canonicalPath="/how-it-works"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'HowTo',
          name: 'How to Borrow and Exchange Local Books on BookMate',
          description:
            '4-step guide to AI cover scanning, neighborhood discovery, WhatsApp coordination, and OTP-verified handovers on BookMate.',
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
          backgroundImage:
            'radial-gradient(circle at 85% 20%, rgba(245, 158, 11, 0.22) 0%, transparent 45%), radial-gradient(circle at 12% 85%, rgba(82, 183, 136, 0.24) 0%, transparent 45%)',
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
        <Typography
          variant="h6"
          sx={{ opacity: 0.92, maxWidth: 760, mx: 'auto', fontWeight: 400, mb: 3 }}
        >
          From scanning a book cover with AI and finding neighbors in your PIN code to chatting
          safely on WhatsApp and verifying meetups with a 4-digit OTP — here is the complete
          BookMate workflow.
        </Typography>

        <Stack direction="row" spacing={1} justifyContent="center" flexWrap="wrap" useFlexGap>
          {WORKFLOW_STEPS.map((s) => (
            <Chip
              key={s.id}
              component="a"
              href={`#${s.id}`}
              clickable
              size="small"
              label={`${s.step}: ${s.badge}`}
              sx={{
                bgcolor: 'rgba(255,255,255,0.14)',
                color: 'white',
                border: '1px solid rgba(255,255,255,0.22)',
              }}
            />
          ))}
        </Stack>
      </Box>

      <Stack spacing={3.5}>
        {WORKFLOW_STEPS.map((item, idx) => {
          const imageFirstOnDesktop = idx % 2 === 0;
          return (
            <Card key={item.step} id={item.id} sx={{ overflow: 'hidden' }}>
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
                      height: { xs: 220, sm: 280, md: 340 },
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
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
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
          <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
            <VerifiedUserOutlinedIcon color="primary" />
            <Typography variant="h5">Smart Tools &amp; Trust Safeguards Built In</Typography>
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
            BookMate includes built-in AI helpers, duplicate protection, and verification codes so
            every exchange stays fast, fair, and reliable.
          </Typography>

          <Grid2 container spacing={2.5}>
            {SMART_TOOLS.map((tool) => (
              <Grid2 key={tool.title} size={{ xs: 12, sm: 6, md: 3 }}>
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
                  <Box sx={{ mb: 1 }}>{tool.icon}</Box>
                  <Typography variant="subtitle1" fontWeight={600} gutterBottom>
                    {tool.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {tool.desc}
                  </Typography>
                </Box>
              </Grid2>
            ))}
          </Grid2>

          <Stack
            direction="row"
            spacing={1}
            alignItems="center"
            sx={{ mt: 2.5, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}
          >
            <GavelOutlinedIcon fontSize="small" color="action" />
            <Typography variant="caption" color="text.secondary">
              Need help with an overdue or damaged book? Open a dispute from Transactions for
              moderated Admin review.
            </Typography>
          </Stack>
        </CardContent>
      </Card>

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
            <Chip
              label="3. Reserved (Handover OTP/QR + Both WhatsApp)"
              size="small"
              color="primary"
            />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="4. Borrowed (Due Date Tracked)" size="small" color="info" />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="5. Return OTP Verified & Peer Review" size="small" color="secondary" />
            <ArrowForwardIcon fontSize="small" color="disabled" />
            <Chip label="6. Available Again" size="small" color="success" />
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
          Browse nearby books in your PIN code, scan a book cover with AI, or check answers in our
          FAQ.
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
          <Button variant="outlined" component={RouterLink} to="/faq">
            Read FAQ
          </Button>
        </Stack>
      </Box>
    </Stack>
  );
}
