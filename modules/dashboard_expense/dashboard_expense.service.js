

// // // // import { withConnection } from "../../config/db.js";

// // // // // ─── EXPENSE TOTAL (single number, month/year) ─────────────────────────────
// // // // export async function getExpenseTotal({ month, year }) {
// // // //   const mm = String(month).padStart(2, "0");
// // // //   const dateParam = `${mm}-${year}`;

// // // //   const sql = `
// // // //     SELECT SUM(L.DEBIT) AS EXPENSE_TOTAL
// // // //     FROM GLMASTER H
// // // //     JOIN GLDETAILS L ON H.ID = L.GLMASTERID
// // // //     JOIN CHART_OF_ACCOUNT C ON C.ACCOUNT_ID = L.CODE
// // // //     WHERE H.GL_ENTRY_DATE >= TO_DATE(:date_bv, 'MM-YYYY')
// // // //       AND H.GL_ENTRY_DATE < ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
// // // //       AND H.VOUCHER_TYPE = 2
// // // //       AND H.POSTED = 1
// // // //   `;

// // // //   return withConnection(async (conn) => {
// // // //     const result = await conn.execute(sql, { date_bv: dateParam }, { outFormat: 4002 });
// // // //     const row = result.rows?.[0];
// // // //     return {
// // // //       date_range: dateParam,
// // // //       voucher_type: 2,
// // // //       total_expense: row?.EXPENSE_TOTAL != null ? Number(row.EXPENSE_TOTAL) : 0,
// // // //     };
// // // //   });
// // // // }

// // // // // ─── EXPENSE BREAKDOWN (date/description level, shob ekshathe) ────────────
// // // // export async function getExpenseBreakdown({ month, year, date } = {}) {
// // // //   let sql = `
// // // //     SELECT DESCRIPTION, SUM(CREDIT) AS AMT, GL_ENTRY_DATE
// // // //     FROM GLDATA
// // // //     WHERE VOUCHER_TYPE = 'Expense'
// // // //   `;

// // // //   const binds = {};

// // // //   if (date) {
// // // //     binds.exact_date = date;
// // // //     sql += ` AND TRUNC(GL_ENTRY_DATE) = TO_DATE(:exact_date, 'YYYY-MM-DD') `;
// // // //   } else if (month && year) {
// // // //     const mm = String(month).padStart(2, "0");
// // // //     binds.date_bv = `${mm}-${year}`;
// // // //     sql += `
// // // //       AND GL_ENTRY_DATE >= TO_DATE(:date_bv, 'MM-YYYY')
// // // //       AND GL_ENTRY_DATE < ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
// // // //     `;
// // // //   } else if (year) {
// // // //     binds.year_start = `01-${year}`;
// // // //     binds.year_end   = `01-${year + 1}`;
// // // //     sql += `
// // // //       AND GL_ENTRY_DATE >= TO_DATE(:year_start, 'MM-YYYY')
// // // //       AND GL_ENTRY_DATE < TO_DATE(:year_end, 'MM-YYYY')
// // // //     `;
// // // //   } else if (month) {
// // // //     sql += ` AND EXTRACT(MONTH FROM GL_ENTRY_DATE) = :month_bv `;
// // // //     binds.month_bv = month;
// // // //   }

// // // //   sql += ` GROUP BY DESCRIPTION, GL_ENTRY_DATE ORDER BY GL_ENTRY_DATE `;

// // // //   return withConnection(async (conn) => {
// // // //     const result = await conn.execute(sql, binds, { outFormat: 4002 });
// // // //     const rows = result.rows ?? [];
// // // //     const total = rows.reduce((sum, row) => sum + (Number(row.AMT) || 0), 0);
// // // //     return { total, rows };
// // // //   });
// // // // }

// // // // // ─── 
// // //  (chart of account level, not category) ──
// // // // export async function getExpenseByAccount({ month, year } = {}) {
// // // //   const binds = {};
// // // //   let dateFilter = '';

// // // //   if (month && year) {
// // // //     const mm = String(month).padStart(2, "0");
// // // //     binds.date_bv = `${mm}-${year}`;
// // // //     dateFilter = `
// // // //       AND H.GL_ENTRY_DATE >= TO_DATE(:date_bv, 'MM-YYYY')
// // // //       AND H.GL_ENTRY_DATE < ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
// // // //     `;
// // // //   } else if (year) {
// // // //     binds.year_start = `01-${year}`;
// // // //     binds.year_end   = `01-${year + 1}`;
// // // //     dateFilter = `
// // // //       AND H.GL_ENTRY_DATE >= TO_DATE(:year_start, 'MM-YYYY')
// // // //       AND H.GL_ENTRY_DATE < TO_DATE(:year_end, 'MM-YYYY')
// // // //     `;
// // // //   }

// // // //   const sql = `
// // // //     SELECT
// // // //       C.ACCOUNT_ID,
// // // //       C.ACCOUNT_NAME,
// // // //       SUM(L.DEBIT) AS TOTAL_AMT
// // // //     FROM GLMASTER H
// // // //     JOIN GLDETAILS L ON H.ID = L.GLMASTERID
// // // //     JOIN CHART_OF_ACCOUNT C ON C.ACCOUNT_ID = L.CODE
// // // //     WHERE H.VOUCHER_TYPE = 2
// // // //       ${dateFilter}
// // // //     GROUP BY C.ACCOUNT_ID, C.ACCOUNT_NAME
// // // //     ORDER BY TOTAL_AMT DESC
// // // //   `;

