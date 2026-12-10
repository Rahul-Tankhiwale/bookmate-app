import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { PageSeo } from '../components/common/PageSeo.jsx';

const FAQ_ITEMS = [
  {
    category: 'Getting Started',
    q: 'How does BookMate find books near me?',
    a: 'During registration (or anytime in Explore / Profile Settings), you provide your State, City, and PIN code—or allow browser GPS access. BookMate uses MongoDB geospatial queries to find books within your chosen radius (10 km by default) and also matches readers in your exact PIN code, city, and state.',
  },
  {
    category: 'Getting Started',
    q: 'Do I need separate accounts to lend and borrow books?',
    a: 'No. Every BookMate account supports both roles. You can list your own books in My Library to lend or exchange, and browse nearby books to send borrow or exchange requests from the same account.',
  },
  {
    category: 'Privacy & Safety',
    q: 'Are my home address and exact coordinates visible to other users?',
    a: 'Never. BookMate masks exact latitude and longitude from public discovery responses. Other users only see your approximate neighborhood distance in kilometers (for example, "2.3 km away") or Same PIN / Same City badges.',
  },
  {
    category: 'WhatsApp & Communication',
    q: 'Who can see my WhatsApp number and when?',
    a: 'BookMate follows a privacy-safe reveal rule: your WhatsApp number is never visible on public Explore or Book Details pages. When you send a request (Pending), only the book owner sees a "Chat on WhatsApp" button on Incoming Requests. Once the owner accepts, both of you unlock the "Chat on WhatsApp" button on Requests and Active Transactions. If a request is rejected or cancelled, WhatsApp numbers remain hidden.',
  },
  {
    category: 'WhatsApp & Communication',
    q: 'What notifications do I get on the platform and by email?',
    a: 'You receive both in-app notifications (via the navbar bell) and email alerts when a borrow/exchange request arrives, when your request is accepted or rejected, when handover is confirmed, and when a book return is initiated or completed. You can toggle email alerts anytime in Profile & Settings.',
  },
  {
    category: 'Borrowing & Exchanges',
    q: 'What happens if two people request the same book at the same time?',
    a: 'Both requests can initially sit in Pending status. When the owner accepts one request, BookMate uses an atomic database transaction to reserve the book exclusively for that reader and automatically close any competing pending requests. A single physical copy can never be promised to two borrowers at once.',
  },
  {
    category: 'Borrowing & Exchanges',
    q: 'How does a Book Exchange work compared to a Borrow request?',
    a: 'In an Exchange request, you pick one of your own available books to offer in return. When the owner accepts, BookMate atomically reserves both books at once so neither book can be double-booked during the exchange.',
  },
  {
    category: 'Borrowing & Exchanges',
    q: 'What happens if a handover does not happen right away?',
    a: 'Accepted requests create a Reserved transaction with a 72-hour handover deadline. If the owner does not confirm handover within 72 hours, the stale reservation expires automatically and the book returns to Available status.',
  },
  {
    category: 'Privacy & Safety',
    q: 'What if a borrowed book is overdue or returned damaged?',
    a: 'BookMate never marks a book as returned automatically just because the due date passed—the owner must explicitly click Confirm Return. If there is an issue with an active or overdue book, either participant can raise a report/dispute directly from the Transactions page.',
  },
];

const CATEGORIES = ['All', 'Getting Started', 'Borrowing & Exchanges', 'WhatsApp & Communication', 'Privacy & Safety'];

export default function FaqPage() {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const visibleFaqs =
    selectedCategory === 'All'
      ? FAQ_ITEMS
      : FAQ_ITEMS.filter((item) => item.category === selectedCategory);

  return (
    <Stack spacing={4}>
      <PageSeo
        title="Frequently Asked Questions (FAQ)"
        description="Answers to common questions about BookMate location matching, home privacy, WhatsApp coordination, atomic book reservations, exchanges, and returns."
        canonicalPath="/faq"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: FAQ_ITEMS.map((item) => ({
            '@type': 'Question',
            name: item.q,
            acceptedAnswer: {
              '@type': 'Answer',
              text: item.a,
            },
          })),
        }}
      />
      <Box
        sx={{
          bgcolor: 'surface.heroBg',
          color: 'white',
          borderRadius: 4,
          p: { xs: 3.5, md: 5 },
          textAlign: 'center',
        }}
      >
        <HelpOutlineIcon sx={{ fontSize: 40, mb: 1, color: 'secondary.light' }} />
        <Typography variant="h3" component="h1" gutterBottom>
          Frequently Asked Questions
        </Typography>
        <Typography variant="h6" sx={{ opacity: 0.9, maxWidth: 680, mx: 'auto', fontWeight: 400 }}>
          Quick answers about local book discovery, privacy, atomic reservations, WhatsApp
          communication, and returns.
        </Typography>
      </Box>

      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="center">
        {CATEGORIES.map((category) => (
          <Chip
            key={category}
            label={category}
            clickable
            color={selectedCategory === category ? 'primary' : 'default'}
            variant={selectedCategory === category ? 'filled' : 'outlined'}
            onClick={() => setSelectedCategory(category)}
          />
        ))}
      </Stack>

      <Box>
        {visibleFaqs.map((item) => (
          <Accordion key={item.q} disableGutters sx={{ mb: 1.5, borderRadius: '10px !important', '&:before': { display: 'none' }, border: '1px solid', borderColor: 'divider' }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }}>
                <Chip label={item.category} size="small" color="secondary" variant="outlined" />
                <Typography variant="subtitle1" fontWeight={600}>
                  {item.q}
                </Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Typography variant="body2" color="text.secondary" sx={{ lineHeight: 1.7 }}>
                {item.a}
              </Typography>
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>

      <Card sx={{ bgcolor: 'surface.accent', borderColor: 'surface.accentBorder' }}>
        <CardContent sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>
            Still have a question?
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Check our visual guide or send a message directly to the BookMate team.
          </Typography>
          <Stack direction="row" spacing={2} justifyContent="center" flexWrap="wrap" useFlexGap>
            <Button variant="outlined" component={RouterLink} to="/how-it-works">
              View How It Works
            </Button>
            <Button variant="contained" color="primary" component={RouterLink} to="/contact">
              Contact Us
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
