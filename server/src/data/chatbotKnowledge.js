/**
 * Curated BookMate knowledge base & Tier-1 intent matcher.
 * Serves instant, zero-quota answers for FAQs, workflows, and common troubleshooting.
 */

export const ALLOWED_CHAT_ROUTES = new Set([
  '/',
  '/explore',
  '/how-it-works',
  '/faq',
  '/about',
  '/contact',
  '/dashboard',
  '/books/new',
  '/my-library',
  '/requests/incoming',
  '/requests/sent',
  '/transactions',
  '/profile',
  '/notifications',
  '/login',
  '/register',
  '/forgot-password',
]);

export const STARTER_PROMPTS = [
  'How does BookMate work?',
  'Who can see my WhatsApp number?',
  'How do 4-digit OTP codes work?',
  'No books showing near me',
  'Emails not arriving or in spam',
];

export const PLATFORM_GROUNDING_CONTEXT = `
BookMate is a free neighborhood peer-to-peer book sharing, borrowing, and 1-for-1 exchange web application built and founded by Rahul Tankhiwale.
Core facts & workflows:
1. Accounts & Location (/register, /profile):
   - Users sign up with Name, Email, WhatsApp number, Country, State, City, PIN/Postal Code, and optional GPS.
   - One account acts as both Book Owner (Lender) and Book Seeker (Borrower).
   - Exact coordinates & street address are NEVER exposed publicly. Discovery shows approximate distance in km, ~900 m blurred Leaflet map circles, and Same PIN / Same City / Same State badges.
2. Adding Books (/books/new, /my-library):
   - Requires location (PIN or GPS) first; otherwise returns LOCATION_REQUIRED.
   - Supports Live Camera Cover Scan & Photo Upload (Gemini Vision AI), Open Library ISBN Auto-Fill, and Smart Duplicate Detection (checks ISBN-10/13 equivalents, normalized/fuzzy Title+Author, and Inactive copies with 1-click reactivation).
   - Book statuses: Available, Reserved, Borrowed, Inactive.
3. Discovery (/explore, /dashboard, /readers/:id):
   - Default discovery radius is 10 km (adjustable 1–50 km). Has Grid & Map view toggle, plus Category/Condition/Mode/Area Match filters.
   - Dashboard shows Personal Impact Stats, Due & Handover Alerts, Active Readers Near You, and clickable Genre Quick-Filters.
   - Clicking any owner's name opens their Public Reader Shelf (/readers/:id) with Available books, Trust Badges, Peer Reviews, and a Share Shelf QR code.
4. Requests & WhatsApp Privacy (Option A):
   - Borrow or 1-for-1 Exchange requests reserve atomically using MongoDB transactions so a book copy can never be double-booked.
   - Request modal includes suggested editable Borrow/Exchange note templates.
   - WhatsApp privacy: Never shown on public Explore or Book Details pages. While Pending, only the book owner sees "Chat on WhatsApp" on Incoming Requests. Once Accepted, both owner and borrower unlock "Chat on WhatsApp" on Requests and Transactions. If Rejected or Cancelled, WhatsApp stays hidden.
5. Handover, Return & 4-Digit OTP / QR Codes (/transactions):
   - Accepted requests create a Reserved transaction with a 72-hour handover deadline (auto-expires if not handed over in 72h, releasing the book back to Available).
   - Handover verification: Borrower shows their 4-digit Handover Code (or QR) and Owner enters it to confirm handover -> Borrowed.
   - Return verification: Return uses the 4-digit Return Code -> ReturnPending / Completed, returning the book to Available.
   - Completed transactions allow 1–5 star Peer Reviews and update Trust Badges.
6. Troubleshooting & Support (/contact, /transactions):
   - Emails (verification, password reset, request/handover alerts): Sent via Gmail SMTP; may land in Spam/Promotions on new setups; users can toggle emailNotificationsEnabled in Profile & Settings.
   - Login / initial API delay: Backend is hosted on Render free tier, which sleeps after inactivity and wakes in ~30–50 seconds on the first request.
   - Overdue or damaged book issues: Users can open a Dispute inside Transactions for Admin moderation.
`.trim();

