# Toast

A short message after a write to the sheet, shown above the bottom nav for 4 seconds.

**Markup:** `<div class="lg-toast" role="status"><span class="lg-toast__msg">Saved to row 2439</span><a class="lg-btn lg-btn--ghost lg-btn--sm">Open sheet</a></div>`

**The consumer provides:**
- the message, stating what happened and where
- an optional single action

**Do:**
- Use it to confirm every write: "Saved to row 2439", "Marked paid", "3 entries saved".
- If a write fails, show the error in place instead of a toast: the button, plus a line of help in `error` with an `alert-circle` icon.

**Don't:**
- Stack toasts. A new one replaces the old one.
- Use a toast for errors that need action.
