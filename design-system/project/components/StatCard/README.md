# StatCard

A single number on the dashboard (count or rupees) with a status label (icon and word) and one line of context. Tapping it opens the filtered list behind the number.

**Markup:** inside `.lg-stats` (two columns), use `<a class="lg-stat lg-stat--overdue"><span class="lg-stat__label">icon Overdue</span><span class="lg-stat__value">12</span><span class="lg-stat__sub">₹36,000 of work</span></a>`

**Tones:** `--overdue`, `--due`, `--owed`, `--paid`. With no tone, the card is neutral.

**The consumer provides:**
- the value, already formatted (`en-IN`, with ₹ for money)
- the label
- the sub line
- the link target

**Do:**
- Show four cards, in this order: Overdue, Due this week, Payment pending, Received this month.
- Show the status icon in the label. The tone colours the label only; the number stays in `text`.

**Don't:**
- Add sparklines or percentages.
- Show a card whose number can't be tapped through to a list.
