# `data-table` Module (v2 — `DuDataTable` & `DuSpreadsheetGrid`)

Zero-dependency, CSP-safe HTML module providing two tabular primitives:

1. **`DuDataTable` (`datatable-fetch.js`)** — Lightweight JSON/REST table loader with offline `file://` `<script type="application/json">` fallback, loading skeletons, empty, and error states.
2. **`DuSpreadsheetGrid` (`spreadsheet-grid.js`)** — Full spreadsheet-style operational grid with base-26 column headers (`A..Z, AA..`), sticky `#` and entity columns, multi-sort (`Shift+Click` with empty/`NaN` cells always sorted last), formula bar (`fx`) with sensitive masking, filter builder, column visibility toggle, density switcher, saved views, inline editing, CSV formula-injection sanitization, CSSOM `adoptedStyleSheets` column resizing (zero inline `style=""`), and batch save/discard confirmation.

## Quick Start (`DuSpreadsheetGrid`)

```html
<link rel="stylesheet" href="../../core/tokens.css">
<link rel="stylesheet" href="../../core/du-components.css">
<link rel="stylesheet" href="../../modules/data-table/data-table.css">
<script src="../../modules/data-table/spreadsheet-grid.js" defer></script>

<div id="ops-sheet" data-du-sheet-source="#ops-sheet-data"></div>
<script type="application/json" id="ops-sheet-data">
  {
    "columns": [
      { "id": "entity", "label": "Entidade", "type": "entity", "pinned": true, "width": 210 },
      { "id": "status", "label": "Estado", "type": "status", "width": 140 },
      { "id": "score", "label": "Pontuação", "type": "number", "width": 120 },
      { "id": "taxId", "label": "Identificador Fiscal", "type": "text", "sensitive": true, "width": 160 }
    ],
    "rows": [
      { "id": "row-1", "entity": "Equipa Norte", "status": "Ativo", "score": 94, "taxId": "PT501992811" }
    ]
  }
</script>
```

```javascript
const grid = new DuSpreadsheetGrid('#ops-sheet', {
  title: 'Registos Operacionais',
  domainLabel: 'Operações',
  onCommitBatch(changes) {
    console.info('Alterações gravadas:', changes);
  },
});

// Clean up CSSOM adoptedStyleSheets when unmounting:
// grid.destroy();
```

## Security & CSP Guarantees

- **Zero `innerHTML` / `outerHTML` / `insertAdjacentHTML`**: All DOM nodes are constructed via `document.createElement` and `textContent`.
- **Zero inline `style=""` attributes**: Column track widths (`grid-template-columns`) are synced via `document.adoptedStyleSheets` using sanitized `gridId` selectors and integer widths clamped to `[84, 440]`.
- **Sensitive column protection**: When `col.sensitive && !revealSensitive`, cells and the `fx` bar are masked (`•••••` / `••••••123`), locked against edits, and excluded from search, filter rules, and sorting.
- **CSV export sanitization**: Leading formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) are neutralized with a leading apostrophe (`'`).

## Backwards Compatibility (`DuDataTable` v1)

Existing integrations using `datatable-fetch.js` and `new DuDataTable('#table-id')` remain completely unchanged.