const KNOWLEDGE_ENTRIES = [
  {
    id: 'founder_developer',
    phrases: [
      'who built this',
      'who build this',
      'who developed',
      'who devloped',
      'who created',
      'who made this',
      'who is the founder',
      'who is founder',
      'who owns this website',
      'developer of bookmate',
    ],
    keywords: [
      'founder',
      'creator',
      'developer',
      'developers',
      'built',
      'build',
      'developed',
      'created',
      'rahul',
      'tankhiwale',
    ],
    routeBoosts: ['/about'],
    reply:
      'BookMate was designed, developed, and founded by Rahul Tankhiwale as a free local peer-to-peer book sharing, borrowing, and exchange platform.',
    suggestedActions: [
      { label: 'About BookMate', to: '/about' },
      { label: 'Contact Us', to: '/contact' },
    ],
  },
  {
    id: 'how_it_works',
    phrases: [
      'how does bookmate work',
      'how this platform works',
      'how to use bookmate',
      'getting started',
    ],
    keywords: ['how', 'work', 'works', 'start', 'guide', 'workflow', 'steps', 'use'],
    routeBoosts: ['/how-it-works', '/'],
    reply:
      'BookMate works in 4 simple steps:\n1. Set your neighborhood PIN/city (or GPS) and WhatsApp number.\n2. List books using Live Camera AI Scan or ISBN Auto-Fill, or explore books within 10 km.\n3. Send a Borrow or Exchange request—WhatsApp unlocks safely for coordination once needed.\n4. Meet locally within 72 hours, confirm handover & return with 4-digit OTP/QR codes, and leave a 1–5 star review.',
    suggestedActions: [
      { label: 'View Visual Guide', to: '/how-it-works' },
      { label: 'Explore Nearby Books', to: '/explore' },
    ],
  },
  {
    id: 'whatsapp_privacy',
    phrases: [
      'who can see my whatsapp',
      'whatsapp privacy',
      'whatsapp number visible',
      'chat on whatsapp',
    ],
    keywords: ['whatsapp', 'number', 'phone', 'privacy', 'chat', 'contact', 'visible', 'hidden'],
    reply:
      'BookMate protects your WhatsApp number using Option A progressive reveal:\n• It is NEVER shown on public Explore or Book Details pages.\n• When a request is Pending, only the book owner sees "Chat on WhatsApp" on Incoming Requests.\n• Once Accepted, both owner and borrower unlock 1-click WhatsApp chat.\n• If Rejected or Cancelled, numbers stay hidden on both sides.',
    suggestedActions: [
      { label: 'Check Profile WhatsApp', to: '/profile' },
      { label: 'Incoming Requests', to: '/requests/incoming' },
    ],
  },
  {
    id: 'location_privacy_map',
    phrases: [
      'home address visible',
      'exact coordinates',
      'blurred zone',
      'neighborhood map',
    ],
    keywords: ['address', 'location', 'coordinates', 'gps', 'map', 'zone', 'radius', 'pin', 'privacy'],
    reply:
      'Your street address and exact latitude/longitude are never shared publicly. Other readers only see approximate distance in km, Same PIN / Same City / Same State badges, and blurred ~900 m circles on the Explore Neighborhood Map.',
    suggestedActions: [
      { label: 'Open Explore Map', to: '/explore' },
      { label: 'Update Location', to: '/profile' },
    ],
  },
  {
    id: 'otp_handover_return',
    phrases: [
      'how do 4-digit otp codes work',
      'handover code',
      'return code',
      'otp not working',
      'confirm handover',
      'confirm return',
    ],
    keywords: ['otp', 'qr', 'handover', 'return', 'code', '4-digit', 'verify', 'reserved', 'borrowed'],
    routeBoosts: ['/transactions', '/dashboard'],
    reply:
      '4-digit OTP & QR codes verify that both readers actually met in person:\n• Handover (Reserved → Borrowed): The borrower shares their 4-digit Handover Code (shown on Transactions & Dashboard), and the owner enters it to confirm handover.\n• Return (Borrowed → Completed): When returning the book, use the Return Code on Transactions to complete the share and restore the book to Available.\nNote: Accepted reservations expire automatically after 72 hours if handover is not confirmed.',
    suggestedActions: [
      { label: 'Open Transactions', to: '/transactions' },
      { label: 'Go to Dashboard', to: '/dashboard' },
    ],
  },
  {
    id: 'troubleshoot_no_books_nearby',
    phrases: [
      'no books showing near me',
      'no books found',
      'explore is empty',
      'cant see any books',
      "can't see any books",
    ],
    keywords: ['no books', 'empty', 'nearby', 'radius', 'showing', 'discover', 'search', 'nothing'],
    routeBoosts: ['/explore', '/dashboard'],
    reply:
      'If no books appear on Explore:\n1. Check that your PIN code, City/State, or GPS is saved in Profile Settings (or click "Set PIN / GPS" on Explore).\n2. Increase the Search Radius slider from 10 km up to 25–50 km.\n3. Switch "Area Match" to "All Nearby (Radius)" and clear any active Category/Condition filters.',
    suggestedActions: [
      { label: 'Open Explore', to: '/explore' },
      { label: 'Check Location Settings', to: '/profile' },
    ],
    diagnosticCheck: 'location',
  },
  {
    id: 'troubleshoot_emails_spam',
    phrases: [
      'emails not arriving',
      'went to spam',
      'not receiving email',
      'verification email',
      'verify email',
    ],
    keywords: ['email', 'spam', 'junk', 'gmail', 'verification', 'verify', 'password', 'reset', 'notification'],
    routeBoosts: ['/profile', '/verify-email', '/forgot-password'],
    reply:
      'If BookMate emails are missing or landing in Spam:\n1. Check your Gmail Spam or Promotions tab and mark the email as "Not Spam" so future alerts reach your inbox.\n2. Confirm "Email Notifications" is enabled in Profile & Settings.\n3. For account verification, click "Resend Email" on your Dashboard banner.',
    suggestedActions: [
      { label: 'Profile & Email Settings', to: '/profile' },
      { label: 'Go to Dashboard', to: '/dashboard' },
    ],
    diagnosticCheck: 'email_verified',
  },
  {
    id: 'add_book_ai_duplicate',
    phrases: [
      'scan cover',
      'auto fill isbn',
      'duplicate book',
      'cannot add book',
      'location required',
      'image too large',
    ],
    keywords: ['add', 'list', 'scan', 'camera', 'isbn', 'duplicate', 'cover', 'upload', '2mb', 'inactive'],
    routeBoosts: ['/books/new', '/my-library'],
    reply:
      'Tips for listing a book in Add Book:\n• Set your PIN code or GPS in Profile Settings first (required before listing).\n• Use "Live Camera Scan" or "Scan Cover Photo (AI)" for regional/non-ISBN books—photos are automatically compressed client-side.\n• Or enter a 10/13-digit ISBN and click "Auto-Fill by ISBN".\n• If a Duplicate Warning appears for an Inactive book you already listed, click "Reactivate Copy" instead of creating a duplicate.',
    suggestedActions: [
      { label: 'Add a Book', to: '/books/new' },
      { label: 'Check My Library', to: '/my-library' },
      { label: 'Set Location', to: '/profile' },
    ],
    diagnosticCheck: 'location',
  },
  {
    id: 'exchange_vs_borrow',
    phrases: [
      'borrow vs exchange',
      'how does exchange work',
      'swap book',
      'two people request',
    ],
    keywords: ['borrow', 'exchange', 'swap', 'request', 'double', 'simultaneous', 'atomic', '72'],
    reply:
      'In a Borrow request, you borrow the book for the owner’s duration (3–60 days). In an Exchange request, you offer one of your own Available books in return—when accepted, BookMate atomically reserves BOTH books so neither copy can be double-booked. Any competing Pending requests on that book close automatically.',
    suggestedActions: [
      { label: 'Explore Books', to: '/explore' },
      { label: 'Sent Requests', to: '/requests/sent' },
    ],
  },
  {
    id: 'disputes_overdue_damage',
    phrases: [
      'book damaged',
      'book not returned',
      'overdue book',
      'open a dispute',
      'report user',
    ],
    keywords: ['dispute', 'damage', 'damaged', 'overdue', 'late', 'report', 'admin', 'issue', 'problem'],
    routeBoosts: ['/transactions', '/contact'],
    reply:
      'If a borrowed book is overdue or returned with unexpected damage:\n1. Go to Transactions & History and click "Open Dispute" on that transaction (you can upload photo evidence).\n2. An Admin reviews the case, resolves the dispute, releases stuck book statuses if needed, and can suspend repeat offenders.\nYou can also contact support directly if you need manual help.',
    suggestedActions: [
      { label: 'Open Transactions', to: '/transactions' },
      { label: 'Contact Support', to: '/contact' },
    ],
  },
  {
    id: 'slow_login_cold_start',
    phrases: [
      'login is slow',
      'taking too long',
      'server waking up',
      'waking server',
    ],
    keywords: ['slow', 'loading', 'wake', 'waking', 'timeout', 'delay', 'render', 'freeze'],
    reply:
      'BookMate’s backend runs on a free-tier Render server that sleeps after 15 minutes of inactivity. If your very first login or request takes 30–50 seconds, the server is just waking up—once awake, all actions run quickly!',
    suggestedActions: [{ label: 'Go to Login', to: '/login' }],
  },
  {
    id: 'public_shelf_reviews',
    phrases: [
      'public shelf',
      'share shelf qr',
      'trust badge',
      'leave a review',
    ],
    keywords: ['shelf', 'reader', 'badge', 'trusted', 'rating', 'review', 'stars', 'share'],
    reply:
      'Click any reader’s name on a book card or Book Details page to view their Public Reader Shelf (/readers/:id) with all their Available books, Trust Badges, and peer reviews. You can also download your own Shelf QR code to share in college or housing-society groups, and leave a 1–5 star review once a transaction reaches Completed.',
    suggestedActions: [
      { label: 'Go to Dashboard', to: '/dashboard' },
      { label: 'Open Transactions', to: '/transactions' },
    ],
  },
];

