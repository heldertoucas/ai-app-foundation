/**
 * Bento Operations — Zero-Build HTML Kit Controller
 * CSP-safe DOM rendering (zero innerHTML, zero inline styles, zero emoji, semantic tokens only).
 */
(function () {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === 'className') {
          node.className = String(v);
        } else if (k === 'textContent') {
          node.textContent = String(v);
        } else if (k === 'disabled' || k === 'checked' || k === 'selected' || k === 'readOnly') {
          node[k] = Boolean(v);
        } else if (k === 'value') {
          node.value = String(v);
        } else {
          node.setAttribute(k, v === true ? '' : String(v));
        }
      }
    }
    if (children !== undefined && children !== null) {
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

  function svgEl(tag, attrs, children) {
    const node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        node.setAttribute(k, String(v));
      }
    }
    if (children) {
      for (const child of Array.isArray(children) ? children : [children]) {
        if (child) node.append(child);
      }
    }
    return node;
  }

  function maskValue(raw) {
    const s = String(raw || '').trim();
    if (!s) return '—';
    if (s.length <= 5) return '•••••';
    return '••••••' + s.slice(-3);
  }

  function readSeed() {
    const script = document.getElementById('bento-seed-data');
    if (!script) return {};
    try {
      return JSON.parse(script.textContent || '{}');
    } catch {
      return {};
    }
  }

  const seed = readSeed();

  const state = {
    view: 'overview',
    // View 1: Overview
    kpiIndex: 0,
    activeBarIndex: 10,
    activeScheduleId: seed.schedule && seed.schedule[0] ? seed.schedule[0].id : null,
    openRowMenuId: null,
    backlog: (seed.backlog || []).map((b) => ({ ...b })),
    operationalRows: (seed.operationalRows || []).map((r) => ({ ...r })),
    // View 2: Catalog & Attendance
    catalogFilter: 'Todos',
    selectedProgramId: seed.catalogPrograms && seed.catalogPrograms[0] ? seed.catalogPrograms[0].id : null,
    catalogTab: 'attendance',
    catalogPrograms: (seed.catalogPrograms || []).map((p) => ({
      ...p,
      participants: p.participants.map((pt) => ({ ...pt, marks: [...pt.marks] })),
      sessions: p.sessions.map((s) => ({ ...s })),
      dossier: p.dossier.map((d) => ({ ...d })),
    })),
    attendanceDirty: {},
    attendanceConfirm: null,
    // View 3: Queue & Master-Detail
    queueFilter: 'Todos',
    queueSegment: 'todos',
    queueItems: (seed.queueItems || []).map((q) => ({ ...q, missing: [...q.missing] })),
    selectedQueueId: seed.queueItems && seed.queueItems[0] ? seed.queueItems[0].id : null,
    queueRevealSensitive: false,
    queueConfirmAction: null,
    // View 4: People & Entity 360
    peopleMode: 'list',
    people: (seed.people || []).map((p) => ({
      ...p,
      timeline: p.timeline.map((t) => ({ ...t })),
    })),
    selectedPersonId: seed.people && seed.people[0] ? seed.people[0].id : null,
    duplicateMerged: false,
    duplicateConfirm: false,
    queryCriteria: { search: '', unit: 'Todas', compliance: 'Todas' },
    profileRevealSensitive: false,
    profileEditing: false,
    timelineFilter: 'Todos',
    // View 5: Guided Form & Comms
    formsTab: 'guided',
    form: {
      title: 'Ciclo Operacional Q4',
      track: 'Gestão de Fluxos Digitais',
      unit: 'Unidade Norte',
      days: ['Seg', 'Qua', 'Sex'],
      lookupQuery: '',
      createNewPerson: false,
      newPersonName: '',
      selectedPerson: 'Beatriz Almeida',
      notes: 'Sessões presenciais com acompanhamento semanal.',
    },
    templates: (seed.templates || []).map((t) => ({ ...t })),
    selectedTemplateId: seed.templates && seed.templates[0] ? seed.templates[0].id : null,
    // View 6: Data & Spreadsheet
    dataTab: 'tables',
    importStep: 1,
    importLoaded: false,
    stagingGroups: (seed.stagingGroups || []).map((g) => ({
      ...g,
      items: g.items.map((it) => ({ ...it })),
    })),
    activeStagingAnchor: seed.stagingGroups && seed.stagingGroups[0] ? seed.stagingGroups[0].id : null,
    activeDomainId: seed.domains && seed.domains[0] ? seed.domains[0].id : null,
  };

  let activeSpreadsheet = null;

  function destroySpreadsheet() {
    if (activeSpreadsheet && typeof activeSpreadsheet.destroy === 'function') {
      activeSpreadsheet.destroy();
    }
    activeSpreadsheet = null;
  }

  function showToast(message) {
    const toast = document.getElementById('bento-toast');
    const msgEl = document.getElementById('bento-toast-msg');
    if (!toast || !msgEl) return;
    msgEl.textContent = message;
    toast.classList.remove('bo-hidden');
  }

  function hideToast() {
    const toast = document.getElementById('bento-toast');
    if (toast) toast.classList.add('bo-hidden');
  }

  function statusPill(status) {
    const map = {
      Ativo: { cls: 'du-bento-pill-strong', sym: '●' },
      'Em curso': { cls: 'du-bento-pill-strong', sym: '●' },
      Concluído: { cls: 'du-bento-pill-extra', sym: '◆' },
      Concluída: { cls: 'du-bento-pill-extra', sym: '◆' },
      Validado: { cls: 'du-bento-pill-extra', sym: '◆' },
      Pronto: { cls: 'du-bento-pill-extra', sym: '◆' },
      'Em atenção': { cls: 'du-bento-pill-attention', sym: '▲' },
      'Por validar': { cls: 'du-bento-pill-attention', sym: '▲' },
      'Em análise': { cls: 'du-bento-pill-soft', sym: '■' },
      Planeada: { cls: 'du-bento-pill-soft', sym: '■' },
      Pendente: { cls: 'du-bento-pill-danger', sym: '✕' },
      'Por registar': { cls: 'du-bento-pill-danger', sym: '✕' },
    };
    const cfg = map[status] || { cls: 'du-bento-pill-neutral', sym: '•' };
    return el('span', { className: `du-bento-pill ${cfg.cls}` }, [
      el('span', { className: 'bo-symbol', 'aria-hidden': 'true', textContent: cfg.sym }),
      status,
    ]);
  }

  function prioritySignalCell(priority, score) {
    const bars = [1, 2, 3].map((lvl) => {
      const active = lvl <= priority;
      const cls = active
        ? priority === 3
          ? 'bo-priority-bar-high'
          : 'bo-priority-bar-on'
        : 'bo-priority-bar-off';
      const h = lvl === 1 ? 6 : lvl === 2 ? 11 : 16;
      const y = 18 - h;
      const x = (lvl - 1) * 7 + 1;
      return svgEl('rect', { x, y, width: 5, height: h, rx: 1.5, class: cls });
    });
    const svg = svgEl('svg', { class: 'bo-priority-svg', viewBox: '0 0 22 18', 'aria-hidden': 'true' }, bars);
    return el('span', { className: 'bo-priority-cell', 'aria-label': `Prioridade ${score} de 100` }, [
      svg,
      String(score),
    ]);
  }

  function setPageHeader(subtitle, title, actionsNode) {
    const header = document.getElementById('bento-page-header');
    if (!header) return;
    header.replaceChildren(
      el('div', null, [
        el('p', { className: 'du-bento-subtle', textContent: subtitle }),
        el('h1', { className: 'du-bento-h1', textContent: title }),
      ]),
      actionsNode || el('div', { className: 'bo-row-wrap' }),
    );
  }

  // =========================================================================
  // VIEW 1: PAINEL (Overview)
  // =========================================================================
  function renderOverview(summaryEl, contentEl) {
    setPageHeader('Operações Diárias', 'Painel Operacional', null);

    const slides = seed.kpiSlides || [];
    const slide = slides[state.kpiIndex] || slides[0];

    // 1. KpiCarouselCard (span 4, row 2)
    const barsWrap = el('div', { className: 'du-bento-bars', role: 'group', 'aria-label': slide.caption });
    slide.bars.forEach((b, idx) => {
      const h = Math.max(12, Math.min(100, Number(b.pct) || 0));
      const y = 100 - h;
      const isSelected = idx === state.activeBarIndex;
      const svg = svgEl('svg', { class: 'du-bento-bar-svg', viewBox: '0 0 100 100', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, [
        svgEl('rect', { x: 0, y: 0, width: 100, height: 100, rx: 12, class: 'bo-bar-rect-bg' }),
        svgEl('rect', { x: 0, y, width: 100, height: h, rx: 12, class: 'bo-bar-rect-fill' }),
      ]);
      const barBtn = el(
        'button',
        {
          type: 'button',
          className: `du-bento-bar-btn${isSelected ? ' bo-bar-btn-active' : ''}`,
          'aria-label': b.detail,
          'aria-pressed': String(isSelected),
        },
        [svg, el('span', { className: 'bo-bar-label', textContent: b.label })],
      );
      barBtn.addEventListener('click', () => {
        state.activeBarIndex = idx;
        renderActiveView();
      });
      barsWrap.append(barBtn);
    });

    const dotsWrap = el('div', { className: 'du-bento-dots', role: 'group', 'aria-label': 'Indicadores do carrossel' });
    slides.forEach((s, idx) => {
      const dot = el('button', {
        type: 'button',
        className: 'du-bento-dot',
        'aria-label': `Ver indicador ${s.title}`,
        'aria-pressed': String(idx === state.kpiIndex),
      });
      dot.addEventListener('click', () => {
        state.kpiIndex = idx;
        state.activeBarIndex = s.bars.length - 1;
        renderActiveView();
      });
      dotsWrap.append(dot);
    });

    const activeBar = slide.bars[state.activeBarIndex] || slide.bars[slide.bars.length - 1];
    const kpiCard = el('article', { className: 'du-bento-card du-bento12-span-4 du-bento12-row-2' }, [
      el('div', { className: 'du-bento-row-between' }, [
        el('h2', { className: 'du-bento-title', textContent: slide.title }),
        el('span', { className: 'du-bento-pill du-bento-pill-soft', textContent: slide.delta }),
      ]),
      el('p', { className: 'du-bento-giant-value', textContent: slide.value }),
      el('p', { className: 'du-bento-subtle', textContent: activeBar ? activeBar.detail : slide.caption }),
      barsWrap,
      dotsWrap,
    ]);

    // 2. ActionableBacklogCard (span 4)
    const openCount = state.backlog.filter((b) => !b.done).length;
    const backlogList = el('div', { className: 'bo-stack-sm' });
    state.backlog.forEach((item) => {
      const actionBtn = el('button', {
        type: 'button',
        className: `bo-btn bo-btn-sm ${item.done ? 'bo-btn-soft' : 'bo-btn-primary'}`,
        textContent: item.done ? 'Reabrir' : 'Resolver',
      });
      actionBtn.addEventListener('click', () => {
        item.done = !item.done;
        showToast(item.done ? `Item ${item.id} marcado como resolvido.` : `Item ${item.id} reaberto.`);
        renderActiveView();
      });
      backlogList.append(
        el('div', { className: 'bo-backlog-item' }, [
          el('div', { className: 'bo-grow' }, [
            el('div', { className: 'bo-person-name', textContent: item.title }),
            el('p', { className: 'du-bento-subtle', textContent: `${item.owner} · Prioridade ${item.urgency}` }),
          ]),
          actionBtn,
        ]),
      );
    });

    const backlogCard = el('article', { className: 'du-bento-card du-bento12-span-4' }, [
      el('div', { className: 'du-bento-row-between' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Por resolver' }),
        el('span', { className: 'du-bento-pill du-bento-pill-attention', textContent: `${openCount} pendentes` }),
      ]),
      backlogList,
    ]);

    // 3. LiveSpotlightCard (span 4, primary)
    const sp = seed.spotlight || {};
    const openSessionBtn = el('button', {
      type: 'button',
      className: 'bo-btn bo-btn-sm',
      textContent: 'Abrir presenças',
    });
    openSessionBtn.addEventListener('click', () => switchView('catalog'));

    const spotlightCard = el('article', { className: 'du-bento-card du-bento-card-primary du-bento12-span-4' }, [
      el('div', { className: 'du-bento-row-between' }, [
        el('h2', { className: 'du-bento-title', textContent: 'A decorrer' }),
        el('span', { className: 'du-bento-pill du-bento-pill-attention', textContent: sp.timeWindow || '09:30' }),
      ]),
      el('p', { className: 'du-bento-section-title', textContent: sp.title || '' }),
      el('div', { className: 'bo-spotlight-grid' }, [
        el('div', { className: 'du-bento-spotlight-tile' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Sala' }),
          el('strong', { textContent: sp.room || '' }),
        ]),
        el('div', { className: 'du-bento-spotlight-tile' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Acesso' }),
          el('strong', { textContent: sp.accessPin || '' }),
        ]),
        el('div', { className: 'du-bento-spotlight-tile' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Participantes' }),
          el('strong', { textContent: `${sp.present || 0} / ${sp.capacity || 0}` }),
        ]),
        el('div', { className: 'du-bento-spotlight-tile' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Progresso' }),
          el('progress', { className: 'bo-progress bo-progress-on-primary', value: sp.progress || 0, max: 100, 'aria-label': 'Progresso da sessão ativa' }),
        ]),
      ]),
      el('div', { className: 'du-bento-row-between' }, [
        el('span', { className: 'du-bento-subtle', textContent: `Código ${sp.code || ''}` }),
        openSessionBtn,
      ]),
    ]);

    // 4. DayScheduleStrip (span 8)
    const schedGrid = el('div', { className: 'bo-schedule-grid' });
    (seed.schedule || []).forEach((slot) => {
      const btn = el(
        'button',
        {
          type: 'button',
          className: 'bo-schedule-slot',
          'aria-pressed': String(state.activeScheduleId === slot.id),
        },
        [
          el('strong', { textContent: slot.time }),
          el('span', { className: 'bo-person-name', textContent: slot.title }),
          el('span', { className: 'du-bento-subtle', textContent: `${slot.room} · ${slot.status}` }),
        ],
      );
      btn.addEventListener('click', () => {
        state.activeScheduleId = slot.id;
        showToast(`Sessão selecionada: ${slot.time} — ${slot.title}`);
        renderActiveView();
      });
      schedGrid.append(btn);
    });

    const scheduleCard = el('article', { className: 'du-bento-card du-bento12-span-8' }, [
      el('div', { className: 'du-bento-row-between' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Agenda do dia' }),
        el('span', { className: 'du-bento-subtle', textContent: '4 sessões planeadas' }),
      ]),
      schedGrid,
    ]);

    summaryEl.replaceChildren(
      el('div', { className: 'du-bento-12' }, [kpiCard, backlogCard, spotlightCard, scheduleCard]),
    );

    // Content Region: 4 CTA Tiles (5 + 3 + 2 + 2) + OperationalGridTable (span 12)
    const ctaDefs = [
      { span: 'du-bento12-span-5', variant: 'du-bento-card-ink', tag: 'Ação rápida', title: 'Criar novo registo guiado', sub: 'Assistente 8+4 com resumo fixo e diagnóstico', target: 'forms' },
      { span: 'du-bento12-span-3', variant: 'du-bento-card-soft', tag: 'Triagem', title: 'Fila prioritária', sub: 'Validar pedidos pendentes', target: 'queue' },
      { span: 'du-bento12-span-2', variant: 'du-bento-card-attention', tag: 'Ficha 360', title: 'Pessoas', sub: 'Duplicados e ciclo', target: 'people' },
      { span: 'du-bento12-span-2', variant: '', tag: 'Folha', title: 'Dados', sub: 'Grelha editável', target: 'data' },
    ];
    const ctaNodes = ctaDefs.map((c) => {
      const btn = el(
        'button',
        { type: 'button', className: `du-bento-card bo-cta-tile ${c.span} ${c.variant}`.trim() },
        [
          el('span', { className: 'du-bento-subtle', textContent: c.tag }),
          el('span', { className: 'bo-cta-title', textContent: c.title }),
          el('span', { className: 'du-bento-subtle', textContent: c.sub }),
        ],
      );
      btn.addEventListener('click', () => switchView(c.target));
      return btn;
    });

    // OperationalGridTable
    const tbody = el('tbody');
    state.operationalRows.forEach((row) => {
      const menuOpen = state.openRowMenuId === row.id;
      const menuBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-sm',
        'aria-expanded': String(menuOpen),
        'aria-label': `Ações para ${row.person}`,
        textContent: 'Ações',
      });
      menuBtn.addEventListener('click', () => {
        state.openRowMenuId = menuOpen ? null : row.id;
        renderActiveView();
      });

      const menuWrap = el('div', { className: 'bo-row-menu-wrap' }, [menuBtn]);
      if (menuOpen) {
        const inspectItem = el('button', { type: 'button', className: 'bo-row-menu-item', textContent: 'Abrir Ficha 360' });
        inspectItem.addEventListener('click', () => {
          state.selectedPersonId = row.code;
          state.peopleMode = 'profile';
          state.openRowMenuId = null;
          switchView('people');
        });
        const completeItem = el('button', { type: 'button', className: 'bo-row-menu-item', textContent: 'Marcar concluído' });
        completeItem.addEventListener('click', () => {
          row.status = 'Concluído';
          row.progress = 100;
          state.openRowMenuId = null;
          showToast(`${row.person} atualizado para Concluído.`);
          renderActiveView();
        });
        menuWrap.append(el('div', { className: 'bo-row-menu', role: 'menu' }, [inspectItem, completeItem]));
      }

      tbody.append(
        el('tr', null, [
          el('td', null, [
            el('div', { className: 'bo-row-center' }, [
              el('span', { className: 'bo-avatar', 'aria-hidden': 'true', textContent: row.initials }),
              el('div', null, [
                el('span', { className: 'bo-person-name', textContent: row.person }),
                el('span', { className: 'du-bento-subtle', textContent: row.code }),
              ]),
            ]),
          ]),
          el('td', { textContent: row.unit }),
          el('td', { textContent: row.program }),
          el('td', null, [statusPill(row.status)]),
          el('td', null, [
            el('div', { className: 'bo-row-center' }, [
              el('progress', { className: 'bo-progress', value: row.progress, max: 100, 'aria-label': `Progresso de ${row.person}` }),
              el('span', { className: 'du-bento-subtle', textContent: `${row.progress}%` }),
            ]),
          ]),
          el('td', null, [menuWrap]),
        ]),
      );
    });

    const tableCard = el('article', { className: 'du-bento-card du-bento12-span-12' }, [
      el('div', { className: 'du-bento-row-between' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Acompanhamento operacional' }),
        el('span', { className: 'du-bento-subtle', textContent: `${state.operationalRows.length} registos ativos` }),
      ]),
      el('div', { className: 'bo-table-wrap' }, [
        el('table', { className: 'bo-table' }, [
          el('thead', null, [
            el('tr', null, [
              el('th', { textContent: 'Pessoa' }),
              el('th', { textContent: 'Unidade' }),
              el('th', { textContent: 'Ação' }),
              el('th', { textContent: 'Estado' }),
              el('th', { textContent: 'Progresso' }),
              el('th', { textContent: 'Menu' }),
            ]),
          ]),
          tbody,
        ]),
      ]),
    ]);

    contentEl.replaceChildren(el('div', { className: 'du-bento-12' }, [...ctaNodes, tableCard]));
  }

  // =========================================================================
  // VIEW 2: CATÁLOGO & AÇÕES
  // =========================================================================
  function renderCatalog(summaryEl, contentEl) {
    setPageHeader('Programas & Assiduidade', 'Catálogo & Ações', null);

    const statuses = ['Todos', 'Em curso', 'Planeada', 'Concluída'];
    const filterRow = el('div', { className: 'bo-row-wrap', role: 'group', 'aria-label': 'Filtrar catálogo por estado' });
    statuses.forEach((st) => {
      const btn = el('button', {
        type: 'button',
        className: `bo-btn bo-btn-sm ${state.catalogFilter === st ? 'bo-btn-primary' : ''}`,
        'aria-pressed': String(state.catalogFilter === st),
        textContent: st,
      });
      btn.addEventListener('click', () => {
        state.catalogFilter = st;
        renderActiveView();
      });
      filterRow.append(btn);
    });

    const filtered = state.catalogPrograms.filter(
      (p) => state.catalogFilter === 'Todos' || p.status === state.catalogFilter,
    );

    const grid = el('div', { className: 'du-bento-courses-grid' });
    // 1st card: summary filterable card (.du-bento-course-dest)
    grid.append(
      el('article', { className: 'du-bento-card du-bento-card-soft du-bento-course-dest' }, [
        el('div', { className: 'du-bento-row-between' }, [
          el('h2', { className: 'du-bento-title', textContent: 'Carteira de Ações' }),
          el('span', { className: 'du-bento-pill du-bento-pill-strong', textContent: `${filtered.length} visíveis` }),
        ]),
        el('p', { className: 'du-bento-kpi-value', textContent: String(state.catalogPrograms.length) }),
        el('p', { className: 'du-bento-subtle', textContent: 'Selecione uma ação para gerir presenças, sumários e dossiê.' }),
        filterRow,
      ]),
    );

    filtered.forEach((prog) => {
      const isSelected = prog.id === state.selectedProgramId;
      const cardBtn = el(
        'button',
        {
          type: 'button',
          className: 'du-bento-card bo-course-card',
          'aria-pressed': String(isSelected),
        },
        [
          el('div', { className: 'du-bento-row-between' }, [
            el('span', { className: 'du-bento-subtle', textContent: prog.code }),
            statusPill(prog.status),
          ]),
          el('strong', { className: 'du-bento-section-title', textContent: prog.title }),
          el('span', { className: 'du-bento-subtle', textContent: `${prog.unit} · ${prog.enrolled} inscritos` }),
          el('progress', { className: 'bo-progress', value: prog.completion, max: 100, 'aria-label': `Progresso de ${prog.title}` }),
        ],
      );
      cardBtn.addEventListener('click', () => {
        state.selectedProgramId = prog.id;
        state.attendanceDirty = {};
        state.attendanceConfirm = null;
        renderActiveView();
      });
      grid.append(cardBtn);
    });

    summaryEl.replaceChildren(grid);

    const activeProg = state.catalogPrograms.find((p) => p.id === state.selectedProgramId) || state.catalogPrograms[0];
    if (!activeProg) return;

    const tabs = el('div', { className: 'bo-pill-tabs', role: 'tablist', 'aria-label': 'Detalhes da ação' });
    [
      ['attendance', 'Matriz de Presenças'],
      ['sessions', 'Sessões & Sumários'],
      ['dossier', 'Checklist de Dossier'],
    ].forEach(([tabId, label]) => {
      const tBtn = el('button', {
        type: 'button',
        role: 'tab',
        className: 'bo-pill-tab',
        'aria-selected': String(state.catalogTab === tabId),
        textContent: label,
      });
      tBtn.addEventListener('click', () => {
        state.catalogTab = tabId;
        renderActiveView();
      });
      tabs.append(tBtn);
    });

    const tabBody = el('div', { className: 'bo-stack-md' });

    if (state.catalogTab === 'attendance') {
      const dirtyKeys = Object.keys(state.attendanceDirty);
      const headerRow = el('div', { className: 'du-bento-attendance-row' }, [
        el('strong', { className: 'du-bento-subtle', textContent: 'Participante' }),
        ...['S1', 'S2', 'S3', 'S4', 'S5', 'S6'].map((s) => el('span', { className: 'du-bento-subtle', textContent: s })),
        el('span', { className: 'du-bento-subtle', textContent: 'Taxa' }),
      ]);

      const matrixInner = el('div', { className: 'bo-matrix-inner bo-stack-sm' }, [headerRow]);
      const cycle = { P: 'F', F: 'J', J: 'P' };

      activeProg.participants.forEach((pt) => {
        const presentCount = pt.marks.filter((m, idx) => {
          const k = `${pt.id}:${idx}`;
          const val = state.attendanceDirty[k] || m;
          return val === 'P';
        }).length;
        const rate = Math.round((presentCount / pt.marks.length) * 100);

        const cells = pt.marks.map((orig, idx) => {
          const k = `${pt.id}:${idx}`;
          const isDirty = Object.prototype.hasOwnProperty.call(state.attendanceDirty, k);
          const val = isDirty ? state.attendanceDirty[k] : orig;
          const tone = val === 'P' ? 'bo-att-present' : val === 'F' ? 'bo-att-absent' : 'bo-att-justified';
          const cellBtn = el('button', {
            type: 'button',
            className: `du-bento-attendance-cell ${tone}`,
            'data-dirty': isDirty ? 'true' : 'false',
            'aria-label': `${pt.name} sessão ${idx + 1}: ${val}`,
            textContent: val,
          });
          cellBtn.addEventListener('click', () => {
            const nextVal = cycle[val] || 'P';
            if (nextVal === orig) {
              delete state.attendanceDirty[k];
            } else {
              state.attendanceDirty[k] = nextVal;
            }
            renderActiveView();
          });
          return cellBtn;
        });

        matrixInner.append(
          el('div', { className: 'du-bento-attendance-row' }, [
            el('span', { className: 'bo-person-name', textContent: pt.name }),
            ...cells,
            el('span', { className: 'du-bento-pill du-bento-pill-neutral', textContent: `${rate}%` }),
          ]),
        );
      });

      tabBody.append(
        el('p', {
          className: 'du-bento-subtle',
          textContent: 'Clique numa célula para alternar P (Presente), F (Falta) e J (Justificada). Células alteradas ficam a preto até confirmar.',
        }),
        el('div', { className: 'bo-matrix-scroll' }, [matrixInner]),
      );

      if (dirtyKeys.length > 0) {
        const discardBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm', textContent: 'Descartar' });
        discardBtn.addEventListener('click', () => {
          state.attendanceDirty = {};
          showToast('Alterações de presenças descartadas.');
          renderActiveView();
        });
        const saveBtn = el('button', {
          type: 'button',
          className: 'bo-btn bo-btn-sm bo-btn-primary',
          textContent: `Guardar (${dirtyKeys.length})`,
        });
        saveBtn.addEventListener('click', () => {
          for (const [k, val] of Object.entries(state.attendanceDirty)) {
            const [pid, idxStr] = k.split(':');
            const pt = activeProg.participants.find((x) => x.id === pid);
            if (pt) pt.marks[Number(idxStr)] = val;
          }
          state.attendanceDirty = {};
          showToast('Matriz de presenças guardada com sucesso.');
          renderActiveView();
        });
        tabBody.append(
          el('div', { className: 'du-bento-confirm-bar', role: 'region', 'aria-label': 'Alterações por guardar' }, [
            el('span', { textContent: `${dirtyKeys.length} marcação(ões) alterada(s) por guardar.` }),
            el('div', { className: 'bo-row-wrap' }, [discardBtn, saveBtn]),
          ]),
        );
      }
    } else if (state.catalogTab === 'sessions') {
      activeProg.sessions.forEach((sess) => {
        const textarea = el('textarea', {
          className: 'bo-textarea',
          value: sess.summary,
          'aria-label': `Sumário da sessão ${sess.topic}`,
        });
        const saveSessBtn = el('button', {
          type: 'button',
          className: 'bo-btn bo-btn-sm bo-btn-primary',
          textContent: 'Guardar sumário',
        });
        saveSessBtn.addEventListener('click', () => {
          sess.summary = textarea.value;
          showToast(`Sumário de ${sess.date} atualizado.`);
        });
        tabBody.append(
          el('div', { className: 'du-bento-soft-panel' }, [
            el('div', { className: 'du-bento-row-between' }, [
              el('h3', { className: 'du-bento-section-title', textContent: sess.topic }),
              el('span', { className: 'du-bento-pill du-bento-pill-neutral', textContent: sess.date }),
            ]),
            textarea,
            el('div', { className: 'du-bento-row-between' }, [
              el('span', { className: 'du-bento-subtle', textContent: `Referência ${sess.id}` }),
              saveSessBtn,
            ]),
          ]),
        );
      });
    } else {
      activeProg.dossier.forEach((doc) => {
        const toggleBtn = el('button', {
          type: 'button',
          className: `bo-btn bo-btn-sm ${doc.state === 'Validado' ? '' : 'bo-btn-primary'}`,
          textContent: doc.state === 'Validado' ? 'Marcar por registar' : 'Registar e validar',
        });
        toggleBtn.addEventListener('click', () => {
          doc.state = doc.state === 'Validado' ? 'Por registar' : 'Validado';
          showToast(`Documento "${doc.label}" atualizado para ${doc.state}.`);
          renderActiveView();
        });
        tabBody.append(
          el('div', { className: 'bo-checklist-row' }, [
            el('div', { className: 'bo-row-center' }, [
              statusPill(doc.state),
              el('span', { className: 'bo-person-name', textContent: doc.label }),
            ]),
            toggleBtn,
          ]),
        );
      });
    }

    contentEl.replaceChildren(
      el('article', { className: 'du-bento-card' }, [
        el('div', { className: 'du-bento-row-between' }, [
          el('div', null, [
            el('p', { className: 'du-bento-subtle', textContent: `${activeProg.code} · ${activeProg.unit}` }),
            el('h2', { className: 'du-bento-title', textContent: activeProg.title }),
          ]),
          tabs,
        ]),
        tabBody,
      ]),
    );
  }

  // =========================================================================
  // VIEW 3: FILA & MESTRE-DETALHE (8+4)
  // =========================================================================
  function renderQueue(summaryEl, contentEl) {
    setPageHeader('Triagem & Despacho', 'Fila & Mestre-Detalhe', null);

    const pendingTotal = state.queueItems.filter((q) => q.status === 'Por validar').length;
    const missingTotal = state.queueItems.filter((q) => q.missing.length > 0).length;
    const readyTotal = state.queueItems.filter((q) => q.status === 'Pronto').length;

    // BentoHighlightRow (ocultável via .du-bento-highlights: 4 + 2 + 2 + 4)
    const highlights = el('div', { className: 'du-bento-12 du-bento-highlights' }, [
      el('article', { className: 'du-bento-card du-bento-card-primary du-bento12-span-4' }, [
        el('h2', { className: 'du-bento-section-title', textContent: 'Pedidos em fila' }),
        el('p', { className: 'du-bento-kpi-value', textContent: String(state.queueItems.length) }),
        el('p', { className: 'du-bento-subtle', textContent: 'Ordenados por prioridade operacional' }),
      ]),
      el('article', { className: 'du-bento-card du-bento-card-attention du-bento12-span-2' }, [
        el('h2', { className: 'du-bento-section-title', textContent: 'Por validar' }),
        el('p', { className: 'du-bento-kpi-value', textContent: String(pendingTotal) }),
      ]),
      el('article', { className: 'du-bento-card du-bento-card-soft du-bento12-span-2' }, [
        el('h2', { className: 'du-bento-section-title', textContent: 'Com falta' }),
        el('p', { className: 'du-bento-kpi-value', textContent: String(missingTotal) }),
      ]),
      el('article', { className: 'du-bento-card du-bento12-span-4' }, [
        el('h2', { className: 'du-bento-section-title', textContent: 'Prontos para despacho' }),
        el('p', { className: 'du-bento-kpi-value', textContent: String(readyTotal) }),
        el('p', { className: 'du-bento-subtle', textContent: 'Sem bloqueios documentais detetados' }),
      ]),
    ]);

    // FilterPills + SegmentedSwitch
    const pillsRow = el('div', { className: 'bo-row-wrap', role: 'group', 'aria-label': 'Filtrar por estado' });
    ['Todos', 'Por validar', 'Em análise', 'Pronto'].forEach((st) => {
      const btn = el('button', {
        type: 'button',
        className: `bo-btn bo-btn-sm ${state.queueFilter === st ? 'bo-btn-primary' : ''}`,
        'aria-pressed': String(state.queueFilter === st),
        textContent: st,
      });
      btn.addEventListener('click', () => {
        state.queueFilter = st;
        renderActiveView();
      });
      pillsRow.append(btn);
    });

    const seg = el('div', { className: 'du-bento-seg', role: 'group', 'aria-label': 'Âmbito de fila' });
    [
      ['todos', 'Todos os pedidos'],
      ['faltas', 'Apenas com dados em falta'],
    ].forEach(([segId, label]) => {
      const sBtn = el('button', {
        type: 'button',
        className: 'du-bento-seg-btn',
        'aria-pressed': String(state.queueSegment === segId),
        textContent: label,
      });
      sBtn.addEventListener('click', () => {
        state.queueSegment = segId;
        renderActiveView();
      });
      seg.append(sBtn);
    });

    summaryEl.replaceChildren(
      el('div', { className: 'bo-stack-md' }, [
        highlights,
        el('div', { className: 'du-bento-row-between' }, [pillsRow, seg]),
      ]),
    );

    const visibleItems = state.queueItems.filter((item) => {
      if (state.queueFilter !== 'Todos' && item.status !== state.queueFilter) return false;
      if (state.queueSegment === 'faltas' && item.missing.length === 0) return false;
      return true;
    });

    const selected = visibleItems.find((i) => i.id === state.selectedQueueId) || visibleItems[0] || null;
    if (selected) state.selectedQueueId = selected.id;

    // Master list (span 8)
    const tbody = el('tbody');
    visibleItems.forEach((item) => {
      const isSel = selected && item.id === selected.id;
      const selectBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-sm',
        textContent: isSel ? 'Selecionado' : 'Inspecionar',
      });
      selectBtn.addEventListener('click', () => {
        state.selectedQueueId = item.id;
        state.queueConfirmAction = null;
        renderActiveView();
      });

      const missingNode =
        item.missing.length > 0
          ? el('div', { className: 'bo-row-wrap' }, item.missing.map((m) => el('span', { className: 'tag-falta', textContent: m })))
          : el('span', { className: 'du-bento-pill du-bento-pill-extra', textContent: 'Completo' });

      tbody.append(
        el('tr', { className: isSel ? 'bo-row-selected' : '' }, [
          el('td', null, [
            el('span', { className: 'bo-person-name', textContent: item.entity }),
            el('span', { className: 'du-bento-subtle', textContent: `${item.id} · ${item.category}` }),
          ]),
          el('td', null, [prioritySignalCell(item.priority, item.score)]),
          el('td', null, [missingNode]),
          el('td', null, [statusPill(item.status)]),
          el('td', null, [selectBtn]),
        ]),
      );
    });

    const masterCard = el('article', { className: 'du-bento-card du-bento12-span-8' }, [
      el('div', { className: 'du-bento-row-between' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Lista de pedidos' }),
        el('span', { className: 'du-bento-subtle', textContent: `${visibleItems.length} resultado(s)` }),
      ]),
      el('div', { className: 'bo-table-wrap' }, [
        el('table', { className: 'bo-table' }, [
          el('thead', null, [
            el('tr', null, [
              el('th', { textContent: 'Pedido' }),
              el('th', { textContent: 'Prioridade' }),
              el('th', { textContent: 'Dados em falta' }),
              el('th', { textContent: 'Estado' }),
              el('th', { textContent: 'Ação' }),
            ]),
          ]),
          tbody,
        ]),
      ]),
    ]);

    // InspectorCard (span 4)
    const inspectorChildren = [];
    if (selected) {
      const revealBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-sm',
        'aria-pressed': String(state.queueRevealSensitive),
        textContent: state.queueRevealSensitive ? 'Ocultar' : 'Mostrar',
      });
      revealBtn.addEventListener('click', () => {
        state.queueRevealSensitive = !state.queueRevealSensitive;
        renderActiveView();
      });

      inspectorChildren.push(
        el('div', { className: 'du-bento-row-between' }, [
          el('div', null, [
            el('p', { className: 'du-bento-subtle', textContent: selected.id }),
            el('h2', { className: 'du-bento-title', textContent: selected.entity }),
          ]),
          statusPill(selected.status),
        ]),
        el('div', { className: 'bo-kv-grid' }, [
          el('div', { className: 'bo-kv-cell' }, [
            el('span', { className: 'du-bento-subtle', textContent: 'Unidade' }),
            el('p', { className: 'bo-kv-value', textContent: selected.unit }),
          ]),
          el('div', { className: 'bo-kv-cell' }, [
            el('span', { className: 'du-bento-subtle', textContent: 'Submetido em' }),
            el('p', { className: 'bo-kv-value', textContent: selected.submitted }),
          ]),
          el('div', { className: 'bo-kv-cell' }, [
            el('div', { className: 'du-bento-row-between' }, [
              el('span', { className: 'du-bento-subtle', textContent: 'NIF' }),
              revealBtn,
            ]),
            el('p', {
              className: 'bo-kv-value',
              textContent: state.queueRevealSensitive ? selected.taxId : maskValue(selected.taxId),
            }),
          ]),
          el('div', { className: 'bo-kv-cell' }, [
            el('span', { className: 'du-bento-subtle', textContent: 'Contacto' }),
            el('p', {
              className: 'bo-kv-value',
              textContent: state.queueRevealSensitive ? selected.contact : maskValue(selected.contact),
            }),
          ]),
        ]),
      );

      if (selected.missing.length > 0) {
        inspectorChildren.push(
          el('div', { className: 'bo-stack-sm' }, [
            el('h3', { className: 'du-bento-section-title', textContent: 'Elementos em falta' }),
            el('div', { className: 'bo-row-wrap' }, selected.missing.map((m) => el('span', { className: 'tag-falta', textContent: m }))),
          ]),
        );
      }

      inspectorChildren.push(
        el('div', { className: 'bo-diagnostic-box' }, [
          el('h3', { className: 'du-bento-section-title', textContent: 'Diagnóstico automático' }),
          el('p', { textContent: selected.diagnostic }),
        ]),
      );

      if (state.queueConfirmAction) {
        const cancelConfirm = el('button', { type: 'button', className: 'bo-btn bo-btn-sm', textContent: 'Voltar' });
        cancelConfirm.addEventListener('click', () => {
          state.queueConfirmAction = null;
          renderActiveView();
        });
        const applyConfirm = el('button', {
          type: 'button',
          className: 'bo-btn bo-btn-sm bo-btn-primary',
          textContent: state.queueConfirmAction === 'approve' ? 'Confirmar aprovação' : 'Confirmar devolução',
        });
        applyConfirm.addEventListener('click', () => {
          selected.status = state.queueConfirmAction === 'approve' ? 'Pronto' : 'Em análise';
          if (state.queueConfirmAction === 'approve') selected.missing = [];
          state.queueConfirmAction = null;
          showToast(`Pedido ${selected.id} atualizado para ${selected.status}.`);
          renderActiveView();
        });
        inspectorChildren.push(
          el('div', { className: 'du-bento-confirm-bar', role: 'alertdialog', 'aria-label': 'Confirmar ação sobre pedido' }, [
            el('span', {
              textContent:
                state.queueConfirmAction === 'approve'
                  ? `Aprovar ${selected.id} imediatamente?`
                  : `Devolver ${selected.id} para análise?`,
            }),
            el('div', { className: 'bo-row-wrap' }, [cancelConfirm, applyConfirm]),
          ]),
        );
      } else {
        const approveBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-primary bo-btn-sm', textContent: 'Aprovar' });
        approveBtn.addEventListener('click', () => {
          state.queueConfirmAction = 'approve';
          renderActiveView();
        });
        const returnBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm', textContent: 'Devolver' });
        returnBtn.addEventListener('click', () => {
          state.queueConfirmAction = 'return';
          renderActiveView();
        });
        const modalBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-soft bo-btn-sm', textContent: 'Nota em janela' });
        modalBtn.addEventListener('click', () => openModalForQueue(selected));

        inspectorChildren.push(el('div', { className: 'bo-row-wrap' }, [approveBtn, returnBtn, modalBtn]));
      }
    } else {
      inspectorChildren.push(el('p', { className: 'du-bento-subtle', textContent: 'Nenhum pedido corresponde aos filtros ativos.' }));
    }

    const inspectorCard = el('article', { className: 'du-bento-card du-bento12-span-4' }, inspectorChildren);
    contentEl.replaceChildren(el('div', { className: 'du-bento-12' }, [masterCard, inspectorCard]));
  }

  function openModalForQueue(item) {
    const dialog = document.getElementById('bento-modal-dialog');
    const titleEl = document.getElementById('bento-modal-title');
    const descEl = document.getElementById('bento-modal-desc');
    const noteEl = document.getElementById('bento-modal-note');
    if (!dialog || !titleEl || !descEl || !noteEl) return;
    titleEl.textContent = `Despacho — ${item.id}`;
    descEl.textContent = `${item.entity} (${item.category})`;
    noteEl.value = '';
    dialog.dataset.targetId = item.id;
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
    } else {
      dialog.setAttribute('open', '');
    }
  }

  // =========================================================================
  // VIEW 4: PESSOAS & FICHA 360
  // =========================================================================
  function renderPeople(summaryEl, contentEl) {
    const modeTabs = el('div', { className: 'bo-pill-tabs', role: 'tablist', 'aria-label': 'Modo de visualização de pessoas' });
    [
      ['list', 'Lista 8+4'],
      ['query', 'Consulta 4+8'],
      ['profile', 'Ficha 360'],
    ].forEach(([mId, label]) => {
      const btn = el('button', {
        type: 'button',
        role: 'tab',
        className: 'bo-pill-tab',
        'aria-selected': String(state.peopleMode === mId),
        textContent: label,
      });
      btn.addEventListener('click', () => {
        state.peopleMode = mId;
        renderActiveView();
      });
      modeTabs.append(btn);
    });

    setPageHeader('Diretório & Ciclo de Vida', 'Pessoas & Ficha 360', modeTabs);

    const activePerson = state.people.find((p) => p.id === state.selectedPersonId) || state.people[0];

    if (state.peopleMode === 'list') {
      // DuplicateMergeBanner in summary
      if (!state.duplicateMerged && seed.duplicatePair) {
        const dup = seed.duplicatePair;
        const mergeTrigger = el('button', {
          type: 'button',
          className: 'bo-btn bo-btn-sm bo-btn-primary',
          textContent: state.duplicateConfirm ? 'Confirmar fusão' : 'Fundir registos',
        });
        mergeTrigger.addEventListener('click', () => {
          if (!state.duplicateConfirm) {
            state.duplicateConfirm = true;
            renderActiveView();
          } else {
            state.duplicateMerged = true;
            state.duplicateConfirm = false;
            showToast(`Registos ${dup.left.id} e ${dup.right.id} fundidos com preservação do histórico.`);
            renderActiveView();
          }
        });

        summaryEl.replaceChildren(
          el('article', { className: 'du-bento-card du-bento-card-attention' }, [
            el('div', { className: 'du-bento-row-between' }, [
              el('div', null, [
                el('h2', { className: 'du-bento-title', textContent: 'Possível duplicado detetado' }),
                el('p', { className: 'du-bento-subtle', textContent: 'Mesmo endereço de email em duas fichas operacionais.' }),
              ]),
              mergeTrigger,
            ]),
            el('div', { className: 'du-bento-merge-slots' }, [
              el('div', { className: 'bo-merge-slot' }, [
                el('span', { className: 'du-bento-pill du-bento-pill-strong', textContent: 'Registo principal' }),
                el('strong', { textContent: `${dup.left.name} (${dup.left.id})` }),
                el('span', { className: 'du-bento-subtle', textContent: `${dup.left.email} · Atualizado ${dup.left.updated}` }),
              ]),
              el('div', { className: 'bo-merge-slot' }, [
                el('span', { className: 'du-bento-pill du-bento-pill-neutral', textContent: 'Registo a absorver' }),
                el('strong', { textContent: `${dup.right.name} (${dup.right.id})` }),
                el('span', { className: 'du-bento-subtle', textContent: `${dup.right.email} · Atualizado ${dup.right.updated}` }),
              ]),
            ]),
          ]),
        );
      } else {
        summaryEl.replaceChildren(
          el('article', { className: 'du-bento-card du-bento-card-soft' }, [
            el('h2', { className: 'du-bento-section-title', textContent: 'Sem duplicados pendentes' }),
            el('p', { className: 'du-bento-subtle', textContent: 'O diretório de entidades encontra-se consolidado.' }),
          ]),
        );
      }

      const tbody = el('tbody');
      state.people.forEach((p) => {
        const isSel = activePerson && p.id === activePerson.id;
        const btn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm', textContent: 'Selecionar' });
        btn.addEventListener('click', () => {
          state.selectedPersonId = p.id;
          renderActiveView();
        });
        tbody.append(
          el('tr', { className: isSel ? 'bo-row-selected' : '' }, [
            el('td', null, [
              el('div', { className: 'bo-row-center' }, [
                el('span', { className: 'bo-avatar', 'aria-hidden': 'true', textContent: p.initials }),
                el('div', null, [
                  el('span', { className: 'bo-person-name', textContent: p.name }),
                  el('span', { className: 'du-bento-subtle', textContent: p.id }),
                ]),
              ]),
            ]),
            el('td', { textContent: p.unit }),
            el('td', { textContent: p.sector }),
            el('td', null, [statusPill(p.status)]),
            el('td', null, [btn]),
          ]),
        );
      });

      const open360Btn = el('button', { type: 'button', className: 'bo-btn bo-btn-primary bo-btn-sm', textContent: 'Abrir Ficha 360' });
      open360Btn.addEventListener('click', () => {
        state.peopleMode = 'profile';
        renderActiveView();
      });

      contentEl.replaceChildren(
        el('div', { className: 'du-bento-12' }, [
          el('article', { className: 'du-bento-card du-bento12-span-8' }, [
            el('h2', { className: 'du-bento-title', textContent: 'Diretório de pessoas' }),
            el('div', { className: 'bo-table-wrap' }, [
              el('table', { className: 'bo-table' }, [
                el('thead', null, [
                  el('tr', null, [
                    el('th', { textContent: 'Entidade' }),
                    el('th', { textContent: 'Unidade' }),
                    el('th', { textContent: 'Setor' }),
                    el('th', { textContent: 'Estado' }),
                    el('th', { textContent: 'Ação' }),
                  ]),
                ]),
                tbody,
              ]),
            ]),
          ]),
          el('article', { className: 'du-bento-card du-bento12-span-4' }, [
            el('h2', { className: 'du-bento-title', textContent: activePerson.name }),
            el('p', { className: 'du-bento-subtle', textContent: `${activePerson.id} · ${activePerson.sector}` }),
            el('div', { className: 'bo-kv-grid' }, [
              el('div', { className: 'bo-kv-cell' }, [
                el('span', { className: 'du-bento-subtle', textContent: 'Unidade' }),
                el('p', { className: 'bo-kv-value', textContent: activePerson.unit }),
              ]),
              el('div', { className: 'bo-kv-cell' }, [
                el('span', { className: 'du-bento-subtle', textContent: 'Conformidade' }),
                el('p', { className: 'bo-kv-value', textContent: activePerson.compliance }),
              ]),
            ]),
            open360Btn,
          ]),
        ]),
      );
    } else if (state.peopleMode === 'query') {
      summaryEl.replaceChildren();

      const searchInput = el('input', {
        type: 'search',
        className: 'bo-input',
        value: state.queryCriteria.search,
        placeholder: 'Nome ou código...',
        'aria-label': 'Pesquisar entidade por nome ou código',
      });
      searchInput.addEventListener('input', (e) => {
        state.queryCriteria.search = e.target.value;
        renderActiveView();
      });

      const unitSelect = el('select', { className: 'bo-select', 'aria-label': 'Filtrar por unidade' });
      ['Todas', 'Unidade Norte', 'Unidade Centro', 'Unidade Sul'].forEach((u) => {
        unitSelect.append(el('option', { value: u, selected: state.queryCriteria.unit === u, textContent: u }));
      });
      unitSelect.addEventListener('change', (e) => {
        state.queryCriteria.unit = e.target.value;
        renderActiveView();
      });

      const compSelect = el('select', { className: 'bo-select', 'aria-label': 'Filtrar por conformidade' });
      ['Todas', 'Completa', 'Em falta'].forEach((c) => {
        compSelect.append(el('option', { value: c, selected: state.queryCriteria.compliance === c, textContent: c }));
      });
      compSelect.addEventListener('change', (e) => {
        state.queryCriteria.compliance = e.target.value;
        renderActiveView();
      });

      const resetBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm', textContent: 'Limpar critérios' });
      resetBtn.addEventListener('click', () => {
        state.queryCriteria = { search: '', unit: 'Todas', compliance: 'Todas' };
        renderActiveView();
      });

      const results = state.people.filter((p) => {
        const q = state.queryCriteria.search.trim().toLowerCase();
        if (q && !p.name.toLowerCase().includes(q) && !p.id.toLowerCase().includes(q)) return false;
        if (state.queryCriteria.unit !== 'Todas' && p.unit !== state.queryCriteria.unit) return false;
        if (state.queryCriteria.compliance !== 'Todas' && p.compliance !== state.queryCriteria.compliance) return false;
        return true;
      });

      const resList = el('div', { className: 'bo-stack-sm' });
      results.forEach((p) => {
        const goBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm bo-btn-soft', textContent: 'Ficha 360' });
        goBtn.addEventListener('click', () => {
          state.selectedPersonId = p.id;
          state.peopleMode = 'profile';
          renderActiveView();
        });
        resList.append(
          el('div', { className: 'bo-backlog-item' }, [
            el('div', { className: 'bo-row-center bo-grow' }, [
              el('span', { className: 'bo-avatar', 'aria-hidden': 'true', textContent: p.initials }),
              el('div', null, [
                el('span', { className: 'bo-person-name', textContent: p.name }),
                el('p', { className: 'du-bento-subtle', textContent: `${p.id} · ${p.unit} · Conformidade: ${p.compliance}` }),
              ]),
            ]),
            statusPill(p.status),
            goBtn,
          ]),
        );
      });

      contentEl.replaceChildren(
        el('div', { className: 'du-bento-12' }, [
          el('article', { className: 'du-bento-card du-bento12-span-4' }, [
            el('h2', { className: 'du-bento-title', textContent: 'Construtor de consulta' }),
            el('div', { className: 'bo-field' }, [
              el('label', { className: 'bo-label', textContent: 'Pesquisa livre' }),
              searchInput,
            ]),
            el('div', { className: 'bo-field' }, [
              el('label', { className: 'bo-label', textContent: 'Unidade operacional' }),
              unitSelect,
            ]),
            el('div', { className: 'bo-field' }, [
              el('label', { className: 'bo-label', textContent: 'Estado documental' }),
              compSelect,
            ]),
            resetBtn,
          ]),
          el('article', { className: 'du-bento-card du-bento12-span-8' }, [
            el('div', { className: 'du-bento-row-between' }, [
              el('h2', { className: 'du-bento-title', textContent: 'Resultados da consulta' }),
              el('span', { className: 'du-bento-pill du-bento-pill-soft', textContent: `${results.length} encontrado(s)` }),
            ]),
            results.length > 0
              ? resList
              : el('p', { className: 'du-bento-subtle', textContent: 'Nenhuma entidade corresponde aos filtros.' }),
          ]),
        ]),
      );
    } else {
      // Entity360Profile
      const stages = ['Registo', 'Triagem', 'Validação', 'Ativo', 'Encerrado'];
      const stageBar = el('div', { className: 'bo-lifecycle-bar', role: 'group', 'aria-label': 'Etapas do ciclo de vida' });
      stages.forEach((st, idx) => {
        const stState = idx < activePerson.stageIndex ? 'done' : idx === activePerson.stageIndex ? 'current' : 'todo';
        const sBtn = el('button', {
          type: 'button',
          className: 'bo-lifecycle-step',
          'data-state': stState,
          textContent: `${idx + 1}. ${st}`,
        });
        sBtn.addEventListener('click', () => {
          activePerson.stageIndex = idx;
          showToast(`Etapa de ${activePerson.name} atualizada para ${st}.`);
          renderActiveView();
        });
        stageBar.append(sBtn);
      });

      const revealBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-sm',
        'aria-pressed': String(state.profileRevealSensitive),
        textContent: state.profileRevealSensitive ? 'Ocultar dados sensíveis' : 'Mostrar dados sensíveis',
      });
      revealBtn.addEventListener('click', () => {
        state.profileRevealSensitive = !state.profileRevealSensitive;
        renderActiveView();
      });

      const editBtn = el('button', {
        type: 'button',
        className: `bo-btn bo-btn-sm ${state.profileEditing ? 'bo-btn-primary' : ''}`,
        textContent: state.profileEditing ? 'Guardar ficha' : 'Editar campos',
      });
      editBtn.addEventListener('click', () => {
        if (state.profileEditing) {
          showToast(`Ficha 360 de ${activePerson.name} guardada.`);
        }
        state.profileEditing = !state.profileEditing;
        renderActiveView();
      });

      summaryEl.replaceChildren(
        el('article', { className: 'du-bento-card' }, [
          el('div', { className: 'du-bento-row-between' }, [
            el('div', { className: 'bo-row-center' }, [
              el('span', { className: 'bo-avatar', 'aria-hidden': 'true', textContent: activePerson.initials }),
              el('div', null, [
                el('h2', { className: 'du-bento-title', textContent: activePerson.name }),
                el('p', { className: 'du-bento-subtle', textContent: `${activePerson.id} · ${activePerson.unit} · ${activePerson.sector}` }),
              ]),
            ]),
            el('div', { className: 'bo-row-wrap' }, [revealBtn, editBtn]),
          ]),
          stageBar,
        ]),
      );

      // 4 editable field groups
      const makeField = (label, key, sensitive) => {
        const raw = activePerson[key] || '';
        if (state.profileEditing && (!sensitive || state.profileRevealSensitive)) {
          const inp = el('input', { type: 'text', className: 'bo-input', value: raw, 'aria-label': label });
          inp.addEventListener('input', (e) => {
            activePerson[key] = e.target.value;
          });
          return el('div', { className: 'bo-field' }, [el('label', { className: 'bo-label', textContent: label }), inp]);
        }
        return el('div', { className: 'bo-kv-cell' }, [
          el('span', { className: 'du-bento-subtle', textContent: label }),
          el('p', { className: 'bo-kv-value', textContent: sensitive && !state.profileRevealSensitive ? maskValue(raw) : raw }),
        ]);
      };

      const groupsCard = el('article', { className: 'du-bento-card du-bento12-span-8' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Grupos de atributos' }),
        el('div', { className: 'du-bento-12' }, [
          el('div', { className: 'du-bento-soft-panel du-bento12-span-6' }, [
            el('h3', { className: 'du-bento-section-title', textContent: '1. Identificação' }),
            makeField('Nome completo', 'name', false),
            makeField('Identificador Fiscal', 'taxId', true),
          ]),
          el('div', { className: 'du-bento-soft-panel du-bento12-span-6' }, [
            el('h3', { className: 'du-bento-section-title', textContent: '2. Contacto' }),
            makeField('Email', 'email', false),
            makeField('Telefone', 'phone', true),
          ]),
          el('div', { className: 'du-bento-soft-panel du-bento12-span-6' }, [
            el('h3', { className: 'du-bento-section-title', textContent: '3. Enquadramento' }),
            makeField('Unidade', 'unit', false),
            makeField('Setor', 'sector', false),
          ]),
          el('div', { className: 'du-bento-soft-panel du-bento12-span-6' }, [
            el('h3', { className: 'du-bento-section-title', textContent: '4. Preferências' }),
            makeField('Canal preferencial', 'channel', false),
            makeField('Conformidade', 'compliance', false),
          ]),
        ]),
      ]);

      // AuditTimeline filterable by action
      const tlFilterRow = el('div', { className: 'bo-row-wrap', role: 'group', 'aria-label': 'Filtrar linha temporal' });
      ['Todos', 'Edição', 'Validação', 'Comunicação'].forEach((k) => {
        const b = el('button', {
          type: 'button',
          className: `bo-btn bo-btn-sm ${state.timelineFilter === k ? 'bo-btn-primary' : ''}`,
          'aria-pressed': String(state.timelineFilter === k),
          textContent: k,
        });
        b.addEventListener('click', () => {
          state.timelineFilter = k;
          renderActiveView();
        });
        tlFilterRow.append(b);
      });

      const tlItems = activePerson.timeline.filter(
        (t) => state.timelineFilter === 'Todos' || t.kind === state.timelineFilter,
      );
      const tlList = el('div', { className: 'bo-stack-sm' });
      tlItems.forEach((t) => {
        tlList.append(
          el('div', { className: 'bo-timeline-row' }, [
            el('span', { className: 'du-bento-subtle', textContent: t.date }),
            el('span', { textContent: t.text }),
            el('span', { className: 'du-bento-pill du-bento-pill-soft', textContent: t.kind }),
          ]),
        );
      });

      const timelineCard = el('article', { className: 'du-bento-card du-bento12-span-4' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Histórico de auditoria' }),
        tlFilterRow,
        tlItems.length > 0
          ? tlList
          : el('p', { className: 'du-bento-subtle', textContent: 'Sem eventos para este filtro.' }),
      ]);

      contentEl.replaceChildren(el('div', { className: 'du-bento-12' }, [groupsCard, timelineCard]));
    }
  }

  // =========================================================================
  // VIEW 5: FORMULÁRIO & COMUNICAÇÕES
  // =========================================================================
  function renderForms(summaryEl, contentEl) {
    const tabs = el('div', { className: 'bo-pill-tabs', role: 'tablist', 'aria-label': 'Modo de formulário e comunicações' });
    [
      ['guided', 'Formulário Guiado (8+4)'],
      ['templates', 'Editor de Modelos (4+8)'],
    ].forEach(([id, label]) => {
      const btn = el('button', {
        type: 'button',
        role: 'tab',
        className: 'bo-pill-tab',
        'aria-selected': String(state.formsTab === id),
        textContent: label,
      });
      btn.addEventListener('click', () => {
        state.formsTab = id;
        renderActiveView();
      });
      tabs.append(btn);
    });

    setPageHeader('Criação & Mensagens', 'Formulário & Comunicações', tabs);
    summaryEl.replaceChildren();

    if (state.formsTab === 'guided') {
      const titleInput = el('input', {
        type: 'text',
        className: 'bo-input',
        value: state.form.title,
        'aria-label': 'Designação da operação',
      });
      titleInput.addEventListener('input', (e) => {
        state.form.title = e.target.value;
        updateStickySummaryOnly();
      });

      const unitSelect = el('select', { className: 'bo-select', 'aria-label': 'Unidade responsável' });
      ['Unidade Norte', 'Unidade Centro', 'Unidade Sul'].forEach((u) => {
        unitSelect.append(el('option', { value: u, selected: state.form.unit === u, textContent: u }));
      });
      unitSelect.addEventListener('change', (e) => {
        state.form.unit = e.target.value;
        renderActiveView();
      });

      // CourseRadioCards
      const radioGrid = el('div', { className: 'bo-radio-grid', role: 'group', 'aria-label': 'Escolher programa' });
      [
        { name: 'Gestão de Fluxos Digitais', meta: '6 sessões · Presencial' },
        { name: 'Auditoria de Dados Operacionais', meta: '6 sessões · Híbrido' },
        { name: 'Automação de Relatórios', meta: '4 sessões · Remoto' },
      ].forEach((opt) => {
        const card = el(
          'button',
          {
            type: 'button',
            className: 'bo-radio-card',
            'aria-pressed': String(state.form.track === opt.name),
          },
          [
            el('strong', { textContent: opt.name }),
            el('span', { className: 'du-bento-subtle', textContent: opt.meta }),
          ],
        );
        card.addEventListener('click', () => {
          state.form.track = opt.name;
          renderActiveView();
        });
        radioGrid.append(card);
      });

      // WeekdayToggleRow
      const weekdays = el('div', { className: 'bo-weekday-row', role: 'group', 'aria-label': 'Dias da semana' });
      ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].forEach((day) => {
        const active = state.form.days.includes(day);
        const btn = el('button', {
          type: 'button',
          className: 'bo-weekday-btn',
          'aria-pressed': String(active),
          textContent: day,
        });
        btn.addEventListener('click', () => {
          if (active) state.form.days = state.form.days.filter((d) => d !== day);
          else state.form.days = [...state.form.days, day];
          renderActiveView();
        });
        weekdays.append(btn);
      });

      // PersonLookupOrCreate
      const toggleCreateBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-sm',
        textContent: state.form.createNewPerson ? 'Pesquisar existente' : 'Criar nova pessoa',
      });
      toggleCreateBtn.addEventListener('click', () => {
        state.form.createNewPerson = !state.form.createNewPerson;
        renderActiveView();
      });

      let lookupNode;
      if (state.form.createNewPerson) {
        const newInp = el('input', {
          type: 'text',
          className: 'bo-input',
          value: state.form.newPersonName,
          placeholder: 'Nome completo da nova entidade...',
          'aria-label': 'Nome da nova pessoa',
        });
        newInp.addEventListener('input', (e) => {
          state.form.newPersonName = e.target.value;
          updateStickySummaryOnly();
        });
        lookupNode = newInp;
      } else {
        const sel = el('select', { className: 'bo-select', 'aria-label': 'Selecionar responsável' });
        state.people.forEach((p) => {
          sel.append(el('option', { value: p.name, selected: state.form.selectedPerson === p.name, textContent: `${p.name} (${p.id})` }));
        });
        sel.addEventListener('change', (e) => {
          state.form.selectedPerson = e.target.value;
          renderActiveView();
        });
        lookupNode = sel;
      }

      const diagnosticMsgs = [];
      if (!state.form.title.trim()) diagnosticMsgs.push('Indique a designação da operação.');
      if (state.form.days.length === 0) diagnosticMsgs.push('Selecione pelo menos um dia da semana.');
      if (state.form.createNewPerson && !state.form.newPersonName.trim()) diagnosticMsgs.push('Preencha o nome da nova pessoa.');

      const formCol = el('article', { className: 'du-bento-card du-bento12-span-8' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Assistente de criação operacional' }),
        el('div', { className: 'du-bento-soft-panel' }, [
          el('h3', { className: 'du-bento-section-title' }, [
            el('span', { className: 'du-bento-step-badge', textContent: '1' }),
            'Enquadramento',
          ]),
          el('div', { className: 'bo-field' }, [el('label', { className: 'bo-label', textContent: 'Designação' }), titleInput]),
          el('div', { className: 'bo-field' }, [el('label', { className: 'bo-label', textContent: 'Unidade' }), unitSelect]),
        ]),
        el('div', { className: 'du-bento-soft-panel' }, [
          el('h3', { className: 'du-bento-section-title' }, [
            el('span', { className: 'du-bento-step-badge', textContent: '2' }),
            'Programa operacional',
          ]),
          radioGrid,
        ]),
        el('div', { className: 'du-bento-soft-panel' }, [
          el('h3', { className: 'du-bento-section-title' }, [
            el('span', { className: 'du-bento-step-badge', textContent: '3' }),
            'Calendário semanal',
          ]),
          weekdays,
        ]),
        el('div', { className: 'du-bento-soft-panel' }, [
          el('div', { className: 'du-bento-row-between' }, [
            el('h3', { className: 'du-bento-section-title' }, [
              el('span', { className: 'du-bento-step-badge', textContent: '4' }),
              'Pessoa responsável',
            ]),
            toggleCreateBtn,
          ]),
          lookupNode,
        ]),
        el('div', { className: 'bo-diagnostic-box', role: 'status' }, [
          el('h3', { className: 'du-bento-section-title', textContent: 'Diagnóstico em tempo real' }),
          el('p', {
            textContent:
              diagnosticMsgs.length === 0
                ? 'Todos os campos obrigatórios estão válidos e prontos para submissão.'
                : diagnosticMsgs.join(' '),
          }),
        ]),
      ]);

      const submitBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-primary',
        disabled: diagnosticMsgs.length > 0,
        textContent: 'Submeter operação',
      });
      submitBtn.addEventListener('click', () => {
        showToast(`Operação "${state.form.title}" registada em ${state.form.unit}.`);
      });

      const stickyCard = el('article', { className: 'du-bento-card du-bento12-span-4 du-bento-sticky-summary', id: 'bo-sticky-summary' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Resumo em tempo real' }),
        el('div', { className: 'bo-kv-cell' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Operação' }),
          el('p', { className: 'bo-kv-value', id: 'bo-sum-title', textContent: state.form.title || '—' }),
        ]),
        el('div', { className: 'bo-kv-cell' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Programa' }),
          el('p', { className: 'bo-kv-value', textContent: state.form.track }),
        ]),
        el('div', { className: 'bo-kv-cell' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Dias selecionados' }),
          el('p', { className: 'bo-kv-value', textContent: state.form.days.join(', ') || 'Nenhum' }),
        ]),
        el('div', { className: 'bo-kv-cell' }, [
          el('span', { className: 'du-bento-subtle', textContent: 'Responsável' }),
          el('p', {
            className: 'bo-kv-value',
            id: 'bo-sum-person',
            textContent: state.form.createNewPerson ? state.form.newPersonName || 'Nova entidade' : state.form.selectedPerson,
          }),
        ]),
        submitBtn,
      ]);

      contentEl.replaceChildren(el('div', { className: 'du-bento-12' }, [formCol, stickyCard]));
    } else {
      // TemplateRuleEditor (4+8)
      const activeTpl = state.templates.find((t) => t.id === state.selectedTemplateId) || state.templates[0];
      const listCol = el('article', { className: 'du-bento-card du-bento12-span-4' }, [
        el('h2', { className: 'du-bento-title', textContent: 'Modelos & Regras' }),
        ...state.templates.map((tpl) => {
          const btn = el(
            'button',
            {
              type: 'button',
              className: 'bo-template-list-btn',
              'aria-pressed': String(tpl.id === activeTpl.id),
            },
            [
              el('strong', { textContent: tpl.name }),
              el('span', { className: 'du-bento-subtle', textContent: `${tpl.channel} · ${tpl.trigger}` }),
            ],
          );
          btn.addEventListener('click', () => {
            state.selectedTemplateId = tpl.id;
            renderActiveView();
          });
          return btn;
        }),
      ]);

      const subjInput = el('input', {
        type: 'text',
        className: 'bo-input',
        value: activeTpl.subject,
        'aria-label': 'Assunto do modelo',
      });
      const bodyArea = el('textarea', {
        className: 'bo-textarea',
        value: activeTpl.body,
        'aria-label': 'Corpo da mensagem',
      });
      const previewEl = el('div', { className: 'du-bento-template-preview' });

      const refreshPreview = () => {
        const rendered = `${activeTpl.subject}\n\n${activeTpl.body}`
          .replace(/\{nome\}/g, 'Beatriz Almeida')
          .replace(/\{acao\}/g, 'Gestão de Fluxos Digitais (AC-204)')
          .replace(/\{data\}/g, '18 de novembro de 2026')
          .replace(/\{local\}/g, 'Sala Atlântico 03');
        previewEl.textContent = rendered;
      };
      refreshPreview();

      subjInput.addEventListener('input', (e) => {
        activeTpl.subject = e.target.value;
        refreshPreview();
      });
      bodyArea.addEventListener('input', (e) => {
        activeTpl.body = e.target.value;
        refreshPreview();
      });

      const placeholderBar = el('div', { className: 'bo-row-wrap', role: 'group', 'aria-label': 'Inserir variáveis' });
      ['{nome}', '{acao}', '{data}', '{local}'].forEach((ph) => {
        const pBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm bo-btn-soft', textContent: ph });
        pBtn.addEventListener('click', () => {
          activeTpl.body = `${activeTpl.body} ${ph}`;
          bodyArea.value = activeTpl.body;
          refreshPreview();
        });
        placeholderBar.append(pBtn);
      });

      const saveTplBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-primary bo-btn-sm', textContent: 'Guardar modelo' });
      saveTplBtn.addEventListener('click', () => showToast(`Modelo "${activeTpl.name}" guardado.`));

      const editorCol = el('article', { className: 'du-bento-card du-bento12-span-8' }, [
        el('div', { className: 'du-bento-row-between' }, [
          el('h2', { className: 'du-bento-title', textContent: activeTpl.name }),
          saveTplBtn,
        ]),
        el('div', { className: 'bo-field' }, [el('label', { className: 'bo-label', textContent: 'Assunto' }), subjInput]),
        el('div', { className: 'bo-field' }, [
          el('label', { className: 'bo-label', textContent: 'Variáveis dinâmicas' }),
          placeholderBar,
        ]),
        el('div', { className: 'bo-field' }, [el('label', { className: 'bo-label', textContent: 'Mensagem' }), bodyArea]),
        el('h3', { className: 'du-bento-section-title', textContent: 'Pré-visualização renderizada' }),
        previewEl,
      ]);

      contentEl.replaceChildren(el('div', { className: 'du-bento-12' }, [listCol, editorCol]));
    }
  }

  function updateStickySummaryOnly() {
    const t = document.getElementById('bo-sum-title');
    if (t) t.textContent = state.form.title || '—';
    const p = document.getElementById('bo-sum-person');
    if (p) {
      p.textContent = state.form.createNewPerson
        ? state.form.newPersonName || 'Nova entidade'
        : state.form.selectedPerson;
    }
  }

  // =========================================================================
  // VIEW 6: DADOS & FOLHA DE CÁLCULO
  // =========================================================================
  function renderData(summaryEl, contentEl) {
    destroySpreadsheet();

    const tabs = el('div', { className: 'bo-pill-tabs', role: 'tablist', 'aria-label': 'Áreas de dados' });
    [
      ['import', 'Importar (3 passos)'],
      ['staging', 'Rascunhos e Triagem'],
      ['tables', 'Tabelas & Folha de Cálculo'],
    ].forEach(([id, label]) => {
      const btn = el('button', {
        type: 'button',
        role: 'tab',
        className: 'bo-pill-tab',
        'aria-selected': String(state.dataTab === id),
        textContent: label,
      });
      btn.addEventListener('click', () => {
        state.dataTab = id;
        renderActiveView();
      });
      tabs.append(btn);
    });

    setPageHeader('Ingestão, Triagem & Grelha', 'Dados & Folha de Cálculo', tabs);
    summaryEl.replaceChildren();

    if (state.dataTab === 'import') {
      const stepsRow = el('div', { className: 'bo-steps-row', role: 'group', 'aria-label': 'Passos de importação' });
      [
        [1, '1. Carregar ficheiro'],
        [2, '2. Mapear colunas'],
        [3, '3. Validar e importar'],
      ].forEach(([num, label]) => {
        const sBtn = el('button', {
          type: 'button',
          className: 'bo-step-pill',
          'aria-current': state.importStep === num ? 'step' : null,
          textContent: label,
        });
        sBtn.addEventListener('click', () => {
          state.importStep = num;
          renderActiveView();
        });
        stepsRow.append(sBtn);
      });

      const loadSampleBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-primary',
        textContent: state.importLoaded ? 'Lote de exemplo carregado (3 linhas)' : 'Carregar lote CSV de exemplo',
      });
      loadSampleBtn.addEventListener('click', () => {
        state.importLoaded = true;
        state.importStep = 3;
        showToast('Lote de exemplo validado com 2 linhas prontas e 1 aviso.');
        renderActiveView();
      });

      const nextStepBtn = el('button', {
        type: 'button',
        className: 'bo-btn bo-btn-accent',
        textContent: state.importStep < 3 ? 'Avançar passo' : 'Concluir importação',
      });
      nextStepBtn.addEventListener('click', () => {
        if (state.importStep < 3) {
          state.importStep += 1;
          renderActiveView();
        } else {
          showToast('Importação concluída e enviada para triagem.');
          state.dataTab = 'staging';
          renderActiveView();
        }
      });

      contentEl.replaceChildren(
        el('article', { className: 'du-bento-card' }, [
          el('div', { className: 'du-bento-row-between' }, [
            el('h2', { className: 'du-bento-title', textContent: 'Assistente de importação em 3 passos' }),
            nextStepBtn,
          ]),
          stepsRow,
          el('div', { className: 'bo-dropzone' }, [
            el('strong', { textContent: 'Arraste um ficheiro CSV ou XLSX ou carregue um lote de demonstração' }),
            el('p', { className: 'du-bento-subtle', textContent: 'Validação local no navegador sem envio externo.' }),
            loadSampleBtn,
          ]),
          el('div', { className: 'bo-table-wrap' }, [
            el('table', { className: 'bo-table' }, [
              el('thead', null, [
                el('tr', null, [
                  el('th', { textContent: 'Linha' }),
                  el('th', { textContent: 'Entidade' }),
                  el('th', { textContent: 'Unidade' }),
                  el('th', { textContent: 'Validação' }),
                ]),
              ]),
              el('tbody', null, [
                el('tr', null, [
                  el('td', { textContent: '1' }),
                  el('td', { textContent: 'Ana R. Fonseca' }),
                  el('td', { textContent: 'Unidade Norte' }),
                  el('td', null, [statusPill('Pronto')]),
                ]),
                el('tr', null, [
                  el('td', { textContent: '2' }),
                  el('td', { textContent: 'João N. Pereira' }),
                  el('td', { textContent: 'Unidade Centro' }),
                  el('td', null, [statusPill('Por validar')]),
                ]),
                el('tr', null, [
                  el('td', { textContent: '3' }),
                  el('td', { textContent: 'Helena Costa' }),
                  el('td', { textContent: 'Unidade Sul' }),
                  el('td', null, [statusPill('Pronto')]),
                ]),
              ]),
            ]),
          ]),
        ]),
      );
    } else if (state.dataTab === 'staging') {
      // StagingTriageHub
      const tiles = el('div', { className: 'du-bento-staging-tiles' });
      state.stagingGroups.forEach((grp) => {
        const tBtn = el(
          'button',
          {
            type: 'button',
            className: 'bo-staging-tile',
            'aria-pressed': String(state.activeStagingAnchor === grp.id),
          },
          [
            el('span', { className: 'du-bento-subtle', textContent: grp.severity }),
            el('strong', { textContent: grp.anchor }),
            el('span', { className: 'du-bento-subtle', textContent: `${grp.items.length} ocorrência(s)` }),
          ],
        );
        tBtn.addEventListener('click', () => {
          state.activeStagingAnchor = grp.id;
          renderActiveView();
        });
        tiles.append(tBtn);
      });

      const groupsWrap = el('div', { className: 'bo-stack-md' });
      state.stagingGroups.forEach((grp) => {
        if (grp.items.length === 0) return;
        const fixAllBtn = el('button', {
          type: 'button',
          className: 'bo-btn bo-btn-sm bo-btn-primary',
          textContent: 'Resolver grupo',
        });
        fixAllBtn.addEventListener('click', () => {
          grp.items = [];
          showToast(`Grupo "${grp.anchor}" resolvido.`);
          renderActiveView();
        });
        const itemsNodes = grp.items.map((it) => {
          const dismissBtn = el('button', { type: 'button', className: 'bo-btn bo-btn-sm', textContent: 'Ignorar' });
          dismissBtn.addEventListener('click', () => {
            grp.items = grp.items.filter((x) => x.id !== it.id);
            showToast(`Registo ${it.id} removido da triagem.`);
            renderActiveView();
          });
          return el('div', { className: 'bo-backlog-item' }, [
            el('div', { className: 'bo-grow' }, [
              el('span', { className: 'bo-person-name', textContent: `${it.name} (${it.id})` }),
              el('p', { className: 'du-bento-subtle', textContent: it.detail }),
            ]),
            dismissBtn,
          ]);
        });

        groupsWrap.append(
          el('section', { className: 'du-bento-staging-group', 'aria-label': grp.anchor }, [
            el('div', { className: 'du-bento-row-between' }, [
              el('h3', { className: 'du-bento-section-title', textContent: grp.anchor }),
              fixAllBtn,
            ]),
            ...itemsNodes,
          ]),
        );
      });

      contentEl.replaceChildren(
        el('article', { className: 'du-bento-card' }, [
          el('h2', { className: 'du-bento-title', textContent: 'Triagem de rascunhos e anomalias' }),
          tiles,
          groupsWrap.childNodes.length > 0
            ? groupsWrap
            : el('p', { className: 'du-bento-subtle', textContent: 'Todas as anomalias de triagem foram resolvidas.' }),
        ]),
      );
    } else {
      // DomainCardsGrid (6 domains) + DuSpreadsheetGrid
      const domains = seed.domains || [];
      const activeDomain = domains.find((d) => d.id === state.activeDomainId) || domains[0];

      const domainGrid = el('div', { className: 'bo-domains-grid', role: 'group', 'aria-label': 'Domínios operacionais' });
      domains.forEach((dom) => {
        const cardBtn = el(
          'button',
          {
            type: 'button',
            className: 'bo-domain-card',
            'aria-pressed': String(activeDomain && dom.id === activeDomain.id),
          },
          [
            el('span', { className: 'du-bento-subtle', textContent: dom.subtitle }),
            el('strong', { textContent: dom.label }),
            el('span', { className: 'bo-domain-count', textContent: String(dom.count) }),
          ],
        );
        cardBtn.addEventListener('click', () => {
          state.activeDomainId = dom.id;
          renderActiveView();
        });
        domainGrid.append(cardBtn);
      });

      summaryEl.replaceChildren(domainGrid);

      const gridHost = el('div', { id: 'bento-spreadsheet-host' });
      contentEl.replaceChildren(gridHost);

      if (activeDomain && typeof window.DuSpreadsheetGrid === 'function') {
        activeSpreadsheet = new window.DuSpreadsheetGrid(gridHost, {
          gridId: `bento-domain-${activeDomain.id}`,
          title: `Tabela: ${activeDomain.label}`,
          domainLabel: activeDomain.subtitle,
          columns: activeDomain.columns,
          initialRows: activeDomain.rows,
          onCommitBatch: (changes) => {
            const n = Object.keys(changes).length;
            showToast(`${n} alteração(ões) guardada(s) em ${activeDomain.label}.`);
          },
        });
      }
    }
  }

  // =========================================================================
  // VIEW ROUTER & TOPBAR / APPEARANCE CONTROLS
  // =========================================================================
  function renderActiveView() {
    const summaryEl = document.getElementById('bento-region-summary');
    const contentEl = document.getElementById('bento-region-content');
    if (!summaryEl || !contentEl) return;

    if (state.view !== 'data') {
      destroySpreadsheet();
    }

    document.querySelectorAll('.du-bento-nav-btn[data-view]').forEach((btn) => {
      const isCurrent = btn.getAttribute('data-view') === state.view;
      if (isCurrent) btn.setAttribute('aria-current', 'page');
      else btn.removeAttribute('aria-current');
    });

    if (state.view === 'overview') renderOverview(summaryEl, contentEl);
    else if (state.view === 'catalog') renderCatalog(summaryEl, contentEl);
    else if (state.view === 'queue') renderQueue(summaryEl, contentEl);
    else if (state.view === 'people') renderPeople(summaryEl, contentEl);
    else if (state.view === 'forms') renderForms(summaryEl, contentEl);
    else if (state.view === 'data') renderData(summaryEl, contentEl);
  }

  function switchView(nextView) {
    state.view = nextView;
    state.openRowMenuId = null;
    renderActiveView();
  }

  function wireShellControls() {
    const root = document.getElementById('bento-root');
    const popover = document.getElementById('bento-appearance-popover');
    const appBtn = document.getElementById('bento-appearance-btn');
    const appClose = document.getElementById('bento-appearance-close');
    const themeBtn = document.getElementById('bento-theme-btn');
    const toastClose = document.getElementById('bento-toast-close');

    document.querySelectorAll('.du-bento-nav-btn[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.getAttribute('data-view')));
    });

    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        if (typeof window.duToggleTheme === 'function') {
          window.duToggleTheme();
        } else {
          document.documentElement.classList.toggle('dark');
        }
      });
    }

    const setPopoverOpen = (open) => {
      if (!popover || !appBtn) return;
      popover.classList.toggle('open', open);
      appBtn.setAttribute('aria-expanded', String(open));
    };

    if (appBtn) {
      appBtn.addEventListener('click', () => {
        setPopoverOpen(!popover.classList.contains('open'));
      });
    }
    if (appClose) {
      appClose.addEventListener('click', () => setPopoverOpen(false));
    }
    if (toastClose) {
      toastClose.addEventListener('click', hideToast);
    }

    const bindAttrGroup = (selector, attrName, dataAttr) => {
      document.querySelectorAll(selector).forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute(attrName);
          if (root && val) root.setAttribute(dataAttr, val);
          document.querySelectorAll(selector).forEach((other) => {
            other.setAttribute('aria-pressed', String(other === btn));
          });
        });
      });
    };

    bindAttrGroup('[data-scheme]', 'data-scheme', 'data-bento-scheme');
    bindAttrGroup('[data-colors]', 'data-colors', 'data-bento-colors');
    bindAttrGroup('[data-ambient]', 'data-ambient', 'data-bento-ambient');
    bindAttrGroup('[data-symbols]', 'data-symbols', 'data-bento-symbols');
    bindAttrGroup('[data-highlights]', 'data-highlights', 'data-bento-highlights');

    // Native modal wiring
    const dialog = document.getElementById('bento-modal-dialog');
    const mClose = document.getElementById('bento-modal-close');
    const mCancel = document.getElementById('bento-modal-cancel');
    const mConfirm = document.getElementById('bento-modal-confirm');
    const closeModal = () => {
      if (!dialog) return;
      if (typeof dialog.close === 'function' && dialog.open) dialog.close();
      else dialog.removeAttribute('open');
    };
    if (mClose) mClose.addEventListener('click', closeModal);
    if (mCancel) mCancel.addEventListener('click', closeModal);
    if (mConfirm) {
      mConfirm.addEventListener('click', () => {
        const id = dialog ? dialog.dataset.targetId : '';
        const noteEl = document.getElementById('bento-modal-note');
        const note = noteEl ? noteEl.value.trim() : '';
        closeModal();
        showToast(note ? `Despacho registado em ${id}: "${note}".` : `Despacho registado em ${id}.`);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    wireShellControls();
    renderActiveView();
  });
})();
