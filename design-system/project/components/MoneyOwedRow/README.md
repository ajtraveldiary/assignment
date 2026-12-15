# MoneyOwedRow

One client and how much they owe: the total of their **Done, Payment pending** rows. A bar compares it with the largest amount owed.

**Markup:** `<li class="lg-owe"><span class="lg-owe__name">Rekha M.</span><span class="lg-owe__amount">₹15,500</span><span class="lg-owe__meta">4 entries · oldest 12 Oct</span><span class="lg-owe__bar"><span style="width:82%"></span></span></li>` inside a `.lg-list`.

**The consumer provides:**
- the client name
- the summed amount
- the number of entries and the oldest deadline
- the bar width (this client's total divided by the largest total)

**Do:**
- Sort by amount owed, largest first.
- Tapping the row opens a sheet listing that client's pending entries, with **Mark paid** on each and **Mark all paid** at the bottom.

**Don't:**
- Show clients who owe nothing.
- Colour the amount. It stays in `text`; only the bar carries `info`, the Payment pending colour.
