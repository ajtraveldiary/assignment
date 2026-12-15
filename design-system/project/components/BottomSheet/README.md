# BottomSheet

A panel that slides up from the bottom for a short task: changing an entry's status, or seeing one client's unpaid entries.

**Markup:** `<div class="lg-scrim"></div><section class="lg-sheet" role="dialog" aria-modal="true"><div class="lg-sheet__handle"></div><h2 class="lg-sheet__title">…</h2><p class="lg-sheet__sub">…</p>…<div class="lg-sheet__actions">…</div></section>`

**The consumer provides:**
- the title (the assignment or client)
- a one-line sub line
- the body
- the actions, primary first

It also handles focus trap, closing on Escape, closing on a scrim tap and closing on a downward swipe.

**Do:**
- Keep the content short enough to fit without scrolling.
- Stack the actions full width (`lg-btn--block`).

**Don't:**
- Open a sheet from inside a sheet.
- Use a sheet for the Add entry flow. That's a full screen.
