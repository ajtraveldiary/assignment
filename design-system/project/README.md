Ledger is the interface for the assignment tracker: a phone-first app over the **Data** sheet of *Assignment Data*, where every row is one piece of work for one client. The app does three jobs, in this order of importance: **add an entry** from pasted text, show **what needs doing** (deadlines), and show **who still owes money**. Design every screen so the owner can answer "what's due, what's late, who hasn't paid" with one thumb, standing up, in under five seconds.

The look is **calm neutral**, for SaaS apps, dashboards and internal tools. Greys carry the structure and the content carries the colour: a near-white page (`bg`), white cards (`surface`) edged in light grey, zinc text and text-coloured headings. Blue (`primary`) is only for actions and links. A sky accent is kept for small highlights. Inter throughout, at **comfortable density**, so rows breathe and are easy to hit with a thumb. The four status colours mean the same thing on every screen.

## Content

### Voice
- Plain and short. Write like the owner talking to themself: "3 overdue", "Mark paid", "Saved to sheet".
- Sentence case everywhere: buttons, headings, tabs, badges. Never Title Case, never ALL CAPS.
- Verbs first on buttons: "Add entry", "Save to sheet", "Mark submitted", "Mark paid". Never "OK", "Submit" or "Click here".
- No emoji, no exclamation marks, no celebration ("Great job!"). A finished action gets a toast that states the fact: "Saved to row 2439".
- Empty states say what is true and what to do next: "Nothing overdue." / "No payments pending. Add an entry to get started."

### Status words
The sheet's **Payment Status** column (L) holds three values. The app shows them with these exact labels, colours and icons, and adds one computed state:

| Sheet value | App label | Colour pair | Icon | Meaning |
| --- | --- | --- | --- | --- |
| `Yet to Submit`, deadline passed | **Overdue** | `error` on `error-bg` | `alert-circle` | Work not delivered and late. Computed, never written to the sheet. |
| `Yet to Submit` | **Due** | `warning` on `warning-bg` | `clock` | Work still to deliver. |
| `Done, Payment pending` (any case) | **Payment pending** | `info` on `info-bg` (neutral grey) | `indian-rupee` | Delivered, client hasn't paid. |
| `Recd` | **Received** | `success` on `success-bg` | `check` | Closed. |

Every status shows its **icon and its word**, always together, on every screen: in a StatusBadge, in a row's deadline word, in a stat card label, in a section title. Never rely on colour alone, and never use a status colour for anything that is not that status. The parse preview borrows the same meanings: read = `success`, guessed = `warning`, missing = `error`.

### Numbers, money and dates
- Money is rupees with Indian grouping and no decimals: **₹3,000**, **₹4,84,200** (`Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0})`). Always show the ₹ sign.
- All figures use tabular numbers (`.lg-num`, the figure styles, and every `.lg-table`), so columns of amounts line up.
- Dates show as **10 Dec**. Add the year only when it isn't the current year: **1 Feb 2027**. The sheet stores `D-MMM-YY` (`10-Dec-26`).
- Deadlines are relative wherever space is tight: "Today", "Tomorrow", "In 5 days", "3 days late". The absolute date goes in the caption.
- Word counts: "3000 words", "11 slides". Otherwise keep the client's own remarks text unchanged.

### Real examples
- Entry row: **Research Proposal**, ₹4,000. Caption: "Leena T. · Written · 3000 words". Right column: "In 10 days".
- Stat card: label "Overdue" with `alert-circle`, figure "12", sub "₹36,000 of work".
- Toast: "Saved to row 2439 · Open sheet".

## Visual foundations

### Colour
Every colour is a CSS variable in `tokens.css`. Screens never contain a hex value.

