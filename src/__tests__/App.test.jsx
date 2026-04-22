import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import {
  detectNumericColumns,
  detectLabelColumn,
  summarize,
  topRows,
  getAIInsight,
  StatCards,
  DataTable,
  SheetPanel,
} from "../App";

// ─── Mock recharts to avoid SVG rendering issues in jsdom ────────────────────
vi.mock("recharts", () => ({
  ResponsiveContainer: ({ children }) => <div data-testid="responsive-container">{children}</div>,
  BarChart:    ({ children }) => <div data-testid="bar-chart">{children}</div>,
  LineChart:   ({ children }) => <div data-testid="line-chart">{children}</div>,
  AreaChart:   ({ children }) => <div data-testid="area-chart">{children}</div>,
  PieChart:    ({ children }) => <div data-testid="pie-chart">{children}</div>,
  Bar:         ({ children }) => <div>{children}</div>,
  Line:        () => null,
  Area:        () => null,
  Pie:         ({ children }) => <div>{children}</div>,
  Cell:        () => null,
  XAxis:       () => null,
  YAxis:       () => null,
  CartesianGrid: () => null,
  Tooltip:     () => null,
  Legend:      () => null,
}));

// ─── Test data fixtures ───────────────────────────────────────────────────────
const SAMPLE_ROWS = [
  { Product: "Apple",  Sales: 120, Revenue: 240, Qty: 10 },
  { Product: "Banana", Sales: 80,  Revenue: 160, Qty: 8  },
  { Product: "Cherry", Sales: 200, Revenue: 400, Qty: 20 },
  { Product: "Date",   Sales: 50,  Revenue: 100, Qty: 5  },
];

const TEXT_ONLY_ROWS = [
  { Name: "Alice", City: "Dallas",   Role: "Engineer" },
  { Name: "Bob",   City: "Austin",   Role: "Designer" },
  { Name: "Carol", City: "Houston",  Role: "Manager"  },
];

const MIXED_ROWS = [
  { id: "1", Label: "Foo", Value: 42 },
  { id: "2", Label: "Bar", Value: 99 },
];

// ─── detectNumericColumns ─────────────────────────────────────────────────────
describe("detectNumericColumns", () => {
  it("returns numeric column names", () => {
    const result = detectNumericColumns(SAMPLE_ROWS);
    expect(result).toContain("Sales");
    expect(result).toContain("Revenue");
    expect(result).toContain("Qty");
  });

  it("excludes string columns", () => {
    const result = detectNumericColumns(SAMPLE_ROWS);
    expect(result).not.toContain("Product");
  });

  it("returns empty array for empty rows", () => {
    expect(detectNumericColumns([])).toEqual([]);
  });

  it("returns empty array when all columns are text", () => {
    const result = detectNumericColumns(TEXT_ONLY_ROWS);
    expect(result).toHaveLength(0);
  });

  it("handles rows with undefined values by excluding that column", () => {
    const rows = [
      { A: 1, B: undefined },
      { A: 2, B: 3 },
    ];
    const result = detectNumericColumns(rows);
    expect(result).not.toContain("B");
  });

  it("handles rows with empty string values by excluding that column", () => {
    const rows = [{ A: 1 }, { A: "" }, { A: 3 }];
    const result = detectNumericColumns(rows);
    expect(result).not.toContain("A");
  });
});

// ─── detectLabelColumn ───────────────────────────────────────────────────────
describe("detectLabelColumn", () => {
  it("returns the first string column", () => {
    expect(detectLabelColumn(SAMPLE_ROWS)).toBe("Product");
  });

  it("returns null for empty rows", () => {
    expect(detectLabelColumn([])).toBeNull();
  });

  it("returns first key when no string column exists", () => {
    const rows = [{ A: 1, B: 2 }];
    expect(detectLabelColumn(rows)).toBe("A");
  });

  it("skips numeric-looking string keys", () => {
    const rows = [{ "123": "x", Name: "Alice", Score: 10 }];
    expect(detectLabelColumn(rows)).toBe("Name");
  });
});