// // // //   return withConnection(async (conn) => {
// // // //     const result = await conn.execute(sql, binds, { outFormat: 4002 });
// // // //     const rows = (result.rows || []).map((row) => ({
// // // //       ACCOUNT_NAME: row.ACCOUNT_NAME,
// // // //       AMT: row.TOTAL_AMT != null ? Number(row.TOTAL_AMT) : 0,
// // // //     }));
// // // //     return { rows };
// // // //   });
// // // // }

// // // // // ─── EXPENSE BREAKDOWN — Project vs Other Expense আলাদা (date/description/account shoho) ─
// // // // // ─── EXPENSE BREAKDOWN — Project vs Other Expense আলাদা (date/description/account shoho) ─
// // // // export async function getExpenseBreakdownSplit({ month, year, date } = {}) {
// // // //   let sql = `
// // // //     SELECT
// // // //       H.GL_ENTRY_DATE,
// // // //       H.DESCRIPTION,
// // // //       C.ACCOUNT_NAME,
// // // //       CASE WHEN UPPER(C.ACCOUNT_NAME) LIKE '%PROJECT%' THEN 1 ELSE 0 END AS IS_PROJECT,
// // // //       SUM(L.DEBIT) AS AMT
// // // //     FROM GLMASTER H
// // // //     JOIN GLDETAILS L ON H.ID = L.GLMASTERID
// // // //     JOIN CHART_OF_ACCOUNT C ON C.ACCOUNT_ID = L.CODE
// // // //     WHERE H.VOUCHER_TYPE = 2
// // // //       AND L.DEBIT > 0
// // // //   `;

// // // //   const binds = {};

// // // //   if (date) {
// // // //     binds.exact_date = date;
// // // //     sql += ` AND TRUNC(H.GL_ENTRY_DATE) = TO_DATE(:exact_date, 'YYYY-MM-DD') `;
// // // //   } else if (month && year) {
// // // //     const mm = String(month).padStart(2, "0");
// // // //     binds.date_bv = `${mm}-${year}`;
// // // //     sql += `
// // // //       AND H.GL_ENTRY_DATE >= TO_DATE(:date_bv, 'MM-YYYY')
// // // //       AND H.GL_ENTRY_DATE < ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
// // // //     `;
// // // //   } else if (year) {
// // // //     binds.year_start = `01-${year}`;
// // // //     binds.year_end   = `01-${year + 1}`;
// // // //     sql += `
// // // //       AND H.GL_ENTRY_DATE >= TO_DATE(:year_start, 'MM-YYYY')
// // // //       AND H.GL_ENTRY_DATE < TO_DATE(:year_end, 'MM-YYYY')
// // // //     `;
// // // //   } else if (month) {
// // // //     sql += ` AND EXTRACT(MONTH FROM H.GL_ENTRY_DATE) = :month_bv `;
// // // //     binds.month_bv = month;
// // // //   }

// // // //   sql += `
// // // //     GROUP BY H.GL_ENTRY_DATE, H.DESCRIPTION, C.ACCOUNT_NAME
// // // //     HAVING SUM(L.DEBIT) > 0
// // // //     ORDER BY H.GL_ENTRY_DATE
// // // //   `;

// // // //   return withConnection(async (conn) => {
// // // //     const result = await conn.execute(sql, binds, { outFormat: 4002 });
// // // //     const allRows = result.rows ?? [];

// // // //     const projectRows = [];
// // // //     const otherRows   = [];

// // // //     allRows.forEach((row) => {
// // // //       const entry = {
// // // //         GL_ENTRY_DATE: row.GL_ENTRY_DATE,
// // // //         DESCRIPTION:   row.DESCRIPTION,
// // // //         ACCOUNT_NAME:  row.ACCOUNT_NAME,
// // // //         AMT: row.AMT != null ? Number(row.AMT) : 0,
// // // //       };
// // // //       (row.IS_PROJECT === 1 ? projectRows : otherRows).push(entry);
// // // //     });

// // // //     const projectTotal = projectRows.reduce((sum, r) => sum + r.AMT, 0);
// // // //     const otherTotal   = otherRows.reduce((sum, r) => sum + r.AMT, 0);

// // // //     return {
// // // //       project: { rows: projectRows, total: projectTotal },
// // // //       other:   { rows: otherRows,   total: otherTotal },
// // // //     };
// // // //   });
// // // // }

// // // import { withConnection } from "../../config/db.js";

// // // // ─── GL_ENTRY_DATE diye date filter ───
// // // function buildDateFilter({ month, year, date } = {}, col = "H.GL_ENTRY_DATE") {
// // //   const binds = {};
// // //   let sql = "";

// // //   if (date) {
// // //     binds.exact_date = date;
// // //     sql = ` AND TRUNC(${col}) = TO_DATE(:exact_date, 'YYYY-MM-DD') `;
// // //   } else if (month && year) {
// // //     const mm = String(month).padStart(2, "0");
// // //     binds.date_bv = `${mm}-${year}`;
// // //     sql = `
// // //       AND ${col} >= TO_DATE(:date_bv, 'MM-YYYY')
// // //       AND ${col} <  ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
// // //     `;
// // //   } else if (year) {
// // //     binds.year_start = `01-${year}`;
// // //     binds.year_end = `01-${Number(year) + 1}`;
// // //     sql = `
// // //       AND ${col} >= TO_DATE(:year_start, 'MM-YYYY')
// // //       AND ${col} <  TO_DATE(:year_end, 'MM-YYYY')
// // //     `;
// // //   } else if (month) {
// // //     binds.month_bv = Number(month);
// // //     sql = ` AND EXTRACT(MONTH FROM ${col}) = :month_bv `;
// // //   }

