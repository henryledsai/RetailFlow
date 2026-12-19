let market = "All",
  from = 1,
  to = 11,
  kpi = 3;
function tabs() {
  return [
    t("Doanh thu", "Revenue"),
    t("Mua lại", "Retention"),
    t("Nguồn số liệu", "Lineage"),
  ];
}
function view() {
  const d = D.markets[market],
    all = d.series,
    r = all.slice(from, to + 1),
    s = (j) => r.reduce((a, b) => a + b[j], 0);
  const money = (x) => "£" + fmt(x),
    labels = [
      "",
      t("Doanh thu gộp", "Gross sales"),
      t("Hoàn trả", "Refunds"),
      t("Doanh thu thuần", "Net sales"),
      t("Đơn hàng", "Orders"),
    ];
  let controls = select(
    "Market",
    Object.keys(D.markets),
    market,
    "market=this.value;draw()",
  );
  if (!page)
    controls +=
      select(
        "From",
        all.map((r, i) => [i, r[0]]).slice(0, to + 1),
        from,
        "from=+this.value;draw()",
      ) +
      select(
        "To",
        all.map((r, i) => [i, r[0]]).slice(from),
        to,
        "to=+this.value;draw()",
      );
  let head = headingBlock(
    "Online Retail · UCI",
    tabs()[page],
    t(
      "Sổ giao dịch bằng GBP · Tháng 12/2010 và 12/2011 nằm ở hai biên dữ liệu.",
      "GBP ledger · Dec 2010 and Dec 2011 are boundary months.",
    ),
    controls,
  );
  if (page === 2)
    return (
      head +
      pair(
        box(
          t("Đối soát toàn bộ sổ", "Full ledger reconciliation"),
          table(
            ["Scope", "GBP"],
            [
              ["Raw", M.raw],
              ["Products", M.merchandise],
              ["Other", M.exceptions],
            ],
          ) +
            note(
              t(
                "Đối soát toàn bộ thị trường, độc lập với bộ lọc.",
                "Reconciliation covers every market, independent of filters.",
              ),
            ),
        ),
        box(
          "SQL · DuckDB",
          '<div class="scroll"><pre>' + esc(D.sql) + "</pre></div>",
        ),
        "pair",
      )
    );
  if (page === 1) {
    let cells =
      "<b>Cohort</b>" + all.map((r, i) => "<b>M+" + i + "</b>").join("");
    all.forEach(([a], i) => {
      const n = (j) => d.cohort.find((x) => x[0] === a && x[1] === j)?.[2] || 0;
      cells += "<b>" + a + "</b>";
      all.forEach((r, j) => {
        const ratio = n(j) / n(0);
        cells +=
          i + j >= 12 || !n(0)
            ? "<span>—</span>"
            : `<button style="color:${ratio > 0.55 ? "white" : ink};background:color-mix(in srgb,var(--c) ${Math.max(5, ratio * 100)}%,white)" onclick="document.getElementById('read').textContent='${a} · M+${j} · ${n(j)} / ${n(0)} = ${pct(ratio)}'">${pct(ratio, 0)}</button>`;
      });
    });
    return (
      head +
      box(
        t("Tỷ lệ quay lại theo tháng", "Monthly return rate"),
        "<p>" +
          t(
            "Chọn ô để xem số người mua. Dấu gạch biểu thị tháng chưa đủ dữ liệu.",
            "Select a cell for buyer counts. Dashes indicate incomplete or unobserved periods.",
          ) +
          '</p><br><div class="scroll"><div class="heat" style="grid-template-columns:65px repeat(13,1fr);min-width:770px">' +
          cells +
          '</div></div><div class="note" id="read">' +
          t(
            "Theo tháng mua đầu tiên quan sát được tại thị trường đã chọn. Loại khách thiếu mã.",
            "Grouped by first observed purchase in the selected market. Missing IDs excluded.",
          ) +
          "</div>",
      )
    );
  }
  const cols = [1, 2, 3, 4],
    scale = Math.max(...r.map((x) => x[1])) >= 5000 ? 1000 : 1;
  return (
    head +
    '<div class="tiles">' +
    cols
      .map(
        (j) =>
          `<button class="tile" style="text-align:left" onclick="kpi=${j};draw()"><span>${labels[j]} ↗</span><b>${j === 4 ? fmt(s(j)) : money(s(j))}</b><small>${j === 4 ? "AOV · " + (s(4) ? money(s(1) / s(4)) : "—") : r.length + " " + t("tháng", "months")}</small></button>`,
      )
      .join("") +
    "</div>" +
    pair(
      box(
        t("Xu hướng · ", "Sales trend · ") + (scale === 1 ? "GBP" : "£k"),
        plot(
          r.map((v) => v[0].slice(2)),
          [
            [labels[3], c, r.map((a) => a[3])],
            [labels[1], ink, r.map((a) => a[1])],
            [labels[2], o, r.map((a) => a[2])],
          ],
          { area: r.map((a) => a[3]), scale },
        ) +
          "<p>" +
          t(
            "Hoàn trả ghi nhận tại tháng xử lý.",
            "Refunds recognized in the month processed.",
          ) +
          "</p>",
      ),
      box(
        t("Từ gộp đến thuần", "Gross to net"),
        bar(labels[1], money(s(1)), 1) +
          bar("− " + labels[2], money(s(2)), s(2) / s(1), o) +
          bar("= " + labels[3], money(s(3)), s(3) / s(1), ink) +
          note(
            labels[kpi] +
              " · " +
              fmt(s(5)) +
              " " +
              t("dòng", "lines") +
              "<br><code>" +
              [
                "",
                "SUM(greatest(amount,0))",
                "−SUM(least(amount,0))",
                "SUM(amount)",
                "COUNT(DISTINCT sale invoice)",
              ][kpi] +
              "</code>",
          ),
      ),
    ) +
    box(
      t("Chi tiết từng tháng", "Monthly detail"),
      table(
        ["Month", ...labels.slice(1), "AOV"],
        r.map((a) => [
          a[0],
          ...a.slice(1, 4).map(money),
          fmt(a[4]),
          a[4] ? money(a[1] / a[4]) : "—",
        ]),
      ),
    )
  );
}
