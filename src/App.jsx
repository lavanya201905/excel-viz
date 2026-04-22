import { useState, useCallback, useRef } from "react";
import * as XLSX from "xlsx";
import {
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area,
} from "recharts";

// ─── Palette ────────────────────────────────────────────────────────────────
const COLORS = ["#6EE7B7","#3B82F6","#F59E0B","#EF4444","#8B5CF6","#EC4899","#14B8A6","#F97316"];
const BG     = "#0A0F1E";
const CARD   = "#111827";
const BORDER = "#1F2937";
const TEXT   = "#E2E8F0";
const MUTED  = "#64748B";
const ACCENT = "#6EE7B7";

// ─── Helpers ─────────────────────────────────────────────────────────────────
export function detectNumericColumns(rows) {
  if (!rows.length) return [];
  const keys = Object.keys(rows[0]);
  return keys.filter(k =>
    rows.slice(0, 20).every(r => r[k] !== undefined && !isNaN(Number(r[k])) && r[k] !== "")
  );
}

export function detectLabelColumn(rows) {
  if (!rows.length) return null;
  const keys = Object.keys(rows[0]);
  return keys.find(k => typeof rows[0][k] === "string" && isNaN(Number(rows[0][k]))) || keys[0];
}

export function summarize(rows, numCols) {
  const stats = {};
  for (const col of numCols) {
    const vals = rows.map(r => Number(r[col])).filter(v => !isNaN(v));
    if (!vals.length) continue;
    const sum = vals.reduce((a, b) => a + b, 0);
    stats[col] = {
      sum:   sum.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      avg:   (sum / vals.length).toLocaleString(undefined, { maximumFractionDigits: 2 }),
      min:   Math.min(...vals).toLocaleString(undefined, { maximumFractionDigits: 2 }),
      max:   Math.max(...vals).toLocaleString(undefined, { maximumFractionDigits: 2 }),
      count: vals.length,
    };
  }
  return stats;
}

export function topRows(rows, labelCol, numCol, n = 6) {
  return [...rows]
    .sort((a, b) => Number(b[numCol]) - Number(a[numCol]))
    .slice(0, n)
    .map(r => ({ name: String(r[labelCol]).slice(0, 18), value: Number(r[numCol]) }));
}

export function getAIInsight(sheetName, rows, numCols, stats) {
  const insights = [];
  for (const col of numCols.slice(0, 2)) {
    const s = stats[col];
    if (!s) continue;
    insights.push(`**${col}**: Total is ${s.sum}, averaging ${s.avg} across ${s.count} rows. Range: ${s.min} – ${s.max}.`);
  }
  if (rows.length > 100) insights.push(`Large dataset detected (${rows.length} rows) — charts show top 8 entries.`);
  if (numCols.length > 4) insights.push(`${numCols.length} numeric columns found — multiple chart comparisons available below.`);
  if (!insights.length) insights.push("Sheet contains primarily text data. Table view recommended.");
  return insights;
}

// ─── Components ──────────────────────────────────────────────────────────────
const Tag = ({ children, color = ACCENT }) => (
  <span style={{
    background: color + "22", color, border: `1px solid ${color}44`,
    borderRadius: 6, padding: "2px 10px", fontSize: 11, fontWeight: 600, letterSpacing: 0.5,
  }}>
    {children}
  </span>
);

const Card = ({ children, style = {} }) => (
  <div style={{
    background: CARD, border: `1px solid ${BORDER}`, borderRadius: 16,
    padding: 24, marginBottom: 20, ...style,
  }}>
    {children}
  </div>
);

const SectionTitle = ({ children }) => (
  <h3 style={{
    color: TEXT, fontFamily: "'DM Mono', monospace", fontSize: 13,
    letterSpacing: 1, textTransform: "uppercase", marginBottom: 16, marginTop: 0,
  }}>
    {children}
  </h3>
);

export function StatCards({ stats }) {
  const entries = Object.entries(stats).slice(0, 4);
  if (!entries.length) return null;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12, marginBottom: 20 }}>
      {entries.flatMap(([col, s]) =>
        [["Total", s.sum], ["Avg", s.avg], ["Min", s.min], ["Max", s.max]].slice(0, 2).map(([label, val]) => (
          <Card key={col + label} style={{ padding: "16px 20px" }}>
            <div style={{ color: MUTED, fontSize: 11, letterSpacing: 1, marginBottom: 4 }}>{col} · {label}</div>
            <div style={{ color: ACCENT, fontFamily: "'DM Mono', monospace", fontSize: 22, fontWeight: 700 }}>{val}</div>
          </Card>
        ))
      )}
    </div>
  );
}

