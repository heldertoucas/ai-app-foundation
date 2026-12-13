import { describe, it, expect, vi } from "vitest";
import {
  toColumnLetters,
  maskSensitiveValue,
  makeCellKey,
  sanitizeCsvCell,
  clampColumnWidth,
  nextMultiSortState,
  evaluateSpreadsheetFilterRule,
  processSpreadsheetRows,
  type SpreadsheetColumnDef,
  type SpreadsheetRowData,
} from "@/components/dashboard/spreadsheet-grid";
import htmlGridModule from "@/public/html/modules/data-table/spreadsheet-grid.js";

const sampleColumns: SpreadsheetColumnDef[] = [
  { id: "entity", label: "Entidade", type: "entity", pinned: true, width: 200 },
  { id: "status", label: "Estado", type: "status", width: 140 },
  { id: "score", label: "Pontuação", type: "number", width: 120 },
  { id: "secret", label: "Referência Fiscal", type: "text", sensitive: true, width: 160 },
  { id: "locked", label: "Atualização", type: "date", readOnly: true, width: 140 },
];

const sampleRows: SpreadsheetRowData[] = [
  { id: "r1", entity: "Beta", status: "Ativo", score: 80, secret: "PT501992811", locked: "2026-11-20" },
  { id: "r2", entity: "Alfa", status: "Pendente", score: "", secret: "PT508441209", locked: "2026-11-21" },
  { id: "r3", entity: "Alfa", status: "Ativo", score: 95, secret: "PT503118744", locked: "2026-11-22" },
  { id: "r4", entity: "Gama", status: "Ativo", score: "N/A", secret: "1234", locked: "2026-11-23" },
];

