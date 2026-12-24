import AddCircleOutlineIcon from '@mui/icons-material/AddCircleOutline';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import {
  Alert,
  AppBar,
  Avatar,
  Badge,
  Box,
  Button,
  ClickAwayListener,
  Container,
  Divider,
  Drawer,
  Grow,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  ListSubheader,
  MenuItem,
  MenuList,
  Paper,
  Toolbar,
  Tooltip,
} from '@mui/material';
import { Suspense, useEffect, useState } from 'react';
import { Link as RouterLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useNotifications } from '../../context/NotificationContext.jsx';
import { useThemeMode } from '../../context/ThemeContext.jsx';
import { AnimatedLogo } from '../common/AnimatedLogo.jsx';
import { PageSeo } from '../common/PageSeo.jsx';
import { SupportChatbot } from '../common/SupportChatbot.jsx';
import { Footer } from './Footer.jsx';

const PRIVATE_ROUTE_TITLES = [
  ['/dashboard', 'Dashboard'],
  ['/my-library', 'My Library'],
  ['/books/new', 'Add Book'],
  ['/requests/incoming', 'Incoming Requests'],
  ['/requests/sent', 'Sent Requests'],
  ['/transactions', 'Transactions & History'],
  ['/history', 'Transactions & History'],
  ['/notifications', 'Notifications'],
  ['/profile', 'Profile & Settings'],
  ['/settings', 'Profile & Settings'],
  ['/admin', 'Admin Moderation'],
  ['/login', 'Login'],
  ['/register', 'Create Account'],
  ['/forgot-password', 'Reset Password'],
  ['/reset-password', 'Reset Password'],
  ['/verify-email', 'Verify Email'],
];

function getPrivateRouteTitle(pathname) {
  if (/^\/books\/[^/]+\/edit$/.test(pathname)) return 'Edit Book';
  const match = PRIVATE_ROUTE_TITLES.find(([prefix]) => pathname.startsWith(prefix));
  return match ? match[1] : null;
}

