# MonthBars

A six-month chart on the Money tab. Each bar stacks **Received** (`success`) under **Payment pending** (`info`), so the month's height is the total work billed.

**Markup:** `<div class="lg-bars">` with six `.lg-bars__col` columns, each holding a `.lg-bars__stack` (pending `<span class="lg-bars__pend" style="height:…">` and received `<span class="lg-bars__recd" style="height:…">`) and a `.lg-bars__label`. Put the `.lg-legend` underneath.

**The consumer provides:**
- per month, the sums of column J where L is `Recd` and where L is `Done, Payment pending`
- heights scaled to the largest month

Group by deadline month, the same way as the sheet's Month column.

**Do:**
- Mark the current month with `is-current`. It underlines the label in `accent` (sky, highlights only). Pending is a neutral grey (`info`) and received is `success`; never colour the bars blue, because blue means an action.
- Tapping a bar opens that month's entries.
- Give every bar an `aria-label` such as "Nov: ₹20,500 received, ₹48,000 pending".

**Don't:**
- Add gridlines or axis numbers. The amounts go in the aria-label and in the list below the chart.
