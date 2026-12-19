from python.analysis import *


def fixture():
    db = duckdb.connect()
    b = pd.DataFrame(
        [
            ["1", "A", "aa", 1, "2021-02-01", 2.11, "1", "UK", "r1"],
            ["C2", "A", "aa", -1, "2021-03-01", 2.11, "1", "UK", "r2"],
            ["2", "A", "aa", 1, "2021-02-02", 1.1, None, "UK", "r3"],
        ],
        columns="InvoiceNo StockCode Description Quantity InvoiceDate UnitPrice CustomerID Country row_id".split(),
    )
    b.InvoiceDate = pd.to_datetime(b.InvoiceDate)
    ingest(db, b)
    db.execute(SQL)
    return db, b


def test_replay():
    db, b = fixture()
    ingest(db, b)
    db.execute(SQL)
    assert db.execute("select count(*) from stage").fetchone()[0] == 3


def test_returns():
    db, b = fixture()
    assert (
        float(
            db.execute("select sum(net) from monthly where market='All'").fetchone()[0]
        )
        == 1.1
    )
    assert (
        db.execute(
            "select aov from monthly where market='All' order by mo desc limit 1"
        ).fetchone()[0]
        is None
    )


def test_cohort():
    db, b = fixture()
    assert db.execute(
        "select buyers from cohorts where market='All' and age=0"
    ).fetchone() == (1,)


def test_late():
    db, b = fixture()
    late = b.iloc[[0]].copy()
    late.loc[0, "row_id"] = "r0"
    late.loc[0, "InvoiceDate"] = pd.Timestamp("2021-01-01")
    ingest(db, late)
    db.execute(SQL)
    assert db.execute("select max(age) from cohorts where market='All'").fetchone() == (
        1,
    )