// ─── summarize ───────────────────────────────────────────────────────────────
describe("summarize", () => {
  it("computes sum, avg, min, max, count for each numeric column", () => {
    const stats = summarize(SAMPLE_ROWS, ["Sales"]);
    expect(stats.Sales).toBeDefined();
    expect(stats.Sales.count).toBe(4);
    expect(stats.Sales.sum).toBe("450");     // 120+80+200+50
    expect(stats.Sales.avg).toBe("112.5");
    expect(stats.Sales.min).toBe("50");
    expect(stats.Sales.max).toBe("200");
  });

  it("returns empty object for empty numCols", () => {
    expect(summarize(SAMPLE_ROWS, {})).toEqual({});
  });

  it("skips columns with no valid numeric values", () => {
    const rows = [{ A: "x" }, { A: "y" }];
    const stats = summarize(rows, ["A"]);
    expect(stats.A).toBeUndefined();
  });

  it("handles multiple columns", () => {
    const stats = summarize(SAMPLE_ROWS, ["Sales", "Revenue"]);
    expect(stats.Sales).toBeDefined();
    expect(stats.Revenue).toBeDefined();
    expect(stats.Revenue.count).toBe(4);
  });
});

// ─── topRows ─────────────────────────────────────────────────────────────────
describe("topRows", () => {
  it("returns rows sorted descending by numCol", () => {
    const result = topRows(SAMPLE_ROWS, "Product", "Sales", 4);
    expect(result[0].name).toBe("Cherry");
    expect(result[1].name).toBe("Apple");
  });

  it("limits results to n", () => {
    const result = topRows(SAMPLE_ROWS, "Product", "Sales", 2);
    expect(result).toHaveLength(2);
  });

  it("truncates name to 18 chars", () => {
    const rows = [{ Label: "A very long product name here", Val: 100 }];
    const result = topRows(rows, "Label", "Val", 1);
    expect(result[0].name.length).toBeLessThanOrEqual(18);
  });

  it("maps value correctly", () => {
    const result = topRows(SAMPLE_ROWS, "Product", "Sales", 4);
    expect(result[0].value).toBe(200); // Cherry
  });
});

// ─── getAIInsight ─────────────────────────────────────────────────────────────
describe("getAIInsight", () => {
  it("returns insight string for each numeric column (up to 2)", () => {
    const stats    = summarize(SAMPLE_ROWS, ["Sales", "Revenue", "Qty"]);
    const insights = getAIInsight("Sheet1", SAMPLE_ROWS, ["Sales", "Revenue", "Qty"], stats);
    const joined   = insights.join(" ");
    expect(joined).toContain("Sales");
    expect(joined).toContain("Revenue");
    expect(joined).not.toContain("Qty"); // only first 2 columns
  });

  it("adds large dataset notice when rows > 100", () => {
    const bigRows   = Array.from({ length: 150 }, (_, i) => ({ Name: `Row${i}`, Val: i }));
    const stats     = summarize(bigRows, ["Val"]);
    const insights  = getAIInsight("Sheet1", bigRows, ["Val"], stats);
    expect(insights.some(i => i.includes("150 rows"))).toBe(true);
  });

  it("adds multi-column notice when numCols > 4", () => {
    const rows    = [{ A:1, B:2, C:3, D:4, E:5 }];
    const numCols = ["A","B","C","D","E"];
    const stats   = summarize(rows, numCols);
    const insights = getAIInsight("Sheet1", rows, numCols, stats);
    expect(insights.some(i => i.includes("5 numeric columns"))).toBe(true);
  });

  it("returns fallback message for text-only data", () => {
    const insights = getAIInsight("Sheet1", TEXT_ONLY_ROWS, [], {});
    expect(insights[0]).toContain("text data");
  });
});

// ─── StatCards component ──────────────────────────────────────────────────────
describe("StatCards", () => {
  const stats = summarize(SAMPLE_ROWS, ["Sales"]);

  it("renders stat values", () => {
    render(<StatCards stats={stats} />);
    expect(screen.getByText("450")).toBeInTheDocument();  // sum
    expect(screen.getByText("112.5")).toBeInTheDocument(); // avg
  });

  it("renders nothing for empty stats", () => {
    const { container } = render(<StatCards stats={{}} />);
    expect(container.firstChild).toBeNull();
  });

  it("caps display at 4 stat columns", () => {
    const bigStats = summarize(
      [{ A:1, B:2, C:3, D:4, E:5 }],
      ["A","B","C","D","E"]
    );
    render(<StatCards stats={bigStats} />);
    // Only first 4 columns rendered (2 cards each = 8 cards)
    const cards = document.querySelectorAll("[style*='padding: 16px 20px']");
    expect(cards.length).toBeLessThanOrEqual(8);
  });
});

