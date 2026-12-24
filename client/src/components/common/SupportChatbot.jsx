import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import CloseIcon from '@mui/icons-material/Close';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import SendIcon from '@mui/icons-material/Send';
import SmartToyOutlinedIcon from '@mui/icons-material/SmartToyOutlined';
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Fab,
  IconButton,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { extractErrorMessage } from '../../api/apiClient.js';
import { chatbotApi } from '../../api/chatbotApi.js';

const DEFAULT_PROMPTS = [
  'How does BookMate work?',
  'Who can see my WhatsApp number?',
  'How do 4-digit OTP codes work?',
  'No books showing near me',
  'Emails not arriving or in spam',
];

const WELCOME_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  text: 'Hi! I am the BookMate Assistant. Pick a quick topic below or ask any question about borrowing, exchanges, privacy, or troubleshooting.',
  actions: [],
  source: null,
};

function getSourceLabel(source) {
  if (source === 'knowledge_base') return 'Instant Guide';
  if (source === 'ai_assistant') return 'AI Assistant';
  if (source === 'fallback') return 'Quick Help';
  return null;
}

export function SupportChatbot() {
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [prompts, setPrompts] = useState(DEFAULT_PROMPTS);
  const bottomRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  }, [messages, open, busy]);

  useEffect(() => {
    if (!open) return;
    chatbotApi
      .getSuggestions()
      .then((res) => {
        const items = res?.data?.starterPrompts;
        if (Array.isArray(items) && items.length > 0) {
          setPrompts(items);
        }
      })
      .catch(() => {});
  }, [open]);

  const sendQuestion = async (rawText) => {
    const text = String(rawText || '').trim();
    if (!text || busy) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      role: 'user',
      text,
    };

    const historySnapshot = messages
      .filter((m) => m.id !== 'welcome')
      .slice(-6)
      .map((m) => ({ role: m.role, text: m.text }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setBusy(true);

    try {
      const res = await chatbotApi.ask({
        message: text,
        currentPath: location.pathname || '/',
        history: historySnapshot,
      });
      const data = res?.data || {};
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.reply || 'Here is what I found for you.',
          actions: Array.isArray(data.suggestedActions) ? data.suggestedActions : [],
          source: data.source || null,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'assistant',
          text: `${extractErrorMessage(err)} You can also check our FAQ or message us via Contact Us.`,
          actions: [
            { label: 'Open FAQ', to: '/faq' },
            { label: 'Contact Support', to: '/contact' },
          ],
          source: 'fallback',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  const handleReset = () => {
    setMessages([WELCOME_MESSAGE]);
    setInput('');
  };

  return (
    <>
      {!open && (
        <Tooltip title="Ask BookMate Assistant & Troubleshoot">
          <Fab
            color="primary"
            aria-label="Open BookMate Support Assistant"
            onClick={() => setOpen(true)}
            sx={{
              position: 'fixed',
              bottom: { xs: 16, sm: 24 },
              right: { xs: 16, sm: 24 },
              zIndex: 1250,
              boxShadow: '0 8px 24px rgba(0,0,0,0.22)',
            }}
          >
            <ChatBubbleOutlineIcon />
          </Fab>
        </Tooltip>
      )}

      {open && (
        <Paper
          elevation={10}
          role="dialog"
          aria-label="BookMate Support Assistant"
          sx={{
            position: 'fixed',
            bottom: { xs: 12, sm: 24 },
            right: { xs: 12, sm: 24 },
            left: { xs: 12, sm: 'auto' },
            width: { xs: 'auto', sm: 380 },
            height: { xs: '72vh', sm: 520 },
            maxHeight: 'calc(100vh - 32px)',
            zIndex: 1300,
            borderRadius: 3,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            border: '1px solid',
            borderColor: 'divider',
          }}
        >
          <Box
            sx={{
              bgcolor: 'primary.main',
              color: 'primary.contrastText',
              px: 2,
              py: 1.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center">
              <SmartToyOutlinedIcon fontSize="small" />
              <Box>
                <Typography variant="subtitle2" fontWeight={700} sx={{ lineHeight: 1.2 }}>
                  BookMate Assistant
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.86 }}>
                  FAQs, Platform Guide &amp; Troubleshooting
                </Typography>
              </Box>
            </Stack>

            <Stack direction="row" spacing={0.25}>
              <Tooltip title="Restart chat">
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label="Restart support chat"
                  onClick={handleReset}
                >
                  <RestartAltIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <Tooltip title="Close">
                <IconButton
                  size="small"
                  color="inherit"
                  aria-label="Close support chat"
                  onClick={() => setOpen(false)}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </Stack>
          </Box>

          <Box
            sx={{
              flexGrow: 1,
              overflowY: 'auto',
              p: 1.75,
              bgcolor: 'background.paper',
            }}
          >
            <Stack spacing={1.5}>
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                const sourceLabel = !isUser ? getSourceLabel(msg.source) : null;
                return (
                  <Box
                    key={msg.id}
                    sx={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: isUser ? 'flex-end' : 'flex-start',
                    }}
                  >
                    <Box
                      sx={{
                        maxWidth: '88%',
                        px: 1.5,
                        py: 1.1,
                        borderRadius: 2,
                        bgcolor: isUser ? 'primary.main' : 'background.default',
                        color: isUser ? 'primary.contrastText' : 'text.primary',
                        border: isUser ? 'none' : '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      {sourceLabel && (
                        <Typography
                          variant="caption"
                          color="secondary.main"
                          fontWeight={700}
                          display="block"
                          sx={{ mb: 0.4 }}
                        >
                          {sourceLabel}
                        </Typography>
                      )}
                      <Typography variant="body2" sx={{ whiteSpace: 'pre-line', lineHeight: 1.5 }}>
                        {msg.text}
                      </Typography>

                      {Array.isArray(msg.actions) && msg.actions.length > 0 && (
                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
                          {msg.actions.map((act) => (
                            <Button
                              key={`${msg.id}_${act.to}_${act.label}`}
                              size="small"
                              variant="outlined"
                              component={RouterLink}
                              to={act.to}
                              onClick={() => setOpen(false)}
                              sx={{ fontSize: '0.72rem', py: 0.25, px: 1 }}
                            >
                              {act.label}
                            </Button>
                          ))}
                        </Stack>
                      )}
                    </Box>
                  </Box>
                );
              })}

              {messages.length <= 1 && (
                <Box sx={{ pt: 0.5 }}>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    fontWeight={600}
                    display="block"
                    sx={{ mb: 0.75 }}
                  >
                    Quick Questions &amp; Fixes:
                  </Typography>
                  <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                    {prompts.map((prompt) => (
                      <Chip
                        key={prompt}
                        label={prompt}
                        size="small"
                        clickable
                        variant="outlined"
                        color="primary"
                        disabled={busy}
                        onClick={() => sendQuestion(prompt)}
                      />
                    ))}
                  </Stack>
                </Box>
              )}

              {busy && (
                <Stack direction="row" spacing={1} alignItems="center" sx={{ pl: 0.5 }}>
                  <CircularProgress size={16} />
                  <Typography variant="caption" color="text.secondary">
                    Checking BookMate guide...
                  </Typography>
                </Stack>
              )}

              <Box ref={bottomRef} />
            </Stack>
          </Box>

          <Box
            component="form"
            onSubmit={(e) => {
              e.preventDefault();
              sendQuestion(input);
            }}
            sx={{
              p: 1.25,
              borderTop: '1px solid',
              borderColor: 'divider',
              bgcolor: 'background.default',
              display: 'flex',
              alignItems: 'center',
              gap: 1,
            }}
          >
            <TextField
              size="small"
              fullWidth
              placeholder="Ask a question or describe an issue..."
              value={input}
              disabled={busy}
              inputProps={{ maxLength: 600 }}
              onChange={(e) => setInput(e.target.value)}
            />
            <IconButton
              type="submit"
              color="primary"
              disabled={busy || !input.trim()}
              aria-label="Send support message"
            >
              <SendIcon fontSize="small" />
            </IconButton>
          </Box>
        </Paper>
      )}
    </>
  );
}
