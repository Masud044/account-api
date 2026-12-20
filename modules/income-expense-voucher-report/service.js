// // // // import oracledb from 'oracledb';
// // // // import { getConnection } from '../../config/db.js';


// // // // export async function getExpenseReport(startDate, endDate) {
// // // //   let connection;
// // // //   try {
// // // //     connection = await getConnection();

// // // //     let query = `
// // // //       SELECT ID,
// // // //              VOUCHERNO,
// // // //              DESCRIPTION,
// // // //              GL_ENTRY_DATE,
// // // //              DESCRIPTION || ' (' || CODE || ')' AS DESCRIPTION_WITH_CODE,
// // // //              DEBIT AMOUNT
// // // //       FROM GLDATA
// // // //       WHERE DEBIT > 0
// // // //         AND UPPER(VOUCHER_TYPE) = 'EXPENSE'
// // // //     `;

// // // //     const binds = {};

// // // //     if (startDate) {
// // // //       query += ` AND GL_ENTRY_DATE >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
// // // //       binds.startDate = startDate;
// // // //     }

// // // //     if (endDate) {
// // // //       query += ` AND GL_ENTRY_DATE <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
// // // //       binds.endDate = endDate;
// // // //     }

// // // //     query += ` ORDER BY GL_ENTRY_DATE DESC, ID DESC`;

// // // //     const result = await connection.execute(
// // // //       query,
// // // //       binds,
// // // //       { outFormat: oracledb.OUT_FORMAT_OBJECT }
// // // //     );

// // // //     return result.rows;
// // // //   } finally {
// // // //     if (connection) {
// // // //       try {
// // // //         await connection.close();
// // // //       } catch (err) {
// // // //         console.error('Error closing connection:', err);
// // // //       }
// // // //     }
// // // //   }
// // // // }



// // // // export async function getIncomeReport(startDate, endDate) {
// // // //   let connection;
// // // //   try {
// // // //     connection = await getConnection();

// // // //     let query = `
// // // //       SELECT ID,
// // // //              VOUCHERNO,
// // // //              DESCRIPTION,
// // // //              GL_ENTRY_DATE,
// // // //              DESCRIPTION || ' (' || CODE || ')' AS DESCRIPTION_WITH_CODE,
// // // //              CREDIT AMOUNT
// // // //       FROM GLDATA
// // // //       WHERE CREDIT > 0
// // // //         AND UPPER(VOUCHER_TYPE) = 'INCOME'
// // // //     `;

// // // //     const binds = {};

// // // //     if (startDate) {
// // // //       query += ` AND GL_ENTRY_DATE >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
// // // //       binds.startDate = startDate;
// // // //     }

// // // //     if (endDate) {
// // // //       query += ` AND GL_ENTRY_DATE <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
// // // //       binds.endDate = endDate;
// // // //     }

// // // //     query += ` ORDER BY GL_ENTRY_DATE DESC, ID DESC`;

// // // //     const result = await connection.execute(
// // // //       query,
// // // //       binds,
// // // //       { outFormat: oracledb.OUT_FORMAT_OBJECT }
// // // //     );

// // // //     return result.rows;
// // // //   } finally {
// // // //     if (connection) {
// // // //       try {
// // // //         await connection.close();
// // // //       } catch (err) {
// // // //         console.error('Error closing connection:', err);
// // // //       }
// // // //     }
// // // //   }
// // // // }

// // // import oracledb from 'oracledb';
// // // import { getConnection } from '../../config/db.js';

// // // // Dashboard er shathe same voucher type
// // // const EXPENSE_VOUCHER_TYPE = 2;
// // // const INCOME_VOUCHER_TYPE = 1; // TODO: dashboard er income service er voucher type diye confirm koro

// // // // Reverse pair + refunded entry bad
// // // const BASE_WHERE = `
// // //   H.VOUCHER_TYPE = :voucherType
// // //   AND NVL(H.TYPE, 'X') <> 'REVERSE'
// // //   AND H.REF_REVERSE_ENTRY IS NULL
// // //   AND UPPER(NVL(H.DESCRIPTION, ' ')) NOT LIKE '%REFUNDED%'
// // // `;

