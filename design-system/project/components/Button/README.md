# Button

Runs an action. Use one primary per screen, secondary for everything else, and ghost for low-weight links inside rows and sheets.

**Markup:** `<button class="lg-btn lg-btn--primary">Save to sheet</button>`

**Modifiers:**
- `--primary`: `primary` fill with `on-primary` text
- `--ghost`: text only, in `primary`
- `--sm`: tighter side padding (8px), same 32px height, for actions inside a row
- `--block`: full width, for sheet footers

**The consumer provides:**
- a label that starts with a verb, in sentence case
- an optional leading Lucide icon
- `disabled` while a write is running, with the label changed to "Saving…"

**Do:**
- Keep buttons 32px tall (`control-h`). On touch screens the CSS adds an invisible 44px hit area, so never place two buttons closer than 8px apart.

**Don't:**
- Put two primaries on one screen.
- Use labels like "OK" or "Submit".
- Make a red "danger" button: nothing in this app deletes.
