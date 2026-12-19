CREATE OR REPLACE TABLE stage AS
SELECT *,date_trunc('month',InvoiceDate)::DATE AS mo,
  CASE WHEN UnitPrice<=0 OR Quantity=0 THEN 'adjustment'
       WHEN StockCode IN ('POST','DOT','D','M','C2','BANK CHARGES','AMAZONFEE','CRUK','B','S') THEN 'fee'
       WHEN Quantity<0 THEN 'return'
       WHEN InvoiceNo LIKE 'C%' THEN 'cancel'
       ELSE 'sale' END AS kind,
  Quantity*UnitPrice AS amount,
  InvoiceNo LIKE 'C%' AS cancelled,
  sha256(CustomerID) AS customer_key
FROM raw_lines;
CREATE OR REPLACE TABLE exceptions AS SELECT * FROM stage WHERE kind NOT IN ('sale','return');
CREATE OR REPLACE TABLE fact_invoice_line AS
SELECT row_id,mo,InvoiceDate,InvoiceNo,StockCode,Country,Quantity,amount,kind,customer_key,cancelled
FROM stage WHERE kind IN ('sale','return');
CREATE OR REPLACE TABLE dim_customer AS
SELECT customer_key,min(mo) FILTER (kind='sale') AS first_month FROM fact_invoice_line
WHERE customer_key IS NOT NULL GROUP BY 1;
CREATE OR REPLACE TABLE dim_date AS SELECT DISTINCT InvoiceDate::DATE AS day,mo FROM stage;
CREATE OR REPLACE TABLE dim_product AS SELECT StockCode,arg_max(Description,row_id) AS label FROM stage GROUP BY 1;
CREATE OR REPLACE VIEW scoped AS
SELECT *,Country AS market FROM fact_invoice_line UNION ALL
SELECT *,'All' AS market FROM fact_invoice_line;
CREATE OR REPLACE TABLE monthly AS
WITH sales AS (SELECT market,mo,
sum(greatest(amount,0)) AS gross,-sum(least(amount,0)) AS refunds,
sum(amount) AS net,count(DISTINCT InvoiceNo) FILTER (kind='sale') AS orders,
count(*) AS lines FROM scoped GROUP BY 1,2)
SELECT *,gross/nullif(orders,0) AS aov,
gross-lag(gross) OVER w AS gross_change,refunds-lag(refunds) OVER w AS return_change
FROM sales WINDOW w AS (PARTITION BY market ORDER BY mo);
CREATE OR REPLACE TABLE cohorts AS
WITH activity AS (SELECT DISTINCT market, customer_key,mo,
min(mo) OVER (PARTITION BY market,customer_key) AS start_mo
FROM scoped WHERE customer_key IS NOT NULL AND kind='sale')
SELECT market,start_mo, date_diff('month',start_mo,mo) AS age,count(*) AS buyers
FROM activity GROUP BY 1,2,3;