// // //   return { sql, binds };
// // // }

// // // // Payment list-er moto: shudhu VOUCHER_TYPE = 2, reverse pair bad
// // // const PAYMENT_WHERE = `
// // //   H.VOUCHER_TYPE = 2
// // //   AND NVL(H.TYPE, 'X') <> 'REVERSE'
// // //   AND H.REF_REVERSE_ENTRY IS NULL
// // // `;

// // // // ─── EXPENSE TOTAL ───
// // // export async function getExpenseTotal({ month, year, date } = {}) {
// // //   const f = buildDateFilter({ month, year, date });

// // //   const sql = `
// // //     SELECT NVL(SUM(L.CREDIT), 0) AS EXPENSE_TOTAL
// // //     FROM GLMASTER H
// // //     JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// // //     WHERE ${PAYMENT_WHERE}
// // //       ${f.sql}
// // //   `;

// // //   return withConnection(async (conn) => {
// // //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// // //     const row = result.rows?.[0];
// // //     return {
// // //       voucher_type: 2,
// // //       total_expense: row?.EXPENSE_TOTAL != null ? Number(row.EXPENSE_TOTAL) : 0,
// // //     };
// // //   });
// // // }

// // // // ─── EXPENSE BREAKDOWN (voucher level) ───
// // // export async function getExpenseBreakdown({ month, year, date } = {}) {
// // //   const f = buildDateFilter({ month, year, date });

// // //   const sql = `
// // //     SELECT
// // //       H.ID,
// // //       H.VOUCHERNO,
// // //       H.DESCRIPTION,
// // //       SUM(L.CREDIT) AS AMT,
// // //       H.GL_ENTRY_DATE
// // //     FROM GLMASTER H
// // //     JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// // //     WHERE ${PAYMENT_WHERE}
// // //       ${f.sql}
// // //     GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
// // //     ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// // //   `;

// // //   return withConnection(async (conn) => {
// // //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// // //     const rows = result.rows ?? [];
// // //     const total = rows.reduce((sum, r) => sum + (Number(r.AMT) || 0), 0);
// // //     return { total, rows };
// // //   });
// // // }

// // // // ─── EXPENSE BY ACCOUNT (debit line er account) ───
// // // export async function getExpenseByAccount({ month, year, date } = {}) {
// // //   const f = buildDateFilter({ month, year, date });

// // //   const sql = `
// // //     SELECT
// // //       NVL(C.ACCOUNT_NAME, 'Unknown (' || L.CODE || ')') AS ACCOUNT_NAME,
// // //       SUM(L.DEBIT) AS TOTAL_AMT
// // //     FROM GLMASTER H
// // //     JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// // //     LEFT JOIN CHART_OF_ACCOUNT C ON C.ACCOUNT_ID = L.CODE
// // //     WHERE ${PAYMENT_WHERE}
// // //       AND L.DEBIT > 0
// // //       ${f.sql}
// // //     GROUP BY L.CODE, C.ACCOUNT_NAME
// // //     ORDER BY TOTAL_AMT DESC
// // //   `;

// // //   return withConnection(async (conn) => {
// // //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// // //     const rows = (result.rows || []).map((r) => ({
// // //       ACCOUNT_NAME: r.ACCOUNT_NAME,
// // //       AMT: r.TOTAL_AMT != null ? Number(r.TOTAL_AMT) : 0,
// // //     }));
// // //     return { rows };
// // //   });
// // // }

// // // // ─── EXPENSE BREAKDOWN SPLIT — Project vs Other (voucher per row) ───
// // // export async function getExpenseBreakdownSplit({ month, year, date } = {}) {
// // //   const f = buildDateFilter({ month, year, date });

// // //   const sql = `
// // //     SELECT
// // //       H.ID,
// // //       H.VOUCHERNO,
// // //       H.GL_ENTRY_DATE,
// // //       H.DESCRIPTION,
// // //       NVL(
// // //         MAX(CASE WHEN L.DEBIT > 0
// // //                  THEN NVL(C.ACCOUNT_NAME, 'Unknown (' || L.CODE || ')') END),
// // //         '—'
// // //       ) AS ACCOUNT_NAME,
// // //       MAX(CASE WHEN L.DEBIT > 0 AND UPPER(C.ACCOUNT_NAME) LIKE '%PROJECT%'
// // //                THEN 1 ELSE 0 END) AS IS_PROJECT,
// // //       SUM(L.CREDIT) AS AMT
// // //     FROM GLMASTER H
// // //     JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// // //     LEFT JOIN CHART_OF_ACCOUNT C ON C.ACCOUNT_ID = L.CODE
// // //     WHERE ${PAYMENT_WHERE}
// // //       ${f.sql}
// // //     GROUP BY H.ID, H.VOUCHERNO, H.GL_ENTRY_DATE, H.DESCRIPTION
// // //     ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// // //   `;

// // //   return withConnection(async (conn) => {
// // //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// // //     const allRows = result.rows ?? [];

// // //     const projectRows = [];
// // //     const otherRows = [];