// // // function buildRangeFilter(startDate, endDate, col = 'H.GL_ENTRY_DATE') {
// // //   const binds = {};
// // //   let sql = '';

// // //   if (startDate) {
// // //     sql += ` AND TRUNC(${col}) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
// // //     binds.startDate = startDate;
// // //   }
// // //   if (endDate) {
// // //     sql += ` AND TRUNC(${col}) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
// // //     binds.endDate = endDate;
// // //   }
// // //   return { sql, binds };
// // // }

// // // // amountCol: je side er sum amount hobe (expense = CREDIT)
// // // // accountCol: je side e account code thake (expense = DEBIT)
// // // async function getVoucherReport({ voucherType, amountCol, accountCol, startDate, endDate }) {
// // //   let connection;
// // //   try {
// // //     connection = await getConnection();

// // //     const f = buildRangeFilter(startDate, endDate);

// // //     const query = `
// // //       SELECT H.ID,
// // //              H.VOUCHERNO,
// // //              H.DESCRIPTION,
// // //              H.GL_ENTRY_DATE,
// // //              H.DESCRIPTION || ' (' ||
// // //                NVL(MAX(CASE WHEN L.${accountCol} > 0 THEN TO_CHAR(L.CODE) END), '-')
// // //              || ')' AS DESCRIPTION_WITH_CODE,
// // //              SUM(L.${amountCol}) AS AMOUNT
// // //       FROM GLMASTER H
// // //       JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// // //       WHERE ${BASE_WHERE}
// // //         ${f.sql}
// // //       GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
// // //       ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// // //     `;

// // //     const binds = { voucherType, ...f.binds };

// // //     const result = await connection.execute(query, binds, {
// // //       outFormat: oracledb.OUT_FORMAT_OBJECT,
// // //     });

// // //     return (result.rows ?? []).map((r) => ({
// // //       ...r,
// // //       AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
// // //     }));
// // //   } finally {
// // //     if (connection) {
// // //       try {
// // //         await connection.close();
// // //       } catch (err) {
// // //         console.error('Error closing connection:', err);
// // //       }
// // //     }
// // //   }
// // // }

// // // export function getExpenseReport(startDate, endDate) {
// // //   return getVoucherReport({
// // //     voucherType: EXPENSE_VOUCHER_TYPE,
// // //     amountCol: 'CREDIT',
// // //     accountCol: 'DEBIT',
// // //     startDate,
// // //     endDate,
// // //   });
// // // }

// // // export function getIncomeReport(startDate, endDate) {
// // //   return getVoucherReport({
// // //     voucherType: INCOME_VOUCHER_TYPE,
// // //     amountCol: 'DEBIT',
// // //     accountCol: 'CREDIT',
// // //     startDate,
// // //     endDate,
// // //   });
// // // }

// // import oracledb from 'oracledb';
// // import { getConnection } from '../../config/db.js';

// // // Dashboard er shathe same voucher type
// // const EXPENSE_VOUCHER_TYPE = 2;
// // const INCOME_VOUCHER_TYPE = 1; // TODO: dashboard er income service er voucher type diye confirm koro

// // // Reverse pair + refunded entry bad
// // const BASE_WHERE = `
// //   H.VOUCHER_TYPE = :voucherType
// //   AND NVL(H.TYPE, 'X') <> 'REVERSE'
// //   AND H.REF_REVERSE_ENTRY IS NULL
// //   AND UPPER(NVL(H.DESCRIPTION, ' ')) NOT LIKE '%REFUNDED%'
// // `;

// // function buildRangeFilter(startDate, endDate, col = 'H.GL_ENTRY_DATE') {
// //   const binds = {};
// //   let sql = '';

// //   if (startDate) {
// //     sql += ` AND TRUNC(${col}) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
// //     binds.startDate = startDate;
// //   }
// //   if (endDate) {
// //     sql += ` AND TRUNC(${col}) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
// //     binds.endDate = endDate;
// //   }
// //   return { sql, binds };
// // }

// // // amountCol: je side er sum amount hobe
// // // accountCol: je side e account code thake
// // async function getVoucherReport({ voucherType, amountCol, accountCol, startDate, endDate }) {
// //   let connection;
// //   try {
// //     connection = await getConnection();

// //     const f = buildRangeFilter(startDate, endDate);

