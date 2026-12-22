/**
 * Builds polite 2-3 line request note templates tailored to request type and listing mode.
 */
export function buildSuggestedRequestNotes({
  modalType,
  listingMode = 'both',
  ownerName = '',
  bookTitle = 'this book',
  offeredBook = null,
  borrowDurationDays = 14,
}) {
  const firstName = ownerName?.trim().split(' ')[0] || 'there';
  const duration = borrowDurationDays || 14;
  const offeredLabel = offeredBook
    ? `"${offeredBook.title}" (${offeredBook.condition})`
    : 'a book from my shelf';

  if (modalType === 'exchange') {
    const notes = [
      {
        id: 'exchange-polite',
        label: 'Polite Swap',
        text: `Hi ${firstName}, I'd love to exchange my ${offeredLabel} for your "${bookTitle}". Both copies can be handed over cleanly in person—let me know if this swap works for you and what meetup spot suits you!`,
      },
      {
        id: 'exchange-nearby',
        label: 'Friendly Nearby',
        text: `Hi ${firstName}, I noticed "${bookTitle}" on your shelf nearby! Would you be interested in swapping it with ${offeredLabel}? Happy to coordinate timing on WhatsApp once confirmed.`,
      },
    ];

    if (listingMode === 'both') {
      notes.splice(1, 0, {
        id: 'exchange-or-borrow',
        label: 'Exchange or Borrow',
        text: `Hi ${firstName}, I'd like to offer ${offeredLabel} in exchange for "${bookTitle}". If you'd prefer lending it for ${duration} days instead, I'm happy with either option—let me know what works best!`,
      });
    }

    return notes;
  }

  const notes = [
    {
      id: 'borrow-polite',
      label: 'Polite Borrow',
      text: `Hi ${firstName}, I noticed "${bookTitle}" available nearby and would love to borrow it for up to ${duration} days. I'll take great care of the copy and return it on time—please let me know a convenient pickup spot!`,
    },
    {
      id: 'borrow-quick',
      label: 'Quick Pickup',
      text: `Hi ${firstName}, I'm keen to read "${bookTitle}" and live nearby. Could I borrow your copy? Happy to coordinate a quick pickup whenever it suits your schedule.`,
    },
  ];

  if (listingMode === 'both') {
    notes.splice(1, 0, {
      id: 'borrow-or-exchange',
      label: 'Borrow or Exchange',
      text: `Hi ${firstName}, I'd love to borrow "${bookTitle}" for up to ${duration} days—or I'm also open to exchanging a book from my shelf if you prefer! Let me know which option works best for you.`,
    });
  }

  return notes;
}