// // //     allRows.forEach((row) => {
// // //       const entry = {
// // //         ID: row.ID,
// // //         VOUCHERNO: row.VOUCHERNO,
// // //         GL_ENTRY_DATE: row.GL_ENTRY_DATE,
// // //         DESCRIPTION: row.DESCRIPTION,
// // //         ACCOUNT_NAME: row.ACCOUNT_NAME,
// // //         AMT: row.AMT != null ? Number(row.AMT) : 0,
// // //       };
// // //       (Number(row.IS_PROJECT) === 1 ? projectRows : otherRows).push(entry);
// // //     });

// // //     return {
// // //       project: {
// // //         rows: projectRows,
// // //         total: projectRows.reduce((s, r) => s + r.AMT, 0),
// // //       },
// // //       other: {
// // //         rows: otherRows,
// // //         total: otherRows.reduce((s, r) => s + r.AMT, 0),
// // //       },
// // //     };
// // //   });
// // // }

// // import { withConnection } from "../../config/db.js";

// // // ─── GL_ENTRY_DATE diye date filter ───
// // function buildDateFilter({ month, year, date } = {}, col = "H.GL_ENTRY_DATE") {
// //   const binds = {};
// //   let sql = "";

// //   if (date) {
// //     binds.exact_date = date;
// //     sql = ` AND TRUNC(${col}) = TO_DATE(:exact_date, 'YYYY-MM-DD') `;
// //   } else if (month && year) {
// //     const mm = String(month).padStart(2, "0");
// //     binds.date_bv = `${mm}-${year}`;
// //     sql = `
// //       AND ${col} >= TO_DATE(:date_bv, 'MM-YYYY')
// //       AND ${col} <  ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
// //     `;
// //   } else if (year) {
// //     binds.year_start = `01-${year}`;
// //     binds.year_end = `01-${Number(year) + 1}`;
// //     sql = `
// //       AND ${col} >= TO_DATE(:year_start, 'MM-YYYY')
// //       AND ${col} <  TO_DATE(:year_end, 'MM-YYYY')
// //     `;
// //   } else if (month) {
// //     binds.month_bv = Number(month);
// //     sql = ` AND EXTRACT(MONTH FROM ${col}) = :month_bv `;
// //   }

// //   return { sql, binds };
// // }

// // // ⚠️ COA.FULL_PATH-e level gula ja diye alada kora, seta ekhane dao
// // const PATH_SEPARATOR = ">";

// // // Expense head-er under-er sudu child account (jar niche ar kono account nai)
// // const EXPENSE_CHILD_ACCOUNT = `
// //   UPPER(C.FULL_PATH) LIKE '%EXPENSE%'
// //   AND NOT EXISTS (
// //         SELECT 1
// //           FROM COA X
// //          WHERE INSTR(X.FULL_PATH, C.FULL_PATH) = 1
// //            AND LTRIM(SUBSTR(X.FULL_PATH, LENGTH(C.FULL_PATH) + 1)) LIKE '${PATH_SEPARATOR}%'
// //       )
// // `;

// // // reverse pair bad
// // const NOT_REVERSED = `
// //   NVL(H.TYPE, 'X') <> 'REVERSE'
// //   AND H.REF_REVERSE_ENTRY IS NULL
// // `;

// // // shob function ei same source use kore, tai total gula milbe
// // const EXPENSE_SOURCE = `
// //   GLMASTER H
// //   JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// //   JOIN COA C ON C.ACCOUNT_ID = L.CODE
// // `;

// // const EXPENSE_WHERE = `${EXPENSE_CHILD_ACCOUNT} AND ${NOT_REVERSED}`;

// // const EXPENSE_AMOUNT = "SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0))";

// // // ─── EXPENSE TOTAL ───
// // export async function getExpenseTotal({ month, year, date } = {}) {
// //   const f = buildDateFilter({ month, year, date });

// //   const sql = `
// //     SELECT NVL(${EXPENSE_AMOUNT}, 0) AS EXPENSE_TOTAL
// //     FROM ${EXPENSE_SOURCE}
// //     WHERE ${EXPENSE_WHERE}
// //       ${f.sql}
// //   `;

// //   return withConnection(async (conn) => {
// //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// //     const row = result.rows?.[0];
// //     return {
// //       total_expense: row?.EXPENSE_TOTAL != null ? Number(row.EXPENSE_TOTAL) : 0,
// //     };
// //   });
// // }

// // // ─── EXPENSE BREAKDOWN (voucher level) ───
// // export async function getExpenseBreakdown({ month, year, date } = {}) {
// //   const f = buildDateFilter({ month, year, date });

// //   const sql = `
// //     SELECT
// //       H.ID,
// //       H.VOUCHERNO,
// //       H.DESCRIPTION,
// //       ${EXPENSE_AMOUNT} AS AMT,
// //       H.GL_ENTRY_DATE
// //     FROM ${EXPENSE_SOURCE}
// //     WHERE ${EXPENSE_WHERE}
// //       ${f.sql}
// //     GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
// //     ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// //   `;

// //   return withConnection(async (conn) => {
// //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// //     const rows = result.rows ?? [];
// //     const total = rows.reduce((sum, r) => sum + (Number(r.AMT) || 0), 0);
// //     return { total, rows };
// //   });
// // }

// // // ─── EXPENSE BY ACCOUNT (debit line er account) ───
// // export async function getExpenseByAccount({ month, year, date } = {}) {
// //   const f = buildDateFilter({ month, year, date });

