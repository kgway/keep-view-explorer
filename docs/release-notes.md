# Keep View Explorer

## Changes in 1.45.4

- Use the Keep View Explorer icon for the open command on customizable toolbars.
- Show a quoted full-text term alongside tags in the filter example.
- Use a subtle background for active filters and respect mobile safe area insets.

## Changes in 1.45.3

- Restore the original AND, OR and NOT example at every width. The example uses the same font and size as the input text.

## Changes in 1.45.2

- Use the same font for the filter example and typed expressions. Keep the full example where it fits and show a shorter example on narrow screens.
- Restore theme fonts for density and preview length menus and dialog buttons.

## Changes in 1.45.1

- Match the example to the input text size and use a shorter expression on narrow screens.
- Preserve mobile toolbar spacing using grid gaps.
- Keep title sorting and search timers bound to their respective objects.

## Changes in 1.45.0

- Combine tags and full-text searches with AND, OR and NOT. For example, try `#work AND ("estimate" OR "invoice") AND NOT #done`.
- Add a text condition from the tree or type a quoted phrase in the search field.
- Refine the mobile toolbar, dialog controls and dark theme colors. Right-click a selected card to deselect it.

## Changes in 1.44.6

- Reuse valid search cache entries when reopening a saved search.
- Check changed or uncached notes against their current contents. Press Search to update the saved cache.

## Changes in 1.44.5

- Reopen saved views with their search results, without requiring another search submission.
- Reapply the saved query and other filters when the view becomes visible; hidden views wait.
- Restore results directly from current notes without opening or updating persistent search storage.
- Keep query results visible after deleting or disabling the cache; only explicit Search rebuilds it.
- Update compatible development tooling and CI artifact uploads.

## Changes in 1.44.4

- Resolve the newer-TypeScript review warning about an unnecessary assertion in search-cache path validation.
- Runtime JavaScript and stylesheet are unchanged from 1.44.3; search caching, Android date layout and older-device text selection keep their existing behavior.

## Changes in 1.44.3

- Prevent native calendar icons from overlapping text in Android date-range inputs, without requiring a separate CSS snippet.
- Keep the icon in normal layout with the standard gap, including when an optional snippet is enabled. A host-hidden icon leaves no reserved icon slot.
- Maintain the optional general-purpose [Android date fix](https://github.com/kgway/obsidian-android-date-fix) separately from the plugin.

- Keep the optional search cache in device- and vault-specific IndexedDB, outside normal vault-folder sync.
- Update saved cache only when Search is submitted; note edits, filter changes and sorting do not write it.
- Remove cached text for deleted or renamed paths on the next explicit search, including paths outside the current filters.
- Turning persistence off also deletes saved cache. Manual deletion leaves notes and settings intact and waits for the next explicit search to rebuild.
- Search notes directly when storage is unavailable, without writing fallback cache files into the vault. Cached note text remains compressed and unencrypted.
- Discard recognized old `search-cache-v1` files on explicit cached search or cache deletion.

## Changes in 1.43.11

- Replace the narrow-screen toolbar's `column-gap` declaration with the equivalent grid `gap` shorthand to resolve the remaining CSS compatibility warning.

## Changes in 1.43.10

- Resolve type-assertion and Promise-handling review warnings.
- Preserve the mobile toolbar layout using nested grids instead of `display: contents`.
- Handle failed asynchronous previews without leaving reserved scroll space behind.
- Use the supported settings refresh API on newer Obsidian versions while retaining support for older versions.

## Recent changes

- Start new views with the newest modified notes while preserving saved choices.
- Use file creation time for missing or invalid creation dates, both when sorting together with other notes and when filtering by date range.
- Use standard ES Module imports in the source, while keeping the installed plugin as one CommonJS file.
- Clarify the type of tag-tree drag targets.
- Remove stylesheet `!important` overrides and simplify grid gap declarations while preserving the layout.
- Reuse the canvas used to measure preview labels.
- Preserve the full view area by overriding default ItemView padding with a selector scoped to Keep View.

Browse, filter, and organize notes in a Google Keep-style card view. Narrow results with Boolean tag queries, folders, dates, and full-text search, then move or retag notes in bulk.

- English and Japanese interface.
- Desktop and mobile layouts.
- Relative paths by default when exporting results.
- Optional compressed local search cache.
- Creation timestamp import for Markdown notes migrated from Google Keep.

Requires Obsidian 1.8.7 or later. Install from the [community directory](https://community.obsidian.md/plugins/keep-view).

For manual installation, copy the attached `main.js`, `manifest.json` and `styles.css` into the vault's plugin folder for `keep-view`, then enable it in Obsidian. The repository README contains usage and data-handling details.