// //     const query = `
// //       SELECT H.ID,
// //              H.VOUCHERNO,
// //              H.DESCRIPTION,
// //              H.GL_ENTRY_DATE,
// //              H.DESCRIPTION || ' (' ||
// //                NVL(MAX(CASE WHEN L.${accountCol} > 0 THEN TO_CHAR(L.CODE) END), '-')
// //              || ')' AS DESCRIPTION_WITH_CODE,
// //              SUM(L.${amountCol}) AS AMOUNT
// //       FROM GLMASTER H
// //       JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// //       WHERE ${BASE_WHERE}
// //         ${f.sql}
// //       GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
// //       ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// //     `;

// //     const binds = { voucherType, ...f.binds };

// //     const result = await connection.execute(query, binds, {
// //       outFormat: oracledb.OUT_FORMAT_OBJECT,
// //     });

// //     return (result.rows ?? []).map((r) => ({
// //       ...r,
// //       AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
// //     }));
// //   } finally {
// //     if (connection) {
// //       try {
// //         await connection.close();
// //       } catch (err) {
// //         console.error('Error closing connection:', err);
// //       }
// //     }
// //   }
// // }

// // // ⚠️ COA.FULL_PATH-e level gula ja diye alada kora, seta ekhane dao
// // const PATH_SEPARATOR = '>';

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

// // export async function getExpenseReport(startDate, endDate) {
// //   let connection;
// //   try {
// //     connection = await getConnection();

// //     const f = buildRangeFilter(startDate, endDate);

// //     const query = `
// //       SELECT H.ID,
// //              H.VOUCHERNO,
// //              H.DESCRIPTION,
// //              H.GL_ENTRY_DATE,
// //              H.DESCRIPTION || ' (' || TO_CHAR(MAX(L.CODE)) || ')' AS DESCRIPTION_WITH_CODE,
// //              SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0)) AS AMOUNT
// //       FROM GLMASTER H
// //       JOIN GLDETAILS L ON L.GLMASTERID = H.ID
// //       JOIN COA C ON L.CODE = C.ACCOUNT_ID
// //       WHERE ${EXPENSE_CHILD_ACCOUNT}
// //         AND NVL(H.TYPE, 'X') <> 'REVERSE'
// //         AND H.REF_REVERSE_ENTRY IS NULL
// //         AND UPPER(NVL(H.DESCRIPTION, ' ')) NOT LIKE '%REFUNDED%'
// //         ${f.sql}
// //       GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
// //       HAVING ROUND(SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0)), 2) <> 0
// //       ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
// //     `;

// //     const result = await connection.execute(query, f.binds, {
// //       outFormat: oracledb.OUT_FORMAT_OBJECT,
// //     });

// //     return (result.rows ?? []).map((r) => ({
// //       ...r,
// //       AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
// //     }));
// //   } finally {
// //     if (connection) {
// //       try {
// //         await connection.close();
// //       } catch (err) {
// //         console.error('Error closing connection:', err);
// //       }
// //     }
// //   }
// // }

// // export function getIncomeReport(startDate, endDate) {
// //   return getVoucherReport({
// //     voucherType: INCOME_VOUCHER_TYPE,
// //     amountCol: 'DEBIT',
// //     accountCol: 'CREDIT',
// //     startDate,
// //     endDate,
// //   });
// // }

// import oracledb from 'oracledb';
// import { getConnection } from '../../config/db.js';

// // Dashboard er shathe same voucher type
// const EXPENSE_VOUCHER_TYPE = 2;
// const INCOME_VOUCHER_TYPE = 1; // TODO: dashboard er income service er voucher type diye confirm koro

// // Reverse pair + refunded entry bad
// const BASE_WHERE = `
//   H.VOUCHER_TYPE = :voucherType
//   AND NVL(H.TYPE, 'X') <> 'REVERSE'
//   AND H.REF_REVERSE_ENTRY IS NULL
//   AND UPPER(NVL(H.DESCRIPTION, ' ')) NOT LIKE '%REFUNDED%'
// `;

// function buildRangeFilter(startDate, endDate, col = 'H.GL_ENTRY_DATE') {
//   const binds = {};
//   let sql = '';