// //   // sob expense child account asbe, transaction na thakle 0
// //   const sql = `
// //     SELECT
// //       NVL(A.ACCOUNT_NAME, C.FULL_PATH) AS ACCOUNT_NAME,
// //       NVL(T.TOTAL_AMT, 0) AS TOTAL_AMT
// //     FROM COA C
// //     LEFT JOIN CHART_OF_ACCOUNT A ON A.ACCOUNT_ID = C.ACCOUNT_ID
// //     LEFT JOIN (
// //       SELECT L.CODE, ${EXPENSE_AMOUNT} AS TOTAL_AMT
// //       FROM GLMASTER H
// //       JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// //       WHERE ${NOT_REVERSED}
// //         ${f.sql}
// //       GROUP BY L.CODE
// //     ) T ON T.CODE = C.ACCOUNT_ID
// //     WHERE ${EXPENSE_CHILD_ACCOUNT}
// //     ORDER BY TOTAL_AMT DESC, ACCOUNT_NAME
// //   `;

// //   return withConnection(async (conn) => {
// //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// //     const rows = (result.rows || []).map((r) => ({
// //       ACCOUNT_NAME: r.ACCOUNT_NAME,
// //       AMT: r.TOTAL_AMT != null ? Number(r.TOTAL_AMT) : 0,
// //     }));
// //     return { rows };
// //   });
// // }

// // // ─── EXPENSE BREAKDOWN SPLIT — Project vs Other (voucher per row) ───
// // export async function getExpenseBreakdownSplit({ month, year, date } = {}) {
// //   const f = buildDateFilter({ month, year, date });

// //   const sql = `
// //     SELECT
// //       H.ID,
// //       H.VOUCHERNO,
// //       H.GL_ENTRY_DATE,
// //       H.DESCRIPTION,
// //       MAX(NVL(A.ACCOUNT_NAME, C.FULL_PATH)) AS ACCOUNT_NAME,
// //       MAX(CASE WHEN UPPER(A.ACCOUNT_NAME) LIKE '%PROJECT%'
// //                THEN 1 ELSE 0 END) AS IS_PROJECT,
// //       ${EXPENSE_AMOUNT} AS AMT
// //     FROM ${EXPENSE_SOURCE}
// //     LEFT JOIN CHART_OF_ACCOUNT A ON A.ACCOUNT_ID = L.CODE
// //     WHERE ${EXPENSE_WHERE}
// //       ${f.sql}
// //     GROUP BY H.ID, H.VOUCHERNO, H.GL_ENTRY_DATE, H.DESCRIPTION
// //     ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// //   `;

// //   return withConnection(async (conn) => {
// //     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
// //     const allRows = result.rows ?? [];

// //     const projectRows = [];
// //     const otherRows = [];

// //     allRows.forEach((row) => {
// //       const entry = {
// //         ID: row.ID,
// //         VOUCHERNO: row.VOUCHERNO,
// //         GL_ENTRY_DATE: row.GL_ENTRY_DATE,
// //         DESCRIPTION: row.DESCRIPTION,
// //         ACCOUNT_NAME: row.ACCOUNT_NAME,
// //         AMT: row.AMT != null ? Number(row.AMT) : 0,
// //       };
// //       (Number(row.IS_PROJECT) === 1 ? projectRows : otherRows).push(entry);
// //     });

// //     return {
// //       project: {
// //         rows: projectRows,
// //         total: projectRows.reduce((s, r) => s + r.AMT, 0),
// //       },
// //       other: {
// //         rows: otherRows,
// //         total: otherRows.reduce((s, r) => s + r.AMT, 0),
// //       },
// //     };
// //   });
// // }

// import { withConnection } from "../../config/db.js";

// // ─── GL_ENTRY_DATE diye date filter ───
// function buildDateFilter({ month, year, date } = {}, col = "H.GL_ENTRY_DATE") {
//   const binds = {};
//   let sql = "";

//   if (date) {
//     binds.exact_date = date;
//     sql = ` AND TRUNC(${col}) = TO_DATE(:exact_date, 'YYYY-MM-DD') `;
//   } else if (month && year) {
//     const mm = String(month).padStart(2, "0");
//     binds.date_bv = `${mm}-${year}`;
//     sql = `
//       AND ${col} >= TO_DATE(:date_bv, 'MM-YYYY')
//       AND ${col} <  ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
//     `;
//   } else if (year) {
//     binds.year_start = `01-${year}`;
//     binds.year_end = `01-${Number(year) + 1}`;
//     sql = `
//       AND ${col} >= TO_DATE(:year_start, 'MM-YYYY')
//       AND ${col} <  TO_DATE(:year_end, 'MM-YYYY')
//     `;
//   } else if (month) {
//     binds.month_bv = Number(month);
//     sql = ` AND EXTRACT(MONTH FROM ${col}) = :month_bv `;
//   }

//   return { sql, binds };
// }

// // Expense = account code '5' diye shuru
// const EXPENSE_CODE_FILTER = `TO_CHAR(L.CODE) LIKE '5%'`;

// // Cancelled invoice-er journal bad
// const NOT_CANCELLED = `
//   NOT EXISTS (
//     SELECT 1
//       FROM XX_AP_INVOICE_H_T IH, XX_AP_JOURNAL_H_T JH
//      WHERE IH.INVOICE_ID = JH.SOURCE_ID
//        AND JH.JOURNAL_NO = H.VOUCHERNO
//        AND UPPER(IH.STATUS) LIKE 'CANCEL%'
//   )
// `;

