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
       WHERE H.GL_ENTRY_DATE BETWEEN :P_FROM_DATE AND :P_TO_DATE
         AND (
                UPPER(C.FULL_PATH) LIKE '%INCOME%'
             OR UPPER(C.FULL_PATH) LIKE '%REVENUE%'
             OR UPPER(C.FULL_PATH) LIKE '%SALES%'
             )
       GROUP BY C.FULL_PATH
       ORDER BY C.FULL_PATH
    `;

    const binds = {
      P_FROM_DATE: new Date(fromDate),
      P_TO_DATE: new Date(toDate),
    };

    const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return result.rows;
  } finally {
    await conn.close();
  }
};

// Expense Statement - Expense accounts breakdown
// Expense Statement - Expense accounts breakdown (cancelled invoice bad)
export const getExpenseStatement = async (fromDate, toDate) => {
  const conn = await getConnection();
  try {
    const sql = `
      SELECT '> Expense > ' ||
             CASE
                  WHEN TO_CHAR(L.CODE) LIKE '514%' THEN 'Cattle Details > '
                  WHEN TO_CHAR(L.CODE) LIKE '515%' THEN 'Chicken Details > '
             END || TRIM(C.ACCOUNT_NAME)                          AS ACCOUNT_HEAD,
             SUM(NVL(L.DEBIT,0) - NVL(L.CREDIT,0))                AS AMOUNT,
             SUM(SUM(NVL(L.DEBIT,0) - NVL(L.CREDIT,0))) OVER ()   AS TOTAL_EXPENSE
        FROM GLMASTER H
        JOIN GLDETAILS L ON H.ID = L.GLMASTERID
        JOIN CHART_OF_ACCOUNT C ON L.CODE = C.ACCOUNT_ID
       WHERE TO_CHAR(L.CODE) LIKE '5%'
         AND H.GL_ENTRY_DATE >= :P_FROM_DATE
         AND H.GL_ENTRY_DATE <  TRUNC(:P_TO_DATE) + 1
         AND NOT EXISTS (SELECT 1
                           FROM XX_AP_INVOICE_H_T IH, XX_AP_JOURNAL_H_T JH
                          WHERE IH.INVOICE_ID = JH.SOURCE_ID
                            AND JH.JOURNAL_NO = H.VOUCHERNO
                            AND UPPER(IH.STATUS) LIKE 'CANCEL%')
       GROUP BY L.CODE, C.ACCOUNT_NAME
       ORDER BY L.CODE
    `;

    const binds = {
      P_FROM_DATE: new Date(fromDate),
      P_TO_DATE: new Date(toDate),
    };

    const result = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return result.rows;
  } finally {
    await conn.close();
  }
};
