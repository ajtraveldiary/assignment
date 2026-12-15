# FilterBar

Filters for the Entries tab: a segmented control for status, and a row of chips for Done by and month.

**Markup:**
- Status: `<div class="lg-seg" role="group"><button class="lg-seg__item" aria-pressed="true">All</button>…</div>`
- Chips: `<div class="lg-chips"><button class="lg-chip" aria-pressed="false">Subin</button>…</div>`

**The consumer provides:**
- the active status (one of All, Due, Payment pending, Received)
- the active chips (any number)
- the change handlers

Keep the filter state in the URL (`?status=owed&by=Anu`).

**Do:**
- Put the segmented control first and the chips under it. Chips scroll sideways on narrow phones.
- Show the selected segment and chips in inverted grey (`text` fill). Blue is kept for actions and links.

**Don't:**
- Use more than four segments.
- Hide the filters in a menu.
