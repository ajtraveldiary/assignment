# Fab

The **Add entry** button: the app's main action. It's always on screen, bottom-right, above the bottom nav.

**Markup:** `<button class="lg-fab lg-fab--docked"><svg class="lg-icon">plus</svg>Add entry</button>`

**The consumer provides:**
- an `onClick` that opens the Add entry screen, with the paste box focused

**Do:**
- Show it on every tab.
- Hide it on the Add entry screen itself and while a bottom sheet is open.
- Keep the label visible. Icon-only is fine only after the user scrolls down a long list.

**Don't:**
- Add a second floating button.
- Move it to the left.
- Use it for anything except adding an entry.