// const EXPENSE_WHERE = `${EXPENSE_CODE_FILTER} AND ${NOT_CANCELLED}`;

// const EXPENSE_SOURCE = `
//   GLMASTER H
//   JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// `;

// const EXPENSE_AMOUNT = "SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0))";

// // ─── EXPENSE TOTAL ───
// export async function getExpenseTotal({ month, year, date } = {}) {
//   const f = buildDateFilter({ month, year, date });

//   const sql = `
//     SELECT NVL(${EXPENSE_AMOUNT}, 0) AS EXPENSE_TOTAL
//     FROM ${EXPENSE_SOURCE}
//     WHERE ${EXPENSE_WHERE}
//       ${f.sql}
//   `;

//   return withConnection(async (conn) => {
//     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
//     const row = result.rows?.[0];
//     return {
//       total_expense: row?.EXPENSE_TOTAL != null ? Number(row.EXPENSE_TOTAL) : 0,
//     };
//   });
// }

// // ─── EXPENSE BREAKDOWN (voucher level) ───
// export async function getExpenseBreakdown({ month, year, date } = {}) {
//   const f = buildDateFilter({ month, year, date });

//   const sql = `
//     SELECT
//       H.ID,
//       H.VOUCHERNO,
//       H.DESCRIPTION,
//       ${EXPENSE_AMOUNT} AS AMT,
//       H.GL_ENTRY_DATE
//     FROM ${EXPENSE_SOURCE}
//     WHERE ${EXPENSE_WHERE}
//       ${f.sql}
//     GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
//     ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
//   `;

//   return withConnection(async (conn) => {
//     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
//     const rows = result.rows ?? [];
//     const total = rows.reduce((sum, r) => sum + (Number(r.AMT) || 0), 0);
//     return { total, rows };
//   });
// }

// // ─── EXPENSE BY ACCOUNT (transaction na thakle 0) ───
// export async function getExpenseByAccount({ month, year, date } = {}) {
//   const f = buildDateFilter({ month, year, date });

//   const sql = `
//     SELECT
//       NVL(A.ACCOUNT_NAME, TO_CHAR(A.ACCOUNT_ID)) AS ACCOUNT_NAME,
//       NVL(T.TOTAL_AMT, 0) AS TOTAL_AMT
//     FROM CHART_OF_ACCOUNT A
//     LEFT JOIN (
//       SELECT L.CODE, ${EXPENSE_AMOUNT} AS TOTAL_AMT
//       FROM ${EXPENSE_SOURCE}
//       WHERE ${EXPENSE_WHERE}
//         ${f.sql}
//       GROUP BY L.CODE
//     ) T ON T.CODE = A.ACCOUNT_ID
//     WHERE TO_CHAR(A.ACCOUNT_ID) LIKE '5%'
//     ORDER BY TOTAL_AMT DESC, ACCOUNT_NAME
//   `;

//   return withConnection(async (conn) => {
//     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
//     const rows = (result.rows || []).map((r) => ({
//       ACCOUNT_NAME: r.ACCOUNT_NAME,
//       AMT: r.TOTAL_AMT != null ? Number(r.TOTAL_AMT) : 0,
//     }));
//     return { rows };
//   });
// }

// // ─── EXPENSE BREAKDOWN SPLIT — Project vs Other ───
// export async function getExpenseBreakdownSplit({ month, year, date } = {}) {
//   const f = buildDateFilter({ month, year, date });

//   const sql = `
//     SELECT
//       H.ID,
//       H.VOUCHERNO,
//       H.GL_ENTRY_DATE,
//       H.DESCRIPTION,
//       MAX(NVL(A.ACCOUNT_NAME, TO_CHAR(L.CODE))) AS ACCOUNT_NAME,
//       MAX(CASE WHEN UPPER(A.ACCOUNT_NAME) LIKE '%PROJECT%'
//                THEN 1 ELSE 0 END) AS IS_PROJECT,
//       ${EXPENSE_AMOUNT} AS AMT
//     FROM ${EXPENSE_SOURCE}
//     LEFT JOIN CHART_OF_ACCOUNT A ON A.ACCOUNT_ID = L.CODE
//     WHERE ${EXPENSE_WHERE}
//       ${f.sql}
//     GROUP BY H.ID, H.VOUCHERNO, H.GL_ENTRY_DATE, H.DESCRIPTION
//     ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
//   `;

//   return withConnection(async (conn) => {
//     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
//     const allRows = result.rows ?? [];

//     const projectRows = [];
//     const otherRows = [];

//     allRows.forEach((row) => {
//       const entry = {
//         ID: row.ID,
//         VOUCHERNO: row.VOUCHERNO,
//         GL_ENTRY_DATE: row.GL_ENTRY_DATE,
//         DESCRIPTION: row.DESCRIPTION,
//         ACCOUNT_NAME: row.ACCOUNT_NAME,
//         AMT: row.AMT != null ? Number(row.AMT) : 0,
//       };
//       (Number(row.IS_PROJECT) === 1 ? projectRows : otherRows).push(entry);
//     });

