# EntryRow

One row of the Data sheet, shown as a ledger line: assignment title and amount on top; client, type and remarks underneath; the deadline on the right. Rows sit in a `.lg-list` and are grouped under a `.lg-section` header.

**Markup:**

```html
<header class="lg-section lg-section--overdue"><h2 class="lg-section__title">Overdue</h2><span class="lg-section__count">3</span><span class="lg-section__total">₹9,000</span></header>
<ul class="lg-list">
  <li><a class="lg-entry" href="/entries/2240">
    <span class="lg-entry__title">Case Study Analysis</span><span class="lg-entry__amount">₹3,000</span>
    <span class="lg-entry__meta">Leena T. · Written · 1800 words</span><span class="lg-entry__when lg-entry__when--overdue">14 days late</span>
  </a></li>
</ul>
```

**The consumer provides:**
- the row number, used in the link
- the title (column B)
- the amount (J)
- the client (I)
- the type (C, shortened to "Written" or "Slides")
- the remarks (D)
- the relative deadline, from G
- an optional quick action in `.lg-entry__actions`: "Mark submitted" for Due and Overdue rows, "Mark paid" for Payment pending rows

**Do:**
- Sort Overdue by most days late, and Due by soonest.
- Truncate long titles with an ellipsis. Never wrap them past one line.

**Don't:**
- Put a StatusBadge in every row of a section that already names the status.
- Show the AI score or plagiarism columns here.