function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

function appendAccountDiagnosticNote(entry, reply, suggestedActions, accountSnapshot) {
  if (!accountSnapshot) return { reply, suggestedActions };

  const actions = [...suggestedActions];
  let extra = '';

  if (
    entry.diagnosticCheck === 'location' &&
    !accountSnapshot.hasLocation &&
    !accountSnapshot.hasCoordinates
  ) {
    extra =
      '\n\nAccount check: Your profile currently has no PIN code or GPS coordinates saved—setting that in Profile Settings should fix this right away.';
    const filtered = actions.filter((a) => a.to !== '/profile');
    return {
      reply: `${reply}${extra}`,
      suggestedActions: [{ label: 'Set Location Now', to: '/profile' }, ...filtered].slice(0, 3),
    };
  } else if (entry.diagnosticCheck === 'email_verified' && accountSnapshot.isEmailVerified === false) {
    extra =
      '\n\nAccount check: Your email address is currently unverified—you can click "Resend Email" on your Dashboard to get a fresh verification link.';
  }

  return {
    reply: `${reply}${extra}`,
    suggestedActions: actions.slice(0, 3),
  };
}

/**
 * Scores the user's message against the curated BookMate knowledge base.
 * Returns a strong match (for Tier-1 instant reply) or top suggestions (for Tier-2 fallback).
 */