export function DataTable({ rows, columns }) {
  const [page, setPage] = useState(0);
  const PER   = 8;
  const total = Math.ceil(rows.length / PER);
  const slice = rows.slice(page * PER, (page + 1) * PER);

  return (
    <div>
      <div style={{ overflowX: "auto", borderRadius: 12, border: `1px solid ${BORDER}` }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "#0D1424" }}>
              {columns.map(c => (
                <th key={c} style={{ padding: "10px 14px", textAlign: "left", color: ACCENT, fontWeight: 600, letterSpacing: 0.5, borderBottom: `1px solid ${BORDER}` }}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {slice.map((row, i) => (
              <tr key={i}
                style={{ background: i % 2 === 0 ? CARD : "#0E1628", transition: "background .15s" }}
                onMouseEnter={e => e.currentTarget.style.background = "#1A2540"}
                onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? CARD : "#0E1628"}
              >
                {columns.map(c => (
                  <td key={c} style={{ padding: "9px 14px", color: TEXT, borderBottom: `1px solid ${BORDER}` }}>
                    {row[c] !== undefined ? String(row[c]) : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {total > 1 && (
        <div style={{ display: "flex", gap: 8, justifyContent: "center", marginTop: 14 }}>
          {Array.from({ length: Math.min(total, 7) }).map((_, i) => (
            <button key={i} onClick={() => setPage(i)}
              style={{
                width: 30, height: 30, borderRadius: 8,
                border: `1px solid ${i === page ? ACCENT : BORDER}`,
                background: i === page ? ACCENT + "22" : "transparent",
                color: i === page ? ACCENT : MUTED, cursor: "pointer", fontSize: 13,
              }}>
              {i + 1}
            </button>
          ))}
          {total > 7 && <span style={{ color: MUTED, fontSize: 12, alignSelf: "center" }}>…{total} pages</span>}
        </div>
      )}
    </div>
  );
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#1A2540", border: `1px solid ${BORDER}`, borderRadius: 10, padding: "10px 16px" }}>
      <div style={{ color: ACCENT, fontWeight: 700, marginBottom: 4 }}>{label || payload[0].name}</div>
      {payload.map(p => (
        <div key={p.name} style={{ color: TEXT, fontSize: 13 }}>{p.name}: <strong>{p.value}</strong></div>
      ))}
    </div>
  );
};

export function ChartSection({ rows, numCols, labelCol }) {
  const [activeChart, setActiveChart] = useState("bar");
  if (!numCols.length || !labelCol) return null;

  const primaryNum = numCols[0];
  const chartData  = topRows(rows, labelCol, primaryNum, 8);
  const charts     = ["bar", "line", "area", "pie"];

  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
        {charts.map(c => (
          <button key={c} onClick={() => setActiveChart(c)}
            style={{
              padding: "6px 16px", borderRadius: 8,
              border: `1px solid ${activeChart === c ? ACCENT : BORDER}`,
              background: activeChart === c ? ACCENT + "18" : "transparent",
              color: activeChart === c ? ACCENT : MUTED,
              cursor: "pointer", fontSize: 13, textTransform: "capitalize",
            }}>
            {c}
          </button>
        ))}
        <span style={{ color: MUTED, fontSize: 12, alignSelf: "center", marginLeft: 8 }}>
          Top {chartData.length} by {primaryNum}
        </span>
      </div>

      <ResponsiveContainer width="100%" height={280}>
        {activeChart === "bar" ? (
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
            <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 11 }} />
            <YAxis tick={{ fill: MUTED, fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
              {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Bar>
          </BarChart>
        ) : activeChart === "line" ? (
          <LineChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
            <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 11 }} />
            <YAxis tick={{ fill: MUTED, fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Line type="monotone" dataKey="value" stroke={ACCENT} strokeWidth={2} dot={{ fill: ACCENT }} />
          </LineChart>
        ) : activeChart === "area" ? (
          <AreaChart data={chartData}>
            <defs>
              <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={ACCENT} stopOpacity={0.3} />
                <stop offset="95%" stopColor={ACCENT} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
            <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 11 }} />
            <YAxis tick={{ fill: MUTED, fontSize: 11 }} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="value" stroke={ACCENT} fill="url(#ag)" strokeWidth={2} />
          </AreaChart>
        ) : (
          <PieChart>
            <Pie data={chartData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={100}>
              {chartData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
            <Legend wrapperStyle={{ color: MUTED, fontSize: 12 }} />
          </PieChart>
        )}
      </ResponsiveContainer>

      {numCols.length > 1 && (
        <div style={{ marginTop: 24 }}>
          <SectionTitle>Multi-Column Comparison</SectionTitle>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={rows.slice(0, 8).map(r => {
              const obj = { name: String(r[labelCol]).slice(0, 14) };
              numCols.slice(0, 4).forEach(c => { obj[c] = Number(r[c]) || 0; });
              return obj;
            })}>
              <CartesianGrid strokeDasharray="3 3" stroke={BORDER} />
              <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 10 }} />
              <YAxis tick={{ fill: MUTED, fontSize: 10 }} />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ color: MUTED, fontSize: 11 }} />
              {numCols.slice(0, 4).map((c, i) => (
                <Bar key={c} dataKey={c} fill={COLORS[i]} radius={[4, 4, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export function SheetPanel({ sheetName, rows, columns }) {
  const numCols  = detectNumericColumns(rows);
  const labelCol = detectLabelColumn(rows);
  const stats    = summarize(rows, numCols);
  const insights = getAIInsight(sheetName, rows, numCols, stats);

  return (
    <div>
      <Card style={{ borderLeft: `3px solid ${ACCENT}` }}>
        <SectionTitle>✦ AI Insights</SectionTitle>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {insights.map((ins, i) => (
            <div key={i} style={{ color: TEXT, fontSize: 13, lineHeight: 1.6 }}
              dangerouslySetInnerHTML={{ __html: ins.replace(/\*\*(.*?)\*\*/g, `<strong style="color:${ACCENT}">$1</strong>`) }}
            />
          ))}
          <div style={{ display: "flex", gap: 8, marginTop: 8, flexWrap: "wrap" }}>
            <Tag>{rows.length} rows</Tag>
            <Tag color="#3B82F6">{columns.length} columns</Tag>
            <Tag color="#F59E0B">{numCols.length} numeric</Tag>
            {labelCol && <Tag color="#8B5CF6">Label: {labelCol}</Tag>}
          </div>
        </div>
      </Card>

      <StatCards stats={stats} />

      {numCols.length > 0 && labelCol ? (
        <Card>
          <SectionTitle>Visualizations</SectionTitle>
          <ChartSection rows={rows} numCols={numCols} labelCol={labelCol} />
        </Card>
      ) : (
        <div style={{ color: MUTED, fontSize: 13, marginBottom: 20, padding: "12px 16px", border: `1px solid ${BORDER}`, borderRadius: 10 }}>
          No numeric columns detected — showing table view only.
        </div>
      )}

      <Card>
        <SectionTitle>Data Table · {sheetName}</SectionTitle>
        <DataTable rows={rows} columns={columns} />
      </Card>
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────────────────────
export default function App() {
  const [sheets, setSheets]           = useState(null);
  const [activeSheet, setActiveSheet] = useState(null);
  const [fileName, setFileName]       = useState(null);
  const [dragging, setDragging]       = useState(false);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const inputRef                      = useRef();

  const processFile = useCallback((file) => {
    if (!file) return;
    setLoading(true);
    setError(null);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb     = XLSX.read(e.target.result, { type: "array" });
        const parsed = {};
        for (const name of wb.SheetNames) {
          const ws  = wb.Sheets[name];
          const raw = XLSX.utils.sheet_to_json(ws, { defval: "" });
          const cols = raw.length ? Object.keys(raw[0]) : [];
          parsed[name] = { rows: raw, columns: cols };
        }
        setSheets(parsed);
        setActiveSheet(wb.SheetNames[0]);
        setFileName(file.name);
      } catch {
        setError("Failed to parse file. Ensure it's a valid .xlsx, .xls, or .csv file.");
      }
      setLoading(false);
    };
    reader.readAsArrayBuffer(file);
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) processFile(file);
  }, [processFile]);

  const onInputChange = (e) => {
    if (e.target.files[0]) processFile(e.target.files[0]);
  };

  const sheetData = sheets && activeSheet ? sheets[activeSheet] : null;

  return (
    <div style={{ minHeight: "100vh", background: BG, color: TEXT, fontFamily: "'Inter', sans-serif" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Inter:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        ::-webkit-scrollbar { width: 6px; height: 6px; }
        ::-webkit-scrollbar-track { background: ${BG}; }
        ::-webkit-scrollbar-thumb { background: ${BORDER}; border-radius: 4px; }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: `1px solid ${BORDER}`, padding: "18px 32px", display: "flex", alignItems: "center", gap: 16 }}>
        <div style={{
          width: 36, height: 36, background: ACCENT + "22", border: `1px solid ${ACCENT}44`,
          borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center",
          color: ACCENT, fontSize: 18,
        }}>
          ⬡
        </div>
        <div>
          <div style={{ fontFamily: "'DM Mono', monospace", color: ACCENT, fontSize: 15, fontWeight: 500 }}>
            Excel Visualizer
          </div>
          <div style={{ color: MUTED, fontSize: 11, letterSpacing: 1 }}>AI-POWERED WORKBOOK VIEWER</div>
        </div>
        {fileName && (
          <div style={{ marginLeft: "auto", display: "flex", gap: 12, alignItems: "center" }}>
            <Tag>{fileName}</Tag>
            <button
              onClick={() => { setSheets(null); setActiveSheet(null); setFileName(null); setError(null); }}
              style={{ background: "transparent", border: `1px solid ${BORDER}`, color: MUTED, borderRadius: 8, padding: "6px 14px", cursor: "pointer", fontSize: 13 }}
            >
              ✕ Reset
            </button>
          </div>
        )}
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "32px 24px" }}>

        {/* Upload Zone */}
        {!sheets && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            onClick={() => inputRef.current?.click()}
            style={{
              border: `2px dashed ${dragging ? ACCENT : BORDER}`,
              borderRadius: 20, padding: "80px 40px", textAlign: "center",
              cursor: "pointer", transition: "all .2s",
              background: dragging ? ACCENT + "08" : CARD,
              marginBottom: 32,
            }}
          >
            <input ref={inputRef} type="file" accept=".xlsx,.xls,.csv" style={{ display: "none" }} onChange={onInputChange} />
            <div style={{ fontSize: 48, marginBottom: 16 }}>📊</div>
            <div style={{ color: TEXT, fontSize: 20, fontWeight: 600, marginBottom: 8 }}>Drop your spreadsheet here</div>
            <div style={{ color: MUTED, fontSize: 14, marginBottom: 24 }}>Supports .xlsx, .xls, .csv</div>
            <div style={{ display: "inline-block", padding: "10px 28px", background: ACCENT + "22", border: `1px solid ${ACCENT}44`, color: ACCENT, borderRadius: 10, fontWeight: 600 }}>
              Browse Files
            </div>
            {loading && <div style={{ color: ACCENT, marginTop: 20, fontFamily: "'DM Mono', monospace", fontSize: 13 }}>Parsing file…</div>}
            {error && <div style={{ color: "#EF4444", marginTop: 16, fontSize: 13 }}>{error}</div>}
          </div>
        )}

        {/* Sheet Tabs + Content */}
        {sheets && activeSheet && (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 28, flexWrap: "wrap" }}>
              {Object.keys(sheets).map(name => (
                <button key={name} onClick={() => setActiveSheet(name)}
                  style={{
                    padding: "8px 20px", borderRadius: 10,
                    border: `1px solid ${activeSheet === name ? ACCENT : BORDER}`,
                    background: activeSheet === name ? ACCENT + "18" : "transparent",
                    color: activeSheet === name ? ACCENT : MUTED,
                    cursor: "pointer", fontSize: 13, fontWeight: 500, transition: "all .15s",
                  }}>
                  {name}
                  <span style={{ marginLeft: 8, fontSize: 11, opacity: 0.7 }}>{sheets[name].rows.length}r</span>
                </button>
              ))}
            </div>

            {sheetData.rows.length === 0 ? (
              <Card style={{ textAlign: "center", padding: 48 }}>
                <div style={{ fontSize: 32, marginBottom: 12 }}>∅</div>
                <div style={{ color: MUTED }}>This sheet appears to be empty.</div>
              </Card>
            ) : (
              <SheetPanel
                key={activeSheet}
                sheetName={activeSheet}
                rows={sheetData.rows}
                columns={sheetData.columns}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}
