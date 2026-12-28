// // import { getConnection } from '../../config/db.js';
// // import oracledb from 'oracledb';

// // // Income Statement - Income/Revenue/Sales accounts breakdown
// // export const getIncomeStatement = async (fromDate, toDate) => {
// //   const conn = await getConnection();
// //   try {
// //     const sql = `
// //       SELECT
// //              C.FULL_PATH ACCOUNT_HEAD,
// //              SUM(NVL(L.CREDIT,0) - NVL(L.DEBIT,0)) AMOUNT
// //         FROM GLMASTER H
// //         JOIN GLDETAILS L ON H.ID = L.GLMASTERID
// //         JOIN COA C ON L.CODE = C.ACCOUNT_ID
// //        WHERE H.GL_ENTRY_DATE BETWEEN :P_FROM_DATE AND :P_TO_DATE
// //          AND (
// //                 UPPER(C.FULL_PATH) LIKE '%INCOME%'
// //              OR UPPER(C.FULL_PATH) LIKE '%REVENUE%'
// //              OR UPPER(C.FULL_PATH) LIKE '%SALES%'
// //              )
// //        GROUP BY C.FULL_PATH
// //        ORDER BY C.FULL_PATH
// //     `;

// //     const binds = {
// //       P_FROM_DATE: new Date(fromDate),
// //       P_TO_DATE: new Date(toDate),
// //     };

// //     const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
// //     return result.rows;
// //   } finally {
// //     await conn.close();
// //   }
// // };

// // // Expense Statement - Expense accounts breakdown
// // // Expense Statement - Expense accounts breakdown (cancelled invoice bad)
// // // Expense Statement - Expense accounts breakdown (Cancelled / Partially Paid invoice bad)
// // export const getExpenseStatement = async (fromDate, toDate) => {
// //   const conn = await getConnection();
// //   try {
// //     const sql = `
// //       SELECT '> Expense > ' ||
// //              CASE
// //                   WHEN TO_CHAR(L.CODE) LIKE '514%' THEN 'Cattle Details > '
// //                   WHEN TO_CHAR(L.CODE) LIKE '515%' THEN 'Chicken Details > '
// //                   ELSE ''
// //              END || TRIM(C.ACCOUNT_NAME)                          AS ACCOUNT_HEAD,
// //              SUM(NVL(L.DEBIT,0) - NVL(L.CREDIT,0))                AS AMOUNT,
// //              SUM(SUM(NVL(L.DEBIT,0) - NVL(L.CREDIT,0))) OVER ()   AS TOTAL_EXPENSE
// //         FROM GLMASTER H
// //         JOIN GLDETAILS L          ON L.GLMASTERID = H.ID
// //         JOIN CHART_OF_ACCOUNT C   ON C.ACCOUNT_ID = L.CODE
// //        WHERE TO_CHAR(L.CODE) LIKE '5%'
// //          AND H.GL_ENTRY_DATE >= :P_FROM_DATE
// //          AND H.GL_ENTRY_DATE <= :P_TO_DATE
// //          AND NOT EXISTS (SELECT 1
// //                            FROM XX_AP_INVOICE_H_T IH
// //                            JOIN XX_AP_JOURNAL_H_T JH ON JH.SOURCE_ID = IH.INVOICE_ID
// //                           WHERE JH.JOURNAL_NO = H.VOUCHERNO
// //                             AND IH.STATUS IN ('Cancelled', 'Partially Paid'))
// //        GROUP BY L.CODE, C.ACCOUNT_NAME
// //        ORDER BY L.CODE
// //     `;

// //     const binds = {
// //       P_FROM_DATE: new Date(fromDate),
// //       P_TO_DATE: new Date(toDate),
// //     };

// //     const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
// //     return result.rows;
// //   } finally {
// //     await conn.close();
// //   }
// // };

// import { getConnection } from '../../config/db.js';
// import oracledb from 'oracledb';

