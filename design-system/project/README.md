Ledger is the interface for the assignment tracker: a phone-first app over the **Data** sheet of *Assignment Data*, where every row is one piece of work for one client. The app does three jobs, in this order of importance: **add an entry** from pasted text, show **what needs doing** (deadlines), and show **who still owes money**. Design every screen so the owner can answer "what's due, what's late, who hasn't paid" with one thumb, standing up, in under five seconds.

The look is a **split-complementary** palette: one hue (blue) plus the two neighbours of its opposite (orange and amber). It is livelier than monochrome and calmer than complementary. Blue carries the structure: a blue-tinted page (`bg`), white cards (`surface`), blue-grey hairlines, slate text and deep-blue titles. Orange and amber are kept for small highlights. Inter throughout, and **compact density** so a long list of entries can be scanned without scrolling forever. Blue fills mean "you can act here". The four status colours mean the same thing on every screen.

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
| `Done, Payment pending` (any case) | **Payment pending** | `info` on `info-bg` | `indian-rupee` | Delivered, client hasn't paid. |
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

- **Page and surfaces.** The page is `bg` (#eff6ff, the palette tint of the main blue). Cards, lists, tables, inputs, the nav and sheets are `surface` (#ffffff). There are only these two levels. `bg` also marks table headers, hovered rows and the highlighted row.
- **Text.** `text` (#0f172a, slate) for row titles, amounts and body. `text-muted` (#5b6b80) for captions, column headers, client names under a title and inactive tabs. Money amounts stay in `text`, even on the Money tab.
- **Borders.** `border` (#dbe4f0, blue-grey) is the hairline between rows and around cards, and the resting edge of every text field, select and the paste box. On hover, fields, buttons and cards darken to `border-control` (the muted colour). On focus, fields turn `focus` blue.
- **Main hue: blue, for structure.** `primary` (#2563eb) is actions and links (the Add entry button, Save to sheet, ghost and text links, the active tab, the focus ring) and the selected segment and chips (`primary` fill, `on-primary` text). `primary-strong` (#1d4ed8) is the deeper shade: screen, section, sheet and app bar titles, and the hover of every primary fill.
- **Highlight 1: orange.** `accent` (#ea580c) underlines the current month in MonthBars.
- **Highlight 2: amber.** `accent-2` (#ca8a04) is the short bar above the headline figure (`.lg-hero`).
- **Highlight rules.** Both highlights are marks only, never text and never behind text: they are too light to pass contrast as text. Each appears at most once per screen. **Never put both highlights on the same element.** Anything new that needs a highlight takes one of the two, not both, and not a third colour.
- **Status.** `success`, `warning`, `error` and `info`, each with a `-bg` partner for badges (see the status table). Use the strong colour for icons and status words on `surface` and `bg`. `warning` (Due) is close to amber and `error` (Overdue) is close to orange. Statuses always carry their icon and word, so a plain highlight mark is never read as a status. Keep highlights to bars and underlines so they stay visually apart from badges and status words.
- **Avoid:** a third bright colour for decoration. If something needs emphasis beyond the two highlights, use weight (500 or 600), not colour.

### Type
- **Inter** only, loaded from Google Fonts at weights **400, 500 and 600** by `components/bundle.css`. Don't add a second sans-serif, and don't use weight 700: the look is a regular dashboard, not bold.
- **Hierarchy by weight:** 600 for headings and figures, 500 for labels, buttons, titles in rows and anything that must stand out, 400 for everything else.
- **Line height:** about 1.55 for body text and about 1.1 for headings and figures.
- **Scale (compact):**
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
- **Compact everywhere.** Rows are `row-h` (36px). Two-line rows are 52px: one row plus one 16px caption line. Buttons, inputs, selects, chips and the segmented control are all `control-h` (32px). The gap between cards is 12px.
- **Spacing comes only from the scale:** `space-4`, `space-6`, `space-8`, `space-12`, `space-16`, `space-24`. Row padding is 8px top and bottom and 12px at the sides. Card padding is 12px. The phone screen gutter is 16px. There is 24px above a section header.
- **Touch.** On phones, keep 44px tap areas even though rows are tighter. On touch screens (`pointer: coarse`), compact controls get an invisible 44px hit area and table rows grow to 44px. The Add entry button is 44px tall everywhere. Keep at least 8px between adjacent controls so hit areas don't overlap.
- **Grid.** Everything aligns to a 4px grid. Left edges of titles, captions and cell text line up on the 12px row padding. Numbers right-align.
- **Phone first:** build at 390px wide. The bottom nav (`nav-h`, 56px, plus the safe-area inset) holds three tabs: **Today**, **Money** and **Entries**. The **Add entry** button floats above it, bottom-right, on every tab.
- **768px and wider:** the Entries tab becomes a DataTable, and the dashboard sections sit in two columns. Lists keep a 560px maximum width.

### Surfaces, radius and shadow
- **Radius.** One radius, `radius` (6px), on every corner: buttons, inputs, badges, cards, sheets and the Add entry button.
- **Cards and lists** have a 1px `border` and **no shadow**.
- **Shadows** are only for things that float over content: `shadow-float` for the Add entry button and toasts, and `shadow-sheet` for bottom sheets.

### States and motion
- **Hover** (on pointer devices): fields, secondary buttons and cards darken their border to `border-control`, rows and ghost buttons take `bg`, and primary buttons darken slightly.
- **Focus:** a 2px solid `focus` ring (the primary blue) with a 2px offset on every interactive element. Fields swap their border to `focus`.
- **Disabled:** 45% opacity, and the cursor shows not-allowed.
- **Invalid:** a 2px `error` edge, plus help text in `error` with an `alert-circle` icon.
- **Motion:** bottom sheets slide up over 200ms ease-out. Toasts fade in and stay for 4 seconds. Hover and press transitions take 120ms. With `prefers-reduced-motion`, nothing moves; it just appears.
- **Loading:** skeleton rows in `border` at the real row height, not spinners. Writes show the button's own pending label ("Saving…").

### Themes
Light and dark follow the system setting. The app sets `data-theme` on `<html>` from `matchMedia('(prefers-color-scheme: dark)')`, listens for changes, and lets a user override win (kept in localStorage). Dark values: `bg` #0b1120, `surface` #131c2e, `text` #f1f5f9, `text-muted` #94a3b8, `border` #1f2a40, `primary` #3b82f6, `primary-strong` #60a5fa, `accent` #f97316, `accent-2` #eab308. The status colours have dark pairs from the same colour families (light text on a deep tint), so badges stay calm on a dark page.

## Iconography
- Use **Lucide** icons (`lucide-react` in the app), outline only, at stroke 2. Sizes: 16px in controls and rows, 14px in badges and status words, 20px in the nav and the Add entry button. Icons take `currentColor`.
- **Status icons** (always paired with the word): Overdue `alert-circle`, Due `clock`, Payment pending `indian-rupee`, Received `check`.
- **Navigation icons:** Today `calendar-clock`, Money `wallet`, Entries `list`. Add entry uses `plus`.
- There is no logo. The app's name, **Ledger**, is set in Inter 600. Do not draw a mark.

## Using this system
- Load `project/tokens.css`, then `project/components/bundle.css`. Components are CSS classes with the `lg-` prefix; each component's README gives its markup. There is no JavaScript bundle: the app supplies the behaviour (React).
- Read every colour, gap, size and corner from a token: `var(--primary)`, `var(--space-12)`, `var(--control-h)`, `var(--radius)`. If a value you need doesn't exist, add a token rather than writing a raw value.
- With Tailwind, map the theme to the same variables (`colors: { bg: 'var(--bg)', primary: 'var(--primary)', … }`, `spacing: { 1: 'var(--space-4)', … }`) and don't enable Tailwind's default palette. That way one source still drives every screen.