//     return {
//       project: {
//         rows: projectRows,
//         total: projectRows.reduce((s, r) => s + r.AMT, 0),
//       },
//       other: {
//         rows: otherRows,
//         total: otherRows.reduce((s, r) => s + r.AMT, 0),
//       },
//     };
//   });
// }

// // ─── MONTHLY EXPENSE REPORT (ROLLUP: Voucher / Month Total / Grand Total) ───
// export async function getExpenseMonthlyReport({ month, year, date } = {}) {
//   const f = buildDateFilter({ month, year, date });

//   const sql = `
//     SELECT TO_CHAR(TRUNC(H.GL_ENTRY_DATE,'MM'),'MON-YYYY') AS EXP_MONTH,
//            H.VOUCHERNO,
//            H.GL_ENTRY_DATE,
//            H.DESCRIPTION,
//            ${EXPENSE_AMOUNT} AS AMOUNT,
//            CASE
//              WHEN GROUPING(TRUNC(H.GL_ENTRY_DATE,'MM')) = 1 THEN 'Grand Total'
//              WHEN GROUPING(H.VOUCHERNO) = 1 THEN 'Month Total'
//              ELSE 'Voucher'
//            END AS ROW_TYPE
//       FROM ${EXPENSE_SOURCE}
//      WHERE ${EXPENSE_WHERE}
//        ${f.sql}
//      GROUP BY ROLLUP (TRUNC(H.GL_ENTRY_DATE,'MM'),
//                       (H.VOUCHERNO, H.GL_ENTRY_DATE, H.DESCRIPTION))
//      ORDER BY TRUNC(H.GL_ENTRY_DATE,'MM') NULLS LAST,
//               GROUPING(H.VOUCHERNO),
//               H.GL_ENTRY_DATE,
//               H.VOUCHERNO
//   `;

//   return withConnection(async (conn) => {
//     const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
//     const rows = (result.rows ?? []).map((r) => ({
//       ...r,
//       AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
//     }));
//     const grand = rows.find((r) => r.ROW_TYPE === "Grand Total");
//     return { total: grand ? grand.AMOUNT : 0, rows };
//   });
// }
import { withConnection } from "../../config/db.js";

// ─── GL_ENTRY_DATE diye date filter ───
function buildDateFilter({ month, year, date } = {}, col = "H.GL_ENTRY_DATE") {
  const binds = {};
  let sql = "";

  if (date) {
    binds.exact_date = date;
    sql = ` AND TRUNC(${col}) = TO_DATE(:exact_date, 'YYYY-MM-DD') `;
  } else if (month && year) {
    const mm = String(month).padStart(2, "0");
    binds.date_bv = `${mm}-${year}`;
    sql = `
      AND ${col} >= TO_DATE(:date_bv, 'MM-YYYY')
      AND ${col} <  ADD_MONTHS(TO_DATE(:date_bv, 'MM-YYYY'), 1)
    `;
  } else if (year) {
    binds.year_start = `01-${year}`;
    binds.year_end = `01-${Number(year) + 1}`;
    sql = `
      AND ${col} >= TO_DATE(:year_start, 'MM-YYYY')
      AND ${col} <  TO_DATE(:year_end, 'MM-YYYY')
    `;
  } else if (month) {
    binds.month_bv = Number(month);
    sql = ` AND EXTRACT(MONTH FROM ${col}) = :month_bv `;
  }

  return { sql, binds };
}

// Expense = account code '5' diye shuru
const EXPENSE_CODE_FILTER = `TO_CHAR(L.CODE) LIKE '5%'`;

// Cancelled / Partially Paid invoice-er journal bad
const NOT_CANCELLED = `
  NOT EXISTS (
    SELECT 1
      FROM XX_AP_INVOICE_H_T IH, XX_AP_JOURNAL_H_T JH
     WHERE IH.INVOICE_ID = JH.SOURCE_ID
       AND JH.JOURNAL_NO = H.VOUCHERNO
       AND IH.STATUS IN ('Cancelled', 'Partially Paid')
  )
`;

const EXPENSE_WHERE = `${EXPENSE_CODE_FILTER} AND ${NOT_CANCELLED}`;

const EXPENSE_SOURCE = `
  GLMASTER H
  JOIN GLDETAILS L ON L.GLMASTERID = H.ID
`;

const EXPENSE_AMOUNT = "SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0))";

// ─── EXPENSE TOTAL ───
export async function getExpenseTotal({ month, year, date } = {}) {
  const f = buildDateFilter({ month, year, date });

  const sql = `
    SELECT NVL(${EXPENSE_AMOUNT}, 0) AS EXPENSE_TOTAL
    FROM ${EXPENSE_SOURCE}
    WHERE ${EXPENSE_WHERE}
      ${f.sql}
  `;

  return withConnection(async (conn) => {
    const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
    const row = result.rows?.[0];
    return {
      total_expense: row?.EXPENSE_TOTAL != null ? Number(row.EXPENSE_TOTAL) : 0,
    };
  });
}

// ─── EXPENSE BREAKDOWN (voucher level) ───
export async function getExpenseBreakdown({ month, year, date } = {}) {
  const f = buildDateFilter({ month, year, date });

  const sql = `
    SELECT
      H.ID,
      H.VOUCHERNO,
      H.DESCRIPTION,
      ${EXPENSE_AMOUNT} AS AMT,
      H.GL_ENTRY_DATE
    FROM ${EXPENSE_SOURCE}
    WHERE ${EXPENSE_WHERE}
      ${f.sql}
    GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
    ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
  `;

  return withConnection(async (conn) => {
    const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
    const rows = result.rows ?? [];
    const total = rows.reduce((sum, r) => sum + (Number(r.AMT) || 0), 0);
    return { total, rows };
  });
}

