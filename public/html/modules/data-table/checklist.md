# DataTable & SpreadsheetGrid Module Checklist

## `DuDataTable` (v1 — Tabela Dinâmica)

- [ ] Passo 1: Incluir a folha de estilos e o script:
  ```html
  <link rel="stylesheet" href="../../modules/data-table/data-table.css">
  <script src="../../modules/data-table/datatable-fetch.js" defer></script>
  ```
- [ ] Passo 2: Definir a tabela HTML com o atributo `data-du-table-source="URL_DO_JSON"`:
  ```html
  <table class="ui-table" id="users-table" data-du-table-source="/api/users.json">
    <thead>
      <tr>
        <th data-field="id">ID</th>
        <th data-field="name">Name</th>
        <th data-field="status">Status</th>
      </tr>
    </thead>
    <tbody></tbody>
  </table>
  ```
- [ ] Passo 3: Inicializar ou configurar colunas customizadas (ex: badges ou formatações):
  ```javascript
  const dt = new DuDataTable('#users-table');
  dt.load();
  ```
- [ ] Passo 4: Verificar estados de loading skeleton e mensagens de erro sem dependências.

## `DuSpreadsheetGrid` (v2 — Folha de Cálculo Base-26)

- [ ] Passo 5: Incluir `tokens.css`, `du-components.css`, `data-table.css` e `spreadsheet-grid.js` (com `defer`).
- [ ] Passo 6: Configurar `new DuSpreadsheetGrid('#container', { title, columns, initialRows })` ou `data-du-sheet-source="#json-id"` para modo offline `file://`.
- [ ] Passo 7: Validar cabeçalhos base-26 (`A..Z, AA..`), multi-sort (`Shift+Clique`), redimensionamento por rato/teclado (`aria-label`) e barra `fx` com máscara em colunas `sensitive: true`.
- [ ] Passo 8: Confirmar edição inline, barra `.du-bento-confirm-bar` antes de `Guardar (n)` / `Descartar`, exportação CSV sanitizada e invocação de `grid.destroy()` ao desmontar.
