# DataTable

The Entries tab on a screen 768px or wider: every row of the Data sheet in a dense, scannable table. Below 768px the same data is an EntryRow list.

**Markup:** `<div class="lg-table-wrap"><table class="lg-table"><thead><tr><th>#</th>…<th class="is-num">Amount</th></tr></thead><tbody><tr><td class="is-muted">2431</td><td class="lg-table__title">Case Study Analysis</td>…<td class="is-num">₹3,000</td></tr></tbody></table></div>`

Rows are 48px (`row-h`), which already clears the 44px touch target (`tap`). The table turns on tabular numbers, so amounts and row numbers line up. The header row sticks while the wrapper scrolls.

**The consumer provides:**
- the columns, in this order: # (A), Assignment (B), Client (I), Deadline (G), Done by (K), Status (L plus the deadline), Amount (J)
- a StatusBadge in the Status cell
- the sort and the link from each row to its detail sheet

**Do:**
- Right-align numbers with `is-num`, and grey the row number with `is-muted`.
- Sort by deadline, soonest first, unless the user picks a column.
- Truncate long titles with `lg-table__title` (280px max).

**Don't:**
- Zebra-stripe rows. Hairlines carry the structure.
- Show the AI score, plagiarism or score columns by default.
- Shrink rows below 48px.
