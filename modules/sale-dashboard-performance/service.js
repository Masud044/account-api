import { withConnection, oracledb } from "../../config/db.js";

// const VIEW = "v_sales_dashboard";

const VIEW = `(
  SELECT h.invoice_id,
         h.invoice_date,
         h.customer_id,
         h.shed_id,
         d.production_qty,
         d.price,
         d.sale_qty,
         d.sale_qty * d.price AS revenue
    FROM sal_invoice_h h
    JOIN sal_invoice_l l ON l.hid = h.hid
    JOIN sal_invoice_d d ON d.lid = l.lid
)`;

// SQL-e je bind ache sudhu setai pathate hoy, tai WHERE ar binds eksathe banano
function buildFilter({ from_date, to_date, shed_id } = {}) {
  const conditions = [];
  const binds = {};

  if (from_date && to_date) {
    conditions.push(`invoice_date >= TO_DATE(:from_date, 'YYYY-MM-DD')`);
    conditions.push(`invoice_date <  TO_DATE(:to_date,   'YYYY-MM-DD') + 1`);
    binds.from_date = from_date;
    binds.to_date = to_date;
  }

  if (shed_id !== null && shed_id !== undefined) {
    conditions.push(`shed_id = :shed_id`);
    binds.shed_id = shed_id;
  }

  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  return { where, binds };
}

async function run(conn, sql, binds) {
  const result = await conn.execute(sql, binds, {
    outFormat: oracledb.OUT_FORMAT_OBJECT,
  });
  return result.rows;
}

// ── KPI cards ─────────────────────────────────────────────────────────
async function fetchSummary(conn, filter) {
  const { where, binds } = buildFilter(filter);
  const rows = await run(
    conn,
    `SELECT NVL(SUM(revenue), 0)                                    AS revenue,
            NVL(SUM(sale_qty), 0)                                   AS units_sold,
            NVL(SUM(production_qty), 0)                             AS produced,
            ROUND(SUM(revenue) / NULLIF(SUM(sale_qty), 0), 2)       AS avg_price,
            ROUND(SUM(sale_qty) / NULLIF(SUM(production_qty), 0) * 100, 1) AS sell_through_pct,
            NVL(SUM(production_qty) - SUM(sale_qty), 0)             AS units_not_sold,
            COUNT(DISTINCT TRUNC(invoice_date))                     AS trading_days,
            ROUND(SUM(revenue) / NULLIF(COUNT(DISTINCT TRUNC(invoice_date)), 0)) AS avg_daily_revenue
       FROM ${VIEW}
       ${where}`,
    binds
  );
  return rows[0];
}

// ── Monthly summary (ROLLUP-er MONTH = null row ta Total) ─────────────
async function fetchMonthly(conn, filter) {
  const { where, binds } = buildFilter(filter);
  return run(
    conn,
    `SELECT TO_CHAR(TRUNC(invoice_date, 'MM'), 'YYYY-MM')           AS month,
            COUNT(DISTINCT TRUNC(invoice_date))                     AS days,
            SUM(production_qty)                                     AS produced,
            SUM(sale_qty)                                           AS sold,
            ROUND(SUM(sale_qty) / NULLIF(SUM(production_qty), 0) * 100, 1) AS sell_through_pct,
            SUM(revenue)                                            AS revenue,
            ROUND(SUM(revenue) / NULLIF(SUM(sale_qty), 0), 2)       AS avg_price
       FROM ${VIEW}
       ${where}
      GROUP BY ROLLUP(TRUNC(invoice_date, 'MM'))
      ORDER BY TRUNC(invoice_date, 'MM') NULLS LAST`,
    binds
  );
}

// ── Shed comparison ───────────────────────────────────────────────────
async function fetchShedWise(conn, filter) {
  const { where, binds } = buildFilter(filter);
  return run(
    conn,
    `SELECT shed_id,
            SUM(revenue)                                            AS revenue,
            ROUND(RATIO_TO_REPORT(SUM(revenue)) OVER () * 100, 1)   AS revenue_share_pct,
            SUM(sale_qty)                                           AS units_sold,
            ROUND(SUM(revenue) / NULLIF(SUM(sale_qty), 0), 2)       AS avg_price,
            SUM(production_qty)                                     AS produced,
            ROUND(SUM(sale_qty) / NULLIF(SUM(production_qty), 0) * 100, 1) AS sell_through_pct,
            COUNT(DISTINCT TRUNC(invoice_date))                     AS trading_days
       FROM ${VIEW}
       ${where}
      GROUP BY shed_id
      ORDER BY shed_id`,
    binds
  );
}

