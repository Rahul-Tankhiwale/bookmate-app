import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import SendIcon from '@mui/icons-material/Send';
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  Grid2,
  InputLabel,
  Link,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';
import { PageSeo } from '../components/common/PageSeo.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const TOPICS = [
  'General Question',
  'Technical Issue',
  'Account & Location',
  'Safety & Dispute',
  'Feedback',
];

export default function ContactUsPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: user?.fullName || '',
    email: user?.email || '',
    topic: 'General Question',
    subject: '',
    message: '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (user) {
      setForm((prev) => ({
        ...prev,
        name: prev.name || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setBusy(true);
    try {
      const res = await authApi.submitContact({
        name: form.name.trim(),
        email: form.email.trim(),
        topic: form.topic,
        subject: form.subject.trim(),
        message: form.message.trim(),
      });
      setSuccess(res.message || 'Thank you! Your message has been received.');
      setForm((prev) => ({ ...prev, subject: '', message: '' }));
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack spacing={4}>
      <PageSeo
        title="Contact Us"
        description="Have questions about borrowing, WhatsApp privacy, location matching, or reporting an issue? Reach the BookMate team."
        canonicalPath="/contact"
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: 'Contact BookMate',
          description: 'Support and feedback contact page for BookMate local book sharing.',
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
        <Typography variant="h3" component="h1" gutterBottom>
          Contact Us
        </Typography>
        <Typography variant="h6" sx={{ opacity: 0.9, maxWidth: 660, mx: 'auto', fontWeight: 400 }}>
          Questions about borrowing, WhatsApp privacy, location matching, or reporting an issue? Send
          us a message and we will get back to you.
        </Typography>
      </Box>

      <Grid2 container spacing={3}>
        <Grid2 size={{ xs: 12, md: 5 }}>
          <Stack spacing={2.5}>
            <Card>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
                  <EmailOutlinedIcon color="primary" />
                  <Typography variant="h6">Platform Support</Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  Use the contact form to message the BookMate team directly about account help,
                  feature ideas, or bugs.
                </Typography>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
                  <AccessTimeOutlinedIcon color="secondary" />
                  <Typography variant="h6">Typical Response Time</Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  We usually respond within 24–48 hours. For common questions, check our{' '}
                  <Link component={RouterLink} to="/faq" color="primary" fontWeight={600}>
                    FAQ page
                  </Link>{' '}
                  or{' '}
                  <Link component={RouterLink} to="/how-it-works" color="primary" fontWeight={600}>
                    How It Works
                  </Link>
                  .
                </Typography>
              </CardContent>
            </Card>

            <Card>
              <CardContent>
                <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1 }}>
                  <ShieldOutlinedIcon color="primary" />
                  <Typography variant="h6">Active Transaction Disputes</Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  Need to report a damaged, missing, or overdue book for an active reservation? Open{' '}
                  <Link component={RouterLink} to="/transactions" color="primary" fontWeight={600}>
                    Transactions
                  </Link>{' '}
                  to file a dispute linked directly to that booking.
                </Typography>
              </CardContent>
            </Card>
          </Stack>
        </Grid2>

        <Grid2 size={{ xs: 12, md: 7 }}>
          <Card>
            <CardContent sx={{ p: { xs: 3, md: 4 } }}>
              <Typography variant="h5" gutterBottom>
                Send a Message
              </Typography>
              {error && (
                <Alert severity="error" sx={{ mb: 2 }}>
                  {error}
                </Alert>
              )}
              {success && (
                <Alert severity="success" sx={{ mb: 2 }}>
                  {success}
                </Alert>
              )}

              <Stack component="form" spacing={2} onSubmit={handleSubmit}>
                <Grid2 container spacing={2}>
                  <Grid2 size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Your Name"
                      required
                      fullWidth
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </Grid2>
                  <Grid2 size={{ xs: 12, sm: 6 }}>
                    <TextField
                      label="Email Address"
                      type="email"
                      required
                      fullWidth
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </Grid2>
                </Grid2>

                <FormControl fullWidth>
                  <InputLabel id="contact-topic-label">Topic</InputLabel>
                  <Select
                    labelId="contact-topic-label"
                    label="Topic"
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                  >
                    {TOPICS.map((topic) => (
                      <MenuItem key={topic} value={topic}>
                        {topic}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>

                <TextField
                  label="Subject"
                  required
                  fullWidth
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  placeholder="Brief summary of your question or feedback"
                />

                <TextField
                  label="Message"
                  required
                  fullWidth
                  multiline
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Share details so we can help quickly..."
                />

                <Button
                  type="submit"
                  variant="contained"
                  color="primary"
                  size="large"
                  disabled={busy}
                  endIcon={<SendIcon />}
                  sx={{ alignSelf: 'flex-start' }}
                >
                  {busy ? 'Sending...' : 'Send Message'}
                </Button>
              </Stack>
            </CardContent>
          </Card>
        </Grid2>
      </Grid2>
    </Stack>
  );
}
