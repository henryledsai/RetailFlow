import pandas as pd, duckdb, zipfile, time, hashlib
from pathlib import Path

SQL = (Path(__file__).resolve().parents[1] / "sql/mart.sql").read_text()


def ingest(db, batch):
    db.execute(
        "create table if not exists raw_lines as select * replace(UnitPrice::DECIMAL(18,4) AS UnitPrice) from batch limit 0"
    )
    db.execute("begin")
    try:
        db.execute("delete from raw_lines where row_id in (select row_id from batch)")
        db.execute("insert into raw_lines select * from batch")
        db.execute("commit")
    except Exception:
        db.execute("rollback")
        raise


def run():
    t = time.perf_counter()
    path = Path("data/retail.zip")
    df = pd.read_excel(
        zipfile.ZipFile(path).open("Online Retail.xlsx"),
        dtype=dict(InvoiceNo=str, StockCode=str, CustomerID=str),
    )
    assert (
        df.shape == (541909, 8)
        and not df[["InvoiceDate", "InvoiceNo", "Quantity", "UnitPrice"]]
        .isna()
        .any()
        .any()
    )
    dup = int(df.duplicated().sum())
    df["row_id"] = range(2, len(df) + 2)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    df["row_id"] = digest + ":" + df.row_id.astype(str)
    db = duckdb.connect("data/warehouse.duckdb")
    db.execute("set threads=2")
    db.execute("drop table if exists raw_lines")
    ingest(db, df)
    db.execute("copy raw_lines to 'data/raw.parquet' (format parquet)")
    db.execute(SQL)
    initial = db.execute("select count(*),sum(amount) from stage").fetchone()
    full = time.perf_counter() - t
    months = list(df.groupby(df.InvoiceDate.dt.to_period("M")))
    db.execute("truncate table raw_lines")
    for _, batch in months:
        ingest(db, batch)
    db.execute(SQL)
    t = time.perf_counter()
    ingest(db, months[-1][1])
    db.execute(SQL)
    replay = time.perf_counter() - t
    assert initial == db.execute("select count(*),sum(amount) from stage").fetchone()
    fact = db.execute("select sum(amount) from fact_invoice_line").fetchone()[0]
    exc = db.execute("select sum(amount) from exceptions").fetchone()[0]
    assert fact + exc == initial[1]
    db.execute(
        "copy (select * from monthly order by market,mo) to 'reports/monthly.csv' (header)"
    )
    markets = [
        "All",
        "United Kingdom",
        "Germany",
        "France",
        "EIRE",
        "Spain",
        "Netherlands",
    ]
    result = {}
    for market in markets:
        a = db.execute(
            "select strftime(mo,'%Y-%m'),gross,refunds,net,orders,lines from monthly where market=? order by mo",
            [market],
        ).fetchall()
        c = db.execute(
            "select strftime(start_mo,'%Y-%m'),age,buyers from cohorts where market=?",
            [market],
        ).fetchall()
        result[market] = dict(
            series=[[r[0], *[float(v) for v in r[1:]]] for r in a], cohort=c
        )
    metrics = dict(
        n=len(df),
        duplicate=dup,
        missing_id=int(df.CustomerID.isna().sum()),
        raw=str(initial[1]),
        merchandise=str(fact),
        exceptions=str(exc),
        groups=db.execute(
            "select kind,count(*) from stage group by kind order by kind"
        ).fetchall(),
        full_seconds=round(full, 2),
        replay_month_rebuild_marts_seconds=round(replay, 2),
    )
    db.close()
    return metrics, dict(markets=result, sql=SQL)
