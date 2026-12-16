# Field

A labelled input or select for editing one value: fixing a parsed field, or changing Done by, Status or Amount on an entry.

**Markup:** `<label class="lg-field"><span class="lg-field__label">Done by</span><select class="lg-field__input">…</select><span class="lg-field__help">…</span></label>`. Add `is-invalid` to the field for an error; the help text then explains it, with an `alert-circle` icon in front.

**The consumer provides:**
- the label
- the value
- the options, for a select. Done by: Subin, Anu, Kattu, Luke. Status: Yet to Submit, Done, Payment pending, Recd. Type: Written Assignment, Presentation, Dissertation.
- the right input type: `inputmode="numeric"` for Amount, `type="date"` for Deadline

**Do:**
- Keep the label above the input, always visible.
- Write the help text as a plain fix: "Enter a number, like 3000."

**Don't:**
- Use placeholder text as the label.
- Change the input font size. It is 14px from 768px up and 16px on phones, so iOS does not zoom in.
