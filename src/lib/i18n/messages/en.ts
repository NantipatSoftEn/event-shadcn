import type { Messages } from '../translate'

export const en: Messages = {
  money: '฿{n}',
  'unit.baht': 'THB',
  copyFailed: "Couldn't copy",

  'header.backOffice': 'Back office',
  'header.backOfficeAria': 'Go to the back office',
  'header.language': 'Language',

  'picker.title': 'Choose an event to book a table',
  'picker.none': 'No events are open for booking right now',
  'picker.closed': 'Booking closed',

  'book.notFound.title': 'Event not found',
  'book.notFound.desc':
    'The event may not be open for booking yet, or the link is wrong.',
  'book.notOpen': 'This event is not open for booking yet',
  'book.notOpenBanner':
    'This event is not open for booking yet. You can only view the floor plan.',
  'book.logoAlt': '{name} logo',
  'book.kicker.book': 'Book a vendor table',
  'book.kicker.view': 'Vendor map',
  'book.payMore': 'Pay more / send a slip for a booking',
  'book.lookupDesc': 'Use the booking number and phone number you booked with.',
  'book.pill.free': 'available',
  'book.pill.held': 'being booked',
  'book.pill.booked': 'booked',
  'book.pill.total': 'total',
  'book.pill.zones': 'zones',
  'book.viewHint': 'Tap a shop logo on the plan to see its name',
  'book.goBook': 'Go to booking',
  'book.pickZone': 'Choose a zone',
  'book.allZones': 'Show all zones',
  'book.plan': 'Floor plan',
  'book.bookN': 'Book {n} tables',
  'book.bookN_one': 'Book 1 table',

  'cart.title': 'Selected tables',
  'cart.clear': 'Clear',
  'cart.empty': 'Tap an available table on the plan to select it',
  'cart.emptyMulti': 'You can select several tables',
  'cart.remove': 'Remove {code}',
  'cart.total': 'Total',
  'cart.book': 'Book tables',
  'cart.note':
    'Transfer the money and attach the slip in the next step. Your tables are held as soon as you confirm.',

  'zone.soldOut': 'Sold out',
  'zone.perTable': '฿{price} / table',
  'zone.leftOf': 'left of {total}',

  'live.realtime': 'Live',
  'live.connecting': 'Connecting…',
  'live.updated': 'Updated',
  'ago.now': 'just now',
  'ago.sec': '{n} seconds ago',
  'ago.sec_one': '1 second ago',
  'ago.min': '{n} minutes ago',
  'ago.min_one': '1 minute ago',
  'ago.hour': '{n} hours ago',
  'ago.hour_one': '1 hour ago',

  'cd.defaultLabel': 'Booking closes in',
  'cd.done': 'Time is up',
  'cd.days': 'days',
  'cd.hours': 'hours',
  'cd.minutes': 'minutes',
  'cd.seconds': 'seconds',
  'cd.until': 'Until {when}',

  'venue.title': 'Venue',
  'venue.dialogTitle': 'Venue photos',
  'venue.photoOf': 'Photo {i} of {n}',
  'venue.photoAlt': 'Venue photo {i}',
  'venue.prev': 'Previous photo',
  'venue.next': 'Next photo',

  'plan.aria': '{name} floor plan',
  'plan.booked': 'Booked',
  'plan.held': 'Being booked',
  'plan.blocked': 'Not for sale',
  'plan.shop': 'Shop',
  'plan.viewShopAria': '{code} {shop}, view shop',
  'plan.shopTitle': '{code} · {shop} · tap to view the shop',
  'plan.clearPicked': 'Clear selection ({n})',
  'plan.zoomIn': 'Zoom in',
  'plan.zoomOut': 'Zoom out',
  'plan.fit': 'Show the whole plan',
  'plan.tables': 'Table {codes}',
  'legend.free': 'Available (zone colour)',
  'legend.mine': 'Your selection',
  'legend.booked': 'Booked',
  'legend.heldBlocked': 'Being booked / not for sale',

  'co.oneTable': 'Table {code}',
  'co.nTables': '{n} tables',
  'co.err.shop': 'Enter your shop or brand name',
  'co.err.name': 'Enter a contact name',
  'co.err.phone':
    'Enter a 10-digit Thai number like 0812345678, or an international number starting with +',
  'co.err.email': 'Enter a valid email address',
  'co.shop': 'Shop / brand name',
  'co.contact': 'Contact name',
  'co.phone': 'Phone',
  'co.email': 'Email',
  'co.line': 'LINE ID',
  'co.category': 'Product type',
  'co.power': 'I need electricity at my booth (+{amount} per shop)',
  'co.note': 'Note',
  'co.notePlaceholder': "e.g. I'd like a table next to my friend's shop",
  'co.optional': '(optional)',
  'co.slip': 'Transfer slip',
  'co.slipHint': 'optional · you can pay later with a link',
  'co.noSlipNote':
    "You can book without a slip. We'll email you a payment link. Your tables stay held until the organiser confirms or cancels the booking.",
  'co.logo': 'Shop logo',
  'co.logoHint': 'optional',
  'co.logoNote':
    'JPG / PNG / WebP · square image, 1000×1000 px recommended (at least {min}×{min} px) · the logo is shown on your table in the plan',
  'co.cancel': 'Cancel',
  'co.confirm': 'Confirm booking',

  'bank.transferTo': 'Transfer to this account',
  'bank.copy': 'Copy',
  'bank.copiedAccount': 'Account number copied',
  'bank.copiedAmount': 'Amount copied',
  'bank.copyAmountAria': 'Copy the amount',
  'bank.accountName': 'Account name: {name}',
  'bank.none': "The organiser hasn't added a bank account yet",
  'bank.tables': 'Tables',
  'bank.power': 'Electricity',
  'bank.grand': 'Grand total',
  'bank.payThis': 'Amount to transfer now',
  'bank.payDue': 'Amount to transfer',

  'file.types': 'Only JPG, PNG or WebP',
  'file.tooBig': 'The file is larger than 8 MB',
  'file.change': 'tap to change',
  'file.pick': 'Choose an image',
  'file.remove': 'Remove',
  'logo.unreadable': "Couldn't open the logo. Try another file.",
  'logo.small':
    'The logo is too small ({w}×{h} px). It must be at least {min}×{min} px.',
  'logo.long':
    'The logo is too long ({w}×{h} px). Use a square or nearly square image.',

  'pc.full': 'Pay in full',
  'pc.partial': 'Pay part now',
  'pc.amount': 'Amount to transfer now (THB)',
  'pc.belowMin':
    'Below the minimum: your tables are only held for now. Transfer at least {min} in total before the hold ends.',
  'pc.min': 'Minimum payment {p}%',
  'pc.paid': 'Paid',
  'pc.leftAfter': 'Left after this transfer',
  'pc.left': 'Left to pay',
  'pc.due': 'Pay in full by',
  'pay.err.enter': 'Enter the amount to transfer',
  'pay.err.over': 'That is more than you owe ({amount} left)',

  'pr.linkTitle': 'Link to pay more / check your payments',
  'pr.copyLink': 'Copy link',
  'pr.linkCopied': 'Link copied',
  'pr.open': 'Open',
  'pr.linkKeep':
    'Keep this link to pay the rest and see your payment history. Do not share it with anyone.',
  'pr.confirmed.h': 'Booking confirmed',
  'pr.confirmed.d': 'Paid in full. The tables are yours.',
  'pr.cancelled.h': 'Booking cancelled',
  'pr.cancelled.d':
    '{msg} Three slips did not pass, so the booking was cancelled and the tables were released. Please book again if you still want a table.',
  'pr.rejected.h': 'The slip did not pass',
  'pr.rejected.d':
    'Send a new slip any time. Your tables are still held for you.',
  'pr.partial.h': 'Minimum paid. Your tables are held.',
  'pr.partial.d':
    'Pay the remaining {amount} and your booking will be confirmed.',
  'pr.partial.dDue':
    'Pay the remaining {amount} by {due} and your booking will be confirmed.',
  'pr.belowMin.h': 'Received {paid}',
  'pr.belowMin.d':
    '{short} more is needed to reach the minimum of {min}. You can transfer more with the link below.',
  'pr.overpaid.h': 'Payment received, waiting for the organiser',
  'pr.overpaid.d':
    'You transferred {amount} more than you owe. The organiser will check and contact you about a refund.',
  'pr.unpaid.h': 'Booked, waiting for payment',
  'pr.unpaid.d':
    "Transfer {amount}, then attach the slip with the link below. We've also emailed you this link.",
  'pr.unpaid.dDue':
    "Transfer {amount}, then attach the slip with the link below (pay in full by {due}). We've also emailed you this link.",
  'pr.sent.h': 'Booking sent',
  'pr.failed.d':
    "The slip didn't pass: {msg} The organiser will check it again. Your tables are still held for you.",
  'pr.waiting.d':
    'The organiser will check your slip and confirm the booking. Your tables are held for you now.',
  'pr.bookingNo': 'Your booking number',
  'pr.total': 'Total {total}',
  'pr.paidLeft': 'paid {paid} · left {left}',
  'pr.attemptsLeft': '{msg} ({n} tries left)',
  'pr.attemptsLeft_one': '{msg} (1 try left)',
  'pr.attachNow': 'Attach a slip now',
  'pr.payRestNow': 'Pay the rest now',
  'pr.closeLater': 'Close and pay later with the link',
  'pr.done': 'Done',

  'sf.needSlip': 'Please attach a slip image',
  'sf.tooBig': 'The image is larger than 8 MB',
  'sf.cancelled':
    '{msg} Three slips did not pass, so the booking was cancelled.',
  'sf.confirmed': 'Paid in full. Booking confirmed.',
  'sf.counted': 'Slip passed. Payment recorded.',
  'sf.failed': '{msg} The organiser will check it again.',
  'sf.sent': 'Slip sent. Waiting for the organiser to check it.',
  'sf.rejectedTitle': 'The slip did not pass',
  'sf.retryHint': 'Choose the correct slip image and send it again.',
  'sf.previewAlt': 'Slip preview',
  'sf.tapPick': 'Tap to choose a slip image',
  'sf.send': 'Send slip',

  'slip.autoUnavailable':
    "The automatic slip check isn't available. The organiser will check it.",
  'slip.wrongAccount':
    "The receiving account on the slip isn't the event's account.",
  'slip.wrongName':
    "The receiver's name on the slip isn't the event's account.",
  'slip.wrongAmount': "The amount on the slip doesn't match the amount due.",
  'slip.amountMismatch':
    "The slip shows {got} THB, which doesn't match the {want} THB due.",
  'slip.amountUnread': "Couldn't read the amount on the slip.",
  'slip.wrongTime': "The transfer date or time on the slip doesn't qualify.",
  'slip.beforeBooking':
    'This slip was transferred before the booking was made.',
  'slip.notFound':
    'The bank has no record of this transfer (the slip may be fake).',
  'slip.fake': 'The slip is fake or invalid.',
  'slip.used': 'This slip has already been used.',
  'slip.qr':
    "Couldn't read the QR code on the slip. Please send a clear photo of the whole slip, not cropped or edited.",
  'slip.notImage':
    "This file isn't a readable slip image. Please send a JPG or PNG of the slip.",
  'slip.manual':
    "The slip is real and the amount matches, but the receiving account couldn't be checked automatically. The organiser will check it.",
  'slip.okCounted': 'Slip is valid. {amount} THB counted.',
  'slip.okAuto': 'Slip is valid. Confirmed automatically.',
  'slip.okButManual':
    "Slip is valid, but it couldn't be confirmed automatically. The organiser will confirm it.",
  'slip.autoFailed':
    "The automatic slip check didn't work. The organiser will check it.",
  'slip.noPending': 'There is no slip waiting to be checked.',

  'err.taken':
    'Some tables were just booked by someone else. Please choose again.',
  'err.notOpen': 'This event is not open for booking yet',
  'err.namePhone': 'Please enter a name and phone number',
  'err.notFound': "Booking number not found, or the phone number doesn't match",
  'err.holdExpired': 'The time to pay has run out. Please book again.',
  'err.noSlip': 'This booking can no longer take a slip',
  'err.slipRequired': 'Please attach a slip image',

  'lk.fill': 'Enter the booking number and phone number',
  'lk.tooMany': 'Too many wrong tries. Please wait 15 minutes and try again.',
  'lk.failed': "Couldn't search right now. Please try again.",
  'lk.no': 'Booking number',
  'lk.tel': 'Phone number used to book',
  'lk.submit': 'Find booking',

  'pay.notFound.title': 'Booking not found',
  'pay.notFound.desc':
    'The link is wrong. You can search with your booking number and phone number instead.',
  'pay.lookupTitle': 'Pay more / check a booking',
  'pay.h.refund': 'Refund',
  'pay.h.cash': 'Payment (cash / other)',
  'pay.h.slip': 'Payment (slip)',
  'pay.h.slipPending': 'Slip waiting for review',
  'pay.h.slipRejected': 'Slip did not pass',
  'pay.overdue': 'Overdue',
  'pay.full': 'Full price',
  'pay.discount': 'Discount',
  'pay.discountFree': 'Discount (free)',
  'pay.total': 'Total due',
  'pay.paid': 'Paid',
  'pay.left': 'Left to pay',
  'pay.min': 'Minimum {p}% to hold the tables',
  'pay.minShort': '{min} ({short} still needed)',
  'pay.overpaid':
    'You paid {amount} too much. The organiser will contact you about a refund.',
  'pay.pendingSlip':
    'A slip is waiting for the organiser. The amounts update once it is checked.',
  'pay.confirmed': 'Paid in full. Your booking is confirmed.',
  'pay.payMore': 'Transfer more',
  'pay.history': 'Payment history',
  'pay.noHistory': 'Nothing yet',

  'status.pending_payment': 'Waiting for payment',
  'status.awaiting_review': 'Slip being checked',
  'status.partially_paid': 'Partly paid',
  'status.confirmed': 'Confirmed',
  'status.rejected': 'Slip did not pass',
  'status.cancelled': 'Cancelled',
  'status.expired': 'Expired',

  'acct.signIn': 'Sign in',
  'acct.signInFailed': "Couldn't sign in",
  'acct.signedOut': 'Signed out',
  'acct.mine': 'My account',
  'acct.signOut': 'Sign out',
}