// ─── EXPENSE BY ACCOUNT (transaction na thakle 0) ───
export async function getExpenseByAccount({ month, year, date } = {}) {
  const f = buildDateFilter({ month, year, date });

  const sql = `
    SELECT
      NVL(A.ACCOUNT_NAME, TO_CHAR(A.ACCOUNT_ID)) AS ACCOUNT_NAME,
      NVL(T.TOTAL_AMT, 0) AS TOTAL_AMT
    FROM CHART_OF_ACCOUNT A
    LEFT JOIN (
      SELECT L.CODE, ${EXPENSE_AMOUNT} AS TOTAL_AMT
      FROM ${EXPENSE_SOURCE}
      WHERE ${EXPENSE_WHERE}
        ${f.sql}
      GROUP BY L.CODE
    ) T ON T.CODE = A.ACCOUNT_ID
    WHERE TO_CHAR(A.ACCOUNT_ID) LIKE '5%'
    ORDER BY TOTAL_AMT DESC, ACCOUNT_NAME
  `;

  return withConnection(async (conn) => {
    const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
    const rows = (result.rows || []).map((r) => ({
      ACCOUNT_NAME: r.ACCOUNT_NAME,
      AMT: r.TOTAL_AMT != null ? Number(r.TOTAL_AMT) : 0,
    }));
    return { rows };
  });
}

// ─── EXPENSE BREAKDOWN SPLIT — Project vs Other ───
export async function getExpenseBreakdownSplit({ month, year, date } = {}) {
  const f = buildDateFilter({ month, year, date });

  const sql = `
    SELECT
      H.ID,
      H.VOUCHERNO,
      H.GL_ENTRY_DATE,
      H.DESCRIPTION,
      MAX(NVL(A.ACCOUNT_NAME, TO_CHAR(L.CODE))) AS ACCOUNT_NAME,
      MAX(CASE WHEN UPPER(A.ACCOUNT_NAME) LIKE '%PROJECT%'
               THEN 1 ELSE 0 END) AS IS_PROJECT,
      ${EXPENSE_AMOUNT} AS AMT
    FROM ${EXPENSE_SOURCE}
    LEFT JOIN CHART_OF_ACCOUNT A ON A.ACCOUNT_ID = L.CODE
    WHERE ${EXPENSE_WHERE}
      ${f.sql}
    GROUP BY H.ID, H.VOUCHERNO, H.GL_ENTRY_DATE, H.DESCRIPTION
    ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
  `;

  return withConnection(async (conn) => {
    const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
    const allRows = result.rows ?? [];

    const projectRows = [];
    const otherRows = [];

    allRows.forEach((row) => {
      const entry = {
        ID: row.ID,
        VOUCHERNO: row.VOUCHERNO,
        GL_ENTRY_DATE: row.GL_ENTRY_DATE,
        DESCRIPTION: row.DESCRIPTION,
        ACCOUNT_NAME: row.ACCOUNT_NAME,
        AMT: row.AMT != null ? Number(row.AMT) : 0,
      };
      (Number(row.IS_PROJECT) === 1 ? projectRows : otherRows).push(entry);
    });

    return {
      project: {
        rows: projectRows,
        total: projectRows.reduce((s, r) => s + r.AMT, 0),
      },
      other: {
        rows: otherRows,
        total: otherRows.reduce((s, r) => s + r.AMT, 0),
      },
    };
  });
}

// ─── MONTHLY EXPENSE REPORT (ROLLUP: Voucher / Month Total / Grand Total) ───
export async function getExpenseMonthlyReport({ month, year, date } = {}) {
  const f = buildDateFilter({ month, year, date });

  const sql = `
    SELECT TO_CHAR(TRUNC(H.GL_ENTRY_DATE,'MM'),'MON-YYYY') AS EXP_MONTH,
           H.VOUCHERNO,
           H.GL_ENTRY_DATE,
           H.DESCRIPTION,
           ${EXPENSE_AMOUNT} AS AMOUNT,
           CASE
             WHEN GROUPING(TRUNC(H.GL_ENTRY_DATE,'MM')) = 1 THEN 'Grand Total'
             WHEN GROUPING(H.VOUCHERNO) = 1 THEN 'Month Total'
             ELSE 'Voucher'
           END AS ROW_TYPE
      FROM ${EXPENSE_SOURCE}
     WHERE ${EXPENSE_WHERE}
       ${f.sql}
     GROUP BY ROLLUP (TRUNC(H.GL_ENTRY_DATE,'MM'),
                      (H.VOUCHERNO, H.GL_ENTRY_DATE, H.DESCRIPTION))
     ORDER BY TRUNC(H.GL_ENTRY_DATE,'MM') NULLS LAST,
              GROUPING(H.VOUCHERNO),
              H.GL_ENTRY_DATE,
              H.VOUCHERNO
  `;

  return withConnection(async (conn) => {
    const result = await conn.execute(sql, f.binds, { outFormat: 4002 });
    const rows = (result.rows ?? []).map((r) => ({
      ...r,
      AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
    }));
    const grand = rows.find((r) => r.ROW_TYPE === "Grand Total");
    return { total: grand ? grand.AMOUNT : 0, rows };
  });
}