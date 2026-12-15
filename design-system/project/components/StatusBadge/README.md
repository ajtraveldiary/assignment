# StatusBadge

Shows an entry's status as an icon plus a word: Overdue, Due, Payment pending or Received.

**Markup:** `<span class="lg-badge lg-badge--{overdue|due|owed|paid}"><svg class="lg-icon lg-icon--sm">…</svg>Overdue</span>`

**The consumer provides:**
- the status, computed from column L and the deadline (see the README's status table)
- the matching Lucide icon: `alert-circle`, `clock`, `indian-rupee` or `check`

**Do:**
- Always show both the icon and the word.
- Use one badge per row, next to the title or in a detail view.

**Don't:**
- Use a badge as a button.
- Invent new statuses or colours. "Overdue" is computed in the app and never written to the sheet.
