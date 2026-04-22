# Excel Visualizer

An AI-powered spreadsheet viewer built with React + Vite. Upload any `.xlsx`, `.xls`, or `.csv` file and instantly get charts, stats, and insights.

## Features

- 📊 **4 chart types** — bar, line, area, pie (switchable per sheet)
- 📋 **Multi-sheet support** with tab navigation
- 🔢 **Auto stat cards** — sum, avg, min, max per numeric column
- 🤖 **AI Insights** — auto-generated summaries per sheet
- 📄 **Paginated data table** — 8 rows per page
- 🎨 **Dark UI** with drag-and-drop upload zone

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Start dev server
npm run dev
# → http://localhost:5173
```

## Testing

```bash
# Run all tests (one-shot)
npm test

# Watch mode (re-runs on save)
npm run test:watch

# With coverage report
npm run test:coverage
```

Tests live in `src/__tests__/App.test.jsx` and cover:

| Area | What's tested |
|---|---|
| `detectNumericColumns` | Mixed types, empty rows, undefined values |
| `detectLabelColumn` | String detection, fallback, empty rows |
| `summarize` | Sum/avg/min/max/count accuracy |
| `topRows` | Sort order, n-limit, name truncation |
| `getAIInsight` | Per-column insights, large dataset notice, text-only fallback |
| `StatCards` | Renders values, empty-stats guard, column cap |
| `DataTable` | Headers, pagination, page navigation, undefined cells |
| `SheetPanel` | Insights section, tags, no-numeric message, visualizations |

## Build for Production

```bash
npm run build
# Output in dist/
npm run preview   # preview the build locally
```

## Push to GitHub

```bash
# First time setup
git init
git add .
git commit -m "feat: initial excel visualizer"

# Create repo on GitHub, then:
git remote add origin https://github.com/<YOUR_USERNAME>/excel-viz.git
git branch -M main
git push -u origin main
```

## Tech Stack

- [React 18](https://react.dev)
- [Vite 5](https://vitejs.dev)
- [XLSX (SheetJS)](https://sheetjs.com)
- [Recharts](https://recharts.org)
- [Vitest](https://vitest.dev) + [Testing Library](https://testing-library.com)