// // Income Statement - Income/Revenue/Sales accounts breakdown
// export const getIncomeStatement = async (fromDate, toDate) => {
//   const conn = await getConnection();
//   try {
//     const sql = `
//       SELECT
//              C.FULL_PATH ACCOUNT_HEAD,
//              SUM(NVL(L.CREDIT,0) - NVL(L.DEBIT,0)) AMOUNT
//         FROM GLMASTER H
//         JOIN GLDETAILS L ON H.ID = L.GLMASTERID
//         JOIN COA C ON L.CODE = C.ACCOUNT_ID
//        WHERE H.GL_ENTRY_DATE >= TO_DATE(:P_FROM_DATE, 'YYYY-MM-DD')
//          AND H.GL_ENTRY_DATE <  TO_DATE(:P_TO_DATE, 'YYYY-MM-DD') + 1
//          AND (
//                 UPPER(C.FULL_PATH) LIKE '%INCOME%'
//              OR UPPER(C.FULL_PATH) LIKE '%REVENUE%'
//              OR UPPER(C.FULL_PATH) LIKE '%SALES%'
//              )
//        GROUP BY C.FULL_PATH
//        ORDER BY C.FULL_PATH
//     `;
//     const binds = { P_FROM_DATE: fromDate, P_TO_DATE: toDate };
//     const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//     return result.rows;
//   } finally {
//     await conn.close();
//   }
// };

// // Expense Statement - chart of accounts head wise, accounts under each head
// // (Cancelled / Partially Paid invoice excluded)
// export const getExpenseStatement = async (fromDate, toDate) => {
//   const conn = await getConnection();
//   try {
//     const sql = `
//       SELECT L.CODE,
//              H.ID                                                     AS GL_ID,
//              H.VOUCHERNO,
//              TO_CHAR(H.GL_ENTRY_DATE, 'DD-MM-YYYY')                   AS GL_DATE,
//              NVL(A.FULL_PATH, '> Expense > ' || TRIM(C.ACCOUNT_NAME)) AS FULL_PATH,
//              SUM(NVL(L.DEBIT,0) - NVL(L.CREDIT,0))                    AS AMOUNT
//         FROM GLMASTER H
//         JOIN GLDETAILS L          ON L.GLMASTERID = H.ID
//         JOIN CHART_OF_ACCOUNT C   ON C.ACCOUNT_ID = L.CODE
//         LEFT JOIN COA A           ON A.ACCOUNT_ID = L.CODE
//        WHERE TO_CHAR(L.CODE) LIKE '5%'
//          AND H.GL_ENTRY_DATE >= TO_DATE(:P_FROM_DATE, 'YYYY-MM-DD')
//          AND H.GL_ENTRY_DATE <  TO_DATE(:P_TO_DATE, 'YYYY-MM-DD') + 1
//          AND NOT EXISTS (SELECT 1
//                            FROM XX_AP_INVOICE_H_T IH
//                            JOIN XX_AP_JOURNAL_H_T JH ON JH.SOURCE_ID = IH.INVOICE_ID
//                           WHERE JH.JOURNAL_NO = H.VOUCHERNO
//                             AND IH.STATUS IN ('Cancelled', 'Partially Paid'))
//        GROUP BY L.CODE, A.FULL_PATH, C.ACCOUNT_NAME, H.ID, H.VOUCHERNO, H.GL_ENTRY_DATE
//        ORDER BY FULL_PATH, H.GL_ENTRY_DATE, H.VOUCHERNO
//     `;
//     const binds = { P_FROM_DATE: fromDate, P_TO_DATE: toDate };
//     const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });

//     const heads = new Map();
//     for (const r of result.rows) {
//       // ['Expense', head, child, ...]
//       const parts = r.FULL_PATH.split('>').map((p) => p.trim()).filter(Boolean);
//       const name = parts[1] ?? parts[0];
//       if (!heads.has(name)) {
//         heads.set(name, { CODE: name, ACCOUNT_HEAD: parts.slice(0, 2).map((p) => `> ${p}`).join(' '), AMOUNT: 0, DETAILS: [] });
//       }
//       const head = heads.get(name);
//       const amount = Number(r.AMOUNT ?? 0);
//       head.AMOUNT += amount;
//       head.DETAILS.push({
//         KEY: `${r.GL_ID}-${r.CODE}`,
//         GL_DATE: r.GL_DATE,
//         VOUCHERNO: r.VOUCHERNO,
//         // posted directly on the head -> show the head name itself
//         ACCOUNT_NAME: parts.slice(2).join(' > ') || name,
//         AMOUNT: amount,
//       });
//     }

//     return [...heads.values()];
//   } finally {
//     await conn.close();
//   }
// };

import { getConnection } from '../../config/db.js';
import oracledb from 'oracledb';

