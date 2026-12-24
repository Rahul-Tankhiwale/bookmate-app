import { ThemeProvider } from '@mui/material';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext.jsx';
import { LocationProvider } from '../context/LocationContext.jsx';
import { NotificationProvider } from '../context/NotificationContext.jsx';
import { ThemeModeProvider, useThemeMode } from '../context/ThemeContext.jsx';
import { apiClient, extractErrorMessage } from '../api/apiClient.js';
import { authApi } from '../api/authApi.js';
import { bookApi, notificationApi, requestApi, reviewApi, transactionApi } from '../api/bookApi.js';
import { chatbotApi } from '../api/chatbotApi.js';
import { BookCard } from '../components/books/BookCard.jsx';
import { BookForm } from '../components/books/BookForm.jsx';
import { NeighborhoodMap } from '../components/books/NeighborhoodMap.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';
import { Layout } from '../components/layout/Layout.jsx';
import AboutUsPage from '../pages/AboutUsPage.jsx';
import AdminDashboardPage from '../pages/AdminDashboardPage.jsx';
import BookDetailsPage from '../pages/BookDetailsPage.jsx';
import ContactUsPage from '../pages/ContactUsPage.jsx';
import DashboardPage from '../pages/DashboardPage.jsx';
import ExplorePage from '../pages/ExplorePage.jsx';
import FaqPage from '../pages/FaqPage.jsx';
import HowItWorksPage from '../pages/HowItWorksPage.jsx';
import LandingPage from '../pages/LandingPage.jsx';
import ReaderShelfPage from '../pages/ReaderShelfPage.jsx';
import RegisterPage from '../pages/RegisterPage.jsx';
import TransactionsPage from '../pages/TransactionsPage.jsx';
import VerifyEmailPage from '../pages/VerifyEmailPage.jsx';
import { createAppTheme, theme } from '../theme/theme.js';
import { compressImageFile } from '../utils/imageCompress.js';
import { buildSuggestedRequestNotes } from '../utils/requestNoteTemplates.js';
import { buildWhatsAppUrl } from '../utils/whatsapp.js';

function renderWithProviders(ui) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>{ui}</MemoryRouter>
    </ThemeProvider>
  );
}