// ─── DataTable component ──────────────────────────────────────────────────────
describe("DataTable", () => {
  const columns = ["Product", "Sales", "Revenue"];

  it("renders column headers", () => {
    render(<DataTable rows={SAMPLE_ROWS} columns={columns} />);
    expect(screen.getByText("Product")).toBeInTheDocument();
    expect(screen.getByText("Sales")).toBeInTheDocument();
    expect(screen.getByText("Revenue")).toBeInTheDocument();
  });

  it("renders first page of rows (max 8)", () => {
    render(<DataTable rows={SAMPLE_ROWS} columns={columns} />);
    expect(screen.getByText("Apple")).toBeInTheDocument();
    expect(screen.getByText("Cherry")).toBeInTheDocument();
  });

  it("shows pagination when rows exceed 8", () => {
    const manyRows = Array.from({ length: 20 }, (_, i) => ({
      Product: `Item${i}`, Sales: i * 10, Revenue: i * 20,
    }));
    render(<DataTable rows={manyRows} columns={columns} />);
    expect(screen.getByText("2")).toBeInTheDocument(); // page 2 button
  });

  it("does not show pagination for 8 or fewer rows", () => {
    render(<DataTable rows={SAMPLE_ROWS} columns={columns} />);
    expect(screen.queryByText("2")).not.toBeInTheDocument();
  });

  it("paginates to next page on button click", async () => {
    const user = userEvent.setup();
    const manyRows = Array.from({ length: 16 }, (_, i) => ({
      Product: `Item${i}`, Sales: i, Revenue: i * 2,
    }));
    render(<DataTable rows={manyRows} columns={columns} />);
    // Page 1: Items 0-7 visible
    expect(screen.getByText("Item0")).toBeInTheDocument();
    // Click page 2
    await user.click(screen.getByText("2"));
    expect(screen.getByText("Item8")).toBeInTheDocument();
    expect(screen.queryByText("Item0")).not.toBeInTheDocument();
  });

  it("renders — for undefined cell values", () => {
    const rows = [{ Product: "X", Sales: undefined }];
    render(<DataTable rows={rows} columns={columns} />);
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });
});

// ─── SheetPanel component ─────────────────────────────────────────────────────
describe("SheetPanel", () => {
  it("renders AI insights section", () => {
    render(<SheetPanel sheetName="Sheet1" rows={SAMPLE_ROWS} columns={["Product","Sales","Revenue","Qty"]} />);
    expect(screen.getByText(/AI Insights/i)).toBeInTheDocument();
  });

  it("shows row/column count tags", () => {
    render(<SheetPanel sheetName="Sheet1" rows={SAMPLE_ROWS} columns={["Product","Sales","Revenue","Qty"]} />);
    expect(screen.getByText("4 rows")).toBeInTheDocument();
    expect(screen.getByText("4 columns")).toBeInTheDocument();
  });

  it("renders data table", () => {
    render(<SheetPanel sheetName="Sheet1" rows={SAMPLE_ROWS} columns={["Product","Sales","Revenue","Qty"]} />);
    expect(screen.getByText(/Data Table/i)).toBeInTheDocument();
  });

  it("shows 'no numeric columns' message for text-only data", () => {
    render(<SheetPanel sheetName="TextSheet" rows={TEXT_ONLY_ROWS} columns={["Name","City","Role"]} />);
    expect(screen.getByText(/No numeric columns detected/i)).toBeInTheDocument();
  });

  it("renders visualizations card when numeric + label columns exist", () => {
    render(<SheetPanel sheetName="Sheet1" rows={SAMPLE_ROWS} columns={["Product","Sales"]} />);
    expect(screen.getByText(/Visualizations/i)).toBeInTheDocument();
  });

  it("renders sheet name in Data Table heading", () => {
    render(<SheetPanel sheetName="MySales" rows={SAMPLE_ROWS} columns={["Product","Sales"]} />);
    expect(screen.getByText(/MySales/)).toBeInTheDocument();
  });
});