describe("SpreadsheetGrid (React + HTML dual-stack)", () => {
  describe("Base-26 column naming (A..Z, AA..)", () => {
    it("maps 0-based indices to Excel-style base-26 letters identically in both stacks", () => {
      const cases: [number, string][] = [
        [0, "A"],
        [1, "B"],
        [25, "Z"],
        [26, "AA"],
        [27, "AB"],
        [51, "AZ"],
        [52, "BA"],
        [701, "ZZ"],
        [702, "AAA"],
      ];
      for (const [idx, expected] of cases) {
        expect(toColumnLetters(idx)).toBe(expected);
        expect(htmlGridModule.toColumnLetters(idx)).toBe(expected);
      }
      expect(toColumnLetters(-1)).toBe("");
      expect(htmlGridModule.toColumnLetters(-1)).toBe("");
    });
  });

  describe("Formula bar & sensitive value masking", () => {
    it("masks empty, short, and standard sensitive values consistently", () => {
      expect(maskSensitiveValue("")).toBe("—");
      expect(maskSensitiveValue("   ")).toBe("—");
      expect(maskSensitiveValue("12345")).toBe("•••••");
      expect(maskSensitiveValue("PT501992811")).toBe("••••••811");

      expect(htmlGridModule.maskSensitiveValue("")).toBe("—");
      expect(htmlGridModule.maskSensitiveValue("1234")).toBe("•••••");
      expect(htmlGridModule.maskSensitiveValue("PT501992811")).toBe("••••••811");
    });

    it("excludes hidden sensitive columns from search, filter rules, and sorting", () => {
      const getVal = (row: SpreadsheetRowData, colId: string) => row[colId] ?? "";

      const searchHidden = processSpreadsheetRows({
        initialRows: sampleRows,
        columns: sampleColumns,
        visibleColumns: sampleColumns,
        search: "501992811",
        quickStatus: "all",
        rules: [],
        sortList: [],
        revealSensitive: false,
        getCellValue: getVal,
      });
      expect(searchHidden).toHaveLength(0);

      const searchRevealed = processSpreadsheetRows({
        initialRows: sampleRows,
        columns: sampleColumns,
        visibleColumns: sampleColumns,
        search: "501992811",
        quickStatus: "all",
        rules: [],
        sortList: [],
        revealSensitive: true,
        getCellValue: getVal,
      });
      expect(searchRevealed.map((r) => r.id)).toEqual(["r1"]);

      // Sensitive filter rule is ignored when revealSensitive is false
      expect(
        evaluateSpreadsheetFilterRule(
          "PT501992811",
          { id: "f1", colId: "secret", op: "equals", value: "NO_MATCH" },
          sampleColumns[3],
          false,
        ),
      ).toBe(true);
    });
  });

  describe("Multi-sort (Shift+Click) with empty/NaN always last", () => {
    it("transitions sort states cleanly for single and Shift+Click multi-sort", () => {
      let sort = nextMultiSortState([], "entity", false);
      expect(sort).toEqual([{ id: "entity", dir: "asc" }]);

      sort = nextMultiSortState(sort, "score", true);
      expect(sort).toEqual([
        { id: "entity", dir: "asc" },
        { id: "score", dir: "asc" },
      ]);

      sort = nextMultiSortState(sort, "score", true);
      expect(sort).toEqual([
        { id: "entity", dir: "asc" },
        { id: "score", dir: "desc" },
      ]);

      sort = nextMultiSortState(sort, "score", true);
      expect(sort).toEqual([{ id: "entity", dir: "asc" }]);
    });

    it("keeps empty and NaN numeric cells at the end in both asc and desc sorts", () => {
      const getVal = (row: SpreadsheetRowData, colId: string) => row[colId] ?? "";

      const asc = processSpreadsheetRows({
        initialRows: sampleRows,
        columns: sampleColumns,
        visibleColumns: sampleColumns,
        search: "",
        quickStatus: "all",
        rules: [],
        sortList: [{ id: "score", dir: "asc" }],
        revealSensitive: false,
        getCellValue: getVal,
      });
      expect(asc.map((r) => r.id).slice(0, 2)).toEqual(["r1", "r3"]);
      expect(asc.map((r) => r.id).slice(2)).toEqual(["r2", "r4"]);

      const desc = processSpreadsheetRows({
        initialRows: sampleRows,
        columns: sampleColumns,
        visibleColumns: sampleColumns,
        search: "",
        quickStatus: "all",
        rules: [],
        sortList: [{ id: "score", dir: "desc" }],
        revealSensitive: false,
        getCellValue: getVal,
      });
      expect(desc.map((r) => r.id).slice(0, 2)).toEqual(["r3", "r1"]);
      expect(desc.map((r) => r.id).slice(2)).toEqual(["r2", "r4"]);
    });
  });

  describe("Filter builder rules", () => {
    it("evaluates contains, equals, not_contains, gt, lt, and empty operators", () => {
      const entityCol = sampleColumns[0];
      const scoreCol = sampleColumns[2];

      expect(
        evaluateSpreadsheetFilterRule("Unidade Norte", { id: "1", colId: "entity", op: "contains", value: "norte" }, entityCol, false),
      ).toBe(true);
      expect(
        evaluateSpreadsheetFilterRule("Unidade Norte", { id: "2", colId: "entity", op: "not_contains", value: "sul" }, entityCol, false),
      ).toBe(true);
      expect(
        evaluateSpreadsheetFilterRule("Alfa", { id: "3", colId: "entity", op: "equals", value: "alfa" }, entityCol, false),
      ).toBe(true);
      expect(
        evaluateSpreadsheetFilterRule("95", { id: "4", colId: "score", op: "gt", value: "90" }, scoreCol, false),
      ).toBe(true);
      expect(
        evaluateSpreadsheetFilterRule("80", { id: "5", colId: "score", op: "lt", value: "90" }, scoreCol, false),
      ).toBe(true);
      expect(
        evaluateSpreadsheetFilterRule("   ", { id: "6", colId: "score", op: "empty", value: "" }, scoreCol, false),
      ).toBe(true);
    });
  });

  describe("HTML DuSpreadsheetGrid batch save/discard, CSV sanitization & safety guards", () => {
    it("guards empty config, clamps widths, and produces collision-free cell keys", () => {
      const grid = new htmlGridModule.DuSpreadsheetGrid(null);
      expect(grid.columns).toEqual([]);
      expect(grid.initialRows).toEqual([]);
      expect(clampColumnWidth(20)).toBe(84);
      expect(clampColumnWidth(999)).toBe(440);
      expect(htmlGridModule.clampWidth(20)).toBe(84);
      expect(htmlGridModule.clampWidth(999)).toBe(440);
      expect(makeCellKey("a:b", "c")).not.toBe(makeCellKey("a", "b:c"));
      expect(htmlGridModule.sanitizeGridId("bad id; color:red")).toBe("du-sheet-safe");
      grid.destroy();
    });

    it("supports inline draft edits, blocks readOnly/hidden sensitive edits, and commits or discards batches", () => {
      const onCommitBatch = vi.fn();
      const grid = new htmlGridModule.DuSpreadsheetGrid(null, {
        title: "Teste Lote",
        columns: sampleColumns,
        initialRows: sampleRows,
        onCommitBatch,
      });

      // Blocked on readOnly and hidden sensitive columns
      expect(grid.setCellDraft(sampleRows[0], sampleColumns[4], "2026-12-01")).toBe(false);
      expect(grid.setCellDraft(sampleRows[0], sampleColumns[3], "PT999999999")).toBe(false);

      // Allowed on editable column
      expect(grid.setCellDraft(sampleRows[0], sampleColumns[0], "Beta Atualizada")).toBe(true);
      expect(Object.keys(grid.state.pendingEdits)).toHaveLength(1);
      expect(grid.getCellValue(sampleRows[0], "entity")).toBe("Beta Atualizada");

      // Reverting to baseline clears dirty state
      expect(grid.setCellDraft(sampleRows[0], sampleColumns[0], "Beta")).toBe(true);
      expect(Object.keys(grid.state.pendingEdits)).toHaveLength(0);

      // Edit and discard
      grid.setCellDraft(sampleRows[0], sampleColumns[0], "Temporário");
      grid.discardPendingBatch();
      expect(Object.keys(grid.state.pendingEdits)).toHaveLength(0);
      expect(grid.getCellValue(sampleRows[0], "entity")).toBe("Beta");

      // Edit and commit
      grid.setCellDraft(sampleRows[0], sampleColumns[0], "Beta Confirmada");
      const committed = grid.commitPendingBatch() as Record<string, string>;
      expect(onCommitBatch).toHaveBeenCalledTimes(1);
      expect(committed[makeCellKey("r1", "entity")]).toBe("Beta Confirmada");
      expect(grid.getCellValue(sampleRows[0], "entity")).toBe("Beta Confirmada");
      expect(Object.keys(grid.state.pendingEdits)).toHaveLength(0);

      grid.destroy();
    });

    it("neutralizes CSV formula injection and masks sensitive columns when hidden", () => {
      expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
      expect(sanitizeCsvCell("+1+2")).toBe("'+1+2");
      expect(sanitizeCsvCell("-10")).toBe("'-10");
      expect(sanitizeCsvCell("@SUM(A1)")).toBe("'@SUM(A1)");
      expect(htmlGridModule.sanitizeCsvCell('a, "b"')).toBe('"a, ""b"""');

      const grid = new htmlGridModule.DuSpreadsheetGrid(null, {
        columns: sampleColumns,
        initialRows: [
          { id: "x1", entity: "=HYPERLINK(\"http://bad\")", status: "Ativo", score: 10, secret: "PT501992811", locked: "2026-11-20" },
        ],
      });
      const csv = grid.toCsv();
      expect(csv).toContain("'=HYPERLINK");
      expect(csv).toContain("••••••811");
      expect(csv).not.toContain("PT501992811");
      grid.destroy();
    });
  });
});
