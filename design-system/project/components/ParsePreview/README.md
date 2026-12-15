# ParsePreview

Shows what the pasted text turned into, one field per line, before anything is written to the sheet. Each field shows whether it was read, guessed or missing.

**Markup:** `<ul class="lg-parsed"><li class="is-ok|is-guessed|is-missing"><span class="lg-parsed__key">Deadline</span><span class="lg-parsed__val">10 Dec 2026<span class="lg-parsed__note">from "10/12"</span></span><svg class="lg-icon lg-parsed__state">check</svg></li>…</ul>`

**Field states:**
- `is-ok`: read from the paste (`check` icon)
- `is-guessed`: inferred, such as Type from Remarks or a year added to a date (`clock` icon, with a note explaining the guess)
- `is-missing`: required but not found (`alert-circle` icon, with the value "Missing")

**The consumer provides:**
- the parsed fields, in sheet order: Assignment, Type, Remarks, Deadline, Client, Amount, Done by, Status
- each field's state and note

Tapping a field opens it for editing in a Field.

**Do:**
- Disable **Save to sheet** while any field is missing.
- For several blocks, show one card per entry, headed "Entry 2 of 3" in `.lg-parsed__head`.

**Don't:**
- Hide guessed fields. The user must see that Type was inferred.