export function matchKnowledgeBase(message, { currentPath = '/', accountSnapshot = null } = {}) {
  const lowerMsg = String(message || '').trim().toLowerCase();
  const tokens = tokenize(lowerMsg);
  if (tokens.length === 0) {
    return { matched: false, bestCandidate: null, score: 0 };
  }

  let bestEntry = null;
  let bestScore = 0;

  for (const entry of KNOWLEDGE_ENTRIES) {
    let score = 0;

    for (const phrase of entry.phrases || []) {
      if (lowerMsg.includes(phrase)) {
        score += 12;
      }
    }

    const tokenSet = new Set(tokens);
    for (const kw of entry.keywords || []) {
      if (kw.includes(' ')) {
        if (lowerMsg.includes(kw)) score += 6;
      } else if (tokenSet.has(kw)) {
        score += 3;
      }
    }

    if (entry.routeBoosts?.some((r) => currentPath.startsWith(r))) {
      score += 1.5;
    }

    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  // Require either a phrase match (>= 12) or >= 2 matching keywords (>= 6) for confident Tier-1 answer
  if (bestEntry && bestScore >= 6) {
    const enhanced = appendAccountDiagnosticNote(
      bestEntry,
      bestEntry.reply,
      bestEntry.suggestedActions || [],
      accountSnapshot
    );
    return {
      matched: true,
      topicId: bestEntry.id,
      score: bestScore,
      reply: enhanced.reply,
      suggestedActions: enhanced.suggestedActions,
      escalateToSupport: bestEntry.id === 'disputes_overdue_damage',
    };
  }

  return {
    matched: false,
    bestCandidate: bestEntry,
    score: bestScore,
  };
}