describe('Frontend Components: BookCard, BookForm & EmptyState', () => {
  it('renders BookCard with distanceKm and approximate area without leaking raw coordinates', () => {
    renderWithProviders(
      <BookCard
        book={{
          _id: 'book123',
          title: 'Effective Java',
          author: 'Joshua Bloch',
          category: 'Technology',
          condition: 'Like New',
          status: 'Available',
          distanceKm: 2.3,
          approximateArea: 'Pune, Maharashtra (411038)',
          locationMatch: 'SAME_PIN',
          owner: {
            _id: 'owner1',
            fullName: 'Priya',
            trustStats: { averageRating: 4.8, ratingsCount: 5, completedShares: 6 },
          },
        }}
      />
    );

    expect(screen.getByText('Effective Java')).toBeInTheDocument();
    expect(screen.getByText(/2.3 km away/)).toBeInTheDocument();
    expect(screen.getByText('Same PIN')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Priya/i })).toHaveAttribute('href', '/readers/owner1');
    expect(screen.getByText('4.8 (5)')).toBeInTheDocument();
    expect(screen.getByText('6 shares')).toBeInTheDocument();
    expect(screen.getByText('Trusted Sharer')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View Details/i })).toHaveAttribute(
      'href',
      '/books/book123'
    );
  });

  it('renders EmptyState and triggers action callback', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    renderWithProviders(
      <EmptyState
        title="No books nearby"
        description="Expand radius"
        actionLabel="Expand"
        onAction={onAction}
      />
    );

    await user.click(screen.getByRole('button', { name: 'Expand' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('shows duplicate ISBN confirmation dialog when backend returns DUPLICATE_OWN_ISBN', async () => {
    const user = userEvent.setup();
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce({
        response: {
          data: {
            code: 'DUPLICATE_OWN_ISBN',
            message: 'You already have an active listing for ISBN 9780134685991.',
          },
        },
      })
      .mockResolvedValueOnce({});

    renderWithProviders(<BookForm onSubmit={onSubmit} submitLabel="List Book" />);

    await user.type(screen.getByLabelText(/Book Title/i), 'Effective Java');
    await user.type(screen.getByLabelText(/Author/i), 'Joshua Bloch');
    await user.type(screen.getByLabelText(/ISBN/i), '9780134685991');

    await user.click(screen.getByRole('button', { name: 'List Book' }));
    expect(await screen.findByText(/Duplicate ISBN in Your Library/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add Second Copy Anyway/i }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
  });

  it('renders RegisterPage with country, state, city, pinCode, and optional profile picture input', () => {
    renderWithProviders(
      <AuthProvider>
        <RegisterPage />
      </AuthProvider>
    );

    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/WhatsApp Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Country/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/State/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/City/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/PIN \/ Postal Code/i)).toBeInTheDocument();
    expect(screen.getByText(/Add Profile Picture \(Optional\)/i)).toBeInTheDocument();
  });

  it('builds wa.me click-to-chat URLs for 10-digit Indian and international numbers', () => {
    expect(buildWhatsAppUrl('9876543210', 'Hello BookMate')).toBe(
      'https://wa.me/919876543210?text=Hello%20BookMate'
    );
    expect(buildWhatsAppUrl('+91 91234-56789')).toBe('https://wa.me/919123456789');
    expect(buildWhatsAppUrl('123')).toBeNull();
  });

  it('extracts field-level validation errors in extractErrorMessage', () => {
    const msg = extractErrorMessage({
      response: {
        data: {
          message: 'Validation failed',
          errors: [
            { path: 'password', message: 'Password must contain at least one special character' },
          ],
        },
      },
    });
    expect(msg).toContain('password: Password must contain at least one special character');
  });

  it('renders HowItWorksPage with visual workflow images and navbar link', () => {
    renderWithProviders(
      <AuthProvider>
        <NotificationProvider>
          <Layout />
          <HowItWorksPage />
        </NotificationProvider>
      </AuthProvider>
    );

    const navLinks = screen.getAllByRole('link', { name: /How It Works/i });
    expect(navLinks.some((el) => el.getAttribute('href') === '/how-it-works')).toBe(true);
    expect(screen.getByRole('link', { name: /^FAQ$/i })).toHaveAttribute('href', '/faq');
    expect(screen.getByRole('link', { name: /Contact Us/i })).toHaveAttribute('href', '/contact');
    expect(screen.getByRole('link', { name: /About Us/i })).toHaveAttribute('href', '/about');
    expect(screen.getByRole('heading', { name: /How This Platform Works/i })).toBeInTheDocument();
    expect(screen.getAllByAltText('BookMate')).toHaveLength(2);
    expect(screen.getAllByRole('img')).toHaveLength(6);
    expect(screen.getByText(/How Communication Works Between Readers/i)).toBeInTheDocument();
    expect(screen.getByText(/1-Click WhatsApp Chat/i)).toBeInTheDocument();
    expect(screen.getByText(/Smart Tools & Trust Safeguards Built In/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Smart Duplicate Guard/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/4-Digit OTP & QR Proof/i)).toBeInTheDocument();
  });

  it('renders FaqPage, AboutUsPage, and ContactUsPage', () => {
    renderWithProviders(
      <AuthProvider>
        <FaqPage />
        <AboutUsPage />
        <ContactUsPage />
      </AuthProvider>
    );

    expect(screen.getByRole('heading', { name: /Frequently Asked Questions/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /About BookMate/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Contact Us/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Send Message/i })).toBeInTheDocument();
  });

  it('renders NeighborhoodMap privacy banner, blurred zones, and ExplorePage Grid/Map toggle', () => {
    renderWithProviders(
      <AuthProvider>
        <LocationProvider>
          <ExplorePage />
          <NeighborhoodMap
            radiusKm={10}
            searchCenter={{ lat: 18.51, lng: 73.81 }}
            books={[
              {
                _id: 'b1',
                title: 'Clean Code',
                author: 'Robert Martin',
                condition: 'Good',
                distanceKm: 1.8,
                approximateArea: 'Pune, Maharashtra (411038)',
                approximateZone: { lat: 18.513, lng: 73.814, radiusMeters: 900 },
                owner: {
                  _id: 'o1',
                  fullName: 'Priya',
                  trustStats: { averageRating: 4.9, ratingsCount: 4, completedShares: 5 },
                },
              },
            ]}
          />
        </LocationProvider>
      </AuthProvider>
    );

    expect(screen.getByRole('button', { name: /Grid view/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Map view/i })).toBeInTheDocument();
    expect(screen.getByText(/Privacy-Safe Neighborhood Map/i)).toBeInTheDocument();
    expect(screen.getByTestId('neighborhood-map-canvas')).toBeInTheDocument();
    expect(screen.getByText('Clean Code')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View Book Details/i })).toHaveAttribute(
      'href',
      '/books/b1'
    );
  });

  it('renders DashboardPage Personal Impact Stats and AdminDashboardPage moderation UI', () => {
    renderWithProviders(
      <AuthProvider>
        <DashboardPage />
        <AdminDashboardPage />
      </AuthProvider>
    );

    expect(screen.getByText(/Your BookMate Impact/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Books Shared/i)).toBeInTheDocument();
    expect(screen.getByText(/Books Read Locally/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated Money Saved/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Admin Moderation & Dispute Resolution/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Dispute Queue/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /Users & Suspensions/i })).toBeInTheDocument();
  });

  it('auto-fills BookForm title, author, category, description, and cover preview by ISBN', async () => {
    const user = userEvent.setup();
    const lookupSpy = vi.spyOn(bookApi, 'lookupIsbn').mockResolvedValueOnce({
      success: true,
      data: {
        book: {
          isbn: '9780134685991',
          title: 'Effective Java',
          author: 'Joshua Bloch',
          category: 'Technology',
          description: 'Best practices for the Java platform.',
          coverUrl: 'https://covers.openlibrary.org/b/id/8231990-L.jpg',
        },
      },
    });
    const onSubmit = vi.fn().mockResolvedValueOnce({});

    renderWithProviders(<BookForm onSubmit={onSubmit} submitLabel="List Book" />);

    fireEvent.change(screen.getByLabelText(/ISBN/i), { target: { value: '9780134685991' } });
    await user.click(screen.getByRole('button', { name: /Auto-Fill by ISBN/i }));

    expect(await screen.findByText(/Auto-filled details from Open Library/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Book Title/i)).toHaveValue('Effective Java');
    expect(screen.getByLabelText(/Author/i)).toHaveValue('Joshua Bloch');
    expect(screen.getByLabelText(/Description/i)).toHaveValue(
      'Best practices for the Java platform.'
    );
    expect(screen.getByAltText('Book cover preview')).toHaveAttribute(
      'src',
      'https://covers.openlibrary.org/b/id/8231990-L.jpg'
    );

    await user.click(screen.getByRole('button', { name: 'List Book' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedFd = onSubmit.mock.calls[0][0];
    expect(submittedFd.get('coverUrl')).toBe('https://covers.openlibrary.org/b/id/8231990-L.jpg');

    lookupSpy.mockRestore();
  }, 15000);

  it('toggles between light and dark theme via navbar button and updates palette', async () => {
    const user = userEvent.setup();
    localStorage.removeItem('bm_theme_mode');

    function ThemeInspector() {
      const { mode } = useThemeMode();
      const dynamicTheme = createAppTheme(mode);
      return (
        <ThemeProvider theme={dynamicTheme}>
          <AuthProvider>
            <NotificationProvider>
              <span data-testid="theme-mode">{mode}</span>
              <span data-testid="theme-bg">{dynamicTheme.palette.background.default}</span>
              <Layout />
            </NotificationProvider>
          </AuthProvider>
        </ThemeProvider>
      );
    }

    render(
      <ThemeModeProvider>
        <MemoryRouter>
          <ThemeInspector />
        </MemoryRouter>
      </ThemeModeProvider>
    );

    expect(screen.getByTestId('theme-mode')).toHaveTextContent('light');
    expect(screen.getByTestId('theme-bg')).toHaveTextContent('#FAF9F6');

    const toggleBtn = screen.getByRole('button', { name: /Toggle color theme/i });
    await user.click(toggleBtn);

    expect(screen.getByTestId('theme-mode')).toHaveTextContent('dark');
    expect(screen.getByTestId('theme-bg')).toHaveTextContent('#0F1714');
    expect(localStorage.getItem('bm_theme_mode')).toBe('dark');

    await user.click(toggleBtn);
    expect(screen.getByTestId('theme-mode')).toHaveTextContent('light');
    expect(localStorage.getItem('bm_theme_mode')).toBe('light');
  }, 15000);

  it('verifies email token on VerifyEmailPage and attaches CSRF custom header on apiClient', async () => {
    expect(apiClient.defaults.headers['X-Requested-With']).toBe('BookMate-Client');

    const verifySpy = vi.spyOn(authApi, 'verifyEmail').mockResolvedValueOnce({
      success: true,
      message: 'Email verified successfully',
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/verify-email?token=verify_tok_123']}>
          <AuthProvider>
            <VerifyEmailPage />
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByText(/Email verified successfully/i)).toBeInTheDocument();
    expect(verifySpy).toHaveBeenCalledWith('verify_tok_123');
    verifySpy.mockRestore();
  });

  it('applies responsive typography scaling, overflow guard, and mobile drawer menu', async () => {
    const user = userEvent.setup();
    expect(theme.components?.MuiCssBaseline?.styleOverrides?.['html, body']?.overflowX).toBe(
      'clip'
    );
    expect(theme.typography.h3['@media (min-width:600px)']).toBeDefined();

    renderWithProviders(
      <AuthProvider>
        <NotificationProvider>
          <Layout />
        </NotificationProvider>
      </AuthProvider>
    );

    await user.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    expect(await screen.findByText(/Dark Mode/i)).toBeInTheDocument();
  });

  it('renders redesigned animated LandingPage without PIN code input and with AnimatedLogo', () => {
    renderWithProviders(
      <AuthProvider>
        <LandingPage />
      </AuthProvider>
    );

    expect(
      screen.getByRole('heading', { name: /Discover, Borrow & Exchange Books Near You/i })
    ).toBeInTheDocument();
    expect(screen.queryByPlaceholderText(/Enter 6-digit PIN/i)).not.toBeInTheDocument();
    expect(screen.getByAltText('BookMate')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore Nearby Books/i })).toHaveAttribute(
      'href',
      '/explore'
    );
    expect(screen.getByText(/Built for Safe Local Book Sharing/i)).toBeInTheDocument();
    expect(screen.getByText(/List Books in Seconds With AI & Duplicate Guard/i)).toBeInTheDocument();
    expect(screen.getByText(/Track Savings, Deadlines & Neighbors Near You/i)).toBeInTheDocument();
    expect(screen.getByText(/From Shelf to Handover in 4 Simple Steps/i)).toBeInTheDocument();
    expect(screen.getByText(/4-Digit OTP & QR Handover Proof/i)).toBeInTheDocument();
  });

  it('renders ReaderShelfPage and navbar dropdown menu cleanly', async () => {
    const user = userEvent.setup();
    const shelfSpy = vi.spyOn(reviewApi, 'getReaderShelf').mockResolvedValueOnce({
      success: true,
      data: {
        reader: {
          _id: 'owner1',
          fullName: 'Priya Kulkarni',
          isEmailVerified: true,
          approximateArea: 'Pune, Maharashtra (411038)',
          locationMatch: 'SAME_PIN',
          memberSince: '2026-01-01T00:00:00.000Z',
          trustStats: { averageRating: 4.9, ratingsCount: 3, completedShares: 4 },
        },
        availableBooks: [
          {
            _id: 'b_shelf_1',
            title: 'Pragmatic Programmer',
            author: 'Andy Hunt',
            category: 'Technology',
            condition: 'Like New',
            status: 'Available',
            distanceKm: 1.2,
            approximateArea: 'Pune, Maharashtra (411038)',
            owner: {
              _id: 'owner1',
              fullName: 'Priya Kulkarni',
              trustStats: { averageRating: 4.9, ratingsCount: 3, completedShares: 4 },
            },
          },
        ],
        reviews: [
          {
            _id: 'rev1',
            rating: 5,
            comment: 'Super helpful neighbor and clean book!',
            tags: ['Punctual Handover'],
            createdAt: '2026-02-01T00:00:00.000Z',
            reviewerId: { _id: 'r1', fullName: 'Rahul Sharma' },
            bookId: { _id: 'b_shelf_1', title: 'Pragmatic Programmer' },
          },
        ],
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/readers/owner1']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <Layout />
                <Routes>
                  <Route path="/readers/:id" element={<ReaderShelfPage />} />
                </Routes>
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByRole('heading', { name: 'Priya Kulkarni' })).toBeInTheDocument();
    expect(screen.getByText(/Verified Reader/i)).toBeInTheDocument();
    expect(screen.getByText(/Available Books on Priya’s Shelf \(1\)/i)).toBeInTheDocument();
    expect(screen.getAllByText('Pragmatic Programmer').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Peer Review History \(1\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Super helpful neighbor and clean book!/i)).toBeInTheDocument();

    // Navbar More dropdown works
    await user.click(screen.getByRole('button', { name: /^More$/i }));
    expect(await screen.findByRole('menuitem', { name: 'About Us' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'FAQ' })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: 'Contact Us' })).toBeInTheDocument();

    shelfSpy.mockRestore();
  }, 15000);

  it('shows direct sharing links, anchored More & Profile dropdowns, and keeps Add Book button when authenticated', async () => {
    const user = userEvent.setup();
    localStorage.setItem('bm_has_session', '1');
    const refreshSpy = vi.spyOn(authApi, 'refresh').mockResolvedValueOnce({
      success: true,
      data: {
        accessToken: 'tok_123',
        user: { _id: 'u_rahul', fullName: 'Rahul Tankhiwale', role: 'user' },
      },
    });
    const unreadSpy = vi.spyOn(notificationApi, 'unreadCount').mockResolvedValue({
      success: true,
      data: { unreadCount: 2 },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <Routes>
                  <Route element={<Layout />}>
                    <Route path="/dashboard" element={<div>Dashboard Body</div>} />
                    <Route path="/readers/:id" element={<div>Shelf Body</div>} />
                  </Route>
                </Routes>
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByRole('link', { name: 'My Library' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Incoming Requests' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Sent Requests' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Transactions' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add Book' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Sharing$/i })).not.toBeInTheDocument();

    const accountBtn = screen.getByRole('button', { name: /Account menu/i });
    await user.click(accountBtn);

    const profileItem = await screen.findByRole('menuitem', { name: 'Profile & Settings' });
    const shelfItem = screen.getByRole('menuitem', { name: 'My Public Shelf' });
    expect(screen.getByRole('menuitem', { name: 'Logout' })).toBeInTheDocument();
    // Anchored directly within the button's relative wrapper (not portaled to document.body bottom-left)
    expect(accountBtn.parentElement).toContainElement(profileItem);

    await user.click(shelfItem);
    expect(await screen.findByText('Shelf Body')).toBeInTheDocument();
    expect(screen.queryByRole('menuitem', { name: 'Profile & Settings' })).not.toBeInTheDocument();

    localStorage.removeItem('bm_has_session');
    refreshSpy.mockRestore();
    unreadSpy.mockRestore();
  }, 15000);

  it('sets per-page SEO meta, Open Graph tags, noindex on private routes, and FAQ/Book JSON-LD', async () => {
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/faq']}>
          <FaqPage />
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(document.title).toContain('Frequently Asked Questions (FAQ) | BookMate');
    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'index, follow'
    );
    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute('content')).toContain(
      'Frequently Asked Questions (FAQ)'
    );
    const faqScript = document.head.querySelector('script[data-bookmate-jsonld="route"]');
    expect(faqScript).toBeInTheDocument();
    const faqSchema = JSON.parse(faqScript.textContent);
    expect(faqSchema['@type']).toBe('FAQPage');
    expect(faqSchema.mainEntity.length).toBeGreaterThanOrEqual(5);

    const bookSpy = vi.spyOn(bookApi, 'getById').mockResolvedValueOnce({
      success: true,
      data: {
        book: {
          _id: 'book_seo_1',
          title: 'Clean Architecture',
          author: 'Robert C. Martin',
          isbn: '9780134494166',
          category: 'Technology',
          condition: 'Like New',
          status: 'Available',
          approximateArea: 'Pune, Maharashtra (411038)',
          description: 'A craftsperson guide to software structure and design.',
          ownerId: 'owner_seo',
          owner: {
            _id: 'owner_seo',
            fullName: 'Rahul',
            trustStats: { averageRating: 4.9, ratingsCount: 6, completedShares: 8 },
          },
        },
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/books/book_seo_1']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <BookDetailsPage />
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByText('Clean Architecture')).toBeInTheDocument();
    expect(document.title).toContain('Clean Architecture by Robert C. Martin | BookMate');
    expect(document.head.querySelector('meta[property="og:type"]')?.getAttribute('content')).toBe(
      'book'
    );
    const bookScript = document.head.querySelector('script[data-bookmate-jsonld="route"]');
    const bookSchema = JSON.parse(bookScript.textContent);
    expect(bookSchema['@type']).toBe('Book');
    expect(bookSchema.isbn).toBe('9780134494166');
    expect(bookSchema.offers.availability).toBe('https://schema.org/InStock');
    expect(bookSchema.aggregateRating.ratingValue).toBe(4.9);

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/dashboard']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <Layout />
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, nofollow'
    );

    bookSpy.mockRestore();
  }, 15000);

  it('displays handover/return 4-digit OTPs, verifies OTP modals on TransactionsPage, and opens Share Shelf QR on ReaderShelfPage', async () => {
    const user = userEvent.setup();
    const listSpy = vi.spyOn(transactionApi, 'list').mockResolvedValue({
      success: true,
      data: {
        items: [
          {
            _id: 'txn_b_1',
            transactionType: 'borrow',
            status: 'Reserved',
            viewerRole: 'borrower',
            reservationExpiresAt: new Date(Date.now() + 86400000).toISOString(),
            bookId: { _id: 'b1', title: 'Clean Code' },
            ownerId: { _id: 'o1', fullName: 'Priya' },
            borrowerId: { _id: 'u1', fullName: 'Rahul' },
            myHandoverOtp: '4821',
          },
          {
            _id: 'txn_o_1',
            transactionType: 'borrow',
            status: 'Reserved',
            viewerRole: 'owner',
            reservationExpiresAt: new Date(Date.now() + 86400000).toISOString(),
            bookId: { _id: 'b2', title: 'Design Patterns' },
            ownerId: { _id: 'u1', fullName: 'Rahul' },
            borrowerId: { _id: 'b_user', fullName: 'Amit' },
            myHandoverOtp: null,
          },
        ],
      },
    });
    const handoverSpy = vi.spyOn(transactionApi, 'handover').mockResolvedValueOnce({
      success: true,
      data: { transaction: { _id: 'txn_o_1', status: 'Borrowed', myReturnOtp: '7394' } },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/transactions']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <TransactionsPage />
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(await screen.findByText('4821')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Show QR/i }));
    expect(await screen.findByRole('img', { name: /Handover Verification QR/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Close$/i }));

    await user.click(await screen.findByRole('button', { name: /Confirm Handover/i }));
    expect(await screen.findByText(/Verify Borrower’s Handover Code/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/4-Digit Verification Code/i), '4821');
    await user.click(screen.getByRole('button', { name: /Verify & Confirm Handover/i }));
    expect(handoverSpy).toHaveBeenCalledWith('txn_o_1', '4821');

    const shelfSpy = vi.spyOn(reviewApi, 'getReaderShelf').mockResolvedValueOnce({
      success: true,
      data: {
        reader: {
          _id: 'owner_qr',
          fullName: 'Priya Kulkarni',
          approximateArea: 'Pune, Maharashtra (411038)',
          trustStats: { averageRating: 4.9, ratingsCount: 3, completedShares: 4 },
        },
        availableBooks: [],
        reviews: [],
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/readers/owner_qr']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <Routes>
                  <Route path="/readers/:id" element={<ReaderShelfPage />} />
                </Routes>
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    await user.click(await screen.findByRole('button', { name: /Share Shelf QR/i }));
    expect(
      await screen.findByRole('img', { name: /Priya Kulkarni BookMate Shelf QR Code/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Download QR \(PNG\)/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Share on WhatsApp/i })).toHaveAttribute(
      'href',
      expect.stringContaining('https://wa.me/')
    );

    listSpy.mockRestore();
    handoverSpy.mockRestore();
    shelfSpy.mockRestore();
  }, 25000);

  it('provides suggested request notes for borrow, exchange, and both modes with Use Note & Copy in BookDetailsPage modal', async () => {
    const user = userEvent.setup();

    const borrowOnlyNotes = buildSuggestedRequestNotes({
      modalType: 'borrow',
      listingMode: 'borrow',
      ownerName: 'Priya Sharma',
      bookTitle: 'Clean Code',
      borrowDurationDays: 14,
    });
    expect(borrowOnlyNotes).toHaveLength(2);
    expect(borrowOnlyNotes[0].text).toContain('Hi Priya');
    expect(borrowOnlyNotes[0].text).toContain('Clean Code');

    const bothExchangeNotes = buildSuggestedRequestNotes({
      modalType: 'exchange',
      listingMode: 'both',
      ownerName: 'Priya Sharma',
      bookTitle: 'Clean Code',
      offeredBook: { title: 'Atomic Habits', condition: 'Like New' },
      borrowDurationDays: 14,
    });
    expect(bothExchangeNotes).toHaveLength(3);
    expect(bothExchangeNotes.some((n) => n.label === 'Exchange or Borrow')).toBe(true);
    expect(bothExchangeNotes[0].text).toContain('"Atomic Habits" (Like New)');

    localStorage.setItem('bm_has_session', '1');
    const refreshSpy = vi.spyOn(authApi, 'refresh').mockResolvedValueOnce({
      success: true,
      data: {
        accessToken: 'tok_note_1',
        user: { _id: 'seeker_1', fullName: 'Rahul', role: 'user' },
      },
    });
    const unreadSpy = vi.spyOn(notificationApi, 'unreadCount').mockResolvedValue({
      success: true,
      data: { unreadCount: 0 },
    });
    const bookSpy = vi.spyOn(bookApi, 'getById').mockResolvedValueOnce({
      success: true,
      data: {
        book: {
          _id: 'book_note_1',
          title: 'Clean Code',
          author: 'Robert Martin',
          category: 'Technology',
          condition: 'Good',
          status: 'Available',
          listingMode: 'both',
          borrowDurationDays: 14,
          approximateArea: 'Pune (411038)',
          ownerId: 'owner_note_1',
          owner: { _id: 'owner_note_1', fullName: 'Priya Sharma', trustStats: {} },
        },
      },
    });

    const writeTextSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextSpy },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/books/book_note_1']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <Routes>
                  <Route path="/books/:id" element={<BookDetailsPage />} />
                </Routes>
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    const borrowBtn = await screen.findByRole('button', { name: /Request to Borrow/i });
    await user.click(borrowBtn);

    expect(await screen.findByText('Borrow or Exchange')).toBeInTheDocument();

    const copyButtons = screen.getAllByRole('button', { name: /^Copy$/i });
    await user.click(copyButtons[0]);
    expect(writeTextSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('button', { name: /^Copied$/i })).toBeInTheDocument();

    const useButtons = screen.getAllByRole('button', { name: /Use Note/i });
    await user.click(useButtons[1]);
    const msgField = screen.getByLabelText(/Message to Owner \(Optional\)/i);
    expect(msgField.value).toContain('open to exchanging a book from my shelf');

    localStorage.removeItem('bm_has_session');
    refreshSpy.mockRestore();
    unreadSpy.mockRestore();
    bookSpy.mockRestore();
  }, 15000);

  it('loads and displays Quick AI Overview card with Reading Vibe & Pace on BookDetailsPage', async () => {
    const user = userEvent.setup();
    const bookSpy = vi.spyOn(bookApi, 'getById').mockResolvedValueOnce({
      success: true,
      data: {
        book: {
          _id: 'book_ai_ui_1',
          title: 'Atomic Habits',
          author: 'James Clear',
          category: 'Self-Help',
          condition: 'Like New',
          status: 'Available',
          listingMode: 'both',
          borrowDurationDays: 14,
          approximateArea: 'Pune (411038)',
          ownerId: 'owner_ai_1',
          owner: { _id: 'owner_ai_1', fullName: 'Priya', trustStats: {} },
        },
      },
    });
    const aiSpy = vi.spyOn(bookApi, 'getAiOverview').mockResolvedValueOnce({
      success: true,
      data: {
        cached: true,
        overview: {
          readingVibeAndPace: 'Quick Weekend Read (~5 hrs)',
          summaryBullets: [
            'Shows how tiny 1% daily improvements compound over time.',
            'Breaks habits into cue, craving, response, and reward.',
            'Offers practical strategies to build good routines and drop bad ones.',
          ],
          idealFor: 'Readers looking for practical daily habit systems without heavy jargon.',
          similarBooks: ['Deep Work', 'The Power of Habit'],
        },
      },
    });

    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/books/book_ai_ui_1']}>
          <AuthProvider>
            <LocationProvider>
              <NotificationProvider>
                <Routes>
                  <Route path="/books/:id" element={<BookDetailsPage />} />
                </Routes>
              </NotificationProvider>
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    const overviewBtn = await screen.findByRole('button', { name: /Quick AI Overview/i });
    await user.click(overviewBtn);

    expect(aiSpy).toHaveBeenCalledWith('book_ai_ui_1');
    expect(
      await screen.findByText(/Reading Vibe & Pace: Quick Weekend Read \(~5 hrs\)/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Shows how tiny 1% daily improvements compound over time\./i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Readers looking for practical daily habit systems without heavy jargon\./i)
    ).toBeInTheDocument();
    expect(screen.getByText('Deep Work')).toBeInTheDocument();
    expect(screen.getByText('Cached')).toBeInTheDocument();

    bookSpy.mockRestore();
    aiSpy.mockRestore();
  }, 15000);

  it('displays Due & Handover Alerts card on DashboardPage for Reserved, Borrowed, Overdue, and ReturnPending items', async () => {
    const myLibSpy = vi.spyOn(bookApi, 'getMyLibrary').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const discoverSpy = vi.spyOn(bookApi, 'discover').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const incomingSpy = vi.spyOn(requestApi, 'getIncoming').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const sentSpy = vi.spyOn(requestApi, 'getSent').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const notifSpy = vi.spyOn(notificationApi, 'list').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const impactSpy = vi.spyOn(authApi, 'getMyImpact').mockResolvedValueOnce({
      success: true,
      data: { impact: { activeTransactions: 4 } },
    });
    const txnSpy = vi.spyOn(transactionApi, 'list').mockResolvedValueOnce({
      success: true,
      data: {
        items: [
          {
            _id: 'dash_txn_1',
            transactionType: 'borrow',
            status: 'Reserved',
            viewerRole: 'borrower',
            reservationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            bookId: { title: 'Reserved Book Title' },
            ownerId: { fullName: 'Priya' },
            myHandoverOtp: '4821',
          },
          {
            _id: 'dash_txn_2',
            transactionType: 'borrow',
            status: 'Borrowed',
            viewerRole: 'borrower',
            dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
            isOverdue: false,
            bookId: { title: 'Active Due Book' },
            ownerId: { fullName: 'Amit' },
          },
          {
            _id: 'dash_txn_3',
            transactionType: 'borrow',
            status: 'Borrowed',
            viewerRole: 'owner',
            dueDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
            isOverdue: true,
            bookId: { title: 'Overdue Book Title' },
            borrowerId: { fullName: 'Sneha' },
          },
          {
            _id: 'dash_txn_4',
            transactionType: 'exchange',
            status: 'ReturnPending',
            viewerRole: 'owner',
            returnOtpVerified: true,
            bookId: { title: 'Return Pending Book' },
            borrowerId: { fullName: 'Karan' },
          },
        ],
      },
    });

    renderWithProviders(
      <AuthProvider>
        <DashboardPage />
      </AuthProvider>
    );

    expect(await screen.findByText(/Due & Handover Alerts/i)).toBeInTheDocument();
    expect(await screen.findByText('Reserved Book Title')).toBeInTheDocument();
    expect(screen.getByText(/Handover due in 24 hrs/i)).toBeInTheDocument();
    expect(screen.getByText(/Handover Code: 4821/i)).toBeInTheDocument();

    expect(screen.getByText('Active Due Book')).toBeInTheDocument();
    expect(screen.getByText(/Due in 3 days/i)).toBeInTheDocument();

    expect(screen.getByText('Overdue Book Title')).toBeInTheDocument();
    expect(screen.getByText(/OVERDUE \(2d\)/i)).toBeInTheDocument();

    expect(screen.getByText('Return Pending Book')).toBeInTheDocument();
    expect(screen.getByText(/Return Code Verified/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Verify Return & Complete/i })).toBeInTheDocument();

    myLibSpy.mockRestore();
    discoverSpy.mockRestore();
    incomingSpy.mockRestore();
    sentSpy.mockRestore();
    notifSpy.mockRestore();
    impactSpy.mockRestore();
    txnSpy.mockRestore();
  }, 15000);

  it('auto-fills BookForm Title, Author, Category, Condition, Description, and attaches cover when scanning a cover photo', async () => {
    const user = userEvent.setup();
    const origCreateUrl = URL.createObjectURL;
    const origRevokeUrl = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:mock-cover-preview');
    URL.revokeObjectURL = vi.fn();

    const scanSpy = vi.spyOn(bookApi, 'scanCover').mockResolvedValueOnce({
      success: true,
      data: {
        book: {
          title: 'Let Us C',
          author: 'Yashavant Kanetkar',
          category: 'Technology',
          condition: 'Like New',
          description: 'Classic C programming book for Indian engineering students.',
          isbn: '9788183331630',
        },
      },
    });
    const onSubmit = vi.fn().mockResolvedValueOnce({});

    renderWithProviders(<BookForm onSubmit={onSubmit} submitLabel="List Book" />);

    const scanBtnLabel = screen.getByText(/Scan Cover Photo \(AI\)/i);
    const fileInput = scanBtnLabel.querySelector('input[type="file"]');
    const photoFile = new File(['mock-png-bytes'], 'let-us-c.png', { type: 'image/png' });

    await user.upload(fileInput, photoFile);

    expect(scanSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByDisplayValue('Let Us C')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Yashavant Kanetkar')).toBeInTheDocument();
    expect(screen.getByDisplayValue('9788183331630')).toBeInTheDocument();
    expect(
      screen.getByDisplayValue('Classic C programming book for Indian engineering students.')
    ).toBeInTheDocument();
    expect(screen.getByText(/suggested "Like New" condition/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'List Book' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    const submittedFd = onSubmit.mock.calls[0][0];
    expect(submittedFd.get('title')).toBe('Let Us C');
    expect(submittedFd.get('condition')).toBe('Like New');
    expect(submittedFd.get('coverImage')).toBeInstanceOf(File);

    // Live Camera Scan button opens real-time scanner modal cleanly
    await user.click(screen.getByRole('button', { name: /Live Camera Scan/i }));
    expect(await screen.findByText(/Live Book Cover Scanner/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Cancel$/i }));

    // Image compressor guard rejects >20 MB raw and preserves valid small files
    const hugeFake = new File([new Uint8Array(100)], 'huge.jpg', { type: 'image/jpeg' });
    Object.defineProperty(hugeFake, 'size', { value: 21 * 1024 * 1024 });
    await expect(compressImageFile(hugeFake)).rejects.toThrow(/max 20 MB/i);
    expect(await compressImageFile(photoFile)).toBe(photoFile);

    scanSpy.mockRestore();
    URL.createObjectURL = origCreateUrl;
    URL.revokeObjectURL = origRevokeUrl;
  }, 20000);

  it('shows proactive duplicate warning banner for Inactive copies with Reactivate Copy and List Second Copy Anyway actions', async () => {
    const user = userEvent.setup();
    const checkSpy = vi.spyOn(bookApi, 'checkDuplicate').mockResolvedValue({
      success: true,
      data: {
        hasDuplicate: true,
        matchReason: 'title_author_exact',
        matchMessage:
          'You already have "Atomic Habits" (Good) marked as Inactive in your library.',
        existingBook: {
          _id: 'existing_book_99',
          title: 'Atomic Habits',
          author: 'James Clear',
          condition: 'Good',
          status: 'Inactive',
        },
      },
    });
    const statusSpy = vi.spyOn(bookApi, 'updateStatus').mockResolvedValueOnce({ success: true });
    const onSubmit = vi.fn().mockResolvedValueOnce({});

    renderWithProviders(<BookForm onSubmit={onSubmit} submitLabel="List Book" />);

    fireEvent.change(screen.getByLabelText(/Book Title/i), {
      target: { value: 'Atomic Habits' },
    });
    fireEvent.change(screen.getByLabelText(/Author/i), {
      target: { value: 'James Clear' },
    });

    expect(
      await screen.findByTestId('duplicate-book-warning', {}, { timeout: 5000 })
    ).toBeInTheDocument();
    expect(screen.getByText(/Inactive Copy Already in Your Library/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /View Existing/i })).toHaveAttribute(
      'href',
      '/books/existing_book_99'
    );
    expect(screen.getByRole('link', { name: /Edit Existing/i })).toHaveAttribute(
      'href',
      '/books/existing_book_99/edit'
    );

    // 1-click Reactivate Copy calls updateStatus('existing_book_99', 'Available')
    await user.click(screen.getByRole('button', { name: /Reactivate Copy/i }));
    expect(statusSpy).toHaveBeenCalledWith('existing_book_99', 'Available');

    // Or user can dismiss and list a second copy with confirmDuplicate=true
    await user.click(screen.getByRole('button', { name: /List Second Copy Anyway/i }));
    expect(screen.queryByTestId('duplicate-book-warning')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'List Book' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0].get('confirmDuplicate')).toBe('true');

    checkSpy.mockRestore();
    statusSpy.mockRestore();
  }, 20000);

  it('displays Active Readers Near You and clickable Genre Quick-Filters on DashboardPage and reads ?category on ExplorePage', async () => {
    const myLibSpy = vi.spyOn(bookApi, 'getMyLibrary').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const discoverSpy = vi.spyOn(bookApi, 'discover').mockResolvedValue({
      success: true,
      data: {
        items: [],
        categoryCounts: [
          { category: 'Technology', count: 5 },
          { category: 'Fiction', count: 3 },
        ],
        searchCenterSet: true,
      },
      meta: { page: 1, totalPages: 1, total: 0 },
    });
    const incomingSpy = vi.spyOn(requestApi, 'getIncoming').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const sentSpy = vi.spyOn(requestApi, 'getSent').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const notifSpy = vi.spyOn(notificationApi, 'list').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const impactSpy = vi.spyOn(authApi, 'getMyImpact').mockResolvedValueOnce({
      success: true,
      data: { impact: { activeTransactions: 0 } },
    });
    const txnSpy = vi.spyOn(transactionApi, 'list').mockResolvedValueOnce({
      success: true,
      data: { items: [] },
    });
    const readersSpy = vi.spyOn(authApi, 'getLocalReaders').mockResolvedValueOnce({
      success: true,
      data: {
        items: [
          {
            _id: 'neighbor_1',
            fullName: 'Priya Kulkarni',
            matchType: 'SAME_PIN',
            availableBooksCount: 4,
            location: { city: 'Pune', pinCode: '411038' },
            trustStats: { averageRating: 4.9, ratingsCount: 5, completedShares: 6 },
          },
          {
            _id: 'neighbor_2',
            fullName: 'Amit Joshi',
            matchType: 'SAME_CITY',
            availableBooksCount: 2,
            location: { city: 'Pune', pinCode: '411001' },
            trustStats: { averageRating: 0, ratingsCount: 0, completedShares: 0 },
          },
        ],
      },
    });

    renderWithProviders(
      <AuthProvider>
        <DashboardPage />
      </AuthProvider>
    );

    expect(await screen.findByText(/Active Readers Near You/i)).toBeInTheDocument();
    expect(await screen.findByText('Priya Kulkarni')).toBeInTheDocument();
    expect(screen.getByText('Amit Joshi')).toBeInTheDocument();
    expect(screen.getByText('Same PIN')).toBeInTheDocument();
    expect(screen.getByText('Same City')).toBeInTheDocument();
    expect(screen.getByText('4 books')).toBeInTheDocument();
    expect(screen.getByText('4.9 ★')).toBeInTheDocument();

    const priyaCard = screen.getByText('Priya Kulkarni').closest('a');
    expect(priyaCard).toHaveAttribute('href', '/readers/neighbor_1');

    const techChip = screen.getByRole('link', { name: /Technology \(5\)/i });
    expect(techChip).toHaveAttribute('href', '/explore?category=Technology');
    expect(screen.getByRole('link', { name: /Fiction \(3\)/i })).toHaveAttribute(
      'href',
      '/explore?category=Fiction'
    );

    // ExplorePage initializes category filter from ?category=Technology URL query param
    discoverSpy.mockClear();
    render(
      <ThemeProvider theme={theme}>
        <MemoryRouter initialEntries={['/explore?category=Technology']}>
          <AuthProvider>
            <LocationProvider>
              <ExplorePage />
            </LocationProvider>
          </AuthProvider>
        </MemoryRouter>
      </ThemeProvider>
    );

    expect(discoverSpy).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'Technology' }),
      expect.anything()
    );

    myLibSpy.mockRestore();
    discoverSpy.mockRestore();
    incomingSpy.mockRestore();
    sentSpy.mockRestore();
    notifSpy.mockRestore();
    impactSpy.mockRestore();
    txnSpy.mockRestore();
    readersSpy.mockRestore();
  }, 15000);

  it('opens SupportChatbot floating widget, handles predefined quick questions & custom troubleshooting prompts', async () => {
    const user = userEvent.setup();
    const sugSpy = vi.spyOn(chatbotApi, 'getSuggestions').mockResolvedValueOnce({
      success: true,
      data: {
        starterPrompts: ['How does BookMate work?', 'Who can see my WhatsApp number?'],
      },
    });
    const askSpy = vi
      .spyOn(chatbotApi, 'ask')
      .mockResolvedValueOnce({
        success: true,
        data: {
          source: 'knowledge_base',
          reply: 'BookMate protects your WhatsApp number using Option A progressive reveal.',
          suggestedActions: [{ label: 'Check Profile WhatsApp', to: '/profile' }],
        },
      })
      .mockResolvedValueOnce({
        success: true,
        data: {
          source: 'ai_assistant',
          reply: 'Expand your Explore radius to 25 km and verify your PIN code.',
          suggestedActions: [{ label: 'Open Explore', to: '/explore' }],
        },
      });

    renderWithProviders(
      <AuthProvider>
        <NotificationProvider>
          <Layout />
        </NotificationProvider>
      </AuthProvider>
    );

    const openBtn = screen.getByRole('button', { name: /Open BookMate Support Assistant/i });
    await user.click(openBtn);

    expect(await screen.findByRole('dialog', { name: /BookMate Support Assistant/i })).toBeInTheDocument();
    expect(await screen.findByText('Who can see my WhatsApp number?')).toBeInTheDocument();

    // Click a predefined starter prompt chip
    await user.click(screen.getByText('Who can see my WhatsApp number?'));
    expect(
      await screen.findByText(/BookMate protects your WhatsApp number using Option A/i)
    ).toBeInTheDocument();
    expect(screen.getByText('Instant Guide')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Check Profile WhatsApp/i })).toHaveAttribute(
      'href',
      '/profile'
    );

    // Send a custom troubleshooting prompt
    fireEvent.change(screen.getByPlaceholderText(/Ask a question or describe an issue/i), {
      target: { value: 'Why are no books near me?' },
    });
    await user.click(screen.getByRole('button', { name: /Send support message/i }));

    expect(
      await screen.findByText(/Expand your Explore radius to 25 km and verify your PIN code\./i)
    ).toBeInTheDocument();
    expect(screen.getByText('AI Assistant')).toBeInTheDocument();
    expect(askSpy).toHaveBeenCalledTimes(2);

    sugSpy.mockRestore();
    askSpy.mockRestore();
  }, 15000);
});
