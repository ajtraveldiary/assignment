# PasteBox

The large text area where a new entry is pasted. It's the first thing on the Add entry screen and is focused when the screen opens.

**Markup:** `<label class="lg-paste"><span class="lg-paste__label">Paste the details</span><textarea class="lg-paste__input" placeholder="Assignment Details : …"></textarea><p class="lg-paste__help">…</p></label>`

**The consumer provides:**
- the text value
- a parse that runs on every change (debounced 150ms) and feeds ParsePreview

**Accepted format:** one field per line, `Key : value`. Upper or lower case and `-` instead of `:` are both fine. The keys are Assignment Details, Remarks, Deadline, Client and Amount. Blocks separated by a blank line become separate entries.

**Do:**
- Use the placeholder to show the exact format.
- Put a "Paste" button beside the label that reads from the clipboard, where the browser allows it.

**Don't:**
- Validate as the user types. Show problems in ParsePreview, not as red text in the box.