- **Page and surfaces.** The page is `bg` (#fafafa). Cards, lists, tables, inputs, the nav and sheets are `surface` (#ffffff) and stand apart from the page by their `border` hairline. `tint` is a faint grey wash (derived from `text` over `surface`) for table headers, hovered rows and ghost-button hover.
- **Text.** `text` (#18181b) for headings, row titles, amounts and body. `text-muted` (#71717a) for captions, column headers, client names under a title and inactive tabs. Headings are `text`, not blue.
- **Borders.** `border` (#e4e4e7) is the hairline between rows and around cards, and the resting edge of every text field, select and the paste box. On hover, fields, buttons and cards darken to `border-control` (the muted colour). On focus, fields turn `focus` blue.
- **Blue, for actions and links only.** `primary` (#2563eb) with `on-primary` (#ffffff) text: the Add entry button, Save to sheet, ghost and text links, the active tab, the focus ring, and the selected segment and chips. `primary-strong` is the hover of every primary fill (the primary mixed 15% toward black). Nothing that isn't an action or a link is blue.
- **Accent, for highlights only.** `accent` (#0ea5e9) is the short mark above the headline figure (`.lg-hero`) and the underline of the current month in MonthBars. It is a mark only: never text, never a fill behind text.
- **Status.** `success`, `warning`, `error` and `info`, each with a `-bg` partner for badges (see the status table). `info` (Payment pending) is a neutral grey so it never reads as an action. Status colours mean their status and nothing else.
- **Avoid:** a second bright colour for decoration. If something needs emphasis, use weight (500 or 600) or size, not colour.

### Type
- **Inter** for headings (`--font-heading`) and body (`--font-sans`), loaded from Google Fonts at weights **400, 500 and 600** (linked in the app's `index.html` and imported by `components/bundle.css` for the previews). Don't add a second sans-serif, and don't use weight 700: the look is a regular dashboard, not bold.
- **Hierarchy by weight:** 600 for headings and figures, 500 for labels, buttons, titles in rows and anything that must stand out, 400 for everything else.
- **Line height:** about 1.55 for body text and about 1.1 for headings and figures.
- **Scale:**
  - `figure-xl` 32
  - `screen-title` and `figure` 24
  - `heading` 16
  - `body` and `body-strong` 14 (the base size)
  - `label` 13
  - `caption` 12
- **Inputs** are 14px from 768px up and 16px on phones, so iOS Safari doesn't zoom in on focus.
- **Tabular numbers** are on in tables and on every amount.
- Give each screen at most one `figure-xl`: the number that screen exists for.

### Density, spacing and layout
- **Comfortable everywhere.** Rows are `row-h` (48px). Two-line rows are 60px: a 20px title and a 16px caption inside 12px top and bottom padding. Buttons, inputs, selects, chips and the segmented control are all `control-h` (40px). The gap between cards is 16px.
- **Spacing comes only from the scale:** `space-4`, `space-8`, `space-12`, `space-16`, `space-24`, `space-32`, `space-48`. Row padding is 12px top and bottom and 16px at the sides. Card padding is 16px. The phone screen gutter is 16px. Sheets have 24px padding. There is 32px above a section header.
- **Touch.** On touch screens (`pointer: coarse`), 40px controls get an invisible 44px hit area and table rows are at least 44px. The Add entry button is 48px tall. Keep at least 8px between adjacent controls so hit areas don't overlap.
- **Grid.** Everything aligns to a 4px grid. Left edges of titles, captions and cell text line up on the 16px row padding. Numbers right-align.
- **Phone first:** build at 390px wide. The bottom nav (`nav-h`, 64px, plus the safe-area inset) holds three tabs: **Today**, **Money** and **Entries**. The **Add entry** button floats above it, bottom-right, on every tab.
- **768px and wider:** the dashboard sections sit in two columns; from 1024px the Entries tab becomes a DataTable. Lists keep a 560px maximum width.

### Surfaces, radius and shadow
- **Radius.** One radius, `radius` (10px), on every corner: buttons, inputs, badges, cards, sheets and the Add entry button.
- **Cards and lists** have a 1px `border` and **no shadow**.
- **Shadows** are only for things that float over content: `shadow-float` for the Add entry button and toasts, and `shadow-sheet` for bottom sheets.

### States and motion
- **Hover** (on pointer devices): fields, secondary buttons and cards darken their border to `border-control`, rows and ghost buttons take `tint`, and primary buttons darken to `primary-strong`.
- **Focus:** a 2px solid `focus` ring (the primary blue) with a 2px offset on every interactive element. Fields swap their border to `focus`.
- **Disabled:** 45% opacity, and the cursor shows not-allowed.
- **Invalid:** a 2px `error` edge, plus help text in `error` with an `alert-circle` icon.
- **Motion:** bottom sheets slide up over 200ms ease-out. Toasts fade in and stay for 4 seconds. Hover and press transitions take 120ms. With `prefers-reduced-motion`, nothing moves; it just appears.
- **Loading:** skeleton rows in `border` at the real row height, not spinners. Writes show the button's own pending label ("Saving…").

### Themes
Light and dark follow the system setting. The app sets `data-theme` on `<html>` from `matchMedia('(prefers-color-scheme: dark)')`, listens for changes, and lets a user override win (kept in localStorage). Dark values: `bg` #09090b, `surface` #18181b, `text` #fafafa, `text-muted` #a1a1aa, `border` #27272a, `primary` #3b82f6 with `on-primary` #ffffff. The accent stays #0ea5e9. The status colours have dark pairs from the same colour families (light text on a deep tint), so badges stay calm on a dark page.

## Iconography
- Use **Lucide** icons (`lucide-react` in the app), outline only, at stroke 2. Sizes: 16px in controls and rows, 14px in badges and status words, 20px in the nav and the Add entry button. Icons take `currentColor`.
- **Status icons** (always paired with the word): Overdue `alert-circle`, Due `clock`, Payment pending `indian-rupee`, Received `check`.
- **Navigation icons:** Today `calendar-clock`, Money `wallet`, Entries `list`. Add entry uses `plus`.
- There is no logo. The app's name, **Ledger**, is set in Inter 600. Do not draw a mark.

## Using this system
- Load `project/tokens.css`, then `project/components/bundle.css`. Components are CSS classes with the `lg-` prefix; each component's README gives its markup. There is no JavaScript bundle: the app supplies the behaviour (React).
- Read every colour, gap, size and corner from a token: `var(--primary)`, `var(--space-12)`, `var(--control-h)`, `var(--radius)`. If a value you need doesn't exist, add a token rather than writing a raw value.
- With Tailwind, map the theme to the same variables (`colors: { bg: 'var(--bg)', primary: 'var(--primary)', … }`, `spacing: { 1: 'var(--space-4)', 2: 'var(--space-8)', 3: 'var(--space-12)', 4: 'var(--space-16)', 6: 'var(--space-24)', 8: 'var(--space-32)', 12: 'var(--space-48)' }, borderRadius: { DEFAULT: 'var(--radius)' }`) and don't enable Tailwind's default palette. That way one source still drives every screen.