// Income Statement - Income/Revenue/Sales accounts breakdown
export const getIncomeStatement = async (fromDate, toDate) => {
  const conn = await getConnection();
  try {
    const sql = `
      SELECT
             C.FULL_PATH ACCOUNT_HEAD,
             SUM(NVL(L.CREDIT,0) - NVL(L.DEBIT,0)) AMOUNT
        FROM GLMASTER H
        JOIN GLDETAILS L ON H.ID = L.GLMASTERID
        JOIN COA C ON L.CODE = C.ACCOUNT_ID
       WHERE H.GL_ENTRY_DATE >= TO_DATE(:P_FROM_DATE, 'YYYY-MM-DD')
         AND H.GL_ENTRY_DATE <  TO_DATE(:P_TO_DATE, 'YYYY-MM-DD') + 1
         AND (
                UPPER(C.FULL_PATH) LIKE '%INCOME%'
             OR UPPER(C.FULL_PATH) LIKE '%REVENUE%'
             OR UPPER(C.FULL_PATH) LIKE '%SALES%'
             )
       GROUP BY C.FULL_PATH
       ORDER BY C.FULL_PATH
    `;
    const binds = { P_FROM_DATE: fromDate, P_TO_DATE: toDate };
    const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return result.rows;
  } finally {
    await conn.close();
  }
};

// Expense Statement - same rows as the original query + voucher details
// (Cancelled / Partially Paid invoice excluded)
export const getExpenseStatement = async (fromDate, toDate) => {
  const conn = await getConnection();
  try {
    const sql = `
      SELECT L.CODE,
             '> Expense > ' ||
             CASE
                  WHEN TO_CHAR(L.CODE) LIKE '514%' THEN 'Cattle Details > '
                  WHEN TO_CHAR(L.CODE) LIKE '515%' THEN 'Chicken Details > '
                  ELSE ''
             END || TRIM(C.ACCOUNT_NAME)             AS ACCOUNT_HEAD,
             TRIM(C.ACCOUNT_NAME)                    AS ACCOUNT_NAME,
             H.ID                                    AS GL_ID,
             H.VOUCHERNO,
             TO_CHAR(H.GL_ENTRY_DATE, 'DD-MM-YYYY')  AS GL_DATE,
             NVL(L.DESCRIPTION, H.DESCRIPTION)       AS DESCRIPTION,
             SUM(NVL(L.DEBIT,0) - NVL(L.CREDIT,0))   AS AMOUNT
        FROM GLMASTER H
        JOIN GLDETAILS L          ON L.GLMASTERID = H.ID
        JOIN CHART_OF_ACCOUNT C   ON C.ACCOUNT_ID = L.CODE
       WHERE TO_CHAR(L.CODE) LIKE '5%'
         AND H.GL_ENTRY_DATE >= TO_DATE(:P_FROM_DATE, 'YYYY-MM-DD')
         AND H.GL_ENTRY_DATE <  TO_DATE(:P_TO_DATE, 'YYYY-MM-DD') + 1
         AND NOT EXISTS (SELECT 1
                           FROM XX_AP_INVOICE_H_T IH
                           JOIN XX_AP_JOURNAL_H_T JH ON JH.SOURCE_ID = IH.INVOICE_ID
                          WHERE JH.JOURNAL_NO = H.VOUCHERNO
                            AND IH.STATUS IN ('Cancelled', 'Partially Paid'))
       GROUP BY L.CODE, C.ACCOUNT_NAME, H.ID, H.VOUCHERNO, H.GL_ENTRY_DATE,
                NVL(L.DESCRIPTION, H.DESCRIPTION)
       ORDER BY L.CODE, H.GL_ENTRY_DATE, H.VOUCHERNO
    `;
    const binds = { P_FROM_DATE: fromDate, P_TO_DATE: toDate };
    const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });

    const heads = new Map();
    for (const r of result.rows) {
      if (!heads.has(r.CODE)) {
        heads.set(r.CODE, { CODE: r.CODE, ACCOUNT_HEAD: r.ACCOUNT_HEAD, AMOUNT: 0, DETAILS: [] });
      }
      const head = heads.get(r.CODE);
      const amount = Number(r.AMOUNT ?? 0);
      head.AMOUNT += amount;
      head.DETAILS.push({
        KEY: `${r.GL_ID}-${head.DETAILS.length}`,
        GL_DATE: r.GL_DATE,
        VOUCHERNO: r.VOUCHERNO,
        ACCOUNT_NAME: r.ACCOUNT_NAME,
        DESCRIPTION: r.DESCRIPTION,
        AMOUNT: amount,
      });
    }
    return [...heads.values()];
  } finally {
    await conn.close();
  }
};