//   if (startDate) {
//     sql += ` AND TRUNC(${col}) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
//     binds.startDate = startDate;
//   }
//   if (endDate) {
//     sql += ` AND TRUNC(${col}) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
//     binds.endDate = endDate;
//   }
//   return { sql, binds };
// }

// // amountCol: je side er sum amount hobe
// // accountCol: je side e account code thake
// async function getVoucherReport({ voucherType, amountCol, accountCol, startDate, endDate }) {
//   let connection;
//   try {
//     connection = await getConnection();

//     const f = buildRangeFilter(startDate, endDate);

//     const query = `
//       SELECT H.ID,
//              H.VOUCHERNO,
//              H.DESCRIPTION,
//              H.GL_ENTRY_DATE,
//              H.DESCRIPTION || ' (' ||
//                NVL(MAX(CASE WHEN L.${accountCol} > 0 THEN TO_CHAR(L.CODE) END), '-')
//              || ')' AS DESCRIPTION_WITH_CODE,
//              SUM(L.${amountCol}) AS AMOUNT
//       FROM GLMASTER H
//       JOIN GLDETAILS L ON L.GLMASTERID = H.ID
//       WHERE ${BASE_WHERE}
//         ${f.sql}
//       GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
//       ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
//     `;

//     const binds = { voucherType, ...f.binds };

//     const result = await connection.execute(query, binds, {
//       outFormat: oracledb.OUT_FORMAT_OBJECT,
//     });

//     return (result.rows ?? []).map((r) => ({
//       ...r,
//       AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
//     }));
//   } finally {
//     if (connection) {
//       try {
//         await connection.close();
//       } catch (err) {
//         console.error('Error closing connection:', err);
//       }
//     }
//   }
// }

// // ⚠️ COA.FULL_PATH-e level gula ja diye alada kora, seta ekhane dao
// const PATH_SEPARATOR = '>';

// // Expense head-er under-er sudu child account (jar niche ar kono account nai)
// const EXPENSE_CHILD_ACCOUNT = `
//   UPPER(C.FULL_PATH) LIKE '%EXPENSE%'
//   AND NOT EXISTS (
//         SELECT 1
//           FROM COA X
//          WHERE INSTR(X.FULL_PATH, C.FULL_PATH) = 1
//            AND LTRIM(SUBSTR(X.FULL_PATH, LENGTH(C.FULL_PATH) + 1)) LIKE '${PATH_SEPARATOR}%'
//       )
// `;

// export async function getExpenseReport(startDate, endDate) {
//   let connection;
//   try {
//     connection = await getConnection();

//     const f = buildRangeFilter(startDate, endDate);

//     const query = `
//       SELECT H.ID,
//              H.VOUCHERNO,
//              H.DESCRIPTION,
//              H.GL_ENTRY_DATE,
//              H.DESCRIPTION || ' (' || TO_CHAR(MAX(L.CODE)) || ')' AS DESCRIPTION_WITH_CODE,
//              SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0)) AS AMOUNT
//       FROM GLMASTER H
//       JOIN GLDETAILS L ON L.GLMASTERID = H.ID
//       JOIN COA C ON L.CODE = C.ACCOUNT_ID
//       WHERE ${EXPENSE_CHILD_ACCOUNT}
//         AND NVL(H.TYPE, 'X') <> 'REVERSE'
//         AND H.REF_REVERSE_ENTRY IS NULL
//         AND UPPER(NVL(H.DESCRIPTION, ' ')) NOT LIKE '%REFUNDED%'
//         ${f.sql}
//       GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
//       ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
//     `;

//     const result = await connection.execute(query, f.binds, {
//       outFormat: oracledb.OUT_FORMAT_OBJECT,
//     });

//     return (result.rows ?? []).map((r) => ({
//       ...r,
//       AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
//     }));
//   } finally {
//     if (connection) {
//       try {
//         await connection.close();
//       } catch (err) {
//         console.error('Error closing connection:', err);
//       }
//     }
//   }
// }

// export function getIncomeReport(startDate, endDate) {
//   return getVoucherReport({
//     voucherType: INCOME_VOUCHER_TYPE,
//     amountCol: 'DEBIT',
//     accountCol: 'CREDIT',
//     startDate,
//     endDate,
//   });
// }