function NavbarDropdown({ open, onClose, align = 'left', trigger, children }) {
  return (
    <ClickAwayListener onClickAway={onClose}>
      <Box sx={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
        {trigger}
        <Grow
          in={open}
          mountOnEnter
          unmountOnExit
          style={{ transformOrigin: align === 'right' ? 'top right' : 'top left' }}
        >
          <Paper
            elevation={8}
            sx={{
              position: 'absolute',
              top: 'calc(100% + 8px)',
              ...(align === 'right' ? { right: 0 } : { left: 0 }),
              minWidth: 196,
              zIndex: (theme) => theme.zIndex.modal + 1,
              borderRadius: 2,
              overflow: 'hidden',
              border: '1px solid',
              borderColor: 'divider',
            }}
          >
            <MenuList
              autoFocusItem={open}
              onKeyDown={(e) => {
                if (e.key === 'Escape') onClose();
              }}
            >
              {children}
            </MenuList>
          </Paper>
        </Grow>
      </Box>
    </ClickAwayListener>
  );
}

export function Layout({ pageLoader = null }) {
  const { isAuthenticated, user, logout, coldStartSlow } = useAuth();
  const { unreadCount } = useNotifications();
  const { mode, toggleTheme } = useThemeMode();
  const navigate = useNavigate();
  const location = useLocation();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  const directSharingLinks = [
    { label: 'My Library', to: '/my-library' },
    { label: 'Incoming Requests', to: '/requests/incoming' },
    { label: 'Sent Requests', to: '/requests/sent' },
    { label: 'Transactions', to: '/transactions' },
  ];

  const drawerSharingItems = [
    { label: 'My Library', to: '/my-library' },
    { label: 'Add Book', to: '/books/new' },
    { label: 'Incoming Requests', to: '/requests/incoming' },
    { label: 'Sent Requests', to: '/requests/sent' },
    { label: 'Transactions & History', to: '/transactions' },
  ];

  const moreItems = [
    { label: 'About Us', to: '/about' },
    { label: 'FAQ', to: '/faq' },
    { label: 'Contact Us', to: '/contact' },
  ];

  useEffect(() => {
    setMoreOpen(false);
    setAccountOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    setAccountOpen(false);
    await logout();
    navigate('/');
  };

  const navigateFromMenu = (closeMenu, to) => {
    closeMenu(false);
    navigate(to);
  };

  const navLinkSx = (to) => ({
    whiteSpace: 'nowrap',
    px: 0.9,
    minWidth: 'auto',
    fontSize: '0.84rem',
    bgcolor: location.pathname === to ? 'rgba(255,255,255,0.14)' : 'transparent',
    '&:hover': { bgcolor: 'rgba(255,255,255,0.12)' },
  });

  const privateSeoTitle = getPrivateRouteTitle(location.pathname);

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: 'background.default',
        overflowX: 'clip',
      }}
    >
      {privateSeoTitle && <PageSeo title={privateSeoTitle} noIndex />}
      <AppBar position="sticky" color="primary" elevation={1}>
        <Toolbar sx={{ px: { xs: 1.25, sm: 2 } }}>
          <IconButton
            color="inherit"
            edge="start"
            sx={{ mr: { xs: 0.5, sm: 1 }, display: { lg: 'none' } }}
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
          >
            <MenuIcon />
          </IconButton>

          <Box
            component={RouterLink}
            to="/"
            aria-label="BookMate Home"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              mr: { xs: 1, lg: 1.5 },
              flexShrink: 0,
            }}
          >
            <AnimatedLogo height={{ xs: 24, sm: 30 }} />
          </Box>

          <Box sx={{ display: { xs: 'none', lg: 'flex' }, alignItems: 'center', gap: 0.25, flexGrow: 1 }}>
            <Button
              color="inherit"
              component={RouterLink}
              to="/explore"
              sx={navLinkSx('/explore')}
            >
              {isAuthenticated ? 'Explore' : 'Explore Books'}
            </Button>

            {isAuthenticated && (
              <>
                <Button
                  color="inherit"
                  component={RouterLink}
                  to="/dashboard"
                  sx={navLinkSx('/dashboard')}
                >
                  Dashboard
                </Button>

                {directSharingLinks.map((item) => (
                  <Button
                    key={item.to}
                    color="inherit"
                    component={RouterLink}
                    to={item.to}
                    sx={navLinkSx(item.to)}
                  >
                    {item.label}
                  </Button>
                ))}
              </>
            )}

            <Button
              color="inherit"
              component={RouterLink}
              to="/how-it-works"
              sx={navLinkSx('/how-it-works')}
            >
              How It Works
            </Button>

            <NavbarDropdown
              open={moreOpen}
              onClose={() => setMoreOpen(false)}
              align="left"
              trigger={
                <Button
                  color="inherit"
                  endIcon={<KeyboardArrowDownIcon />}
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  onClick={() => {
                    setAccountOpen(false);
                    setMoreOpen((prev) => !prev);
                  }}
                  sx={{ whiteSpace: 'nowrap', px: 0.9, minWidth: 'auto', fontSize: '0.84rem' }}
                >
                  More
                </Button>
              }
            >
              {moreItems.map((item) => (
                <MenuItem
                  key={item.to}
                  selected={location.pathname === item.to}
                  onClick={() => navigateFromMenu(setMoreOpen, item.to)}
                >
                  {item.label}
                </MenuItem>
              ))}
            </NavbarDropdown>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 }, ml: 'auto' }}>
            <Tooltip title={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}>
              <IconButton
                color="inherit"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
              >
                {mode === 'dark' ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
              </IconButton>
            </Tooltip>

            {isAuthenticated ? (
              <>
                <Button
                  color="secondary"
                  variant="contained"
                  size="small"
                  startIcon={<AddCircleOutlineIcon />}
                  component={RouterLink}
                  to="/books/new"
                  sx={{ display: { xs: 'none', sm: 'inline-flex' }, whiteSpace: 'nowrap' }}
                >
                  Add Book
                </Button>

                <IconButton
                  color="inherit"
                  component={RouterLink}
                  to="/notifications"
                  aria-label="Notifications"
                >
                  <Badge badgeContent={unreadCount} color="secondary">
                    <NotificationsOutlinedIcon />
                  </Badge>
                </IconButton>

                <NavbarDropdown
                  open={accountOpen}
                  onClose={() => setAccountOpen(false)}
                  align="right"
                  trigger={
                    <Button
                      color="inherit"
                      size="small"
                      aria-haspopup="menu"
                      aria-expanded={accountOpen}
                      aria-label="Account menu"
                      onClick={() => {
                        setMoreOpen(false);
                        setAccountOpen((prev) => !prev);
                      }}
                      endIcon={<KeyboardArrowDownIcon />}
                      startIcon={
                        <Avatar
                          src={user?.profileImage?.url || undefined}
                          sx={{ width: 26, height: 26, fontSize: 12 }}
                        >
                          {user?.fullName?.[0]?.toUpperCase() || 'U'}
                        </Avatar>
                      }
                      sx={{ minWidth: 'auto', px: { xs: 0.75, sm: 1.25 }, whiteSpace: 'nowrap' }}
                    >
                      <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
                        {user?.fullName?.split(' ')[0] || 'Account'}
                      </Box>
                    </Button>
                  }
                >
                  <MenuItem
                    selected={location.pathname === '/profile' || location.pathname === '/settings'}
                    onClick={() => navigateFromMenu(setAccountOpen, '/profile')}
                  >
                    Profile & Settings
                  </MenuItem>
                  {user?._id && (
                    <MenuItem
                      selected={location.pathname === `/readers/${user._id}`}
                      onClick={() => navigateFromMenu(setAccountOpen, `/readers/${user._id}`)}
                    >
                      My Public Shelf
                    </MenuItem>
                  )}
                  {user?.role === 'admin' && (
                    <MenuItem
                      selected={location.pathname === '/admin'}
                      onClick={() => navigateFromMenu(setAccountOpen, '/admin')}
                    >
                      Admin Moderation
                    </MenuItem>
                  )}
                  <Divider />
                  <MenuItem onClick={handleLogout}>Logout</MenuItem>
                </NavbarDropdown>
              </>
            ) : (
              <>
                <Button
                  color="inherit"
                  size="small"
                  component={RouterLink}
                  to="/login"
                  sx={{ whiteSpace: 'nowrap' }}
                >
                  Login
                </Button>
                <Button
                  color="secondary"
                  variant="contained"
                  size="small"
                  component={RouterLink}
                  to="/register"
                  sx={{ display: { xs: 'none', sm: 'inline-flex' }, whiteSpace: 'nowrap' }}
                >
                  Register
                </Button>
              </>
            )}
          </Box>
        </Toolbar>
      </AppBar>

      {coldStartSlow && (
        <Alert severity="info" sx={{ borderRadius: 0 }}>
          Waking up the free-tier API server (this may take 30–50 seconds on the first request)...
        </Alert>
      )}

      <Drawer anchor="left" open={drawerOpen} onClose={() => setDrawerOpen(false)}>
        <Box sx={{ width: 260, pt: 2, pb: 3 }}>
          <Box
            component={RouterLink}
            to="/"
            onClick={() => setDrawerOpen(false)}
            sx={{ px: 2, pb: 1.5, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}
          >
            <AnimatedLogo height={30} />
          </Box>

          <List subheader={<ListSubheader>Discover</ListSubheader>}>
            <ListItemButton component={RouterLink} to="/explore" onClick={() => setDrawerOpen(false)}>
              <ListItemText primary="Explore Books" />
            </ListItemButton>
            <ListItemButton
              component={RouterLink}
              to="/how-it-works"
              onClick={() => setDrawerOpen(false)}
            >
              <ListItemText primary="How It Works" />
            </ListItemButton>
            {isAuthenticated && (
              <ListItemButton
                component={RouterLink}
                to="/dashboard"
                onClick={() => setDrawerOpen(false)}
              >
                <ListItemText primary="Dashboard" />
              </ListItemButton>
            )}
          </List>

          {isAuthenticated ? (
            <>
              <Divider />
              <List subheader={<ListSubheader>Sharing</ListSubheader>}>
                {drawerSharingItems.map((item) => (
                  <ListItemButton
                    key={item.to}
                    component={RouterLink}
                    to={item.to}
                    onClick={() => setDrawerOpen(false)}
                  >
                    <ListItemText primary={item.label} />
                  </ListItemButton>
                ))}
              </List>
              <Divider />
              <List subheader={<ListSubheader>Account</ListSubheader>}>
                <ListItemButton
                  component={RouterLink}
                  to="/profile"
                  onClick={() => setDrawerOpen(false)}
                >
                  <ListItemText primary="Profile & Settings" />
                </ListItemButton>
                {user?._id && (
                  <ListItemButton
                    component={RouterLink}
                    to={`/readers/${user._id}`}
                    onClick={() => setDrawerOpen(false)}
                  >
                    <ListItemText primary="My Public Shelf" />
                  </ListItemButton>
                )}
                {user?.role === 'admin' && (
                  <ListItemButton
                    component={RouterLink}
                    to="/admin"
                    onClick={() => setDrawerOpen(false)}
                  >
                    <ListItemText primary="Admin Moderation" />
                  </ListItemButton>
                )}
              </List>
            </>
          ) : (
            <>
              <Divider />
              <List subheader={<ListSubheader>Get Started</ListSubheader>}>
                <ListItemButton
                  component={RouterLink}
                  to="/login"
                  onClick={() => setDrawerOpen(false)}
                >
                  <ListItemText primary="Login" />
                </ListItemButton>
                <ListItemButton
                  component={RouterLink}
                  to="/register"
                  onClick={() => setDrawerOpen(false)}
                >
                  <ListItemText primary="Register" />
                </ListItemButton>
              </List>
            </>
          )}

          <Divider />
          <List subheader={<ListSubheader>Help & Preferences</ListSubheader>}>
            {moreItems.map((item) => (
              <ListItemButton
                key={item.to}
                component={RouterLink}
                to={item.to}
                onClick={() => setDrawerOpen(false)}
              >
                <ListItemText primary={item.label} />
              </ListItemButton>
            ))}
            <ListItemButton
              onClick={() => {
                toggleTheme();
                setDrawerOpen(false);
              }}
            >
              <ListItemText primary={mode === 'dark' ? 'Light Mode' : 'Dark Mode'} />
            </ListItemButton>
            {isAuthenticated && (
              <ListItemButton
                onClick={async () => {
                  setDrawerOpen(false);
                  await handleLogout();
                }}
              >
                <ListItemText primary="Logout" />
              </ListItemButton>
            )}
          </List>
        </Box>
      </Drawer>

      <Container maxWidth="lg" sx={{ py: { xs: 2.5, sm: 4 }, px: { xs: 1.5, sm: 3 }, flexGrow: 1 }}>
        <Suspense fallback={pageLoader}>
          <Outlet />
        </Suspense>
      </Container>

      <Footer />
      <SupportChatbot />
    </Box>
  );
}
