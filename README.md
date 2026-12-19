# RetailFlow

**Project owner · [Henry Le](https://github.com/henryledsai)**

DuckDB · SQL · Python
[Open the dashboard](https://henryledsai.github.io/RetailFlow/) · [Metrics](reports/metrics.json) · [Analysis](python/analysis.py) · [Mobile view](reports/390.png)

How much of the November revenue change came from sales versus refunds, and which customers came back?

Từ 541.909 dòng giao dịch đến doanh thu thuần, giá trị đơn hàng và tỷ lệ mua lại. Chọn tháng, thị trường hoặc nhóm khách để truy ngược từng chỉ số về SQL.

[![RetailFlow dashboard](docs/cover.png)](https://henryledsai.github.io/RetailFlow/)

## Research notebook

[Explore the executed notebook](notebooks/study.ipynb) · [SQL](sql/) · [Dashboard source](frontend/)

![Evaluation and error analysis](reports/figures/evaluation.png)

Open the notebook on GitHub to inspect the outputs. To reproduce it locally, use the Python environment below, install `pip install -r notebooks/requirements.txt`, then run `jupyter lab notebooks/study.ipynb` from the repository root. Run `python pipeline.py data` first for the source workbook.

The Python modules live in `python/`. The pipeline assembles the HTML in `docs/` from the editable frontend and analysis results. Only the generated HTML is excluded from language counts.

## Findings

Across all markets, net merchandise revenue increased by £370,040.66 between October and November 2011. Gross sales contributed £351,059.04 and lower refunds added £18,981.62. Sales invoice count rose from 2,005 to 2,751. [Monthly ledger](reports/monthly.csv)

The full ledger reconciles exactly. £9,793,397.2430 of merchandise plus −£45,649.3090 of exceptions equals £9,747,747.9340. The extra decimals preserve source precision. The effect of promotions on repeat buying remains an open question without campaign assignment data.

## How it works

~~~mermaid
flowchart LR
  Excel --> Parquet --> DuckDB --> Stage
  Stage --> Exceptions
  Stage --> InvoiceLines --> Monthly
  InvoiceLines --> Cohorts
  Monthly --> Dashboard
  Cohorts --> Dashboard
~~~

The grain is one input line, identified by archive hash and spreadsheet row number. Preserve 5,268 duplicate-looking rows because a repeated product line need not be an error. [SQL](sql/mart.sql) separates adjustments, nonpositive prices, known fee codes, negative quantities and cancellations. Returns are recognized in the processing month. Customer identifiers are pseudonymized inside the local warehouse. Keep the local database private.

Gross is the sum of positive merchandise lines. Refunds are the absolute value of negative lines. AOV divides gross by distinct sales invoices. The 135,080 lines without customer IDs can affect revenue, never customer counts. Retention divides unique repeat buyers by the original cohort size within a market. The final incomplete month and future cells are masked. December 2010 is left-censored. The date filters affect revenue only.

Monthly batches replace matching row IDs transactionally. The pipeline replays the final month, rebuilds marts, and compares counts and signed totals. Test fixtures include a late purchase that shifts the first month. The replay timing excludes Excel import, so it cannot establish a production speedup.

## Run locally

Open `docs/index.html` in a browser for the interactive snapshot. The EN/VI switch changes the interface language. The public site runs locally in the browser without a server or analytics.

To reproduce the study, use Python 3.12 in a clean environment, from the repository root.

~~~sh
python -m venv .venv
# Linux or macOS
source .venv/bin/activate
# On Windows PowerShell, use .venv\Scripts\Activate.ps1 instead
python pipeline.py setup
python pipeline.py all
python pipeline.py demo
~~~

Open http://127.0.0.1:8044 and stop with Ctrl+C. The all command verifies source checksums, runs the analysis, writes reports and the standalone page, then runs pytest. For separate steps, use `python pipeline.py data`, `python pipeline.py build` or `python pipeline.py test`. Timing varies with hardware. The checked-in snapshot was built on a Linux CPU.

The first build downloads the original 23 MB workbook archive. The raw workbook, local Parquet and DuckDB database are excluded from version control. The published page contains aggregates for six selected markets plus the global total.

For optional browser tests, install Node.js 20+, run `npm install --no-save playwright`, `npx playwright install chromium` and `node tests/ui.cjs`. The test serves docs on a loopback port and refreshes the screenshots. GitHub Pages serves the docs folder on main. The lightweight CI template is in [ci/check.yml](ci/check.yml).

## Sources and scope

[D. Chen, UCI Online Retail](https://doi.org/10.24432/C5BW33), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Aggregated and transformed. Fee classification is a reporting convention, not audited accounting advice.

Versions, input hashes and sources are in [requirements.txt](requirements.txt) and [project.json](project.json). Typography uses [Manrope](frontend/manrope.txt).