import oracledb from 'oracledb';
import { getConnection } from '../../config/db.js';

// Income-er jonno (getVoucherReport)
const INCOME_VOUCHER_TYPE = 1; // TODO: dashboard er income service er voucher type diye confirm koro

// Income report-er filter: reverse pair + refunded entry bad
const BASE_WHERE = `
  H.VOUCHER_TYPE = :voucherType
  AND NVL(H.TYPE, 'X') <> 'REVERSE'
  AND H.REF_REVERSE_ENTRY IS NULL
  AND UPPER(NVL(H.DESCRIPTION, ' ')) NOT LIKE '%REFUNDED%'
`;

function buildRangeFilter(startDate, endDate, col = 'H.GL_ENTRY_DATE') {
  const binds = {};
  let sql = '';

  if (startDate) {
    sql += ` AND TRUNC(${col}) >= TO_DATE(:startDate, 'YYYY-MM-DD')`;
    binds.startDate = startDate;
  }
  if (endDate) {
    sql += ` AND TRUNC(${col}) <= TO_DATE(:endDate, 'YYYY-MM-DD')`;
    binds.endDate = endDate;
  }
  return { sql, binds };
}

// amountCol: je side er sum amount hobe
// accountCol: je side e account code thake
async function getVoucherReport({ voucherType, amountCol, accountCol, startDate, endDate }) {
  let connection;
  try {
    connection = await getConnection();

    const f = buildRangeFilter(startDate, endDate);

    const query = `
      SELECT H.ID,
             H.VOUCHERNO,
             H.DESCRIPTION,
             H.GL_ENTRY_DATE,
             H.DESCRIPTION || ' (' ||
               NVL(MAX(CASE WHEN L.${accountCol} > 0 THEN TO_CHAR(L.CODE) END), '-')
             || ')' AS DESCRIPTION_WITH_CODE,
             SUM(L.${amountCol}) AS AMOUNT
      FROM GLMASTER H
      JOIN GLDETAILS L ON L.GLMASTERID = H.ID
      WHERE ${BASE_WHERE}
        ${f.sql}
      GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
      ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
    `;

    const binds = { voucherType, ...f.binds };

    const result = await connection.execute(query, binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });

    return (result.rows ?? []).map((r) => ({
      ...r,
      AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
    }));
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error('Error closing connection:', err);
      }
    }
  }
}

// ─── EXPENSE REPORT (dashboard-er shathe same logic) ───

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

export async function getExpenseReport(startDate, endDate) {
  let connection;
  try {
    connection = await getConnection();

    const f = buildRangeFilter(startDate, endDate);

    const query = `
      SELECT H.ID,
             H.VOUCHERNO,
             H.DESCRIPTION,
             H.GL_ENTRY_DATE,
             H.DESCRIPTION || ' (' || TO_CHAR(MAX(L.CODE)) || ')' AS DESCRIPTION_WITH_CODE,
             SUM(NVL(L.DEBIT, 0) - NVL(L.CREDIT, 0)) AS AMOUNT
      FROM GLMASTER H
      JOIN GLDETAILS L ON L.GLMASTERID = H.ID
      WHERE ${EXPENSE_CODE_FILTER}
        AND ${NOT_CANCELLED}
        ${f.sql}
      GROUP BY H.ID, H.VOUCHERNO, H.DESCRIPTION, H.GL_ENTRY_DATE
      ORDER BY H.GL_ENTRY_DATE DESC, H.ID DESC
    `;

    const result = await connection.execute(query, f.binds, {
      outFormat: oracledb.OUT_FORMAT_OBJECT,
    });

    return (result.rows ?? []).map((r) => ({
      ...r,
      AMOUNT: r.AMOUNT != null ? Number(r.AMOUNT) : 0,
    }));
  } finally {
    if (connection) {
      try {
        await connection.close();
      } catch (err) {
        console.error('Error closing connection:', err);
      }
    }
  }
}

// ─── INCOME REPORT ───
export function getIncomeReport(startDate, endDate) {
  return getVoucherReport({
    voucherType: INCOME_VOUCHER_TYPE,
    amountCol: 'DEBIT',
    accountCol: 'CREDIT',
    startDate,
    endDate,
  });
}