async function fetchShedMonthly(conn) {
  return run(
    conn,
    `SELECT TO_CHAR(TRUNC(invoice_date, 'MM'), 'YYYY-MM')           AS month,
            shed_id,
            SUM(revenue)                                            AS revenue,
            SUM(sale_qty)                                           AS units_sold,
            SUM(production_qty)                                     AS produced,
            ROUND(SUM(sale_qty) / NULLIF(SUM(production_qty), 0) * 100, 1) AS sell_through_pct
       FROM ${VIEW}
      GROUP BY TRUNC(invoice_date, 'MM'), shed_id
      ORDER BY TRUNC(invoice_date, 'MM'), shed_id`,
    {}
  );
}

// ── Header subtitle: data range + record count ────────────────────────
async function fetchMeta(conn) {
  const rows = await run(
    conn,
    `SELECT TO_CHAR(MIN(invoice_date), 'YYYY-MM-DD') AS min_date,
            TO_CHAR(MAX(invoice_date), 'YYYY-MM-DD') AS max_date,
            COUNT(*)                                 AS records
       FROM ${VIEW}`,
    {}
  );
  return rows[0];
}

// ── Daily revenue (shed-wise row, notun shed ashleo kaj korbe) ────────
async function fetchDaily(conn, filter) {
  const { where, binds } = buildFilter(filter);
  return run(
    conn,
    `SELECT TO_CHAR(TRUNC(invoice_date), 'YYYY-MM-DD') AS sale_date,
            shed_id,
            SUM(revenue)                               AS revenue
       FROM ${VIEW}
       ${where}
      GROUP BY TRUNC(invoice_date), shed_id
      ORDER BY TRUNC(invoice_date), shed_id`,
    binds
  );
}

// ── Price band ────────────────────────────────────────────────────────
async function fetchPriceBands(conn, filter) {
  const { where, binds } = buildFilter(filter);
  return run(
    conn,
    `SELECT price_band,
            shed_id,
            SUM(sale_qty)  AS units_sold,
            SUM(revenue)   AS revenue
       FROM (SELECT CASE WHEN price < 7  THEN '<7'
                         WHEN price < 8  THEN '7-8'
                         WHEN price < 9  THEN '8-9'
                         WHEN price < 10 THEN '9-10'
                         WHEN price < 11 THEN '10-11'
                         ELSE '11+' END AS price_band,
                    price, shed_id, sale_qty, revenue
               FROM ${VIEW}
               ${where})
      GROUP BY price_band, shed_id
      ORDER BY MIN(price), shed_id`,
    binds
  );
}

// ── Top 8 invoices ────────────────────────────────────────────────────
async function fetchTopInvoices(conn, filter) {
  const { where, binds } = buildFilter(filter);
  return run(
    conn,
    `SELECT invoice_id,
            TO_CHAR(invoice_date, 'YYYY-MM-DD') AS invoice_date,
            customer_id,
            tot_qty,
            tot_amt
       FROM sal_invoice_h
       ${where}
      ORDER BY tot_amt DESC NULLS LAST
      FETCH FIRST 8 ROWS ONLY`,
    binds
  );
}

// ── Revenue by customer ───────────────────────────────────────────────
async function fetchCustomerRevenue(conn, filter) {
  const { where, binds } = buildFilter(filter);
  return run(
    conn,
    `SELECT customer_id,
            COUNT(*)      AS invoices,
            SUM(tot_qty)  AS units,
            SUM(tot_amt)  AS revenue
       FROM sal_invoice_h
       ${where}
      GROUP BY customer_id
      ORDER BY revenue DESC NULLS LAST`,
    binds
  );
}

export async function getSalesDashboardService({ from_date, to_date, shed_id }) {
  const both = { from_date, to_date, shed_id };
  const dateOnly = { from_date, to_date };
  const shedOnly = { shed_id };

  return withConnection(async (conn) => {
    const [
      meta,
      summary,
      monthlyRows,
      shedWise,
      shedMonthly,
      daily,
      priceBands,
      topInvoices,
      customerRevenue,
    ] = await Promise.all([
      fetchMeta(conn),
      fetchSummary(conn, both),
      fetchMonthly(conn, shedOnly),
      fetchShedWise(conn, dateOnly),
      fetchShedMonthly(conn),
      fetchDaily(conn, dateOnly),
      fetchPriceBands(conn, dateOnly),
      fetchTopInvoices(conn, both),
      fetchCustomerRevenue(conn, both),
    ]);

    return {
      filters: { from_date, to_date, shed_id },
      meta,
      summary,
      monthly: monthlyRows.filter((r) => r.MONTH !== null),
      monthly_total: monthlyRows.find((r) => r.MONTH === null) ?? null,
      shed_wise: shedWise,
      shed_monthly: shedMonthly,
      daily,
      price_bands: priceBands,
      top_invoices: topInvoices,
      customer_revenue: customerRevenue,
    };
  });
}