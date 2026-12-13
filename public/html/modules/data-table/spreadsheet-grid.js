/**
 * DU HTML Foundation Kit — SpreadsheetGrid Module (data-table v2)
 * Zero dependencies / CSP-safe DOM rendering (zero innerHTML, zero inline style)
 * Supports fetch() over HTTP(S), inline <script type="application/json"> under file://,
 * base-26 column headers (A..Z, AA..), multi-sort (Shift+Click), filter builder,
 * formula bar (fx) with sensitive masking, CSSOM adoptedStyleSheets column resizing,
 * CSV export with formula sanitization, saved views, and batch save/discard confirmation.
 */

(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  if (typeof window !== 'undefined') {
    window.DuSpreadsheetGrid = api.DuSpreadsheetGrid;
    window.duToColumnLetters = api.toColumnLetters;
    window.duMaskSensitiveValue = api.maskSensitiveValue;
    window.duSanitizeCsvCell = api.sanitizeCsvCell;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const sheetRegistry = new Map();

  function toColumnLetters(index) {
    let n = Math.floor(Number(index));
    if (!Number.isFinite(n) || n < 0) return '';
    let out = '';
    while (n >= 0) {
      out = String.fromCharCode(65 + (n % 26)) + out;
      n = Math.floor(n / 26) - 1;
    }
    return out;
  }

  function maskSensitiveValue(raw) {
    const trimmed = String(raw ?? '').trim();
    if (!trimmed) return '—';
    if (trimmed.length <= 5) return '•••••';
    return `••••••${trimmed.slice(-3)}`;
  }

  function makeCellKey(rowId, colId) {
    return JSON.stringify([String(rowId), String(colId)]);
  }

  function sanitizeGridId(rawId) {
    const str = String(rawId || '');
    return /^[a-zA-Z0-9_-]+$/.test(str) ? str : 'du-sheet-safe';
  }

  function escapeCssIdent(ident) {
    if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
      return CSS.escape(ident);
    }
    return ident.replace(/[^a-zA-Z0-9_-]/g, '');
  }

  function clampWidth(width) {
    return Math.max(84, Math.min(440, Math.round(Number(width) || 150)));
  }

  function sanitizeCsvCell(raw) {
    let str = String(raw ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function syncSpreadsheetColumnTracks(gridId, widthsPx) {
    if (typeof document === 'undefined' || !('adoptedStyleSheets' in document) || typeof CSSStyleSheet === 'undefined') {
      return () => undefined;
    }
    const safeId = sanitizeGridId(gridId);
    const escapedId = escapeCssIdent(safeId);
    let sheet = sheetRegistry.get(safeId);
    if (!sheet) {
      sheet = new CSSStyleSheet();
      sheetRegistry.set(safeId, sheet);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
    }
    const tracks = ['48px', ...widthsPx.map((w) => `${clampWidth(w)}px`)].join(' ');
    const rule = `[data-sheet-id="${escapedId}"] .du-sheet-row { grid-template-columns: ${tracks}; }`;
    try {
      while (sheet.cssRules.length > 0) sheet.deleteRule(0);
      sheet.insertRule(rule, 0);
    } catch {
      /* ignore CSSOM parse error */
    }
    return () => {
      const active = sheetRegistry.get(safeId);
      if (active) {
        document.adoptedStyleSheets = document.adoptedStyleSheets.filter((s) => s !== active);
        sheetRegistry.delete(safeId);
      }
    };
  }

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') {
          node.className = String(v);
        } else if (k === 'textContent') {
          node.textContent = String(v);
        } else if (k === 'disabled' || k === 'checked' || k === 'selected') {
          node[k] = Boolean(v);
        } else if (k === 'value') {
          node.value = String(v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    if (children) {
      for (const child of Array.isArray(children) ? children : [children]) {
        if (child === undefined || child === null || child === false) continue;
        if (typeof child === 'string' || typeof child === 'number') {
          node.append(document.createTextNode(String(child)));
        } else {
          node.append(child);
        }
      }
    }
    return node;
  }

  class DuSpreadsheetGrid {
    constructor(container, config = {}) {
      const safeConfig = config && typeof config === 'object' ? config : {};
      this.container =
        typeof container === 'string' && typeof document !== 'undefined'
          ? document.querySelector(container)
          : container || null;

      this.gridId = sanitizeGridId(
        safeConfig.gridId ||
          (this.container && this.container.id ? `du-sheet-${this.container.id}` : `du-sheet-${Math.random().toString(36).slice(2, 8)}`),
      );
      this.title = safeConfig.title || 'Folha de Cálculo Operacional';
      this.domainLabel = safeConfig.domainLabel || 'Domínio Operacional';
      this.storageKey = safeConfig.storageKey || `du-spreadsheet-${this.gridId}`;
      this.source =
        safeConfig.source ||
        (this.container && this.container.getAttribute ? this.container.getAttribute('data-du-sheet-source') || '' : '');
      this.columns = Array.isArray(safeConfig.columns) ? safeConfig.columns.map((c) => ({ ...c })) : [];
      this.initialRows = Array.isArray(safeConfig.initialRows)
        ? safeConfig.initialRows.map((r) => ({ ...r }))
        : Array.isArray(safeConfig.rows)
          ? safeConfig.rows.map((r) => ({ ...r }))
          : [];
      this.onCommitBatch = typeof safeConfig.onCommitBatch === 'function' ? safeConfig.onCommitBatch : null;
      this.onRevealSensitiveChange =
        typeof safeConfig.onRevealSensitiveChange === 'function' ? safeConfig.onRevealSensitiveChange : null;

      this.state = {
        loading: false,
        error: null,
        widths: Object.fromEntries(this.columns.map((c) => [c.id, clampWidth(c.width || 160)])),
        hiddenCols: {},
        density: 'normal',
        search: '',
        quickStatus: 'all',
        rules: [],
        filterPanelOpen: false,
        colsPanelOpen: false,
        revealSensitive: false,
        sortList: [],
        selectedCell: null,
        pendingEdits: {},
        committedEdits: {},
        confirmAction: null,
        activeViewId: 'all',
        savedViews: [
          { id: 'all', label: 'Vista padrão (todas)', quickStatus: 'all', rules: [], hiddenCols: {}, density: 'normal' },
        ],
      };

      this._cleanupSheet = null;
      this._activeDrag = null;
      this._boundPointerMove = this._onPointerMove.bind(this);
      this._boundPointerUp = this._onPointerUp.bind(this);

      this._loadSavedViews();

      if (this.container) {
        if (this.initialRows.length > 0) {
          this.render();
        } else if (this.source) {
          this.load();
        } else {
          this.render();
        }
      }
    }

    _loadSavedViews() {
      if (typeof localStorage === 'undefined') return;
      try {
        const raw = localStorage.getItem(this.storageKey);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          this.state.savedViews = parsed;
        }
      } catch {
        /* ignore storage errors */
      }
    }

    _persistSavedViews() {
      if (typeof localStorage === 'undefined') return;
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.state.savedViews));
      } catch {
        /* ignore storage errors */
      }
    }

    _readInlineJson(source) {
      if (typeof document === 'undefined') return null;
      const targetId = source.startsWith('#') ? source.slice(1) : source;
      const scriptEl =
        (targetId ? document.getElementById(targetId) : null) ||
        document.querySelector('script[type="application/json"][data-du-sheet-data]');
      if (!scriptEl) return null;
      return JSON.parse(scriptEl.textContent || '[]');
    }

    async load(overrideUrl) {
      const url = overrideUrl || this.source;
      if (!url) return;
      this.state.loading = true;
      this.state.error = null;
      this.render();

      try {
        let data;
        const isFileProtocol = typeof location !== 'undefined' && location.protocol === 'file:';
        if (isFileProtocol || url.startsWith('#')) {
          data = this._readInlineJson(url);
          if (data === null) throw new Error('Elemento JSON inline não encontrado para modo file://');
        } else {
          const res = await fetch(url);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          data = await res.json();
        }
        if (Array.isArray(data)) {
          this.initialRows = data;
        } else if (data && typeof data === 'object') {
          if (Array.isArray(data.columns) && this.columns.length === 0) {
            this.columns = data.columns;
            this.state.widths = Object.fromEntries(this.columns.map((c) => [c.id, clampWidth(c.width || 160)]));
          }
          this.initialRows = Array.isArray(data.rows) ? data.rows : Array.isArray(data.items) ? data.items : [];
        }
        this.state.loading = false;
        this.state.error = null;
        this.render();
      } catch (err) {
        this.state.loading = false;
        this.state.error = err && err.message ? err.message : String(err);
        this.render();
      }
    }

    setData(columns, rows) {
      if (Array.isArray(columns)) {
        this.columns = columns.map((c) => ({ ...c }));
        this.state.widths = Object.fromEntries(this.columns.map((c) => [c.id, clampWidth(c.width || 160)]));
      }
      if (Array.isArray(rows)) {
        this.initialRows = rows.map((r) => ({ ...r }));
      }
      this.state.pendingEdits = {};
      this.state.committedEdits = {};
      this.state.selectedCell = null;
      this.state.confirmAction = null;
      this.state.error = null;
      this.state.loading = false;
      this.render();
    }

    getVisibleColumns() {
      return this.columns.filter((c) => c.pinned || !this.state.hiddenCols[c.id]);
    }

    getBaselineValue(row, colId) {
      const key = makeCellKey(row.id, colId);
      if (Object.prototype.hasOwnProperty.call(this.state.committedEdits, key)) {
        return this.state.committedEdits[key];
      }
      return row[colId] !== undefined && row[colId] !== null ? row[colId] : '';
    }

    getCellValue(row, colId) {
      const key = makeCellKey(row.id, colId);
      if (Object.prototype.hasOwnProperty.call(this.state.pendingEdits, key)) {
        return this.state.pendingEdits[key];
      }
      return this.getBaselineValue(row, colId);
    }

    setCellDraft(row, col, nextVal) {
      if (!row || !col) return false;
      if (col.readOnly || (col.sensitive && !this.state.revealSensitive)) return false;
      const key = makeCellKey(row.id, col.id);
      const baseVal = String(this.getBaselineValue(row, col.id) ?? '');
      const valStr = String(nextVal ?? '');
      if (valStr === baseVal) {
        delete this.state.pendingEdits[key];
      } else {
        this.state.pendingEdits[key] = valStr;
      }
      return true;
    }

    evalRule(row, rule) {
      const col = this.columns.find((c) => c.id === rule.colId);
      if (!col || (col.sensitive && !this.state.revealSensitive)) return true;
      const raw = String(this.getCellValue(row, rule.colId) ?? '').trim();
      const target = String(rule.value ?? '').trim();
      if (rule.op === 'empty') return raw.length === 0;
      if (!target) return true;
      if (rule.op === 'contains') return raw.toLowerCase().includes(target.toLowerCase());
      if (rule.op === 'not_contains') return !raw.toLowerCase().includes(target.toLowerCase());
      if (rule.op === 'equals') return raw.toLowerCase() === target.toLowerCase();
      if (rule.op === 'gt') return Number(raw) > Number(target);
      if (rule.op === 'lt') return Number(raw) < Number(target);
      return true;
    }

    getProcessedRows() {
      const visibleCols = this.getVisibleColumns();
      const statusCol = this.columns.find((c) => c.type === 'status');
      const q = this.state.search.trim().toLowerCase();

      const filtered = this.initialRows.filter((row) => {
        if (statusCol && this.state.quickStatus !== 'all') {
          if (String(this.getCellValue(row, statusCol.id)) !== this.state.quickStatus) return false;
        }
        if (!this.state.rules.every((r) => this.evalRule(row, r))) return false;
        if (!q) return true;
        return visibleCols.some((col) => {
          if (col.sensitive && !this.state.revealSensitive) return false;
          return String(this.getCellValue(row, col.id)).toLowerCase().includes(q);
        });
      });

      return [...filtered].sort((a, b) => {
        for (const s of this.state.sortList) {
          const col = this.columns.find((c) => c.id === s.id);
          if (!col || (col.sensitive && !this.state.revealSensitive)) continue;
          const va = String(this.getCellValue(a, s.id) ?? '').trim();
          const vb = String(this.getCellValue(b, s.id) ?? '').trim();
          const emptyA = va === '' || (col.type === 'number' && !Number.isFinite(Number(va)));
          const emptyB = vb === '' || (col.type === 'number' && !Number.isFinite(Number(vb)));
          if (emptyA !== emptyB) return emptyA ? 1 : -1;
          if (emptyA && emptyB) continue;
          const diff =
            col.type === 'number'
              ? Number(va) - Number(vb)
              : va.localeCompare(vb, 'pt');
          if (diff !== 0) return s.dir === 'asc' ? diff : -diff;
        }
        return 0;
      });
    }

    handleSort(colId, shiftKey) {
      const col = this.columns.find((c) => c.id === colId);
      if (!col || (col.sensitive && !this.state.revealSensitive)) return;
      const prev = this.state.sortList;
      const idx = prev.findIndex((s) => s.id === colId);
      if (idx === -1) {
        this.state.sortList = shiftKey ? [...prev, { id: colId, dir: 'asc' }] : [{ id: colId, dir: 'asc' }];
      } else if (prev[idx].dir === 'asc') {
        if (!shiftKey) {
          this.state.sortList = [{ id: colId, dir: 'desc' }];
        } else {
          const copy = [...prev];
          copy[idx] = { id: colId, dir: 'desc' };
          this.state.sortList = copy;
        }
      } else {
        this.state.sortList = shiftKey ? prev.filter((s) => s.id !== colId) : [];
      }
      this.render();
    }

    adjustWidth(colId, delta) {
      const current = this.state.widths[colId] ?? 160;
      this.state.widths[colId] = clampWidth(current + delta);
      this._syncTrackStyles();
    }

    autoFitColumn(col) {
      const rows = this.getProcessedRows();
      const longest = Math.max(
        String(col.label || '').length,
        ...rows.map((r) => String(this.getCellValue(r, col.id) ?? '').length),
      );
      this.state.widths[col.id] = clampWidth(Math.max(96, Math.min(360, longest * 9 + 36)));
      this._syncTrackStyles();
    }

    commitPendingBatch() {
      const changes = { ...this.state.pendingEdits };
      Object.assign(this.state.committedEdits, changes);
      this.state.pendingEdits = {};
      this.state.confirmAction = null;
      if (this.onCommitBatch) this.onCommitBatch(changes);
      this.render();
      return changes;
    }

    discardPendingBatch() {
      this.state.pendingEdits = {};
      this.state.confirmAction = null;
      this.render();
    }

    applyView(viewId) {
      const view = this.state.savedViews.find((v) => v.id === viewId);
      if (!view) return;
      this.state.activeViewId = view.id;
      this.state.quickStatus = view.quickStatus || 'all';
      this.state.rules = Array.isArray(view.rules) ? view.rules.map((r) => ({ ...r })) : [];
      this.state.hiddenCols = view.hiddenCols ? { ...view.hiddenCols } : {};
      this.state.density = view.density || 'normal';
      this.render();
    }

    saveCurrentView(label) {
      const cleanLabel = String(label || '').trim() || `Vista ${this.state.savedViews.length + 1}`;
      const id = `view-${Date.now().toString(36)}`;
      const view = {
        id,
        label: cleanLabel,
        quickStatus: this.state.quickStatus,
        rules: this.state.rules.map((r) => ({ ...r })),
        hiddenCols: { ...this.state.hiddenCols },
        density: this.state.density,
      };
      this.state.savedViews = [...this.state.savedViews, view];
      this.state.activeViewId = id;
      this._persistSavedViews();
      this.render();
      return view;
    }

    toCsv() {
      const visibleCols = this.getVisibleColumns();
      const rows = this.getProcessedRows();
      const header = visibleCols.map((c) => sanitizeCsvCell(c.label)).join(',');
      const lines = rows.map((row) =>
        visibleCols
          .map((col) => {
            const rawVal = String(this.getCellValue(row, col.id) ?? '');
            const value = col.sensitive && !this.state.revealSensitive ? maskSensitiveValue(rawVal) : rawVal;
            return sanitizeCsvCell(value);
          })
          .join(','),
      );
      return [header, ...lines].join('\n');
    }

    exportCsv() {
      if (typeof document === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined') {
        return this.toCsv();
      }
      const csv = this.toCsv();
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = el('a', { href: url, download: `${this.gridId}.csv` });
      document.body.append(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return csv;
    }

    _syncTrackStyles() {
      const visibleCols = this.getVisibleColumns();
      const widthsPx = visibleCols.map((c) => this.state.widths[c.id] ?? c.width ?? 160);
      this._cleanupSheet = syncSpreadsheetColumnTracks(this.gridId, widthsPx);
    }

    _onPointerMove(e) {
      if (!this._activeDrag) return;
      const dx = e.clientX - this._activeDrag.startX;
      this.state.widths[this._activeDrag.colId] = clampWidth(this._activeDrag.startWidth + dx);
      this._syncTrackStyles();
    }

    _onPointerUp() {
      if (!this._activeDrag) return;
      this._activeDrag = null;
      if (typeof window !== 'undefined') {
        window.removeEventListener('pointermove', this._boundPointerMove);
        window.removeEventListener('pointerup', this._boundPointerUp);
      }
    }

    _startResize(e, col) {
      e.preventDefault();
      this._activeDrag = {
        colId: col.id,
        startX: e.clientX,
        startWidth: this.state.widths[col.id] ?? col.width ?? 160,
      };
      if (typeof window !== 'undefined') {
        window.addEventListener('pointermove', this._boundPointerMove);
        window.addEventListener('pointerup', this._boundPointerUp);
      }
    }

    destroy() {
      this._onPointerUp();
      if (this._cleanupSheet) {
        this._cleanupSheet();
        this._cleanupSheet = null;
      }
      if (this.container) {
        this.container.replaceChildren();
      }
    }

    render() {
      if (!this.container || typeof document === 'undefined') return;
      this._syncTrackStyles();

      const visibleCols = this.getVisibleColumns();
      const rows = this.getProcessedRows();
      const pendingCount = Object.keys(this.state.pendingEdits).length;

      const rootSection = el('section', {
        className: 'du-bento-card',
        'data-sheet-id': this.gridId,
        'aria-label': this.title,
      });

      // 1. Toolbar
      const titleWrap = el('div', null, [
        el('p', { className: 'du-bento-subtle', textContent: this.domainLabel }),
        el('h2', { className: 'du-bento-title', textContent: this.title }),
      ]);

      const searchInput = el('input', {
        type: 'search',
        className: 'ui-input du-sheet-search',
        value: this.state.search,
        placeholder: 'Pesquisar em todas as colunas...',
        'aria-label': 'Pesquisar em todas as colunas',
      });
      searchInput.addEventListener('input', (e) => {
        this.state.search = e.target.value;
        this.render();
      });

      const viewSelect = el('select', {
        className: 'ui-select du-sheet-view-select',
        'aria-label': 'Vistas guardadas',
      });
      for (const v of this.state.savedViews) {
        viewSelect.append(
          el('option', { value: v.id, selected: v.id === this.state.activeViewId, textContent: v.label }),
        );
      }
      viewSelect.addEventListener('change', (e) => this.applyView(e.target.value));

      const filterBtn = el('button', {
        type: 'button',
        className: 'ui-btn ui-btn-outline',
        'aria-expanded': String(this.state.filterPanelOpen),
        textContent: this.state.rules.length > 0 ? `Filtrar (${this.state.rules.length})` : 'Filtrar',
      });
      filterBtn.addEventListener('click', () => {
        this.state.filterPanelOpen = !this.state.filterPanelOpen;
        this.render();
      });

      const colsBtn = el('button', {
        type: 'button',
        className: 'ui-btn ui-btn-outline',
        'aria-expanded': String(this.state.colsPanelOpen),
        textContent: `Colunas (${visibleCols.length}/${this.columns.length})`,
      });
      colsBtn.addEventListener('click', () => {
        this.state.colsPanelOpen = !this.state.colsPanelOpen;
        this.render();
      });

      const sensitiveBtn = el('button', {
        type: 'button',
        className: 'ui-btn ui-btn-outline',
        'aria-pressed': String(this.state.revealSensitive),
        textContent: this.state.revealSensitive ? 'Ocultar' : 'Mostrar',
      });
      sensitiveBtn.addEventListener('click', () => {
        this.state.revealSensitive = !this.state.revealSensitive;
        if (this.onRevealSensitiveChange) this.onRevealSensitiveChange(this.state.revealSensitive);
        this.render();
      });

      const densityGroup = el('div', { className: 'du-bento-seg', role: 'group', 'aria-label': 'Densidade' });
      for (const [key, label] of [
        ['compact', 'Compacta'],
        ['normal', 'Normal'],
        ['comfortable', 'Ampla'],
      ]) {
        const dBtn = el('button', {
          type: 'button',
          className: 'du-bento-seg-btn',
          'aria-pressed': String(this.state.density === key),
          textContent: label,
        });
        dBtn.addEventListener('click', () => {
          this.state.density = key;
          this.render();
        });
        densityGroup.append(dBtn);
      }

      const exportBtn = el('button', {
        type: 'button',
        className: 'ui-btn ui-btn-outline',
        textContent: 'Exportar CSV',
      });
      exportBtn.addEventListener('click', () => this.exportCsv());

      const controls = el('div', { className: 'du-sheet-controls' }, [
        searchInput,
        viewSelect,
        filterBtn,
        colsBtn,
        sensitiveBtn,
        densityGroup,
        exportBtn,
      ]);

      if (pendingCount > 0) {
        const discardBtn = el('button', {
          type: 'button',
          className: 'ui-btn ui-btn-secondary',
          textContent: 'Descartar',
        });
        discardBtn.addEventListener('click', () => {
          this.state.confirmAction = 'discard';
          this.render();
        });
        controls.append(discardBtn);
      }

      const saveBtn = el('button', {
        type: 'button',
        className: 'ui-btn ui-btn-primary',
        disabled: pendingCount === 0,
        textContent: pendingCount > 0 ? `Guardar (${pendingCount})` : 'Guardar',
      });
      saveBtn.addEventListener('click', () => {
        this.state.confirmAction = 'commit';
        this.render();
      });
      controls.append(saveBtn);

      rootSection.append(el('div', { className: 'du-sheet-toolbar' }, [titleWrap, controls]));

      // 2. Confirm bar
      if (this.state.confirmAction) {
        const isCommit = this.state.confirmAction === 'commit';
        const backBtn = el('button', { type: 'button', className: 'ui-btn ui-btn-secondary', textContent: 'Voltar' });
        backBtn.addEventListener('click', () => {
          this.state.confirmAction = null;
          this.render();
        });
        const confirmBtn = el('button', {
          type: 'button',
          className: 'ui-btn ui-btn-primary',
          textContent: isCommit ? 'Confirmar gravação' : 'Descartar alterações',
        });
        confirmBtn.addEventListener('click', () => {
          if (isCommit) this.commitPendingBatch();
          else this.discardPendingBatch();
        });

        rootSection.append(
          el(
            'div',
            { className: 'du-bento-confirm-bar', role: 'alertdialog', 'aria-label': 'Confirmar operação em lote' },
            [
              el('span', {
                textContent: isCommit
                  ? `Confirmar gravação de ${pendingCount} alteração(ões) em lote?`
                  : `Descartar ${pendingCount} alteração(ões) por gravar?`,
              }),
              el('div', { className: 'du-sheet-confirm-actions' }, [backBtn, confirmBtn]),
            ],
          ),
        );
      }

      // 3. Active Filter Chips
      if (this.state.rules.length > 0 || this.state.sortList.length > 0) {
        const chipsBar = el('div', { className: 'du-sheet-chips', 'aria-label': 'Filtros e ordenação ativos' });
        for (const r of this.state.rules) {
          const colLabel = (this.columns.find((c) => c.id === r.colId) || {}).label || r.colId;
          const removeBtn = el('button', {
            type: 'button',
            className: 'ui-btn ui-btn-ghost du-sheet-chip-remove',
            'aria-label': `Remover filtro ${colLabel}`,
            textContent: '×',
          });
          removeBtn.addEventListener('click', () => {
            this.state.rules = this.state.rules.filter((item) => item.id !== r.id);
            this.render();
          });
          chipsBar.append(
            el('span', { className: 'du-sheet-chip' }, [
              `${colLabel}: ${r.op}${r.value ? ` "${r.value}"` : ''}`,
              removeBtn,
            ]),
          );
        }
        rootSection.append(chipsBar);
      }

      // 4. Filter Builder Panel
      if (this.state.filterPanelOpen) {
        const addCondBtn = el('button', {
          type: 'button',
          className: 'ui-btn ui-btn-secondary',
          textContent: 'Adicionar condição',
        });
        addCondBtn.addEventListener('click', () => {
          this.state.rules = [
            ...this.state.rules,
            {
              id: `r-${Date.now().toString(36)}-${this.state.rules.length + 1}`,
              colId: this.columns[0] ? this.columns[0].id : 'id',
              op: 'contains',
              value: '',
            },
          ];
          this.render();
        });

        const panel = el('div', { className: 'du-sheet-panel', role: 'region', 'aria-label': 'Construtor de filtros' }, [
          el('div', { className: 'du-bento-row-between' }, [
            el('strong', { textContent: 'Mostrar linhas em que…' }),
            addCondBtn,
          ]),
        ]);

        this.state.rules.forEach((r, idx) => {
          const colSelect = el('select', {
            className: 'ui-select',
            'aria-label': `Coluna da condição ${idx + 1}`,
          });
          for (const col of this.columns) {
            if (col.sensitive && !this.state.revealSensitive) continue;
            colSelect.append(el('option', { value: col.id, selected: col.id === r.colId, textContent: col.label }));
          }
          colSelect.addEventListener('change', (e) => {
            r.colId = e.target.value;
            this.render();
          });

          const opSelect = el('select', {
            className: 'ui-select',
            'aria-label': `Operador da condição ${idx + 1}`,
          });
          for (const [opKey, opLabel] of [
            ['contains', 'contém'],
            ['equals', 'é igual a'],
            ['not_contains', 'não contém'],
            ['gt', 'maior que'],
            ['lt', 'menor que'],
            ['empty', 'está vazio'],
          ]) {
            opSelect.append(el('option', { value: opKey, selected: opKey === r.op, textContent: opLabel }));
          }
          opSelect.addEventListener('change', (e) => {
            r.op = e.target.value;
            this.render();
          });

          const valInput = el('input', {
            type: 'text',
            className: 'ui-input',
            value: r.value,
            disabled: r.op === 'empty',
            placeholder: 'Valor a filtrar...',
            'aria-label': `Valor da condição ${idx + 1}`,
          });
          valInput.addEventListener('input', (e) => {
            r.value = e.target.value;
            this.render();
          });

          const delBtn = el('button', {
            type: 'button',
            className: 'ui-btn ui-btn-ghost',
            'aria-label': `Remover condição ${idx + 1}`,
            textContent: '×',
          });
          delBtn.addEventListener('click', () => {
            this.state.rules = this.state.rules.filter((item) => item.id !== r.id);
            this.render();
          });

          panel.append(el('div', { className: 'du-sheet-rule-row' }, [colSelect, opSelect, valInput, delBtn]));
        });

        rootSection.append(panel);
      }

      // 5. Visible Columns Panel
      if (this.state.colsPanelOpen) {
        const showAllBtn = el('button', {
          type: 'button',
          className: 'ui-btn ui-btn-secondary',
          textContent: 'Mostrar todas',
        });
        showAllBtn.addEventListener('click', () => {
          this.state.hiddenCols = {};
          this.render();
        });

        const colsGrid = el('div', { className: 'du-sheet-cols-grid' });
        for (const col of this.columns) {
          const isVisible = Boolean(col.pinned || !this.state.hiddenCols[col.id]);
          const toggleBtn = el('button', {
            type: 'button',
            className: isVisible ? 'ui-btn ui-btn-secondary' : 'ui-btn ui-btn-outline',
            disabled: Boolean(col.pinned),
            'aria-pressed': String(isVisible),
            textContent: col.label,
          });
          toggleBtn.addEventListener('click', () => {
            this.state.hiddenCols[col.id] = !this.state.hiddenCols[col.id];
            this.render();
          });
          colsGrid.append(toggleBtn);
        }

        rootSection.append(
          el('div', { className: 'du-sheet-panel', role: 'region', 'aria-label': 'Colunas visíveis' }, [
            el('div', { className: 'du-bento-row-between' }, [
              el('strong', { textContent: 'Colunas visíveis' }),
              showAllBtn,
            ]),
            colsGrid,
          ]),
        );
      }

      // 6. Formula Bar (fx)
      const sel = this.state.selectedCell;
      const activeRow = sel ? rows.find((r) => r.id === sel.rowId) || null : null;
      const activeCol = sel ? visibleCols.find((c) => c.id === sel.colId) || null : null;
      const activeColIdx = activeCol ? visibleCols.findIndex((c) => c.id === activeCol.id) : -1;
      const activeRowIdx = activeRow ? rows.findIndex((r) => r.id === activeRow.id) : -1;
      const fxRef = activeRow && activeCol ? `${toColumnLetters(activeColIdx)}${activeRowIdx + 1}` : '—';
      const rawActiveVal = activeRow && activeCol ? String(this.getCellValue(activeRow, activeCol.id) ?? '') : '';
      const isActiveLocked =
        !activeRow || !activeCol || Boolean(activeCol.readOnly) || Boolean(activeCol.sensitive && !this.state.revealSensitive);
      const fxDisplayValue =
        activeCol && activeCol.sensitive && !this.state.revealSensitive ? maskSensitiveValue(rawActiveVal) : rawActiveVal;

      const fxInput = el('input', {
        type: 'text',
        className: 'du-sheet-fx-input',
        value: fxDisplayValue,
        disabled: isActiveLocked,
        'aria-label': 'Valor da célula selecionada',
        placeholder: 'Selecione uma célula para ver ou editar o valor',
      });
      fxInput.addEventListener('input', (e) => {
        if (activeRow && activeCol) {
          this.setCellDraft(activeRow, activeCol, e.target.value);
          this.render();
        }
      });

      const fxNoteText =
        activeCol && activeCol.sensitive && !this.state.revealSensitive
          ? 'Oculto (clique em Mostrar)'
          : activeCol && activeCol.readOnly
            ? 'Só de leitura'
            : 'Duplo clique edita · Shift+Clique multi-ordena';

      rootSection.append(
        el('div', { className: 'du-sheet-fx' }, [
          el('span', { className: 'du-sheet-fx-ref', 'aria-label': 'Célula selecionada', textContent: `fx ${fxRef}` }),
          el('span', {
            className: 'du-sheet-fx-col du-bento-subtle',
            textContent: activeCol ? activeCol.label : 'Nenhuma célula selecionada',
          }),
          fxInput,
          el('span', { className: 'du-sheet-fx-note du-bento-subtle', textContent: fxNoteText }),
        ]),
      );

      // 7. Grid Viewport (skeleton / error / empty / rows)
      const viewport = el('div', {
        className: 'du-sheet-viewport',
        'data-density': this.state.density,
        role: 'grid',
        'aria-label': this.title,
        'aria-rowcount': String(rows.length),
        'aria-colcount': String(visibleCols.length + 1),
      });

      if (this.state.loading) {
        const skelWrap = el('div', { className: 'du-sheet-skeleton-wrap', 'aria-busy': 'true' });
        for (let i = 0; i < 4; i++) {
          skelWrap.append(el('div', { className: 'du-skeleton du-table-skeleton du-sheet-skeleton-line' }));
        }
        viewport.append(skelWrap);
      } else if (this.state.error) {
        viewport.append(
          el('div', {
            className: 'du-table-error',
            role: 'alert',
            textContent: `Falha ao carregar dados: ${this.state.error}`,
          }),
        );
      } else {
        // Header row
        const headerRow = el('div', { className: 'du-sheet-row du-sheet-header', role: 'row' }, [
          el('span', { className: 'du-sheet-sticky-num', role: 'columnheader', textContent: '#' }),
        ]);

        visibleCols.forEach((col, idx) => {
          const sortIdx = this.state.sortList.findIndex((s) => s.id === col.id);
          const sortItem = sortIdx >= 0 ? this.state.sortList[sortIdx] : null;
          const ariaSort = sortItem ? (sortItem.dir === 'asc' ? 'ascending' : 'descending') : 'none';
          const isStickyEntity = Boolean(col.pinned || col.type === 'entity');

          const sortIndicator = sortItem ? (sortItem.dir === 'asc' ? ' ↑' : ' ↓') : '';
          const labelChildren = [`${col.label}${sortIndicator}`];
          if (sortIdx >= 0 && this.state.sortList.length > 1) {
            labelChildren.push(el('sup', { textContent: String(sortIdx + 1) }));
          }

          const sortBtn = el('button', { type: 'button', className: 'du-sheet-sort-btn' }, [
            el('span', { className: 'du-sheet-col-letter', textContent: toColumnLetters(idx) }),
            el('span', { className: 'du-sheet-col-label' }, labelChildren),
          ]);
          sortBtn.addEventListener('click', (e) => this.handleSort(col.id, Boolean(e.shiftKey)));

          const resizerBtn = el('button', {
            type: 'button',
            className: 'du-sheet-resizer',
            'aria-label': `Redimensionar coluna ${col.label}`,
          });
          resizerBtn.addEventListener('pointerdown', (e) => this._startResize(e, col));
          resizerBtn.addEventListener('dblclick', () => this.autoFitColumn(col));
          resizerBtn.addEventListener('keydown', (e) => {
            const step = e.shiftKey ? 24 : 8;
            if (e.key === 'ArrowLeft') {
              e.preventDefault();
              this.adjustWidth(col.id, -step);
            } else if (e.key === 'ArrowRight') {
              e.preventDefault();
              this.adjustWidth(col.id, step);
            }
          });

          headerRow.append(
            el(
              'div',
              {
                role: 'columnheader',
                'aria-sort': ariaSort,
                className: isStickyEntity ? 'du-sheet-colhead du-sheet-sticky-entity' : 'du-sheet-colhead',
              },
              [sortBtn, resizerBtn],
            ),
          );
        });
        viewport.append(headerRow);

        if (rows.length === 0) {
          viewport.append(
            el('div', {
              className: 'du-table-empty',
              textContent: 'Sem registos encontrados.',
            }),
          );
        } else {
          rows.forEach((row, rIdx) => {
            const rowEl = el('div', { className: 'du-sheet-row', role: 'row' }, [
              el('span', { className: 'du-sheet-sticky-num', role: 'rowheader', textContent: String(rIdx + 1) }),
            ]);

            visibleCols.forEach((col) => {
              const rawVal = String(this.getCellValue(row, col.id) ?? '');
              const isMasked = Boolean(col.sensitive && !this.state.revealSensitive);
              const displayVal = isMasked ? maskSensitiveValue(rawVal) : rawVal || '—';
              const isSelected = Boolean(sel && sel.rowId === row.id && sel.colId === col.id);
              const isEditing = Boolean(isSelected && sel && sel.editing && !col.readOnly && !isMasked);
              const isDirty = Object.prototype.hasOwnProperty.call(this.state.pendingEdits, makeCellKey(row.id, col.id));
              const isStickyEntity = Boolean(col.pinned || col.type === 'entity');

              const cellEl = el('div', {
                role: 'gridcell',
                'aria-selected': String(isSelected),
                className: isStickyEntity ? 'du-sheet-cell du-sheet-sticky-entity' : 'du-sheet-cell',
              });

              if (isEditing) {
                const editInput = el('input', {
                  type: 'text',
                  className: 'du-sheet-cell-input',
                  value: rawVal,
                  'aria-label': `${col.label} da linha ${rIdx + 1}`,
                });
                editInput.addEventListener('input', (e) => {
                  this.setCellDraft(row, col, e.target.value);
                });
                editInput.addEventListener('blur', () => {
                  if (this.state.selectedCell) this.state.selectedCell.editing = false;
                  this.render();
                });
                editInput.addEventListener('keydown', (e) => {
                  if (e.key === 'Enter' || e.key === 'Escape') {
                    e.preventDefault();
                    if (this.state.selectedCell) this.state.selectedCell.editing = false;
                    this.render();
                  }
                });
                cellEl.append(editInput);
                setTimeout(() => editInput.focus(), 0);
              } else {
                const contentNode =
                  col.type === 'status'
                    ? el('span', { className: 'du-bento-pill du-bento-pill-neutral', textContent: displayVal })
                    : el('span', { textContent: displayVal });

                const cellBtn = el('button', { type: 'button', className: 'du-sheet-cell-btn' }, [contentNode]);
                cellBtn.addEventListener('click', () => {
                  this.state.selectedCell = { rowId: row.id, colId: col.id, editing: false };
                  this.render();
                });
                cellBtn.addEventListener('dblclick', () => {
                  if (!col.readOnly && !isMasked) {
                    this.state.selectedCell = { rowId: row.id, colId: col.id, editing: true };
                    this.render();
                  }
                });
                cellBtn.addEventListener('keydown', (e) => {
                  if (e.key === 'Enter' && !col.readOnly && !isMasked) {
                    e.preventDefault();
                    this.state.selectedCell = { rowId: row.id, colId: col.id, editing: true };
                    this.render();
                  }
                });
                cellEl.append(cellBtn);
              }

              if (isDirty) {
                cellEl.append(el('span', { className: 'du-sheet-dirty-dot', 'aria-hidden': 'true' }));
              }
              rowEl.append(cellEl);
            });

            viewport.append(rowEl);
          });
        }
      }

      rootSection.append(viewport);
      this.container.replaceChildren(rootSection);
    }
  }

  return {
    DuSpreadsheetGrid,
    toColumnLetters,
    maskSensitiveValue,
    makeCellKey,
    sanitizeGridId,
    clampWidth,
    sanitizeCsvCell,
    syncSpreadsheetColumnTracks,
  };
});
