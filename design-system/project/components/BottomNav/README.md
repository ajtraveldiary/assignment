# BottomNav

The app's three tabs, fixed to the bottom of the screen: **Today** (dashboard and deadlines), **Money** (who owes what, monthly totals) and **Entries** (search and filter every row).

**Markup:** `<nav class="lg-nav lg-nav--fixed" aria-label="Main"><a class="lg-nav__item" aria-current="page"><span class="lg-nav__pill">icon</span>Today</a>…</nav>`

**The consumer provides:**
- the router links
- `aria-current="page"` on the active tab

Icons are Lucide `calendar-clock`, `wallet` and `list`.

**Do:**
- Keep exactly three tabs, each with an icon and a label. The active tab is a link, so it takes `primary`; the others are `text-muted`.
- Pad for the phone's safe area. The CSS does this with `env(safe-area-inset-bottom)`.

**Don't:**
- Put Add entry in the nav. It's the FAB.
- Show the nav on the Add entry screen.
