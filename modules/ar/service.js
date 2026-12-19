// // Accounts Receivable routes — a direct port of D:\xampp\htdocs\hms\receivable\api.php.
// import { getConnection, oracledb } from '../../config/db.js';
// import { postJournal, isPosted } from '../gl/service.js';
// // Adjust this path to where your ledger-period-calendar module lives relative to this file.
// import { getPeriodStatusForDate } from '../ledger-period-calendar/service.js';

// // Real CHART_OF_ACCOUNT leaf accounts added specifically for this module.
// const AR_RECEIVABLE_ACCOUNT = '1020120000'; // Accounts Receivable - Trade (asset)
// const AR_ADVANCE_ACCOUNT = '3020030000';    // Advance from Customers (liability) — clearing account
// // The AP side's equivalent control accounts — excluded from AR's own account
// // pickers below, for the same reason AR's are excluded from AP's (see ap.js).
// const AP_PAYABLE_ACCOUNT = '3020020000';
// const AP_ADVANCE_ACCOUNT = '1020130000';

// // ---------------------------------------------------------------- customers
// // Reads the company's real customer master (CUSTOMER_INFO, copied over from the
// // BWA instance) — not a synthetic table of this module's own. STATUS there is a
// // NUMBER (1 = active), unlike this app's own earlier 'Y'/'N' convention.


// // Returns an error message when the AR period for `date` is missing or CLOSED, else null.
// // Never throws: a failed lookup comes back as a normal error message.
// async function arPeriodError(date) {
//   try {
//     const p = await getPeriodStatusForDate('AR', date);
//     if (!p) return `No ledger period is defined for AR date ${date}. Please set up the period calendar first.`;
//     if (p.STATUS === 'CLOSED') return `AR period "${p.PERIOD_NAME}" is closed for posting. Choose a date within an open period.`;
//     return null;
//   } catch (e) {
//     return `Could not check the AR ledger period for ${date}: ${e.message}`;
//   }
// }
// export const listCustomers = async () => {
//   let rows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(`SELECT CUSTOMER_ID AS "id", CUSTOMER_NAME AS "name" FROM CUSTOMER_INFO WHERE STATUS=1 ORDER BY CUSTOMER_NAME`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       rows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   return { status: 200, body: rows };
// };

// // ---------------------------------------------------------------- chart of accounts (same real chart as AP)
// export const getCoa = async () => {
//   // Excludes all four control accounts (both AR's own and AP's) — a line is
//   // always a real posting/revenue-type account, never one of the clearing
//   // accounts the app manages automatically.
//   let revenue;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT ACCOUNT_ID AS "code", ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT
//           WHERE LASTLEVEL = 1 AND ENABLED = 1 AND NVL(ACCOUNT_TYPE,0) != 1
//             AND ACCOUNT_ID NOT IN (:rec, :arAdv, :apPay, :apAdv) ORDER BY ACCOUNT_NAME`,
//         { rec: AR_RECEIVABLE_ACCOUNT, arAdv: AR_ADVANCE_ACCOUNT, apPay: AP_PAYABLE_ACCOUNT, apAdv: AP_ADVANCE_ACCOUNT },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       revenue = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   let bank;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(`SELECT ACCOUNT_ID AS "code", ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT WHERE ACCOUNT_TYPE = 1 AND ENABLED = 1 ORDER BY ACCOUNT_NAME`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       bank = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   // A receivable invoice records real revenue — scoped to just Income accounts
//   // (code starting '4', this chart's convention), unlike the broader 'revenue'
//   // list above which Advance lines use for free-form earmarking.
//   let invoiceRevenue;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT ACCOUNT_ID AS "code", ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT
//           WHERE LASTLEVEL = 1 AND ENABLED = 1 AND ACCOUNT_ID LIKE '4%' ORDER BY ACCOUNT_NAME`,
//         {},
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       invoiceRevenue = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   return { status: 200, body: { revenue, invoiceRevenue, bank } };
// };

// // ---------------------------------------------------------------- one customer's full picture
// export const getCustomer = async (params) => {
//   const customerId = parseInt(params.id, 10);
//   if (!customerId) return { status: 400, body: { ok: false, error: 'id is required' } };

//   let cust;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(`SELECT CUSTOMER_NAME FROM CUSTOMER_INFO WHERE CUSTOMER_ID = :id`, { id: customerId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       cust = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   if (!cust.length) return { status: 400, body: { ok: false, error: 'Customer not found' } };

//   let invoiceRows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT INVOICE_ID AS "id", INVOICE_NO AS "no",
//                 TO_CHAR(DUE_DATE,'YYYY-MM-DD') AS "due", TOTAL_AMOUNT AS "total", BALANCE_DUE AS "balance",
//                 ADVANCE_ADJUSTED AS "advanceAdjusted", RECEIVED_AMOUNT AS "received", STATUS AS "status", REMARKS AS "note"
//            FROM XX_AR_INVOICE_H_T WHERE CUSTOMER_ID = :id AND STATUS != 'Cancelled' ORDER BY DUE_DATE`,
//         { id: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       invoiceRows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }

//   let linkRows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT aa.INVOICE_ID AS "invoiceId", a.ADVANCE_NO AS "advNo", aa.ADJUSTED_AMOUNT AS "amt"
//            FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = aa.ADVANCE_ID
//           WHERE a.CUSTOMER_ID = :id`,
//         { id: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       linkRows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const linksByInvoice = {};
//   for (const l of linkRows) (linksByInvoice[l.invoiceId] ||= []).push({ advNo: l.advNo, amt: Number(l.amt) });
//   for (const inv of invoiceRows) inv.links = linksByInvoice[inv.id] || [];

//   let advanceRows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT ADVANCE_ID AS "id", ADVANCE_NO AS "no", TO_CHAR(ADVANCE_DATE,'YYYY-MM-DD') AS "date",
//                 ADVANCE_AMOUNT AS "total", ADJUSTED_AMOUNT AS "used", BALANCE_AMOUNT AS "balance", STATUS AS "status"
//            FROM XX_AR_ADVANCE_T WHERE CUSTOMER_ID = :id AND STATUS != 'Cancelled' ORDER BY ADVANCE_DATE DESC`,
//         { id: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       advanceRows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }

//   let receiptRows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT RECEIPT_ID AS "id", RECEIPT_NO AS "no", TO_CHAR(RECEIPT_DATE,'YYYY-MM-DD') AS "date",
//                 TOTAL_AMOUNT AS "total", STATUS AS "status"
//            FROM XX_AR_RECEIPT_H_T WHERE CUSTOMER_ID = :id ORDER BY RECEIPT_ID DESC`,
//         { id: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       receiptRows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }

//   let refundRows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT r.REFUND_ID AS "id", r.REFUND_NO AS "no", TO_CHAR(r.REFUND_DATE,'YYYY-MM-DD') AS "date",
//                 r.REFUND_AMOUNT AS "amount", r.STATUS AS "status", a.ADVANCE_NO AS "advNo"
//            FROM XX_AR_ADVANCE_REFUND_T r JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = r.ADVANCE_ID
//           WHERE a.CUSTOMER_ID = :id ORDER BY r.REFUND_ID DESC`,
//         { id: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       refundRows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }

//   let ledgerRows;
//   {
//     const conn = await getConnection();
//     try {
//       const result = await conn.execute(
//         `SELECT h.DESCRIPTION AS "description", TO_CHAR(h.JOURNAL_DATE,'YYYY-MM-DD') AS "date",
//                 h.TOTAL_AMOUNT AS "amount", h.SOURCE_TYPE AS "sourceType"
//            FROM XX_AR_JOURNAL_H_T h WHERE h.CUSTOMER_ID = :id ORDER BY h.JOURNAL_ID DESC FETCH FIRST 8 ROWS ONLY`,
//         { id: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       ledgerRows = result.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   for (const l of ledgerRows) l.positive = l.sourceType === 'ADVANCE';

//   let outstanding = 0, advanceBalance = 0;
//   for (const i of invoiceRows) outstanding += Number(i.balance);
//   for (const a of advanceRows) advanceBalance += Number(a.balance);

//   return {
//     status: 200,
//     body: {
//       id: customerId,
//       name: cust[0].CUSTOMER_NAME,
//       outstanding,
//       advanceBalance,
//       invoices: invoiceRows,
//       advances: advanceRows,
//       receipts: receiptRows,
//       refunds: refundRows,
//       ledger: ledgerRows,
//     },
//   };
// };

// // ---------------------------------------------------------------- add a customer
// // CUSTOMER_INFO.CUSTOMER_ID is assigned by its own CUST_AUTONUMBER trigger
// // (CUST_SEQ), so it's omitted here — reading CUST_SEQ.CURRVAL right after the
// // insert (same connection, before anything else touches that sequence) gives
// // back the id that was just generated.
// export const createCustomer = async (body) => {
//   const name = (body.name || '').trim();
//   if (!name) return { status: 400, body: { ok: false, error: 'Customer name is required' } };
//   let result;
//   let id;
//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(
//         `INSERT INTO CUSTOMER_INFO (CUSTOMER_NAME, CONTACT_PERSON, PHONE, EMAIL, ADDRESS, STATUS)
//          VALUES (:name, :contact, :phone, :email, :address, 1)`,
//         { name, contact: body.contact || null, phone: body.phone || null, email: body.email || null, address: body.address || null }
//       );
//       // CURRVAL is session-scoped — read it on this same connection, otherwise
//       // a pooled reconnect raises ORA-08002.
//       const r = await conn.execute(`SELECT CUST_SEQ.CURRVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       id = (r.rows || [])[0].id;
//       await conn.commit();
//       result = { ok: true };
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//       result = { ok: false, error: e.message };
//     } finally {
//       await conn.close();
//     }
//   }
//   if (!result.ok) return { status: 400, body: { ok: false, error: result.error } };
//   return { status: 200, body: { ok: true, id } };
// };

// // ---------------------------------------------------------------- record a new advance receipt
// export const recordAdvance = async (body) => {
//   const customerId = parseInt(body.customer_id, 10);
//   const date = (body.date || '').trim();
//   const bankAccount = (body.bank_account_code || '').trim();
//   const method = body.method || '';
//   const ref = (body.reference_no || '').trim();
//   const lines = Array.isArray(body.lines) ? body.lines : [];

//   if (!customerId || !date || !bankAccount) return { status: 400, body: { ok: false, error: 'customer_id, date and bank_account_code are required' } };
// const periodErr = await arPeriodError(date);
// if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };
//   const validLines = [];
//   let total = 0;
//   for (const l of lines) {
//     const amt = Number(l.amount || 0);
//     const acc = (l.account || '').trim();
//     if (!acc || amt <= 0) continue;
//     validLines.push({ account: acc, desc: (l.desc || '').trim(), amount: amt });
//     total += amt;
//   }
//   if (!validLines.length) return { status: 400, body: { ok: false, error: 'Add at least one line with an account and amount greater than zero' } };

//   let advanceId;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT XX_AR_ADVANCE_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       advanceId = (r.rows || [])[0].id;
//     } finally {
//       await conn.close();
//     }
//   }
//   const advanceNo = 'ADV-R-' + String(advanceId).padStart(6, '0');

//   let result;
//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(
//         `INSERT INTO XX_AR_ADVANCE_T (ADVANCE_ID, ADVANCE_NO, CUSTOMER_ID, ADVANCE_DATE, BANK_ACCOUNT_CODE, PAYMENT_METHOD, REFERENCE_NO, ADVANCE_AMOUNT)
//          VALUES (:id, :no, :cid, TO_DATE(:p_date,'YYYY-MM-DD'), :bank, :method, :ref, :total)`,
//         { id: advanceId, no: advanceNo, cid: customerId, p_date: date, bank: bankAccount, method, ref, total }
//       );
//       await conn.commit();
//       result = { ok: true };
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//       result = { ok: false, error: e.message };
//     } finally {
//       await conn.close();
//     }
//   }
//   if (!result.ok) return { status: 400, body: { ok: false, error: result.error } };

//   // The journal side always credits the fixed Advance-from-Customers control
//   // account (AR_ADVANCE_ACCOUNT) — not each line's own account. The per-line
//   // account is purely descriptive earmarking, stored on XX_AR_ADVANCE_L_T for
//   // reference; it was a bug for it to also drive the journal, since the later
//   // invoice-apply step always debits AR_ADVANCE_ACCOUNT specifically — debiting an
//   // account that was never credited by the original advance, so its balance never
//   // reflected real advance balances and only ever went negative as advances were
//   // applied.
//   let lineNo = 1;
//   const journalLines = [{ account: bankAccount, debit: total, desc: `Advance ${advanceNo} received` }];
//   for (const line of validLines) {
//     let lineId;
//     {
//       const conn = await getConnection();
//       try {
//         const r = await conn.execute(`SELECT XX_AR_ADVANCE_L_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//         lineId = (r.rows || [])[0].id;
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `INSERT INTO XX_AR_ADVANCE_L_T (ADVANCE_LINE_ID, ADVANCE_ID, LINE_NO, ACCOUNT_CODE, DESCRIPTION, AMOUNT) VALUES (:id, :aid, :lno, :acc, :desc, :amt)`,
//           { id: lineId, aid: advanceId, lno: lineNo, acc: line.account, desc: line.desc, amt: line.amount }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     journalLines.push({ account: AR_ADVANCE_ACCOUNT, credit: line.amount, desc: line.desc });
//     lineNo++;
//   }
//   const jrn = await postJournal('AR', 'ADVANCE', advanceId, customerId, date, `Advance receipt ${advanceNo}` + (ref ? ` (${ref})` : ''), journalLines);

//   return { status: 200, body: { ok: true, advanceId, advanceNo, total, journalOk: jrn.ok } };
// };

// // ---------------------------------------------------------------- save a new receivable invoice (optionally linking an advance)
// export const saveInvoice = async (body) => {
//   const customerId = parseInt(body.customer_id, 10);
//   const invoiceNo = (body.invoice_no || '').trim();
//   const invoiceDate = (body.invoice_date || '').trim();
//   const dueDate = (body.due_date || '').trim() || invoiceDate;
//   const note = (body.note || '').trim();
//   const lines = Array.isArray(body.lines) ? body.lines : [];
//   const linkAdvanceId = parseInt(body.link_advance_id, 10) || 0;
//   const applyAmount = Number(body.apply_amount || 0);

//   if (!customerId || !invoiceDate) return { status: 400, body: { ok: false, error: 'customer_id and invoice_date are required' } };
//   if (!invoiceNo) return { status: 400, body: { ok: false, error: 'Invoice number is required' } };

//   const periodErr = await arPeriodError(invoiceDate);
// if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

//   let dup;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT 1 FROM XX_AR_INVOICE_H_T WHERE CUSTOMER_ID = :cid AND UPPER(INVOICE_NO) = UPPER(:no)`, { cid: customerId, no: invoiceNo }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       dup = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   if (dup.length) return { status: 400, body: { ok: false, error: `${invoiceNo} already exists for this customer` } };

//   const validLines = [];
//   let gross = 0;
//   for (const l of lines) {
//     const amt = Number(l.amount || 0);
//     const acc = (l.account || '').trim();
//     if (!acc || amt <= 0) continue;
//     validLines.push({ account: acc, desc: (l.desc || '').trim(), amount: amt });
//     gross += amt;
//   }
//   if (!validLines.length) return { status: 400, body: { ok: false, error: 'Add at least one line with an account and amount greater than zero' } };

//   let advance = null;
//   if (linkAdvanceId) {
//     let advRows;
//     {
//       const conn = await getConnection();
//       try {
//         const r = await conn.execute(`SELECT * FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id AND CUSTOMER_ID = :cid`, { id: linkAdvanceId, cid: customerId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//         advRows = r.rows || [];
//       } finally {
//         await conn.close();
//       }
//     }
//     advance = advRows[0] || null;
//     if (!advance) return { status: 400, body: { ok: false, error: 'Selected advance not found for this customer' } };
//     if (applyAmount <= 0) return { status: 400, body: { ok: false, error: 'Enter an amount to apply from the linked advance' } };
//     if (applyAmount > Math.min(Number(advance.BALANCE_AMOUNT), gross) + 0.001) {
//       return { status: 400, body: { ok: false, error: 'Apply amount exceeds the advance balance or the invoice total' } };
//     }
//   }

//   let invoiceId;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT XX_AR_INVOICE_H_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       invoiceId = (r.rows || [])[0].id;
//     } finally {
//       await conn.close();
//     }
//   }
//   let result;
//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(
//         `INSERT INTO XX_AR_INVOICE_H_T (INVOICE_ID, INVOICE_NO, CUSTOMER_ID, INVOICE_DATE, DUE_DATE, GROSS_AMOUNT, REMARKS)
//          VALUES (:id, :no, :cid, TO_DATE(:p_date,'YYYY-MM-DD'), TO_DATE(:p_due,'YYYY-MM-DD'), :gross, :p_note)`,
//         { id: invoiceId, no: invoiceNo, cid: customerId, p_date: invoiceDate, p_due: dueDate, gross, p_note: note }
//       );
//       await conn.commit();
//       result = { ok: true };
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//       result = { ok: false, error: e.message };
//     } finally {
//       await conn.close();
//     }
//   }
//   if (!result.ok) return { status: 400, body: { ok: false, error: result.error } };

//   let lineNo = 1;
//   const journalLines = [{ account: AR_RECEIVABLE_ACCOUNT, debit: gross, desc: `Invoice ${invoiceNo}` }];
//   for (const line of validLines) {
//     let lineId;
//     {
//       const conn = await getConnection();
//       try {
//         const r = await conn.execute(`SELECT XX_AR_INVOICE_L_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//         lineId = (r.rows || [])[0].id;
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `INSERT INTO XX_AR_INVOICE_L_T (INVOICE_LINE_ID, INVOICE_ID, LINE_NO, ACCOUNT_CODE, ITEM_DESCRIPTION, QTY, UNIT_PRICE)
//            VALUES (:id, :iid, :lno, :acc, :desc, 1, :price)`,
//           { id: lineId, iid: invoiceId, lno: lineNo, acc: line.account, desc: line.desc, price: line.amount }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     journalLines.push({ account: line.account, credit: line.amount, desc: line.desc });
//     lineNo++;
//   }
//   await postJournal('AR', 'INVOICE', invoiceId, customerId, invoiceDate, `Receivable invoice ${invoiceNo}`, journalLines);

//   if (advance && applyAmount > 0) {
//     let adjId;
//     {
//       const conn = await getConnection();
//       try {
//         const r = await conn.execute(`SELECT XX_AR_ADV_ADJ_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//         adjId = (r.rows || [])[0].id;
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `INSERT INTO XX_AR_ADVANCE_ADJUSTMENT_T (ADJUSTMENT_ID, ADVANCE_ID, INVOICE_ID, ADJUSTED_AMOUNT) VALUES (:id, :aid, :iid, :amt)`,
//           { id: adjId, aid: advance.ADVANCE_ID, iid: invoiceId, amt: applyAmount }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT + :amt,
//              STATUS = CASE WHEN ADVANCE_AMOUNT - (ADJUSTED_AMOUNT + :amt) <= 0 THEN 'Fully Adjusted' ELSE 'Partially Adjusted' END,
//              LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :aid`,
//           { amt: applyAmount, aid: advance.ADVANCE_ID }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_INVOICE_H_T SET ADVANCE_ADJUSTED = :amt,
//              STATUS = CASE WHEN GROSS_AMOUNT - :amt <= 0 THEN 'Received' ELSE 'Partially Received' END,
//              LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`,
//           { amt: applyAmount, iid: invoiceId }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     await postJournal('AR', 'INVOICE', invoiceId, customerId, invoiceDate, `Advance ${advance.ADVANCE_NO} applied to ${invoiceNo}`, [
//       { account: AR_ADVANCE_ACCOUNT, debit: applyAmount, desc: `Advance ${advance.ADVANCE_NO}` },
//       { account: AR_RECEIVABLE_ACCOUNT, credit: applyAmount, desc: 'Advance applied' },
//     ]);
//   }

//   return { status: 200, body: { ok: true, invoiceId, invoiceNo, total: gross, appliedFromAdvance: advance ? applyAmount : 0, advanceNo: advance ? advance.ADVANCE_NO : null } };
// };

// // ---------------------------------------------------------------- receive against selected invoices
// export const settle = async (body) => {
//   const customerId = parseInt(body.customer_id, 10);
//   const date = (body.date || '').trim();
//   const method = body.method || '';
//   const bankAccount = (body.bank_account_code || '').trim();
//   const applications = Array.isArray(body.applications) ? body.applications : [];

//   if (!customerId || !date) return { status: 400, body: { ok: false, error: 'customer_id and date are required' } };
//   const periodErr = await arPeriodError(date);
// if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

//   let totalCash = 0, totalFromAdvance = 0;
//   for (const a of applications) {
//     totalCash += Number(a.payNow || 0);
//     totalFromAdvance += Number(a.fromAdvance || 0);
//   }
//   if (totalCash > 0 && !bankAccount) return { status: 400, body: { ok: false, error: 'Select a Deposit To account for the cash portion' } };
//   if (totalCash <= 0 && totalFromAdvance <= 0) return { status: 400, body: { ok: false, error: 'Nothing to receive' } };

//   let openAdvances;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(
//         `SELECT ADVANCE_ID, BALANCE_AMOUNT FROM XX_AR_ADVANCE_T WHERE CUSTOMER_ID = :cid AND STATUS != 'Cancelled' AND BALANCE_AMOUNT > 0 ORDER BY ADVANCE_DATE, ADVANCE_ID`,
//         { cid: customerId },
//         { outFormat: oracledb.OUT_FORMAT_OBJECT }
//       );
//       openAdvances = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const availableAdvance = openAdvances.reduce((s, a) => s + Number(a.BALANCE_AMOUNT), 0);
//   if (totalFromAdvance > availableAdvance + 0.001) return { status: 400, body: { ok: false, error: 'Requested advance offset exceeds available advance balance' } };

//   let receiptId = null, receiptNo = null;
//   if (totalCash > 0) {
//     {
//       const conn = await getConnection();
//       try {
//         const r = await conn.execute(`SELECT XX_AR_RECEIPT_H_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//         receiptId = (r.rows || [])[0].id;
//       } finally {
//         await conn.close();
//       }
//     }
//     receiptNo = 'RCPT-' + String(receiptId).padStart(6, '0');
//     let result;
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `INSERT INTO XX_AR_RECEIPT_H_T (RECEIPT_ID, RECEIPT_NO, CUSTOMER_ID, RECEIPT_DATE, BANK_ACCOUNT_CODE, PAYMENT_METHOD, TOTAL_AMOUNT)
//            VALUES (:id, :no, :cid, TO_DATE(:p_date,'YYYY-MM-DD'), :bank, :method, :total)`,
//           { id: receiptId, no: receiptNo, cid: customerId, p_date: date, bank: bankAccount, method, total: totalCash }
//         );
//         await conn.commit();
//         result = { ok: true };
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//         result = { ok: false, error: e.message };
//       } finally {
//         await conn.close();
//       }
//     }
//     if (!result.ok) return { status: 400, body: { ok: false, error: result.error } };
//   }

//   const advanceRemaining = openAdvances.map((a) => ({ ...a }));
//   for (const a of applications) {
//     const invoiceId = parseInt(a.invoiceId, 10);
//     const payNow = Number(a.payNow || 0);
//     const fromAdvance = Number(a.fromAdvance || 0);
//     if (!invoiceId || (payNow <= 0 && fromAdvance <= 0)) continue;

//     if (payNow > 0 && receiptId) {
//       let lineId;
//       {
//         const conn = await getConnection();
//         try {
//           const r = await conn.execute(`SELECT XX_AR_RECEIPT_L_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//           lineId = (r.rows || [])[0].id;
//         } finally {
//           await conn.close();
//         }
//       }
//       {
//         const conn = await getConnection();
//         try {
//           await conn.execute(`INSERT INTO XX_AR_RECEIPT_L_T (RECEIPT_LINE_ID, RECEIPT_ID, INVOICE_ID, APPLIED_AMOUNT) VALUES (:id, :rid, :iid, :amt)`, { id: lineId, rid: receiptId, iid: invoiceId, amt: payNow });
//           await conn.commit();
//         } catch (e) {
//           try { await conn.rollback(); } catch (_) { /* ignore */ }
//         } finally {
//           await conn.close();
//         }
//       }
//       {
//         const conn = await getConnection();
//         try {
//           await conn.execute(`UPDATE XX_AR_INVOICE_H_T SET RECEIVED_AMOUNT = RECEIVED_AMOUNT + :amt, LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`, { amt: payNow, iid: invoiceId });
//           await conn.commit();
//         } catch (e) {
//           try { await conn.rollback(); } catch (_) { /* ignore */ }
//         } finally {
//           await conn.close();
//         }
//       }
//     }

//     if (fromAdvance > 0) {
//       let left = fromAdvance;
//       for (const adv of advanceRemaining) {
//         if (left <= 0) break;
//         const take = Math.min(left, Number(adv.BALANCE_AMOUNT));
//         if (take <= 0) continue;
//         let adjId;
//         {
//           const conn = await getConnection();
//           try {
//             const r = await conn.execute(`SELECT XX_AR_ADV_ADJ_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//             adjId = (r.rows || [])[0].id;
//           } finally {
//             await conn.close();
//           }
//         }
//         {
//           const conn = await getConnection();
//           try {
//             await conn.execute(
//               `INSERT INTO XX_AR_ADVANCE_ADJUSTMENT_T (ADJUSTMENT_ID, ADVANCE_ID, INVOICE_ID, ADJUSTED_AMOUNT, RECEIPT_ID) VALUES (:id, :advid, :iid, :amt, :rid)`,
//               { id: adjId, advid: adv.ADVANCE_ID, iid: invoiceId, amt: take, rid: receiptId }
//             );
//             await conn.commit();
//           } catch (e) {
//             try { await conn.rollback(); } catch (_) { /* ignore */ }
//           } finally {
//             await conn.close();
//           }
//         }
//         {
//           const conn = await getConnection();
//           try {
//             await conn.execute(
//               `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT + :amt,
//                  STATUS = CASE WHEN ADVANCE_AMOUNT - (ADJUSTED_AMOUNT + :amt) <= 0 THEN 'Fully Adjusted' ELSE 'Partially Adjusted' END,
//                  LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`,
//               { amt: take, advid: adv.ADVANCE_ID }
//             );
//             await conn.commit();
//           } catch (e) {
//             try { await conn.rollback(); } catch (_) { /* ignore */ }
//           } finally {
//             await conn.close();
//           }
//         }
//         {
//           const conn = await getConnection();
//           try {
//             await conn.execute(`UPDATE XX_AR_INVOICE_H_T SET ADVANCE_ADJUSTED = ADVANCE_ADJUSTED + :amt, LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`, { amt: take, iid: invoiceId });
//             await conn.commit();
//           } catch (e) {
//             try { await conn.rollback(); } catch (_) { /* ignore */ }
//           } finally {
//             await conn.close();
//           }
//         }
//         adv.BALANCE_AMOUNT = Number(adv.BALANCE_AMOUNT) - take;
//         left -= take;
//       }
//     }

//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_INVOICE_H_T SET STATUS = CASE
//              WHEN GROSS_AMOUNT + TAX_AMOUNT - ADVANCE_ADJUSTED - RECEIVED_AMOUNT <= 0 THEN 'Received'
//              WHEN ADVANCE_ADJUSTED + RECEIVED_AMOUNT > 0 THEN 'Partially Received'
//              ELSE STATUS END WHERE INVOICE_ID = :iid`,
//           { iid: invoiceId }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//   }

//   const journalLines = [];
//   if (totalCash + totalFromAdvance > 0) journalLines.push({ account: AR_RECEIVABLE_ACCOUNT, credit: totalCash + totalFromAdvance, desc: 'Invoices received' });
//   if (totalCash > 0) journalLines.push({ account: bankAccount, debit: totalCash, desc: receiptNo || 'Receipt' });
//   if (totalFromAdvance > 0) journalLines.push({ account: AR_ADVANCE_ACCOUNT, debit: totalFromAdvance, desc: 'Advance applied' });
//   await postJournal('AR', 'RECEIPT', receiptId || 0, customerId, date, 'Receipt' + (receiptNo ? ` ${receiptNo}` : ''), journalLines);

//   return { status: 200, body: { ok: true, receiptNo, totalCash, totalFromAdvance } };
// };

// // ---------------------------------------------------------------- cancel an invoice
// export const cancelInvoice = async (body) => {
//   const invoiceId = parseInt(body.invoice_id, 10);
//   if (!invoiceId) return { status: 400, body: { ok: false, error: 'invoice_id is required' } };

//   let rows;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id`, { id: invoiceId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       rows = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const invoice = rows[0];
//   if (!invoice) return { status: 400, body: { ok: false, error: 'Invoice not found' } };
//   if (invoice.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'Invoice is already cancelled' } };
//   if (Number(invoice.RECEIVED_AMOUNT) > 0) return { status: 400, body: { ok: false, error: 'This invoice has cash receipts recorded — cancel the related receipt(s) first.' } };
//   if (await isPosted('AR', 'INVOICE', invoiceId)) return { status: 400, body: { ok: false, error: 'This invoice has already been posted to the general ledger and can no longer be cancelled.' } };

//   let adjustments;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE INVOICE_ID = :id`, { id: invoiceId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       adjustments = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   for (const adj of adjustments) {
//     if (adj.RECEIPT_ID !== null) return { status: 400, body: { ok: false, error: 'This invoice has an advance applied via a receipt — cancel that receipt first.' } };
//   }

//   for (const adj of adjustments) {
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT - :amt,
//              STATUS = CASE WHEN ADJUSTED_AMOUNT - :amt <= 0 THEN 'Open' ELSE 'Partially Adjusted' END,
//              LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`,
//           { amt: adj.ADJUSTED_AMOUNT, advid: adj.ADVANCE_ID }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(`DELETE FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE ADJUSTMENT_ID = :id`, { id: adj.ADJUSTMENT_ID });
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//   }

//   let lines;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT ACCOUNT_CODE AS "code", LINE_AMOUNT AS "amount", ITEM_DESCRIPTION AS "desc" FROM XX_AR_INVOICE_L_T WHERE INVOICE_ID = :id`, { id: invoiceId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       lines = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const journalLines = [{ account: AR_RECEIVABLE_ACCOUNT, credit: Number(invoice.GROSS_AMOUNT) + Number(invoice.TAX_AMOUNT), desc: 'Invoice cancelled' }];
//   for (const l of lines) journalLines.push({ account: l.code, debit: l.amount, desc: l.desc });
//   await postJournal('AR', 'INVOICE', invoiceId, invoice.CUSTOMER_ID, new Date().toISOString().slice(0, 10), `Invoice ${invoice.INVOICE_NO} cancelled`, journalLines);

//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(`UPDATE XX_AR_INVOICE_H_T SET STATUS = 'Cancelled', LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :id`, { id: invoiceId });
//       await conn.commit();
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//     } finally {
//       await conn.close();
//     }
//   }

//   return { status: 200, body: { ok: true, invoiceNo: invoice.INVOICE_NO } };
// };

// // ---------------------------------------------------------------- cancel a receipt
// export const cancelReceipt = async (body) => {
//   const receiptId = parseInt(body.receipt_id, 10);
//   if (!receiptId) return { status: 400, body: { ok: false, error: 'receipt_id is required' } };

//   let rows;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_RECEIPT_H_T WHERE RECEIPT_ID = :id`, { id: receiptId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       rows = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const receipt = rows[0];
//   if (!receipt) return { status: 400, body: { ok: false, error: 'Receipt not found' } };
//   if (receipt.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'Receipt is already cancelled' } };
//   if (await isPosted('AR', 'RECEIPT', receiptId)) return { status: 400, body: { ok: false, error: 'This receipt has already been posted to the general ledger and can no longer be cancelled.' } };

//   let rcptLines;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_RECEIPT_L_T WHERE RECEIPT_ID = :id`, { id: receiptId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       rcptLines = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   let advAdjustments;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE RECEIPT_ID = :id`, { id: receiptId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       advAdjustments = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }

//   let totalCash = 0, totalAdvance = 0;

//   for (const rl of rcptLines) {
//     totalCash += Number(rl.APPLIED_AMOUNT);
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_INVOICE_H_T SET RECEIVED_AMOUNT = RECEIVED_AMOUNT - :amt,
//              STATUS = CASE
//                WHEN GROSS_AMOUNT + TAX_AMOUNT - ADVANCE_ADJUSTED - (RECEIVED_AMOUNT - :amt) <= 0 THEN 'Received'
//                WHEN ADVANCE_ADJUSTED + (RECEIVED_AMOUNT - :amt) > 0 THEN 'Partially Received'
//                ELSE 'Draft' END,
//              LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`,
//           { amt: rl.APPLIED_AMOUNT, iid: rl.INVOICE_ID }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//   }

//   for (const adj of advAdjustments) {
//     totalAdvance += Number(adj.ADJUSTED_AMOUNT);
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT - :amt,
//              STATUS = CASE WHEN ADJUSTED_AMOUNT - :amt <= 0 THEN 'Open' ELSE 'Partially Adjusted' END,
//              LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`,
//           { amt: adj.ADJUSTED_AMOUNT, advid: adj.ADVANCE_ID }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(
//           `UPDATE XX_AR_INVOICE_H_T SET ADVANCE_ADJUSTED = ADVANCE_ADJUSTED - :amt,
//              STATUS = CASE
//                WHEN GROSS_AMOUNT + TAX_AMOUNT - (ADVANCE_ADJUSTED - :amt) - RECEIVED_AMOUNT <= 0 THEN 'Received'
//                WHEN (ADVANCE_ADJUSTED - :amt) + RECEIVED_AMOUNT > 0 THEN 'Partially Received'
//                ELSE 'Draft' END,
//              LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`,
//           { amt: adj.ADJUSTED_AMOUNT, iid: adj.INVOICE_ID }
//         );
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//     {
//       const conn = await getConnection();
//       try {
//         await conn.execute(`DELETE FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE ADJUSTMENT_ID = :id`, { id: adj.ADJUSTMENT_ID });
//         await conn.commit();
//       } catch (e) {
//         try { await conn.rollback(); } catch (_) { /* ignore */ }
//       } finally {
//         await conn.close();
//       }
//     }
//   }

//   const journalLines = [];
//   if (totalCash + totalAdvance > 0) journalLines.push({ account: AR_RECEIVABLE_ACCOUNT, debit: totalCash + totalAdvance, desc: 'Receipt reversed' });
//   if (totalCash > 0) journalLines.push({ account: receipt.BANK_ACCOUNT_CODE, credit: totalCash, desc: `Receipt ${receipt.RECEIPT_NO} cancelled` });
//   if (totalAdvance > 0) journalLines.push({ account: AR_ADVANCE_ACCOUNT, credit: totalAdvance, desc: 'Advance restored' });
//   if (journalLines.length) await postJournal('AR', 'RECEIPT', receiptId, receipt.CUSTOMER_ID, new Date().toISOString().slice(0, 10), `Receipt ${receipt.RECEIPT_NO} cancelled`, journalLines);

//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(`UPDATE XX_AR_RECEIPT_H_T SET STATUS = 'Cancelled', LAST_UPDATED_DATE = SYSDATE WHERE RECEIPT_ID = :id`, { id: receiptId });
//       await conn.commit();
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//     } finally {
//       await conn.close();
//     }
//   }

//   return { status: 200, body: { ok: true, receiptNo: receipt.RECEIPT_NO } };
// };

// // ---------------------------------------------------------------- refund an advance
// export const refundAdvance = async (body) => {
//   const advanceId = parseInt(body.advance_id, 10);
//   const date = (body.date || '').trim();
//   const bankAccount = (body.bank_account_code || '').trim();
//   const method = body.method || '';
//   const ref = (body.reference_no || '').trim();
//   const amount = Number(body.amount || 0);
//   const remarks = (body.remarks || '').trim();

//   if (!advanceId || !date || !bankAccount) return { status: 400, body: { ok: false, error: 'advance_id, date and bank_account_code are required' } };
//   if (amount <= 0) return { status: 400, body: { ok: false, error: 'Enter a refund amount greater than zero' } };

//   let rows;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: advanceId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       rows = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const advance = rows[0];
//   if (!advance) return { status: 400, body: { ok: false, error: 'Advance not found' } };
//   if (advance.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'This advance is cancelled' } };
//   if (amount > Number(advance.BALANCE_AMOUNT) + 0.001) return { status: 400, body: { ok: false, error: 'Refund amount exceeds the available (unadjusted) advance balance' } };

//   let refundId;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT XX_AR_ADV_REFUND_S.NEXTVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       refundId = (r.rows || [])[0].id;
//     } finally {
//       await conn.close();
//     }
//   }
//   const refundNo = 'REF-R-' + String(refundId).padStart(6, '0');

//   let result;
//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(
//         `INSERT INTO XX_AR_ADVANCE_REFUND_T (REFUND_ID, REFUND_NO, ADVANCE_ID, REFUND_DATE, BANK_ACCOUNT_CODE, PAYMENT_METHOD, REFERENCE_NO, REFUND_AMOUNT, REMARKS)
//          VALUES (:id, :no, :advid, TO_DATE(:p_date,'YYYY-MM-DD'), :bank, :method, :ref, :amt, :p_remarks)`,
//         { id: refundId, no: refundNo, advid: advanceId, p_date: date, bank: bankAccount, method, ref, amt: amount, p_remarks: remarks }
//       );
//       await conn.commit();
//       result = { ok: true };
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//       result = { ok: false, error: e.message };
//     } finally {
//       await conn.close();
//     }
//   }
//   if (!result.ok) return { status: 400, body: { ok: false, error: result.error } };

//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(
//         `UPDATE XX_AR_ADVANCE_T SET REFUNDED_AMOUNT = REFUNDED_AMOUNT + :amt,
//            STATUS = CASE
//              WHEN ADVANCE_AMOUNT - ADJUSTED_AMOUNT - (REFUNDED_AMOUNT + :amt) > 0 THEN 'Partially Adjusted'
//              WHEN ADJUSTED_AMOUNT > 0 THEN 'Fully Adjusted'
//              ELSE 'Refunded' END,
//            LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`,
//         { amt: amount, advid: advanceId }
//       );
//       await conn.commit();
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//     } finally {
//       await conn.close();
//     }
//   }

//   const jrn = await postJournal('AR', 'REFUND', refundId, advance.CUSTOMER_ID, date, `Advance ${advance.ADVANCE_NO} refunded` + (ref ? ` (${ref})` : ''), [
//     { account: AR_ADVANCE_ACCOUNT, debit: amount, desc: `Advance ${advance.ADVANCE_NO} refunded` },
//     { account: bankAccount, credit: amount, desc: `Refund ${refundNo}` },
//   ]);

//   return { status: 200, body: { ok: true, refundId, refundNo, amount, journalOk: jrn.ok } };
// };

// // ---------------------------------------------------------------- cancel an advance refund
// export const cancelRefund = async (body) => {
//   const refundId = parseInt(body.refund_id, 10);
//   if (!refundId) return { status: 400, body: { ok: false, error: 'refund_id is required' } };

//   let rows;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_ADVANCE_REFUND_T WHERE REFUND_ID = :id`, { id: refundId }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       rows = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const refund = rows[0];
//   if (!refund) return { status: 400, body: { ok: false, error: 'Refund not found' } };
//   if (refund.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'Refund is already cancelled' } };
//   if (await isPosted('AR', 'REFUND', refundId)) return { status: 400, body: { ok: false, error: 'This refund has already been posted to the general ledger and can no longer be cancelled.' } };

//   let advRows;
//   {
//     const conn = await getConnection();
//     try {
//       const r = await conn.execute(`SELECT * FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: refund.ADVANCE_ID }, { outFormat: oracledb.OUT_FORMAT_OBJECT });
//       advRows = r.rows || [];
//     } finally {
//       await conn.close();
//     }
//   }
//   const advance = advRows[0];
//   if (!advance) return { status: 400, body: { ok: false, error: 'Related advance not found' } };

//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(
//         `UPDATE XX_AR_ADVANCE_T SET REFUNDED_AMOUNT = REFUNDED_AMOUNT - :amt,
//            STATUS = CASE
//              WHEN ADVANCE_AMOUNT - ADJUSTED_AMOUNT - (REFUNDED_AMOUNT - :amt) <= 0 THEN
//                CASE WHEN ADJUSTED_AMOUNT > 0 THEN 'Fully Adjusted' ELSE 'Refunded' END
//              WHEN ADJUSTED_AMOUNT > 0 OR (REFUNDED_AMOUNT - :amt) > 0 THEN 'Partially Adjusted'
//              ELSE 'Open' END,
//            LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`,
//         { amt: refund.REFUND_AMOUNT, advid: refund.ADVANCE_ID }
//       );
//       await conn.commit();
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//     } finally {
//       await conn.close();
//     }
//   }

//   await postJournal('AR', 'REFUND', refundId, advance.CUSTOMER_ID, new Date().toISOString().slice(0, 10), `Refund ${refund.REFUND_NO} cancelled`, [
//     { account: refund.BANK_ACCOUNT_CODE, debit: refund.REFUND_AMOUNT, desc: `Refund ${refund.REFUND_NO} cancelled` },
//     { account: AR_ADVANCE_ACCOUNT, credit: refund.REFUND_AMOUNT, desc: 'Advance refund reversed' },
//   ]);

//   {
//     const conn = await getConnection();
//     try {
//       await conn.execute(`UPDATE XX_AR_ADVANCE_REFUND_T SET STATUS = 'Cancelled', LAST_UPDATED_DATE = SYSDATE WHERE REFUND_ID = :id`, { id: refundId });
//       await conn.commit();
//     } catch (e) {
//       try { await conn.rollback(); } catch (_) { /* ignore */ }
//     } finally {
//       await conn.close();
//     }
//   }

//   return { status: 200, body: { ok: true, refundNo: refund.REFUND_NO } };
// };


// Accounts Receivable routes — same structure as ap/service.js (AR side of the same module).
import { getConnection, oracledb } from '../../config/db.js';
import { postJournal, isPosted, rewriteJournalTx } from '../gl/service.js';
// Adjust this path to where your ledger-period-calendar module lives relative to this file.
import { getPeriodStatusForDate } from '../ledger-period-calendar/service.js';

const AR_RECEIVABLE_ACCOUNT = '1020120000'; // Accounts Receivable - Trade (asset)
const AR_ADVANCE_ACCOUNT = '3020030000';    // Advance from Customers (liability) — clearing account
// The AP side's control accounts — excluded from AR's own account pickers.
const AP_PAYABLE_ACCOUNT = '3020020000';
const AP_ADVANCE_ACCOUNT = '1020130000';

const num = (v) => Number(v || 0);
const roundCents = (v) => Math.round((Number(v) || 0) * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);

// Journal descriptions carry the invoice Description: "<note> - (<base>)", capped at 150 chars.
const withNote = (base, note) => {
  const n = String(note || '').trim();
  const t = n ? `${n} - (${base})` : base;
  return t.length > 150 ? t.slice(0, 147) + '...' : t;
};

// Error text when the AR period for `date` is missing or CLOSED, else null. Never throws.
async function arPeriodError(date) {
  try {
    const p = await getPeriodStatusForDate('AR', date);
    if (!p) return `No ledger period is defined for AR date ${date}. Please set up the period calendar first.`;
    if (p.STATUS === 'CLOSED') return `AR period "${p.PERIOD_NAME}" is closed for posting. Choose a date within an open period.`;
    return null;
  } catch (e) {
    return `Could not check the AR ledger period for ${date}: ${e.message}`;
  }
}

// ---------------------------------------------------------------- small DB helpers
async function runSelect(sql, binds = {}) {
  const conn = await getConnection();
  try {
    const r = await conn.execute(sql, binds, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    return r.rows || [];
  } finally { await conn.close(); }
}
async function nextVal(seq) {
  return (await runSelect(`SELECT ${seq}.NEXTVAL AS "id" FROM DUAL`))[0].id;
}
// single write + commit; never throws
async function runWrite(sql, binds = {}) {
  const conn = await getConnection();
  try {
    await conn.execute(sql, binds);
    await conn.commit();
    return { ok: true };
  } catch (e) {
    try { await conn.rollback(); } catch (_) { /* ignore */ }
    return { ok: false, error: e.message };
  } finally { await conn.close(); }
}
async function assertAccountsExist(codes) {
  const list = [...new Set(codes.map((c) => String(c || '').trim()).filter(Boolean))];
  if (!list.length) return;
  const binds = {};
  list.forEach((c, i) => { binds['c' + i] = c; });
  const rows = await runSelect(`SELECT ACCOUNT_ID AS "code" FROM CHART_OF_ACCOUNT WHERE ACCOUNT_ID IN (${list.map((_, i) => ':c' + i).join(',')})`, binds);
  const have = new Set(rows.map((r) => String(r.code)));
  const missing = list.filter((c) => !have.has(c));
  if (missing.length) throw new Error(`Account ${missing.join(', ')} was not found in CHART_OF_ACCOUNT.`);
}
// Descriptions (REMARKS) of the given invoices, de-duplicated.
async function invoiceNotes(ids) {
  const list = [...new Set((ids || []).map((x) => parseInt(x, 10)).filter(Boolean))];
  if (!list.length) return [];
  const binds = {};
  list.forEach((id, i) => { binds['i' + i] = id; });
  const rows = await runSelect(`SELECT DISTINCT REMARKS AS "note" FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID IN (${list.map((_, i) => ':i' + i).join(',')})`, binds);
  return rows.map((r) => r.note).filter(Boolean);
}
async function advanceNotes(advanceId) {
  const id = parseInt(advanceId, 10);
  if (!id) return [];
  const rows = await runSelect(`SELECT DISTINCT DESCRIPTION AS "note" FROM XX_AR_ADVANCE_L_T WHERE ADVANCE_ID = :id`, { id });
  return rows.map((r) => r.note).filter(Boolean);
}

// ---------------------------------------------------------------- customers
export const listCustomers = async () => {
  const rows = await runSelect(`SELECT CUSTOMER_ID AS "id", CUSTOMER_NAME AS "name" FROM CUSTOMER_INFO WHERE STATUS=1 ORDER BY CUSTOMER_NAME`);
  return { status: 200, body: rows };
};

// ---------------------------------------------------------------- chart of accounts
export const getCoa = async () => {
  const revenue = await runSelect(
    `SELECT ACCOUNT_ID AS "code", ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT
      WHERE LASTLEVEL = 1 AND ENABLED = 1 AND NVL(ACCOUNT_TYPE,0) != 1
        AND ACCOUNT_ID NOT IN (:rec, :arAdv, :apPay, :apAdv) ORDER BY ACCOUNT_NAME`,
    { rec: AR_RECEIVABLE_ACCOUNT, arAdv: AR_ADVANCE_ACCOUNT, apPay: AP_PAYABLE_ACCOUNT, apAdv: AP_ADVANCE_ACCOUNT });
  const bank = await runSelect(`SELECT ACCOUNT_ID AS "code", ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT WHERE ACCOUNT_TYPE = 1 AND ENABLED = 1 ORDER BY ACCOUNT_NAME`);
  // A receivable invoice records real revenue: only Income accounts (code starting '4').
  const invoiceRevenue = await runSelect(
    `SELECT ACCOUNT_ID AS "code", ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT
      WHERE LASTLEVEL = 1 AND ENABLED = 1 AND ACCOUNT_ID LIKE '4%' ORDER BY ACCOUNT_NAME`);
  return { status: 200, body: { revenue, invoiceRevenue, bank } };
};

// ---------------------------------------------------------------- one customer's full picture
export const getCustomer = async (params) => {
  const customerId = parseInt(params.id, 10);
  if (!customerId) return { status: 400, body: { ok: false, error: 'id is required' } };

  const cust = await runSelect(`SELECT CUSTOMER_NAME FROM CUSTOMER_INFO WHERE CUSTOMER_ID = :id`, { id: customerId });
  if (!cust.length) return { status: 400, body: { ok: false, error: 'Customer not found' } };

  const invoiceRows = await runSelect(
    `SELECT INVOICE_ID AS "id", INVOICE_NO AS "no", TO_CHAR(INVOICE_DATE,'YYYY-MM-DD') AS "date",
            TO_CHAR(DUE_DATE,'YYYY-MM-DD') AS "due", TOTAL_AMOUNT AS "total", BALANCE_DUE AS "balance",
            ADVANCE_ADJUSTED AS "advanceAdjusted", RECEIVED_AMOUNT AS "received", STATUS AS "status", REMARKS AS "note"
       FROM XX_AR_INVOICE_H_T WHERE CUSTOMER_ID = :id AND STATUS != 'Cancelled' ORDER BY DUE_DATE`, { id: customerId });

  const linkRows = await runSelect(
    `SELECT aa.INVOICE_ID AS "invoiceId", a.ADVANCE_NO AS "advNo", aa.ADJUSTED_AMOUNT AS "amt"
       FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = aa.ADVANCE_ID
      WHERE a.CUSTOMER_ID = :id`, { id: customerId });
  const linksByInvoice = {};
  for (const l of linkRows) (linksByInvoice[l.invoiceId] ||= []).push({ advNo: l.advNo, amt: Number(l.amt) });
  for (const inv of invoiceRows) inv.links = linksByInvoice[inv.id] || [];

  const advanceRows = await runSelect(
    `SELECT ADVANCE_ID AS "id", ADVANCE_NO AS "no", TO_CHAR(ADVANCE_DATE,'YYYY-MM-DD') AS "date",
            ADVANCE_AMOUNT AS "total", ADJUSTED_AMOUNT AS "used", BALANCE_AMOUNT AS "balance", STATUS AS "status"
       FROM XX_AR_ADVANCE_T WHERE CUSTOMER_ID = :id AND STATUS != 'Cancelled' ORDER BY ADVANCE_DATE DESC`, { id: customerId });

  const ledgerRows = await runSelect(
    `SELECT h.JOURNAL_ID AS "journalId", h.JOURNAL_NO AS "journalNo", h.SOURCE_ID AS "sourceId",
            h.DESCRIPTION AS "description", TO_CHAR(h.JOURNAL_DATE,'YYYY-MM-DD') AS "date",
            h.TOTAL_AMOUNT AS "amount", h.SOURCE_TYPE AS "sourceType"
       FROM XX_AR_JOURNAL_H_T h WHERE h.CUSTOMER_ID = :id ORDER BY h.JOURNAL_ID DESC FETCH FIRST 20 ROWS ONLY`, { id: customerId });
  for (const l of ledgerRows) l.positive = l.sourceType === 'ADVANCE';
  // which ledger rows show the edit pencil (advance rows only, same as AP)
  {
    const conn = await getConnection();
    try {
      for (const l of ledgerRows) {
        l.editable = false;
        if (l.sourceType !== 'ADVANCE') continue;
        const st = await checkEditable(conn, 'ADVANCE', Number(l.sourceId));
        l.editable = st.editable && st.journals.some((j) => Number(j.journalId) === Number(l.journalId));
      }
    } finally { await conn.close(); }
  }

  const receiptRows = await runSelect(
    `SELECT RECEIPT_ID AS "id", RECEIPT_NO AS "no", TO_CHAR(RECEIPT_DATE,'YYYY-MM-DD') AS "date",
            TOTAL_AMOUNT AS "total", STATUS AS "status"
       FROM XX_AR_RECEIPT_H_T WHERE CUSTOMER_ID = :id ORDER BY RECEIPT_ID DESC`, { id: customerId });

  // receipts that show the edit pencil: not cancelled, one journal, not posted to GL, no advance applied
  if (receiptRows.length) {
    const flags = await runSelect(
      `SELECT r.RECEIPT_ID AS "id",
              CASE WHEN NVL(r.STATUS,'Active') = 'Cancelled' THEN 0
                   WHEN EXISTS (SELECT 1 FROM XX_AR_ADVANCE_ADJUSTMENT_T aa WHERE aa.RECEIPT_ID = r.RECEIPT_ID) THEN 0
                   WHEN (SELECT COUNT(*) FROM XX_AR_JOURNAL_H_T h WHERE h.SOURCE_TYPE = 'RECEIPT' AND h.SOURCE_ID = r.RECEIPT_ID) <> 1 THEN 0
                   WHEN EXISTS (SELECT 1 FROM XX_AR_JOURNAL_H_T h JOIN GLMASTER g ON g.VOUCHERNO = h.JOURNAL_NO
                                 WHERE h.SOURCE_TYPE = 'RECEIPT' AND h.SOURCE_ID = r.RECEIPT_ID AND g.POSTED = 1) THEN 0
                   ELSE 1 END AS "editable"
         FROM XX_AR_RECEIPT_H_T r WHERE r.CUSTOMER_ID = :id`, { id: customerId });
    const byId = {};
    for (const f of flags) byId[f.id] = Number(f.editable) === 1;
    for (const r of receiptRows) r.editable = !!byId[r.id];
  }
  {
    const noteRows = await runSelect(
      `SELECT rl.RECEIPT_ID AS "rid", i.REMARKS AS "note"
         FROM XX_AR_RECEIPT_L_T rl JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = rl.INVOICE_ID
        WHERE i.CUSTOMER_ID = :id
       UNION
       SELECT aa.RECEIPT_ID, i.REMARKS
         FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = aa.INVOICE_ID
        WHERE i.CUSTOMER_ID = :id AND aa.RECEIPT_ID IS NOT NULL`, { id: customerId });
    const byRcpt = {};
    for (const r of noteRows) if (r.note) (byRcpt[r.rid] ||= []).push(r.note);
    for (const r of receiptRows) r.note = (byRcpt[r.id] || []).join('; ');
  }

  const refundRows = await runSelect(
    `SELECT r.REFUND_ID AS "id", r.REFUND_NO AS "no", TO_CHAR(r.REFUND_DATE,'YYYY-MM-DD') AS "date",
            r.REFUND_AMOUNT AS "amount", r.STATUS AS "status", a.ADVANCE_NO AS "advNo"
       FROM XX_AR_ADVANCE_REFUND_T r JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = r.ADVANCE_ID
      WHERE a.CUSTOMER_ID = :id ORDER BY r.REFUND_ID DESC`, { id: customerId });

  let outstanding = 0, advanceBalance = 0;
  for (const i of invoiceRows) outstanding += Number(i.balance);
  for (const a of advanceRows) advanceBalance += Number(a.balance);

  return {
    status: 200,
    body: {
      id: customerId, name: cust[0].CUSTOMER_NAME, outstanding, advanceBalance,
      invoices: invoiceRows, advances: advanceRows, receipts: receiptRows, refunds: refundRows, ledger: ledgerRows,
    },
  };
};

// ---------------------------------------------------------------- add a customer
// CUSTOMER_ID comes from the CUST_AUTONUMBER trigger (CUST_SEQ); CURRVAL is session-scoped,
// so it must be read on the same connection as the insert.
export const createCustomer = async (body) => {
  const name = (body.name || '').trim();
  if (!name) return { status: 400, body: { ok: false, error: 'Customer name is required' } };
  const conn = await getConnection();
  try {
    await conn.execute(
      `INSERT INTO CUSTOMER_INFO (CUSTOMER_NAME, CONTACT_PERSON, PHONE, EMAIL, ADDRESS, STATUS)
       VALUES (:name, :contact, :phone, :email, :address, 1)`,
      { name, contact: body.contact || null, phone: body.phone || null, email: body.email || null, address: body.address || null });
    const r = await conn.execute(`SELECT CUST_SEQ.CURRVAL AS "id" FROM DUAL`, {}, { outFormat: oracledb.OUT_FORMAT_OBJECT });
    const id = (r.rows || [])[0].id;
    await conn.commit();
    return { status: 200, body: { ok: true, id } };
  } catch (e) {
    try { await conn.rollback(); } catch (_) { /* ignore */ }
    return { status: 400, body: { ok: false, error: e.message } };
  } finally { await conn.close(); }
};

// ---------------------------------------------------------------- record a new advance receipt
// Per-line account is descriptive earmarking only; the journal always credits AR_ADVANCE_ACCOUNT.
export const recordAdvance = async (body) => {
  const customerId = parseInt(body.customer_id, 10);
  const date = (body.date || '').trim();
  const bankAccount = (body.bank_account_code || '').trim();
  const method = body.method || '';
  const ref = (body.reference_no || '').trim();
  const lines = Array.isArray(body.lines) ? body.lines : [];

  if (!customerId || !date || !bankAccount) return { status: 400, body: { ok: false, error: 'customer_id, date and bank_account_code are required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  const validLines = [];
  let total = 0;
  // for (const l of lines) {
  //   const amt = roundCents(l.amount), acc = (l.account || '').trim();
  //   if (!acc || amt <= 0) continue;
  //   validLines.push({ account: acc, desc: (l.desc || '').trim(), amount: amt });
  //   total += amt;
  // }

    for (const l of lines) {
    const amt = roundCents(l.amount), acc = (l.account || '').trim();
    if (!acc || amt <= 0) continue;
    const d = (l.desc || '').trim();
    if (!d) return { status: 400, body: { ok: false, error: 'Description is required on every advance line' } };
    validLines.push({ account: acc, desc: d, amount: amt });
    total += amt;
  }
  total = roundCents(total);
  if (!validLines.length) return { status: 400, body: { ok: false, error: 'Add at least one line with an account and amount greater than zero' } };

  const o = { autoCommit: false, outFormat: oracledb.OUT_FORMAT_OBJECT };
  let advanceId, advanceNo;
  {
    const conn = await getConnection();
    try {
      advanceId = ((await conn.execute(`SELECT XX_AR_ADVANCE_S.NEXTVAL AS "id" FROM DUAL`, {}, o)).rows || [])[0].id;
      advanceNo = 'ADV-R-' + String(advanceId).padStart(6, '0');
      await conn.execute(
        `INSERT INTO XX_AR_ADVANCE_T (ADVANCE_ID, ADVANCE_NO, CUSTOMER_ID, ADVANCE_DATE, BANK_ACCOUNT_CODE, PAYMENT_METHOD, REFERENCE_NO, ADVANCE_AMOUNT)
         VALUES (:id, :no, :cid, TO_DATE(:p_date,'YYYY-MM-DD'), :bank, :method, :ref, :total)`,
        { id: advanceId, no: advanceNo, cid: customerId, p_date: date, bank: bankAccount, method, ref, total }, o);
      let n = 0;
      for (const l of validLines) {
        await conn.execute(
          `INSERT INTO XX_AR_ADVANCE_L_T (ADVANCE_LINE_ID, ADVANCE_ID, LINE_NO, ACCOUNT_CODE, DESCRIPTION, AMOUNT)
           VALUES (XX_AR_ADVANCE_L_S.NEXTVAL, :aid, :lno, :acc, :p_desc, :amt)`,
          { aid: advanceId, lno: ++n, acc: l.account, p_desc: l.desc, amt: l.amount }, o);
      }
      await conn.commit();
    } catch (e) {
      try { await conn.rollback(); } catch (_) { /* ignore */ }
      return { status: 400, body: { ok: false, error: e.message } };
    } finally { await conn.close(); }
  }

  const note = [...new Set(validLines.map((x) => x.desc).filter(Boolean))].join('; ');
  const journalLines = [{ account: bankAccount, debit: total, desc: withNote(`Advance ${advanceNo} received`, note) }];
  for (const l of validLines) journalLines.push({ account: AR_ADVANCE_ACCOUNT, credit: l.amount, desc: l.desc });
  const jrn = await postJournal('AR', 'ADVANCE', advanceId, customerId, date, withNote(`Advance receipt ${advanceNo}`, note) + (ref ? ` (${ref})` : ''), journalLines);

  if (!jrn.ok) {
    // never keep a half-saved advance
    const conn = await getConnection();
    try {
      await conn.execute(`DELETE FROM XX_AR_ADVANCE_L_T WHERE ADVANCE_ID = :id`, { id: advanceId }, o);
      await conn.execute(`DELETE FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: advanceId }, o);
      await conn.commit();
    } catch (_) { try { await conn.rollback(); } catch (__) { /* ignore */ } }
    finally { await conn.close(); }
    return { status: 400, body: { ok: false, error: jrn.error || 'Journal posting failed' } };
  }
  return { status: 200, body: { ok: true, advanceId, advanceNo, total, journalOk: true } };
};

// ---------------------------------------------------------------- save a new receivable invoice (optionally linking an advance)
export const saveInvoice = async (body) => {
  const customerId = parseInt(body.customer_id, 10);
  const invoiceNo = (body.invoice_no || '').trim();
  
  const invoiceDate = (body.invoice_date || '').trim();
  const dueDate = (body.due_date || '').trim() || invoiceDate;
  const note = (body.note || '').trim();
  const lines = Array.isArray(body.lines) ? body.lines : [];
  const linkAdvanceId = parseInt(body.link_advance_id, 10) || 0;
  const applyAmount = Number(body.apply_amount || 0);

  if (!customerId || !invoiceDate) return { status: 400, body: { ok: false, error: 'customer_id and invoice_date are required' } };
  if (!invoiceNo) return { status: 400, body: { ok: false, error: 'Invoice number is required' } };
  
  if (!note) return { status: 400, body: { ok: false, error: 'Description is required' } };
  const periodErr = await arPeriodError(invoiceDate);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  const dup = await runSelect(`SELECT 1 FROM XX_AR_INVOICE_H_T WHERE CUSTOMER_ID = :cid AND UPPER(INVOICE_NO) = UPPER(:no)`, { cid: customerId, no: invoiceNo });
  if (dup.length) return { status: 400, body: { ok: false, error: `${invoiceNo} already exists for this customer` } };

  const validLines = [];
  let gross = 0;
  for (const l of lines) {
    const amt = Number(l.amount || 0), acc = (l.account || '').trim();
    if (!acc || amt <= 0) continue;
    validLines.push({ account: acc, desc: (l.desc || '').trim() || note, amount: amt });
    gross += amt;
  }
  if (!validLines.length) return { status: 400, body: { ok: false, error: 'Add at least one line with an account and amount greater than zero' } };

  let advance = null;
  if (linkAdvanceId) {
    const advRows = await runSelect(`SELECT * FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id AND CUSTOMER_ID = :cid`, { id: linkAdvanceId, cid: customerId });
    advance = advRows[0] || null;
    if (!advance) return { status: 400, body: { ok: false, error: 'Selected advance not found for this customer' } };
    if (applyAmount <= 0) return { status: 400, body: { ok: false, error: 'Enter an amount to apply from the linked advance' } };
    if (applyAmount > Math.min(Number(advance.BALANCE_AMOUNT), gross) + 0.001) {
      return { status: 400, body: { ok: false, error: 'Apply amount exceeds the advance balance or the invoice total' } };
    }
  }

  const invoiceId = await nextVal('XX_AR_INVOICE_H_S');
  const head = await runWrite(
    `INSERT INTO XX_AR_INVOICE_H_T (INVOICE_ID, INVOICE_NO, CUSTOMER_ID, INVOICE_DATE, DUE_DATE, GROSS_AMOUNT, REMARKS)
     VALUES (:id, :no, :cid, TO_DATE(:p_date,'YYYY-MM-DD'), TO_DATE(:p_due,'YYYY-MM-DD'), :gross, :p_note)`,
    { id: invoiceId, no: invoiceNo, cid: customerId, p_date: invoiceDate, p_due: dueDate, gross, p_note: note });
  if (!head.ok) return { status: 400, body: { ok: false, error: head.error } };

  let lineNo = 1;
  const journalLines = [{ account: AR_RECEIVABLE_ACCOUNT, debit: gross, desc: withNote(`Invoice ${invoiceNo}`, note) }];
  for (const line of validLines) {
    const lineId = await nextVal('XX_AR_INVOICE_L_S');
    await runWrite(
      `INSERT INTO XX_AR_INVOICE_L_T (INVOICE_LINE_ID, INVOICE_ID, LINE_NO, ACCOUNT_CODE, ITEM_DESCRIPTION, QTY, UNIT_PRICE)
       VALUES (:id, :iid, :lno, :acc, :p_desc, 1, :price)`,
      { id: lineId, iid: invoiceId, lno: lineNo, acc: line.account, p_desc: line.desc, price: line.amount });
    journalLines.push({ account: line.account, credit: line.amount, desc: line.desc });
    lineNo++;
  }
  await postJournal('AR', 'INVOICE', invoiceId, customerId, invoiceDate, withNote(`Receivable invoice ${invoiceNo}`, note), journalLines);

  if (advance && applyAmount > 0) {
    const adjId = await nextVal('XX_AR_ADV_ADJ_S');
    await runWrite(`INSERT INTO XX_AR_ADVANCE_ADJUSTMENT_T (ADJUSTMENT_ID, ADVANCE_ID, INVOICE_ID, ADJUSTED_AMOUNT) VALUES (:id, :aid, :iid, :amt)`,
      { id: adjId, aid: advance.ADVANCE_ID, iid: invoiceId, amt: applyAmount });
    await runWrite(
      `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT + :amt,
         STATUS = CASE WHEN ADVANCE_AMOUNT - (ADJUSTED_AMOUNT + :amt) <= 0 THEN 'Fully Adjusted' ELSE 'Partially Adjusted' END,
         LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :aid`,
      { amt: applyAmount, aid: advance.ADVANCE_ID });
    await runWrite(
      `UPDATE XX_AR_INVOICE_H_T SET ADVANCE_ADJUSTED = :amt,
         STATUS = CASE WHEN GROSS_AMOUNT - :amt <= 0 THEN 'Received' ELSE 'Partially Received' END,
         LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`,
      { amt: applyAmount, iid: invoiceId });
    await postJournal('AR', 'INVOICE', invoiceId, customerId, invoiceDate, withNote(`Advance ${advance.ADVANCE_NO} applied to ${invoiceNo}`, note), [
      { account: AR_ADVANCE_ACCOUNT, debit: applyAmount, desc: `Advance ${advance.ADVANCE_NO}` },
      { account: AR_RECEIVABLE_ACCOUNT, credit: applyAmount, desc: 'Advance applied' },
    ]);
  }

  return { status: 200, body: { ok: true, invoiceId, invoiceNo, total: gross, appliedFromAdvance: advance ? applyAmount : 0, advanceNo: advance ? advance.ADVANCE_NO : null } };
};

// ---------------------------------------------------------------- receive against selected invoices
export const settle = async (body) => {
  const customerId = parseInt(body.customer_id, 10);
  const date = (body.date || '').trim();
  const method = body.method || '';
  const bankAccount = (body.bank_account_code || '').trim();
  const applications = Array.isArray(body.applications) ? body.applications : [];

  if (!customerId || !date) return { status: 400, body: { ok: false, error: 'customer_id and date are required' } };
  // checked before any write, so a rejected settle leaves no receipt header behind
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  let totalCash = 0, totalFromAdvance = 0;
  for (const a of applications) { totalCash += Number(a.payNow || 0); totalFromAdvance += Number(a.fromAdvance || 0); }
  if (totalCash > 0 && !bankAccount) return { status: 400, body: { ok: false, error: 'Select a Deposit To account for the cash portion' } };
  if (totalCash <= 0 && totalFromAdvance <= 0) return { status: 400, body: { ok: false, error: 'Nothing to receive' } };

  const openAdvances = await runSelect(
    `SELECT ADVANCE_ID, BALANCE_AMOUNT FROM XX_AR_ADVANCE_T WHERE CUSTOMER_ID = :cid AND STATUS != 'Cancelled' AND BALANCE_AMOUNT > 0 ORDER BY ADVANCE_DATE, ADVANCE_ID`,
    { cid: customerId });
  const availableAdvance = openAdvances.reduce((s, a) => s + Number(a.BALANCE_AMOUNT), 0);
  if (totalFromAdvance > availableAdvance + 0.001) return { status: 400, body: { ok: false, error: 'Requested advance offset exceeds available advance balance' } };

  let receiptId = null, receiptNo = null;
  if (totalCash > 0) {
    receiptId = await nextVal('XX_AR_RECEIPT_H_S');
    receiptNo = 'RCPT-' + String(receiptId).padStart(6, '0');
    const r = await runWrite(
      `INSERT INTO XX_AR_RECEIPT_H_T (RECEIPT_ID, RECEIPT_NO, CUSTOMER_ID, RECEIPT_DATE, BANK_ACCOUNT_CODE, PAYMENT_METHOD, TOTAL_AMOUNT)
       VALUES (:id, :no, :cid, TO_DATE(:p_date,'YYYY-MM-DD'), :bank, :method, :total)`,
      { id: receiptId, no: receiptNo, cid: customerId, p_date: date, bank: bankAccount, method, total: totalCash });
    if (!r.ok) return { status: 400, body: { ok: false, error: r.error } };
  }

  const advanceRemaining = openAdvances.map((a) => ({ ...a }));
  for (const a of applications) {
    const invoiceId = parseInt(a.invoiceId, 10);
    const payNow = Number(a.payNow || 0), fromAdvance = Number(a.fromAdvance || 0);
    if (!invoiceId || (payNow <= 0 && fromAdvance <= 0)) continue;

    if (payNow > 0 && receiptId) {
      const lineId = await nextVal('XX_AR_RECEIPT_L_S');
      await runWrite(`INSERT INTO XX_AR_RECEIPT_L_T (RECEIPT_LINE_ID, RECEIPT_ID, INVOICE_ID, APPLIED_AMOUNT) VALUES (:id, :rid, :iid, :amt)`, { id: lineId, rid: receiptId, iid: invoiceId, amt: payNow });
      await runWrite(`UPDATE XX_AR_INVOICE_H_T SET RECEIVED_AMOUNT = RECEIVED_AMOUNT + :amt, LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`, { amt: payNow, iid: invoiceId });
    }

    if (fromAdvance > 0) {
      let left = fromAdvance;
      for (const adv of advanceRemaining) {
        if (left <= 0) break;
        const take = Math.min(left, Number(adv.BALANCE_AMOUNT));
        if (take <= 0) continue;
        const adjId = await nextVal('XX_AR_ADV_ADJ_S');
        await runWrite(`INSERT INTO XX_AR_ADVANCE_ADJUSTMENT_T (ADJUSTMENT_ID, ADVANCE_ID, INVOICE_ID, ADJUSTED_AMOUNT, RECEIPT_ID) VALUES (:id, :advid, :iid, :amt, :rid)`,
          { id: adjId, advid: adv.ADVANCE_ID, iid: invoiceId, amt: take, rid: receiptId });
        await runWrite(
          `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT + :amt,
             STATUS = CASE WHEN ADVANCE_AMOUNT - (ADJUSTED_AMOUNT + :amt) <= 0 THEN 'Fully Adjusted' ELSE 'Partially Adjusted' END,
             LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`, { amt: take, advid: adv.ADVANCE_ID });
        await runWrite(`UPDATE XX_AR_INVOICE_H_T SET ADVANCE_ADJUSTED = ADVANCE_ADJUSTED + :amt, LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`, { amt: take, iid: invoiceId });
        adv.BALANCE_AMOUNT = Number(adv.BALANCE_AMOUNT) - take;
        left -= take;
      }
    }

    await runWrite(
      `UPDATE XX_AR_INVOICE_H_T SET STATUS = CASE
         WHEN GROSS_AMOUNT + TAX_AMOUNT - ADVANCE_ADJUSTED - RECEIVED_AMOUNT <= 0 THEN 'Received'
         WHEN ADVANCE_ADJUSTED + RECEIVED_AMOUNT > 0 THEN 'Partially Received'
         ELSE STATUS END WHERE INVOICE_ID = :iid`, { iid: invoiceId });
  }

  const journalLines = [];
  if (totalCash + totalFromAdvance > 0) journalLines.push({ account: AR_RECEIVABLE_ACCOUNT, credit: totalCash + totalFromAdvance, desc: 'Invoices received' });
  if (totalCash > 0) journalLines.push({ account: bankAccount, debit: totalCash, desc: receiptNo || 'Receipt' });
  if (totalFromAdvance > 0) journalLines.push({ account: AR_ADVANCE_ACCOUNT, debit: totalFromAdvance, desc: 'Advance applied' });
  const notes = await invoiceNotes(applications.map((a) => parseInt(a.invoiceId, 10)));
  await postJournal('AR', 'RECEIPT', receiptId || 0, customerId, date, withNote('Receipt' + (receiptNo ? ` ${receiptNo}` : ''), notes.join('; ')), journalLines);

  return { status: 200, body: { ok: true, receiptNo, totalCash, totalFromAdvance } };
};

// ---------------------------------------------------------------- cancel an invoice
export const cancelInvoice = async (body) => {
  const invoiceId = parseInt(body.invoice_id, 10);
  if (!invoiceId) return { status: 400, body: { ok: false, error: 'invoice_id is required' } };

  const invoice = (await runSelect(`SELECT * FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id`, { id: invoiceId }))[0];
  if (!invoice) return { status: 400, body: { ok: false, error: 'Invoice not found' } };
  if (invoice.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'Invoice is already cancelled' } };
  if (Number(invoice.RECEIVED_AMOUNT) > 0) return { status: 400, body: { ok: false, error: 'This invoice has cash receipts recorded — cancel the related receipt(s) first.' } };
  if (await isPosted('AR', 'INVOICE', invoiceId)) return { status: 400, body: { ok: false, error: 'This invoice has already been posted to the general ledger and can no longer be cancelled.' } };

  const adjustments = await runSelect(`SELECT * FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE INVOICE_ID = :id`, { id: invoiceId });
  for (const adj of adjustments) {
    if (adj.RECEIPT_ID !== null) return { status: 400, body: { ok: false, error: 'This invoice has an advance applied via a receipt — cancel that receipt first.' } };
  }
  for (const adj of adjustments) {
    await runWrite(
      `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT - :amt,
         STATUS = CASE WHEN ADJUSTED_AMOUNT - :amt <= 0 THEN 'Open' ELSE 'Partially Adjusted' END,
         LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`, { amt: adj.ADJUSTED_AMOUNT, advid: adj.ADVANCE_ID });
    await runWrite(`DELETE FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE ADJUSTMENT_ID = :id`, { id: adj.ADJUSTMENT_ID });
  }

  const lines = await runSelect(`SELECT ACCOUNT_CODE AS "code", LINE_AMOUNT AS "amount", ITEM_DESCRIPTION AS "desc" FROM XX_AR_INVOICE_L_T WHERE INVOICE_ID = :id`, { id: invoiceId });
  const journalLines = [{ account: AR_RECEIVABLE_ACCOUNT, credit: Number(invoice.GROSS_AMOUNT) + Number(invoice.TAX_AMOUNT), desc: 'Invoice cancelled' }];
  for (const l of lines) journalLines.push({ account: l.code, debit: l.amount, desc: l.desc });
  await postJournal('AR', 'INVOICE', invoiceId, invoice.CUSTOMER_ID, today(), withNote(`Invoice ${invoice.INVOICE_NO} cancelled`, invoice.REMARKS), journalLines);

  await runWrite(`UPDATE XX_AR_INVOICE_H_T SET STATUS = 'Cancelled', LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :id`, { id: invoiceId });
  return { status: 200, body: { ok: true, invoiceNo: invoice.INVOICE_NO } };
};

// ---------------------------------------------------------------- cancel a receipt
export const cancelReceipt = async (body) => {
  const receiptId = parseInt(body.receipt_id, 10);
  if (!receiptId) return { status: 400, body: { ok: false, error: 'receipt_id is required' } };

  const receipt = (await runSelect(`SELECT * FROM XX_AR_RECEIPT_H_T WHERE RECEIPT_ID = :id`, { id: receiptId }))[0];
  if (!receipt) return { status: 400, body: { ok: false, error: 'Receipt not found' } };
  if (receipt.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'Receipt is already cancelled' } };
  if (await isPosted('AR', 'RECEIPT', receiptId)) return { status: 400, body: { ok: false, error: 'This receipt has already been posted to the general ledger and can no longer be cancelled.' } };

  const rcptLines = await runSelect(`SELECT * FROM XX_AR_RECEIPT_L_T WHERE RECEIPT_ID = :id`, { id: receiptId });
  const advAdjustments = await runSelect(`SELECT * FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE RECEIPT_ID = :id`, { id: receiptId });

  let totalCash = 0, totalAdvance = 0;
  for (const rl of rcptLines) {
    totalCash += Number(rl.APPLIED_AMOUNT);
    await runWrite(
      `UPDATE XX_AR_INVOICE_H_T SET RECEIVED_AMOUNT = RECEIVED_AMOUNT - :amt,
         STATUS = CASE
           WHEN GROSS_AMOUNT + TAX_AMOUNT - ADVANCE_ADJUSTED - (RECEIVED_AMOUNT - :amt) <= 0 THEN 'Received'
           WHEN ADVANCE_ADJUSTED + (RECEIVED_AMOUNT - :amt) > 0 THEN 'Partially Received'
           ELSE 'Draft' END,
         LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`, { amt: rl.APPLIED_AMOUNT, iid: rl.INVOICE_ID });
  }
  for (const adj of advAdjustments) {
    totalAdvance += Number(adj.ADJUSTED_AMOUNT);
    await runWrite(
      `UPDATE XX_AR_ADVANCE_T SET ADJUSTED_AMOUNT = ADJUSTED_AMOUNT - :amt,
         STATUS = CASE WHEN ADJUSTED_AMOUNT - :amt <= 0 THEN 'Open' ELSE 'Partially Adjusted' END,
         LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`, { amt: adj.ADJUSTED_AMOUNT, advid: adj.ADVANCE_ID });
    await runWrite(
      `UPDATE XX_AR_INVOICE_H_T SET ADVANCE_ADJUSTED = ADVANCE_ADJUSTED - :amt,
         STATUS = CASE
           WHEN GROSS_AMOUNT + TAX_AMOUNT - (ADVANCE_ADJUSTED - :amt) - RECEIVED_AMOUNT <= 0 THEN 'Received'
           WHEN (ADVANCE_ADJUSTED - :amt) + RECEIVED_AMOUNT > 0 THEN 'Partially Received'
           ELSE 'Draft' END,
         LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :iid`, { amt: adj.ADJUSTED_AMOUNT, iid: adj.INVOICE_ID });
    await runWrite(`DELETE FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE ADJUSTMENT_ID = :id`, { id: adj.ADJUSTMENT_ID });
  }

  const journalLines = [];
  if (totalCash + totalAdvance > 0) journalLines.push({ account: AR_RECEIVABLE_ACCOUNT, debit: totalCash + totalAdvance, desc: 'Receipt reversed' });
  if (totalCash > 0) journalLines.push({ account: receipt.BANK_ACCOUNT_CODE, credit: totalCash, desc: `Receipt ${receipt.RECEIPT_NO} cancelled` });
  if (totalAdvance > 0) journalLines.push({ account: AR_ADVANCE_ACCOUNT, credit: totalAdvance, desc: 'Advance restored' });
  const notes = await invoiceNotes([...rcptLines.map((x) => x.INVOICE_ID), ...advAdjustments.map((x) => x.INVOICE_ID)]);
  if (journalLines.length) await postJournal('AR', 'RECEIPT', receiptId, receipt.CUSTOMER_ID, today(), withNote(`Receipt ${receipt.RECEIPT_NO} cancelled`, notes.join('; ')), journalLines);

  await runWrite(`UPDATE XX_AR_RECEIPT_H_T SET STATUS = 'Cancelled', LAST_UPDATED_DATE = SYSDATE WHERE RECEIPT_ID = :id`, { id: receiptId });
  return { status: 200, body: { ok: true, receiptNo: receipt.RECEIPT_NO } };
};

// ---------------------------------------------------------------- refund an advance
export const refundAdvance = async (body) => {
  const advanceId = parseInt(body.advance_id, 10);
  const date = (body.date || '').trim();
  const bankAccount = (body.bank_account_code || '').trim();
  const method = body.method || '';
  const ref = (body.reference_no || '').trim();
  const amount = Number(body.amount || 0);
  const remarks = (body.remarks || '').trim();

  if (!advanceId || !date || !bankAccount) return { status: 400, body: { ok: false, error: 'advance_id, date and bank_account_code are required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };
  if (amount <= 0) return { status: 400, body: { ok: false, error: 'Enter a refund amount greater than zero' } };

  const advance = (await runSelect(`SELECT * FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: advanceId }))[0];
  if (!advance) return { status: 400, body: { ok: false, error: 'Advance not found' } };
  if (advance.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'This advance is cancelled' } };
  if (amount > Number(advance.BALANCE_AMOUNT) + 0.001) return { status: 400, body: { ok: false, error: 'Refund amount exceeds the available (unadjusted) advance balance' } };

  const refundId = await nextVal('XX_AR_ADV_REFUND_S');
  const refundNo = 'REF-R-' + String(refundId).padStart(6, '0');
  const ins = await runWrite(
    `INSERT INTO XX_AR_ADVANCE_REFUND_T (REFUND_ID, REFUND_NO, ADVANCE_ID, REFUND_DATE, BANK_ACCOUNT_CODE, PAYMENT_METHOD, REFERENCE_NO, REFUND_AMOUNT, REMARKS)
     VALUES (:id, :no, :advid, TO_DATE(:p_date,'YYYY-MM-DD'), :bank, :method, :ref, :amt, :p_remarks)`,
    { id: refundId, no: refundNo, advid: advanceId, p_date: date, bank: bankAccount, method, ref, amt: amount, p_remarks: remarks });
  if (!ins.ok) return { status: 400, body: { ok: false, error: ins.error } };

  await runWrite(
    `UPDATE XX_AR_ADVANCE_T SET REFUNDED_AMOUNT = REFUNDED_AMOUNT + :amt,
       STATUS = CASE
         WHEN ADVANCE_AMOUNT - ADJUSTED_AMOUNT - (REFUNDED_AMOUNT + :amt) > 0 THEN 'Partially Adjusted'
         WHEN ADJUSTED_AMOUNT > 0 THEN 'Fully Adjusted'
         ELSE 'Refunded' END,
       LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`, { amt: amount, advid: advanceId });

  const refNote = (await advanceNotes(advanceId)).join('; ');
  const jrn = await postJournal('AR', 'REFUND', refundId, advance.CUSTOMER_ID, date, withNote(`Advance ${advance.ADVANCE_NO} refunded`, refNote) + (ref ? ` (${ref})` : ''), [
    { account: AR_ADVANCE_ACCOUNT, debit: amount, desc: withNote(`Advance ${advance.ADVANCE_NO} refunded`, refNote) },
    { account: bankAccount, credit: amount, desc: withNote(`Refund ${refundNo}`, refNote) },
  ]);
  return { status: 200, body: { ok: true, refundId, refundNo, amount, journalOk: jrn.ok } };
};

// ---------------------------------------------------------------- cancel an advance refund
export const cancelRefund = async (body) => {
  const refundId = parseInt(body.refund_id, 10);
  if (!refundId) return { status: 400, body: { ok: false, error: 'refund_id is required' } };

  const refund = (await runSelect(`SELECT * FROM XX_AR_ADVANCE_REFUND_T WHERE REFUND_ID = :id`, { id: refundId }))[0];
  if (!refund) return { status: 400, body: { ok: false, error: 'Refund not found' } };
  if (refund.STATUS === 'Cancelled') return { status: 400, body: { ok: false, error: 'Refund is already cancelled' } };
  if (await isPosted('AR', 'REFUND', refundId)) return { status: 400, body: { ok: false, error: 'This refund has already been posted to the general ledger and can no longer be cancelled.' } };
  const advance = (await runSelect(`SELECT * FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: refund.ADVANCE_ID }))[0];
  if (!advance) return { status: 400, body: { ok: false, error: 'Related advance not found' } };

  await runWrite(
    `UPDATE XX_AR_ADVANCE_T SET REFUNDED_AMOUNT = REFUNDED_AMOUNT - :amt,
       STATUS = CASE
         WHEN ADVANCE_AMOUNT - ADJUSTED_AMOUNT - (REFUNDED_AMOUNT - :amt) <= 0 THEN
           CASE WHEN ADJUSTED_AMOUNT > 0 THEN 'Fully Adjusted' ELSE 'Refunded' END
         WHEN ADJUSTED_AMOUNT > 0 OR (REFUNDED_AMOUNT - :amt) > 0 THEN 'Partially Adjusted'
         ELSE 'Open' END,
       LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :advid`, { amt: refund.REFUND_AMOUNT, advid: refund.ADVANCE_ID });

  const refNote = (await advanceNotes(refund.ADVANCE_ID)).join('; ');
  await postJournal('AR', 'REFUND', refundId, advance.CUSTOMER_ID, today(), withNote(`Refund ${refund.REFUND_NO} cancelled`, refNote), [
    { account: refund.BANK_ACCOUNT_CODE, debit: refund.REFUND_AMOUNT, desc: withNote(`Refund ${refund.REFUND_NO} cancelled`, refNote) },
    { account: AR_ADVANCE_ACCOUNT, credit: refund.REFUND_AMOUNT, desc: withNote('Advance refund reversed', refNote) },
  ]);
  await runWrite(`UPDATE XX_AR_ADVANCE_REFUND_T SET STATUS = 'Cancelled', LAST_UPDATED_DATE = SYSDATE WHERE REFUND_ID = :id`, { id: refundId });
  return { status: 200, body: { ok: true, refundNo: refund.REFUND_NO } };
};

// ---------------------------------------------------------------- read-only transaction details (view / print / excel)
const VIEW_TYPES = ['INVOICE', 'ADVANCE', 'RECEIPT', 'REFUND'];

export const getTransaction = async (params, query = {}) => {
  const sourceType = String(params.sourceType || '').toUpperCase();
  if (!VIEW_TYPES.includes(sourceType)) return { status: 400, body: { ok: false, error: 'sourceType must be INVOICE, ADVANCE, RECEIPT or REFUND' } };
  const sourceId = parseInt(params.sourceId, 10);
  if (Number.isNaN(sourceId) || sourceId < 0) return { status: 400, body: { ok: false, error: 'Invalid sourceId' } };
  const journalId = parseInt(query.journalId, 10) || 0;

  let title = '', status = '', date = '', customerId = null, note = '', fields = null, invoiceForm = null;
  let summary = [];
  const sections = [];
  const ctrl = { code: AR_ADVANCE_ACCOUNT, name: 'Advance from Customers' };

  if (sourceType === 'INVOICE') {
    const h = (await runSelect(
      `SELECT INVOICE_NO AS "no", TO_CHAR(INVOICE_DATE,'YYYY-MM-DD') AS "date", TO_CHAR(DUE_DATE,'YYYY-MM-DD') AS "due",
              NVL(GROSS_AMOUNT,0) AS "gross", NVL(TAX_AMOUNT,0) AS "tax", NVL(RECEIVED_AMOUNT,0) AS "received",
              NVL(ADVANCE_ADJUSTED,0) AS "adv", NVL(BALANCE_DUE,0) AS "balance", STATUS AS "status",
              REMARKS AS "note", CUSTOMER_ID AS "customerId"
         FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id`, { id: sourceId }))[0];
    if (!h) return { status: 404, body: { ok: false, error: 'Invoice not found' } };
    title = `Invoice ${h.no}`; status = h.status; date = h.date; customerId = h.customerId;
    summary = [
      { label: 'Invoice date', value: h.date }, { label: 'Due date', value: h.due },
      { label: 'Gross amount', value: h.gross, money: true }, { label: 'Tax', value: h.tax, money: true },
      { label: 'Received (cash)', value: h.received, money: true }, { label: 'Advance adjusted', value: h.adv, money: true },
      { label: 'Balance due', value: h.balance, money: true }, { label: 'Description', value: h.note || '-' },
    ];
    const lines = await runSelect(
      `SELECT l.LINE_NO AS "lineNo", l.ACCOUNT_CODE AS "account", c.ACCOUNT_NAME AS "accountName",
              l.ITEM_DESCRIPTION AS "desc", l.QTY AS "qty", l.UNIT_PRICE AS "price"
         FROM XX_AR_INVOICE_L_T l LEFT JOIN CHART_OF_ACCOUNT c ON c.ACCOUNT_ID = l.ACCOUNT_CODE
        WHERE l.INVOICE_ID = :id ORDER BY l.LINE_NO`, { id: sourceId });
    sections.push({
      title: 'Invoice lines',
      columns: [{ key: 'lineNo', label: '#' }, { key: 'account', label: 'Account' }, { key: 'desc', label: 'Description' }, { key: 'amount', label: 'Amount', money: true }],
      rows: lines.map((l) => ({ lineNo: l.lineNo, account: `${l.account}${l.accountName ? ' · ' + l.accountName : ''}`, desc: l.desc || '', amount: num(l.qty || 1) * num(l.price) })),
    });
    const adj = await runSelect(
      `SELECT a.ADVANCE_NO AS "advNo", aa.ADJUSTED_AMOUNT AS "amount"
         FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = aa.ADVANCE_ID
        WHERE aa.INVOICE_ID = :id ORDER BY aa.ADJUSTMENT_ID`, { id: sourceId });
    sections.push({ title: 'Advance adjustments', columns: [{ key: 'advNo', label: 'Advance' }, { key: 'amount', label: 'Applied', money: true }], rows: adj });
    const rcpts = await runSelect(
      `SELECT r.RECEIPT_NO AS "rcptNo", TO_CHAR(r.RECEIPT_DATE,'YYYY-MM-DD') AS "date", r.STATUS AS "status", rl.APPLIED_AMOUNT AS "amount"
         FROM XX_AR_RECEIPT_L_T rl JOIN XX_AR_RECEIPT_H_T r ON r.RECEIPT_ID = rl.RECEIPT_ID
        WHERE rl.INVOICE_ID = :id ORDER BY r.RECEIPT_ID`, { id: sourceId });
    sections.push({
      title: 'Cash receipts',
      columns: [{ key: 'rcptNo', label: 'Receipt' }, { key: 'date', label: 'Date' }, { key: 'status', label: 'Status' }, { key: 'amount', label: 'Applied', money: true }],
      rows: rcpts.map((r) => ({ ...r, status: r.status || 'Active' })),
    });
    // read-only copy of the invoice entry form: Dr Receivable, Cr revenue lines (+ advance applied)
    {
      const formLines = lines.map((l) => ({ account: l.account, accountName: l.accountName || '', desc: l.desc || '', amount: num(l.qty || 1) * num(l.price) }));
      const total = formLines.reduce((t, l) => t + l.amount, 0);
      const applied = adj.reduce((t, a) => t + num(a.amount), 0);
      const advNos = adj.map((a) => a.advNo).join(', ');
      const rows = [{ label: `${AR_RECEIVABLE_ACCOUNT} · Accounts Receivable - Trade`, dr: total, cr: 0 }];
      formLines.forEach((l) => rows.push({ label: `${l.account}${l.accountName ? ' · ' + l.accountName : ''}`, dr: 0, cr: l.amount, isCredit: true }));
      let previewTotal = total;
      if (applied > 0) {
        previewTotal = total + applied;
        rows.push({ label: `${ctrl.code} · ${ctrl.name} (${advNos})`, dr: applied, cr: 0 });
        rows.push({ label: `${AR_RECEIVABLE_ACCOUNT} · Accounts Receivable - Trade (advance applied)`, dr: 0, cr: applied, isCredit: true });
      }
      invoiceForm = {
        no: h.no, date: h.date, due: h.due, note: h.note || '', lines: formLines, total,
        advance: applied > 0 ? { no: advNos, applied } : null,
        preview: { rows, total: previewTotal },
      };
    }
  }

  if (sourceType === 'ADVANCE') {
    const h = (await runSelect(
      `SELECT ADVANCE_NO AS "no", TO_CHAR(ADVANCE_DATE,'YYYY-MM-DD') AS "date", BANK_ACCOUNT_CODE AS "bank",
              PAYMENT_METHOD AS "method", REFERENCE_NO AS "ref", NVL(ADVANCE_AMOUNT,0) AS "total",
              NVL(ADJUSTED_AMOUNT,0) AS "adjusted", NVL(REFUNDED_AMOUNT,0) AS "refunded",
              NVL(BALANCE_AMOUNT,0) AS "balance", STATUS AS "status", CUSTOMER_ID AS "customerId"
         FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: sourceId }))[0];
    if (!h) return { status: 404, body: { ok: false, error: 'Advance not found' } };
    title = `Advance ${h.no}`; status = h.status; date = h.date; customerId = h.customerId;
    const bankName = h.bank ? ((await runSelect(`SELECT ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT WHERE ACCOUNT_ID = :c`, { c: h.bank }))[0] || {}).name : '';
    fields = [
      { label: 'Deposited to account', value: h.bank ? `${h.bank}${bankName ? ' · ' + bankName : ''}` : '-' },
      { label: 'Receipt date', value: h.date || '-' },
      { label: 'Method', value: h.method || '-' },
      { label: 'Reference', value: h.ref || '-' },
    ];
    summary = [
      { label: 'Advance amount', value: h.total, money: true }, { label: 'Adjusted to invoices', value: h.adjusted, money: true },
      { label: 'Refunded', value: h.refunded, money: true }, { label: 'Balance', value: h.balance, money: true },
    ];
    let lines = await runSelect(
      `SELECT l.LINE_NO AS "lineNo", l.ACCOUNT_CODE AS "account", c.ACCOUNT_NAME AS "accountName", l.DESCRIPTION AS "desc", l.AMOUNT AS "amount"
         FROM XX_AR_ADVANCE_L_T l LEFT JOIN CHART_OF_ACCOUNT c ON c.ACCOUNT_ID = l.ACCOUNT_CODE
        WHERE l.ADVANCE_ID = :id ORDER BY l.LINE_NO`, { id: sourceId });
    if (!lines.length && num(h.total) > 0) lines = [{ lineNo: 1, account: ctrl.code, accountName: ctrl.name, desc: '', amount: h.total }];
    sections.push({
      title: 'Advance lines',
      columns: [{ key: 'account', label: 'Account' }, { key: 'desc', label: 'Description' }, { key: 'amount', label: 'Amount', money: true }],
      rows: lines.map((l) => ({ account: `${l.account}${l.accountName ? ' · ' + l.accountName : ''}`, desc: l.desc || '', amount: num(l.amount) })),
      footer: { label: 'Total advance', value: lines.reduce((t, l) => t + num(l.amount), 0) },
    });
    const applied = await runSelect(
      `SELECT i.INVOICE_NO AS "invNo", aa.ADJUSTED_AMOUNT AS "amount"
         FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = aa.INVOICE_ID
        WHERE aa.ADVANCE_ID = :id ORDER BY aa.ADJUSTMENT_ID`, { id: sourceId });
    sections.push({ title: 'Applied to invoices', columns: [{ key: 'invNo', label: 'Invoice' }, { key: 'amount', label: 'Applied', money: true }], rows: applied });
    const refunds = await runSelect(
      `SELECT REFUND_NO AS "refNo", TO_CHAR(REFUND_DATE,'YYYY-MM-DD') AS "date", STATUS AS "status", REFUND_AMOUNT AS "amount"
         FROM XX_AR_ADVANCE_REFUND_T WHERE ADVANCE_ID = :id ORDER BY REFUND_ID`, { id: sourceId });
    sections.push({
      title: 'Refunds',
      columns: [{ key: 'refNo', label: 'Refund' }, { key: 'date', label: 'Date' }, { key: 'status', label: 'Status' }, { key: 'amount', label: 'Amount', money: true }],
      rows: refunds.map((r) => ({ ...r, status: r.status || 'Active' })),
    });
  }

  if (sourceType === 'RECEIPT') {
    const h = sourceId > 0 ? (await runSelect(
      `SELECT RECEIPT_NO AS "no", TO_CHAR(RECEIPT_DATE,'YYYY-MM-DD') AS "date", BANK_ACCOUNT_CODE AS "bank",
              PAYMENT_METHOD AS "method", NVL(TOTAL_AMOUNT,0) AS "total", STATUS AS "status", CUSTOMER_ID AS "customerId"
         FROM XX_AR_RECEIPT_H_T WHERE RECEIPT_ID = :id`, { id: sourceId }))[0] : null;
    if (h) {
      title = `Receipt ${h.no}`; status = h.status || 'Active'; date = h.date; customerId = h.customerId;
      summary = [
        { label: 'Date', value: h.date }, { label: 'Deposited to', value: h.bank || '-' },
        { label: 'Method', value: h.method || '-' }, { label: 'Cash amount', value: h.total, money: true },
      ];
      const pn = await runSelect(
        `SELECT i.REMARKS AS "note" FROM XX_AR_RECEIPT_L_T rl JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = rl.INVOICE_ID WHERE rl.RECEIPT_ID = :id
         UNION
         SELECT i.REMARKS FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = aa.INVOICE_ID WHERE aa.RECEIPT_ID = :id`, { id: sourceId });
      const pnText = pn.map((r) => r.note).filter(Boolean).join('; ');
      if (pnText) summary.push({ label: 'Description', value: pnText });
      const paid = await runSelect(
        `SELECT i.INVOICE_NO AS "invNo", rl.APPLIED_AMOUNT AS "amount"
           FROM XX_AR_RECEIPT_L_T rl JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = rl.INVOICE_ID
          WHERE rl.RECEIPT_ID = :id ORDER BY rl.RECEIPT_LINE_ID`, { id: sourceId });
      sections.push({ title: 'Invoices received (cash)', columns: [{ key: 'invNo', label: 'Invoice' }, { key: 'amount', label: 'Applied', money: true }], rows: paid });
      const advPart = await runSelect(
        `SELECT i.INVOICE_NO AS "invNo", a.ADVANCE_NO AS "advNo", aa.ADJUSTED_AMOUNT AS "amount"
           FROM XX_AR_ADVANCE_ADJUSTMENT_T aa
           JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = aa.INVOICE_ID
           JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = aa.ADVANCE_ID
          WHERE aa.RECEIPT_ID = :id ORDER BY aa.ADJUSTMENT_ID`, { id: sourceId });
      sections.push({ title: 'Advance portions', columns: [{ key: 'invNo', label: 'Invoice' }, { key: 'advNo', label: 'Advance' }, { key: 'amount', label: 'Applied', money: true }], rows: advPart });
    } else {
      // advance-only settlement: journaled with SOURCE_ID = 0, no receipt header exists
      if (!journalId) return { status: 400, body: { ok: false, error: 'journalId is required for an advance-only settlement' } };
      title = 'Advance-only settlement';
      note = 'Advance-only settlement (no cash receipt). Only the journal entry is available for this record.';
    }
  }

  if (sourceType === 'REFUND') {
    const h = (await runSelect(
      `SELECT r.REFUND_NO AS "no", TO_CHAR(r.REFUND_DATE,'YYYY-MM-DD') AS "date", r.BANK_ACCOUNT_CODE AS "bank",
              r.PAYMENT_METHOD AS "method", r.REFERENCE_NO AS "ref", NVL(r.REFUND_AMOUNT,0) AS "amount",
              r.REMARKS AS "remarks", r.STATUS AS "status", a.ADVANCE_NO AS "advNo", a.CUSTOMER_ID AS "customerId"
         FROM XX_AR_ADVANCE_REFUND_T r JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = r.ADVANCE_ID
        WHERE r.REFUND_ID = :id`, { id: sourceId }))[0];
    if (!h) return { status: 404, body: { ok: false, error: 'Refund not found' } };
    title = `Refund ${h.no}`; status = h.status || 'Active'; date = h.date; customerId = h.customerId;
    summary = [
      { label: 'Date', value: h.date }, { label: 'Advance', value: h.advNo },
      { label: 'Refunded from', value: h.bank || '-' }, { label: 'Method', value: h.method || '-' },
      { label: 'Reference', value: h.ref || '-' }, { label: 'Refund amount', value: h.amount, money: true },
      { label: 'Remarks', value: h.remarks || '-' },
    ];
  }

  // ---- journals of this source (cancellation reversals included) ----
  const jWhere = journalId ? `h.JOURNAL_ID = :jid AND h.SOURCE_TYPE = :st` : `h.SOURCE_TYPE = :st AND h.SOURCE_ID = :sid`;
  const jBinds = journalId ? { jid: journalId, st: sourceType } : { st: sourceType, sid: sourceId };
  const jRows = await runSelect(
    `SELECT h.JOURNAL_ID AS "journalId", h.JOURNAL_NO AS "journalNo", TO_CHAR(h.JOURNAL_DATE,'YYYY-MM-DD') AS "date",
            h.DESCRIPTION AS "description", h.CUSTOMER_ID AS "customerId", l.LINE_NO AS "lineNo",
            l.ACCOUNT_CODE AS "account", c.ACCOUNT_NAME AS "accountName",
            NVL(l.DEBIT_AMOUNT,0) AS "debit", NVL(l.CREDIT_AMOUNT,0) AS "credit"
       FROM XX_AR_JOURNAL_H_T h
       JOIN XX_AR_JOURNAL_L_T l ON l.JOURNAL_ID = h.JOURNAL_ID
       LEFT JOIN CHART_OF_ACCOUNT c ON c.ACCOUNT_ID = l.ACCOUNT_CODE
      WHERE ${jWhere} ORDER BY h.JOURNAL_ID, l.LINE_NO`, jBinds);

  const entries = [];
  let totalDebit = 0, totalCredit = 0;
  for (const r of jRows) {
    let e = entries[entries.length - 1];
    if (!e || e.journalId !== r.journalId) {
      e = { journalId: r.journalId, journalNo: r.journalNo, date: r.date, description: r.description || '', kind: /(Invoice|Receipt|Refund) \S+ cancelled\)?$/i.test(r.description || '') ? 'Reversal' : 'Original', lines: [] };
      entries.push(e);
    }
    e.lines.push({ account: r.account, accountName: r.accountName || '', debit: num(r.debit), credit: num(r.credit) });
    totalDebit += num(r.debit); totalCredit += num(r.credit);
  }
  // "Advance ADV-R-x applied to INV-y" journal of an invoice: show its own header
  if (sourceType === 'INVOICE' && journalId && entries.length) {
    const m = /Advance ([^\s)]+) applied to ([^\s)]+)/i.exec(entries[0].description);
    if (m) {
      const amt = `৳${num(totalDebit).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      title = `Receipt ${m[2]}`; status = '';
      fields = [
        { label: 'Invoice', value: m[2] }, { label: 'Received from', value: `Advance ${m[1]}` },
        { label: 'Receipt date', value: entries[0].date || '-' }, { label: 'Method', value: 'Advance adjustment' },
        { label: 'Amount', value: amt },
      ];
    }
  }
  if (!customerId && jRows.length) customerId = jRows[0].customerId;
  if (!date && jRows.length) date = jRows[0].date;
  if (!title) title = 'Transaction';
  if (!summary.length && entries.length) {
    summary = [{ label: 'Date', value: entries[0].date }, { label: 'Description', value: entries[0].description }, { label: 'Amount', value: totalDebit, money: true }];
  }

  let customerName = '';
  if (customerId) {
    const s = await runSelect(`SELECT CUSTOMER_NAME AS "name" FROM CUSTOMER_INFO WHERE CUSTOMER_ID = :id`, { id: customerId });
    customerName = s[0] ? s[0].name : '';
  }
  let glPosted = false;
  if (journalId) {
    const p = await runSelect(`SELECT COUNT(*) AS "cnt" FROM XX_AR_JOURNAL_H_T h JOIN GLMASTER g ON g.VOUCHERNO = h.JOURNAL_NO WHERE h.JOURNAL_ID = :jid AND g.POSTED = 1`, { jid: journalId });
    glPosted = num(p[0] && p[0].cnt) > 0;
  } else glPosted = await isPosted('AR', sourceType, sourceId);

  return {
    status: 200,
    body: {
      ok: true, sourceType, sourceId, title, status, date,
      customerName, supplierName: customerName, // supplierName kept so the shared dialog keeps working
      note, glPosted, cancelled: String(status).toLowerCase() === 'cancelled',
      summary, fields, invoiceForm, sections: sections.filter((s) => s.rows.length),
      journal: { entries, totalDebit: roundCents(totalDebit), totalCredit: roundCents(totalCredit) },
    },
  };
};

// ================================================================ EDIT
const TX = { autoCommit: false, outFormat: oracledb.OUT_FORMAT_OBJECT };
const qc = async (conn, sql, binds = {}) => (await conn.execute(sql, binds, TX)).rows || [];
const cnt = async (conn, sql, binds) => Number((await qc(conn, sql, binds))[0].c);

// Returns { editable:false, reason } or { editable:true, head, journal, journals, adj }.
//  - Invoice: editable until fully received (partial is editable); advance linked at creation is allowed.
//  - Advance: editable only while no invoice uses it and no active refund exists.
//  - Receipt: only a cash-only receipt (no advance portion) is editable.
async function checkEditable(conn, type, id, lock = false) {
  const fu = lock ? ' FOR UPDATE' : '';
  const no = (reason) => ({ editable: false, reason });
  let head;
  let adj = [];
  if (type === 'ADVANCE') {
    head = (await qc(conn, `SELECT ADVANCE_NO AS "no", STATUS AS "status", NVL(ADJUSTED_AMOUNT,0) AS "adj", CUSTOMER_ID AS "customerId" FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id${fu}`, { id }))[0];
    if (!head) return no('Advance not found');
    if (head.status === 'Cancelled') return no('Advance is cancelled');
    if (Number(head.adj) > 0 || (await cnt(conn, `SELECT COUNT(*) AS "c" FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE ADVANCE_ID = :id`, { id })) > 0) return no('This advance is applied to an invoice. Cancel that first.');
    if ((await cnt(conn, `SELECT COUNT(*) AS "c" FROM XX_AR_ADVANCE_REFUND_T WHERE ADVANCE_ID = :id AND NVL(STATUS,'Active') != 'Cancelled'`, { id })) > 0) return no('A refund exists for this advance. Cancel it first.');
  } else if (type === 'INVOICE') {
    head = (await qc(conn, `SELECT INVOICE_NO AS "no", STATUS AS "status", CUSTOMER_ID AS "customerId",
            NVL(RECEIVED_AMOUNT,0) AS "received", NVL(ADVANCE_ADJUSTED,0) AS "adv",
            NVL(GROSS_AMOUNT,0) + NVL(TAX_AMOUNT,0) AS "invTotal"
       FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id${fu}`, { id }))[0];
    if (!head) return no('Invoice not found');
    if (head.status === 'Cancelled') return no('Invoice is cancelled');
    if (Number(head.received) + Number(head.adv) >= Number(head.invTotal) - 0.001) return no('This invoice is fully received and can no longer be edited.');
    adj = await qc(conn, `SELECT ADJUSTMENT_ID AS "id", ADVANCE_ID AS "advanceId", ADJUSTED_AMOUNT AS "applied" FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE INVOICE_ID = :id AND RECEIPT_ID IS NULL`, { id });
    if (adj.length > 1) return no('This invoice has more than one advance linked and cannot be edited.');
  } else if (type === 'RECEIPT') {
    head = (await qc(conn, `SELECT RECEIPT_NO AS "no", STATUS AS "status", CUSTOMER_ID AS "customerId" FROM XX_AR_RECEIPT_H_T WHERE RECEIPT_ID = :id${fu}`, { id }))[0];
    if (!head) return no('Receipt not found');
    if (head.status === 'Cancelled') return no('Receipt is cancelled');
    if ((await cnt(conn, `SELECT COUNT(*) AS "c" FROM XX_AR_ADVANCE_ADJUSTMENT_T WHERE RECEIPT_ID = :id`, { id })) > 0) return no('This receipt applied an advance and cannot be edited. Cancel it instead.');
  } else if (type === 'REFUND') {
    head = (await qc(conn, `SELECT r.REFUND_NO AS "no", r.STATUS AS "status", a.CUSTOMER_ID AS "customerId" FROM XX_AR_ADVANCE_REFUND_T r JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = r.ADVANCE_ID WHERE r.REFUND_ID = :id`, { id }))[0];
    if (!head) return no('Refund not found');
    if (head.status === 'Cancelled') return no('Refund is cancelled');
    if (lock) await qc(conn, `SELECT 1 FROM XX_AR_ADVANCE_REFUND_T WHERE REFUND_ID = :id FOR UPDATE`, { id });
  } else if (type === 'SETTLEMENT') {
    // advance-only settlement: one journal (SOURCE_TYPE RECEIPT, SOURCE_ID 0); `id` is the JOURNAL_ID; date only
    const j = (await qc(conn, `SELECT JOURNAL_ID AS "journalId", JOURNAL_NO AS "journalNo", CUSTOMER_ID AS "customerId"
         FROM XX_AR_JOURNAL_H_T WHERE JOURNAL_ID = :id AND SOURCE_TYPE = 'RECEIPT' AND SOURCE_ID = 0${fu}`, { id }))[0];
    if (!j) return no('Settlement not found');
    const g = await qc(conn, `SELECT POSTED AS "posted" FROM GLMASTER WHERE VOUCHERNO = :n${fu}`, { n: j.journalNo });
    if (g.some((x) => Number(x.posted) === 1)) return no('Already posted to the general ledger.');
    return { editable: true, head: { no: j.journalNo, customerId: j.customerId }, journal: j, journals: [j], adj: [] };
  } else return no('This record type cannot be edited');

  const js = await qc(conn, `SELECT JOURNAL_ID AS "journalId", JOURNAL_NO AS "journalNo" FROM XX_AR_JOURNAL_H_T WHERE SOURCE_TYPE = :t AND SOURCE_ID = :id ORDER BY JOURNAL_ID`, { t: type, id });
  const expected = type === 'INVOICE' && adj.length ? 2 : 1;
  if (js.length !== expected) return no('Journal not found, or an unexpected number of journals exists for this record.');
  for (const j of js) {
    const g = await qc(conn, `SELECT POSTED AS "posted" FROM GLMASTER WHERE VOUCHERNO = :n${fu}`, { n: j.journalNo });
    if (g.some((x) => Number(x.posted) === 1)) return no('Already posted to the general ledger.');
  }
  return { editable: true, head, journal: js[0], journals: js, adj };
}

// raw data to prefill the edit forms (also re-checks editable)
export const getEditData = async (params) => {
  const type = String(params.type || '').toUpperCase();
  const id = parseInt(params.id, 10);
  if (!id || !['ADVANCE', 'INVOICE', 'RECEIPT', 'REFUND', 'SETTLEMENT'].includes(type)) return { status: 400, body: { ok: false, error: 'Invalid record' } };
  const conn = await getConnection();
  try {
    const st = await checkEditable(conn, type, id);
    if (!st.editable) return { status: 400, body: { ok: false, error: st.reason } };
    if (type === 'ADVANCE') {
      const h = (await qc(conn, `SELECT ADVANCE_NO AS "no", TO_CHAR(ADVANCE_DATE,'YYYY-MM-DD') AS "date", BANK_ACCOUNT_CODE AS "bank",
              PAYMENT_METHOD AS "method", REFERENCE_NO AS "ref", NVL(ADVANCE_AMOUNT,0) AS "total" FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id }))[0];
      const lines = await qc(conn, `SELECT ACCOUNT_CODE AS "a", DESCRIPTION AS "d", AMOUNT AS "n" FROM XX_AR_ADVANCE_L_T WHERE ADVANCE_ID = :id ORDER BY LINE_NO`, { id });
      return { status: 200, body: { ok: true, type, id, customerId: st.head.customerId, ...h, lines } };
    }
    if (type === 'INVOICE') {
      const h = (await qc(conn, `SELECT INVOICE_NO AS "no", TO_CHAR(INVOICE_DATE,'YYYY-MM-DD') AS "date", TO_CHAR(DUE_DATE,'YYYY-MM-DD') AS "due", REMARKS AS "note" FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id`, { id }))[0];
      const lines = await qc(conn, `SELECT ACCOUNT_CODE AS "a", ITEM_DESCRIPTION AS "d", NVL(QTY,1) * NVL(UNIT_PRICE,0) AS "n" FROM XX_AR_INVOICE_L_T WHERE INVOICE_ID = :id ORDER BY LINE_NO`, { id });
      let advNo = null, advanceApplied = 0;
      if (st.adj.length) {
        advanceApplied = Number(st.adj[0].applied);
        advNo = (await qc(conn, `SELECT ADVANCE_NO AS "no" FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: st.adj[0].advanceId }))[0].no;
      }
      return { status: 200, body: { ok: true, type, id, customerId: st.head.customerId, ...h, lines, advNo, advanceApplied } };
    }
    if (type === 'SETTLEMENT') {
      const h = (await qc(conn, `SELECT JOURNAL_NO AS "no", TO_CHAR(JOURNAL_DATE,'YYYY-MM-DD') AS "date", DESCRIPTION AS "description", NVL(TOTAL_AMOUNT,0) AS "amount" FROM XX_AR_JOURNAL_H_T WHERE JOURNAL_ID = :id`, { id }))[0];
      return { status: 200, body: { ok: true, type, id, ...h } };
    }
    if (type === 'RECEIPT') {
      const h = (await qc(conn, `SELECT RECEIPT_NO AS "no", TO_CHAR(RECEIPT_DATE,'YYYY-MM-DD') AS "date", BANK_ACCOUNT_CODE AS "bank",
              PAYMENT_METHOD AS "method", NVL(TOTAL_AMOUNT,0) AS "total" FROM XX_AR_RECEIPT_H_T WHERE RECEIPT_ID = :id`, { id }))[0];
      const lines = await qc(conn, `SELECT rl.INVOICE_ID AS "invoiceId", rl.APPLIED_AMOUNT AS "amt", i.INVOICE_NO AS "invoiceNo",
              NVL(i.RECEIVED_AMOUNT,0) AS "received", NVL(i.ADVANCE_ADJUSTED,0) AS "adv",
              NVL(i.GROSS_AMOUNT,0) + NVL(i.TAX_AMOUNT,0) AS "invTotal"
         FROM XX_AR_RECEIPT_L_T rl JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = rl.INVOICE_ID
        WHERE rl.RECEIPT_ID = :id ORDER BY rl.RECEIPT_LINE_ID`, { id });
      return { status: 200, body: { ok: true, type, id, customerId: st.head.customerId, ...h, lines } };
    }
    const h = (await qc(conn, `SELECT r.REFUND_NO AS "no", TO_CHAR(r.REFUND_DATE,'YYYY-MM-DD') AS "date", r.BANK_ACCOUNT_CODE AS "bank", r.PAYMENT_METHOD AS "method", r.REFERENCE_NO AS "ref", r.REMARKS AS "remarks", r.REFUND_AMOUNT AS "amount", r.ADVANCE_ID AS "advanceId" FROM XX_AR_ADVANCE_REFUND_T r WHERE r.REFUND_ID = :id`, { id }))[0];
    return { status: 200, body: { ok: true, type, id, ...h } };
  } finally { await conn.close(); }
};

// run `work` in ONE transaction: lock + guard, writes, single commit, rollback on any error
async function editTx(type, id, work) {
  const conn = await getConnection();
  try {
    const st = await checkEditable(conn, type, id, true);
    if (!st.editable) { await conn.rollback(); return { status: 400, body: { ok: false, error: st.reason } }; }
    await work(conn, st);
    await conn.commit();
    return { status: 200, body: { ok: true } };
  } catch (e) {
    try { await conn.rollback(); } catch (_) { /* ignore */ }
    return { status: 400, body: { ok: false, error: e.message } };
  } finally { await conn.close(); }
}
const jr = (st, i, extra) => ({ module: 'AR', journalId: st.journals[i].journalId, journalNo: st.journals[i].journalNo, ...extra });

export const updateAdvance = async (body) => {
  const id = parseInt(body.advance_id, 10);
  const date = (body.date || '').trim();
  const bank = (body.bank_account_code || '').trim();
  const method = body.method || '';
  const ref = (body.reference_no || '').trim();
  if (!id || !date || !bank) return { status: 400, body: { ok: false, error: 'advance_id, date and bank_account_code are required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  const lines = [];
  let total = 0;
  // for (const l of Array.isArray(body.lines) ? body.lines : []) {
  //   const amt = roundCents(l.amount), acc = (l.account || '').trim();
  //   if (!acc || amt <= 0) continue;
  //   lines.push({ account: acc, desc: (l.desc || '').trim(), amount: amt }); total += amt;
  // }

    for (const l of Array.isArray(body.lines) ? body.lines : []) {
    const amt = roundCents(l.amount), acc = (l.account || '').trim();
    if (!acc || amt <= 0) continue;
    const d = (l.desc || '').trim();
    if (!d) return { status: 400, body: { ok: false, error: 'Description is required on every advance line' } };
    lines.push({ account: acc, desc: d, amount: amt }); total += amt;
  }
  total = roundCents(total);
  if (!lines.length) return { status: 400, body: { ok: false, error: 'Add at least one line with an account and amount greater than zero' } };

  return editTx('ADVANCE', id, async (conn, st) => {
    const no = st.head.no;
    await assertAccountsExist([bank, AR_ADVANCE_ACCOUNT, ...lines.map((l) => l.account)]);
    await conn.execute(
      `UPDATE XX_AR_ADVANCE_T SET ADVANCE_DATE = TO_DATE(:p_date,'YYYY-MM-DD'), BANK_ACCOUNT_CODE = :bank, PAYMENT_METHOD = :method,
              REFERENCE_NO = :ref, ADVANCE_AMOUNT = :total, LAST_UPDATED_DATE = SYSDATE WHERE ADVANCE_ID = :id`,
      { p_date: date, bank, method, ref, total, id }, TX);
    await conn.execute(`DELETE FROM XX_AR_ADVANCE_L_T WHERE ADVANCE_ID = :id`, { id }, TX);
    let n = 0;
    for (const l of lines) {
      await conn.execute(
        `INSERT INTO XX_AR_ADVANCE_L_T (ADVANCE_LINE_ID, ADVANCE_ID, LINE_NO, ACCOUNT_CODE, DESCRIPTION, AMOUNT)
         VALUES (XX_AR_ADVANCE_L_S.NEXTVAL, :id, :lno, :acc, :p_desc, :amt)`,
        { id, lno: ++n, acc: l.account, p_desc: l.desc, amt: l.amount }, TX);
    }
    const note = [...new Set(lines.map((x) => x.desc).filter(Boolean))].join('; ');
    const jl = [{ account: bank, debit: total, desc: withNote(`Advance ${no} received`, note) }];
    for (const l of lines) jl.push({ account: AR_ADVANCE_ACCOUNT, credit: l.amount, desc: l.desc });
    await rewriteJournalTx(conn, jr(st, 0, { date, description: withNote(`Advance receipt ${no}`, note) + (ref ? ` (${ref})` : ''), lines: jl }));
  });
};

export const updateInvoice = async (body) => {
  const id = parseInt(body.invoice_id, 10);
  const date = (body.invoice_date || '').trim();
  const due = (body.due_date || '').trim() || date;
  const note = (body.note || '').trim();
  if (!id || !date) return { status: 400, body: { ok: false, error: 'invoice_id and invoice_date are required' } };
  
  if (!note) return { status: 400, body: { ok: false, error: 'Description is required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  const lines = [];
  let gross = 0;
  for (const l of Array.isArray(body.lines) ? body.lines : []) {
    const amt = Number(l.amount || 0), acc = (l.account || '').trim();
    if (!acc || amt <= 0) continue;
    lines.push({ account: acc, desc: (l.desc || '').trim() || note, amount: amt }); gross += amt;
  }
  if (!lines.length) return { status: 400, body: { ok: false, error: 'Add at least one line with an account and amount greater than zero' } };

  return editTx('INVOICE', id, async (conn, st) => {
    const no = st.head.no;
    const applied = st.adj.length ? Number(st.adj[0].applied) : 0; // advance linked at creation keeps its amount
    await assertAccountsExist([AR_RECEIVABLE_ACCOUNT, AR_ADVANCE_ACCOUNT, ...lines.map((l) => l.account)]);
    const settled = Number(st.head.received) + Number(st.head.adv); // everything already received (cash + advance)
    if (gross + 0.001 < Math.max(applied, settled)) throw new Error(`Invoice total cannot be less than the amount already received (${Math.max(applied, settled).toFixed(2)}).`);

    await conn.execute(
      `UPDATE XX_AR_INVOICE_H_T SET INVOICE_DATE = TO_DATE(:p_date,'YYYY-MM-DD'), DUE_DATE = TO_DATE(:p_due,'YYYY-MM-DD'),
              GROSS_AMOUNT = :gross, REMARKS = :p_note,
              STATUS = CASE
                WHEN :gross + NVL(TAX_AMOUNT,0) - NVL(ADVANCE_ADJUSTED,0) - NVL(RECEIVED_AMOUNT,0) <= 0 THEN 'Received'
                WHEN NVL(ADVANCE_ADJUSTED,0) + NVL(RECEIVED_AMOUNT,0) > 0 THEN 'Partially Received'
                ELSE 'Draft' END,
              LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :id`,
      { p_date: date, p_due: due, gross, p_note: note, id }, TX);
    await conn.execute(`DELETE FROM XX_AR_INVOICE_L_T WHERE INVOICE_ID = :id`, { id }, TX);
    let n = 0;
    for (const l of lines) {
      await conn.execute(
        `INSERT INTO XX_AR_INVOICE_L_T (INVOICE_LINE_ID, INVOICE_ID, LINE_NO, ACCOUNT_CODE, ITEM_DESCRIPTION, QTY, UNIT_PRICE)
         VALUES (XX_AR_INVOICE_L_S.NEXTVAL, :id, :lno, :acc, :p_desc, 1, :price)`,
        { id, lno: ++n, acc: l.account, p_desc: l.desc, price: l.amount }, TX);
    }

    // 1st journal: the invoice itself (Dr Receivable, Cr revenue lines)
    const jl = [{ account: AR_RECEIVABLE_ACCOUNT, debit: gross, desc: withNote(`Invoice ${no}`, note) }];
    for (const l of lines) jl.push({ account: l.account, credit: l.amount, desc: l.desc });
    await rewriteJournalTx(conn, jr(st, 0, { date, description: withNote(`Receivable invoice ${no}`, note), lines: jl }));

    // 2nd journal: "Advance ... applied to ..." (only when an advance was linked at creation)
    if (st.adj.length) {
      const advNo = (await qc(conn, `SELECT ADVANCE_NO AS "no" FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id: st.adj[0].advanceId }))[0].no;
      await rewriteJournalTx(conn, jr(st, 1, {
        date, description: withNote(`Advance ${advNo} applied to ${no}`, note),
        lines: [
          { account: AR_ADVANCE_ACCOUNT, debit: applied, desc: `Advance ${advNo}` },
          { account: AR_RECEIVABLE_ACCOUNT, credit: applied, desc: 'Advance applied' },
        ],
      }));
    }
  });
};

// Same header, lines, journal and GLMASTER row; invoices are corrected by the old/new difference.
export const updateReceipt = async (body) => {
  const id = parseInt(body.receipt_id, 10);
  const date = (body.date || '').trim();
  const bank = (body.bank_account_code || '').trim();
  const method = body.method || '';
  if (!id || !date || !bank) return { status: 400, body: { ok: false, error: 'receipt_id, date and bank_account_code are required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  const lines = [];
  const seen = new Set();
  let total = 0;
  for (const l of Array.isArray(body.lines) ? body.lines : []) {
    const invoiceId = parseInt(l.invoice_id, 10), amt = Number(l.amount || 0);
    if (!invoiceId || !(amt > 0)) continue;
    if (seen.has(invoiceId)) return { status: 400, body: { ok: false, error: 'Each invoice can only appear once in a receipt.' } };
    seen.add(invoiceId);
    lines.push({ invoiceId, amount: roundCents(amt) });
    total += amt;
  }
  total = roundCents(total);
  if (!lines.length) return { status: 400, body: { ok: false, error: 'Add at least one invoice line with an amount greater than zero' } };

  return editTx('RECEIPT', id, async (conn, st) => {
    const no = st.head.no;
    const customerId = Number(st.head.customerId);
    await assertAccountsExist([bank, AR_RECEIVABLE_ACCOUNT]);

    const oldLines = await qc(conn, `SELECT INVOICE_ID AS "invoiceId", APPLIED_AMOUNT AS "amt" FROM XX_AR_RECEIPT_L_T WHERE RECEIPT_ID = :id`, { id });
    const delta = {};
    for (const ol of oldLines) delta[Number(ol.invoiceId)] = (delta[Number(ol.invoiceId)] || 0) - Number(ol.amt);
    for (const l of lines) delta[l.invoiceId] = (delta[l.invoiceId] || 0) + l.amount;

    for (const [key, change] of Object.entries(delta)) {
      if (Math.abs(change) < 0.001) continue;
      const invoiceId = parseInt(key, 10);
      const inv = (await qc(conn, `SELECT INVOICE_NO AS "no", CUSTOMER_ID AS "customerId", STATUS AS "status",
              NVL(RECEIVED_AMOUNT,0) AS "received", NVL(ADVANCE_ADJUSTED,0) AS "adv",
              NVL(GROSS_AMOUNT,0) + NVL(TAX_AMOUNT,0) AS "invTotal"
         FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id FOR UPDATE`, { id: invoiceId }))[0];
      if (!inv) throw new Error(`Invoice ${invoiceId} not found`);
      if (inv.status === 'Cancelled') throw new Error(`Invoice ${inv.no} is cancelled`);
      if (Number(inv.customerId) !== customerId) throw new Error(`Invoice ${inv.no} does not belong to this customer.`);
      const newReceived = roundCents(Number(inv.received) + change);
      if (newReceived < -0.001) throw new Error(`Invoice ${inv.no} has less received than this receipt already allocated.`);
      if (newReceived + Number(inv.adv) > Number(inv.invTotal) + 0.001) throw new Error(`Receipt exceeds the balance of invoice ${inv.no}.`);
      await conn.execute(`UPDATE XX_AR_INVOICE_H_T SET RECEIVED_AMOUNT = :rcv, LAST_UPDATED_DATE = SYSDATE WHERE INVOICE_ID = :id`, { rcv: newReceived, id: invoiceId }, TX);
      await conn.execute(`UPDATE XX_AR_INVOICE_H_T SET STATUS = CASE
           WHEN GROSS_AMOUNT + TAX_AMOUNT - ADVANCE_ADJUSTED - RECEIVED_AMOUNT <= 0 THEN 'Received'
           WHEN ADVANCE_ADJUSTED + RECEIVED_AMOUNT > 0 THEN 'Partially Received'
           ELSE 'Draft' END WHERE INVOICE_ID = :id`, { id: invoiceId }, TX);
    }

    await conn.execute(
      `UPDATE XX_AR_RECEIPT_H_T SET RECEIPT_DATE = TO_DATE(:p_date,'YYYY-MM-DD'), BANK_ACCOUNT_CODE = :bank,
              PAYMENT_METHOD = :method, TOTAL_AMOUNT = :total, LAST_UPDATED_DATE = SYSDATE WHERE RECEIPT_ID = :id`,
      { p_date: date, bank, method, total, id }, TX);
    await conn.execute(`DELETE FROM XX_AR_RECEIPT_L_T WHERE RECEIPT_ID = :id`, { id }, TX);
    for (const l of lines) {
      await conn.execute(
        `INSERT INTO XX_AR_RECEIPT_L_T (RECEIPT_LINE_ID, RECEIPT_ID, INVOICE_ID, APPLIED_AMOUNT)
         VALUES (XX_AR_RECEIPT_L_S.NEXTVAL, :rid, :iid, :amt)`, { rid: id, iid: l.invoiceId, amt: l.amount }, TX);
    }

    const notes = [];
    for (const l of lines) {
      const r = (await qc(conn, `SELECT REMARKS AS "note" FROM XX_AR_INVOICE_H_T WHERE INVOICE_ID = :id`, { id: l.invoiceId }))[0];
      if (r && r.note) notes.push(r.note);
    }
    await rewriteJournalTx(conn, jr(st, 0, {
      date, description: withNote(`Receipt ${no}`, [...new Set(notes)].join('; ')),
      lines: [
        { account: bank, debit: total, desc: `Receipt ${no}` },
        { account: AR_RECEIVABLE_ACCOUNT, credit: total, desc: 'Invoices received' },
      ],
    }));
  });
};

export const updateRefund = async (body) => {
  const id = parseInt(body.refund_id, 10);
  const date = (body.date || '').trim();
  const bank = (body.bank_account_code || '').trim();
  if (!id || !date || !bank) return { status: 400, body: { ok: false, error: 'refund_id, date and bank_account_code are required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };
  const method = body.method || '', ref = (body.reference_no || '').trim(), remarks = (body.remarks || '').trim();

  return editTx('REFUND', id, async (conn, st) => {
    const r = (await qc(conn, `SELECT r.REFUND_AMOUNT AS "amount", a.ADVANCE_NO AS "advNo", a.ADVANCE_ID AS "advId" FROM XX_AR_ADVANCE_REFUND_T r JOIN XX_AR_ADVANCE_T a ON a.ADVANCE_ID = r.ADVANCE_ID WHERE r.REFUND_ID = :id`, { id }))[0];
    await assertAccountsExist([bank, AR_ADVANCE_ACCOUNT]);
    await conn.execute(
      `UPDATE XX_AR_ADVANCE_REFUND_T SET REFUND_DATE = TO_DATE(:p_date,'YYYY-MM-DD'), BANK_ACCOUNT_CODE = :bank, PAYMENT_METHOD = :method,
              REFERENCE_NO = :ref, REMARKS = :p_remarks, LAST_UPDATED_DATE = SYSDATE WHERE REFUND_ID = :id`,
      { p_date: date, bank, method, ref, p_remarks: remarks, id }, TX);
    const nt = (await qc(conn, `SELECT DISTINCT DESCRIPTION AS "note" FROM XX_AR_ADVANCE_L_T WHERE ADVANCE_ID = :id`, { id: r.advId })).map((x) => x.note).filter(Boolean).join('; ');
    await rewriteJournalTx(conn, jr(st, 0, {
      date, description: withNote(`Advance ${r.advNo} refunded`, nt) + (ref ? ` (${ref})` : ''),
      lines: [
        { account: AR_ADVANCE_ACCOUNT, debit: Number(r.amount), desc: withNote(`Advance ${r.advNo} refunded`, nt) },
        { account: bank, credit: Number(r.amount), desc: withNote(`Refund ${st.head.no}`, nt) },
      ],
    }));
  });
};

// advance-only settlement: date only
export const updateSettlement = async (body) => {
  const id = parseInt(body.journal_id, 10);
  const date = (body.date || '').trim();
  if (!id || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { status: 400, body: { ok: false, error: 'journal_id and a valid date are required' } };
  const periodErr = await arPeriodError(date);
  if (periodErr) return { status: 400, body: { ok: false, error: periodErr } };

  return editTx('SETTLEMENT', id, async (conn, st) => {
    const h = (await qc(conn, `SELECT DESCRIPTION AS "description" FROM XX_AR_JOURNAL_H_T WHERE JOURNAL_ID = :id`, { id }))[0];
    const lines = await qc(conn, `SELECT ACCOUNT_CODE AS "account", DEBIT_AMOUNT AS "debit", CREDIT_AMOUNT AS "credit", DESCRIPTION AS "desc"
         FROM XX_AR_JOURNAL_L_T WHERE JOURNAL_ID = :id ORDER BY LINE_NO`, { id });
    if (!lines.length) throw new Error('Journal lines not found for this settlement.');
    await assertAccountsExist(lines.map((l) => l.account));
    await rewriteJournalTx(conn, {
      module: 'AR', journalId: id, journalNo: st.journal.journalNo, date, description: h.description,
      lines: lines.map((l) => ({ account: l.account, debit: Number(l.debit || 0), credit: Number(l.credit || 0), desc: l.desc })),
    });
  });
};

// ---------------------------------------------------------------- advance statement (eye icon in "Advance receipts")
// "(Advance receipt ADV-R-1) - note" -> "Advance receipt ADV-R-1 - note"
const tidyDesc = (d) => String(d || '').replace(/^\(([^)]*)\)\s*-\s*/, '$1 - ').replace(/^\(([^)]*)\)$/, '$1');
const isCancelledDesc = (d) => /cancelled/i.test(d || '');

export const getAdvanceDetail = async (params) => {
  const id = parseInt(params.id, 10);
  if (!id) return { status: 400, body: { ok: false, error: 'Invalid advance' } };

  const h = (await runSelect(
    `SELECT ADVANCE_NO AS "no", TO_CHAR(ADVANCE_DATE,'YYYY-MM-DD') AS "date", BANK_ACCOUNT_CODE AS "bank",
            PAYMENT_METHOD AS "method", REFERENCE_NO AS "ref", NVL(ADVANCE_AMOUNT,0) AS "total",
            NVL(ADJUSTED_AMOUNT,0) AS "adjusted", NVL(REFUNDED_AMOUNT,0) AS "refunded",
            NVL(BALANCE_AMOUNT,0) AS "balance", STATUS AS "status", CUSTOMER_ID AS "customerId"
       FROM XX_AR_ADVANCE_T WHERE ADVANCE_ID = :id`, { id }))[0];
  if (!h) return { status: 404, body: { ok: false, error: 'Advance not found' } };

  const cust = (await runSelect(`SELECT CUSTOMER_NAME AS "name" FROM CUSTOMER_INFO WHERE CUSTOMER_ID = :c`, { c: h.customerId }))[0];
  const bankName = h.bank ? ((await runSelect(`SELECT ACCOUNT_NAME AS "name" FROM CHART_OF_ACCOUNT WHERE ACCOUNT_ID = :c`, { c: h.bank }))[0] || {}).name : '';

  // every use of this advance (at invoice creation OR through a receipt)
  const applied = await runSelect(
    `SELECT aa.ADJUSTMENT_ID AS "id", aa.INVOICE_ID AS "invoiceId", i.INVOICE_NO AS "invNo",
            TO_CHAR(i.INVOICE_DATE,'YYYY-MM-DD') AS "invDate", i.REMARKS AS "note",
            NVL(i.GROSS_AMOUNT,0) + NVL(i.TAX_AMOUNT,0) AS "invTotal", NVL(i.BALANCE_DUE,0) AS "invBalance",
            i.STATUS AS "invStatus", aa.ADJUSTED_AMOUNT AS "amount", aa.RECEIPT_ID AS "receiptId"
       FROM XX_AR_ADVANCE_ADJUSTMENT_T aa JOIN XX_AR_INVOICE_H_T i ON i.INVOICE_ID = aa.INVOICE_ID
      WHERE aa.ADVANCE_ID = :id ORDER BY aa.INVOICE_ID, aa.ADJUSTMENT_ID`, { id });

  const refundIds = (await runSelect(`SELECT REFUND_ID AS "id" FROM XX_AR_ADVANCE_REFUND_T WHERE ADVANCE_ID = :id`, { id })).map((r) => Number(r.id));
  const invIds = [...new Set(applied.map((a) => Number(a.invoiceId)))];
  const rcptIds = [...new Set(applied.filter((a) => a.receiptId !== null && a.receiptId !== undefined).map((a) => Number(a.receiptId)))];

  const jb = { id };
  const inList = (prefix, ids) => ids.map((x, i) => { jb[prefix + i] = x; return ':' + prefix + i; }).join(',');
  const parts = [`(h.SOURCE_TYPE = 'ADVANCE' AND h.SOURCE_ID = :id)`];
  if (invIds.length) parts.push(`(h.SOURCE_TYPE = 'INVOICE' AND h.SOURCE_ID IN (${inList('v', invIds)}))`);
  if (rcptIds.length) parts.push(`(h.SOURCE_TYPE = 'RECEIPT' AND h.SOURCE_ID IN (${inList('p', rcptIds)}))`);
  if (refundIds.length) parts.push(`(h.SOURCE_TYPE = 'REFUND' AND h.SOURCE_ID IN (${inList('r', refundIds)}))`);
  const jrows = await runSelect(
    `SELECT h.JOURNAL_ID AS "journalId", h.JOURNAL_NO AS "journalNo", TO_CHAR(h.JOURNAL_DATE,'YYYY-MM-DD') AS "date",
            h.DESCRIPTION AS "description", h.SOURCE_TYPE AS "sourceType", h.SOURCE_ID AS "sourceId", NVL(h.TOTAL_AMOUNT,0) AS "amount"
       FROM XX_AR_JOURNAL_H_T h WHERE ${parts.join(' OR ')} ORDER BY h.JOURNAL_ID`, jb);

  let advJ = null;
  const invJ = {}, applyJ = {}, rcptJ = {}, refundRows = [];
  for (const j of jrows) {
    const desc = j.description || '';
    if (j.sourceType === 'ADVANCE') { advJ = advJ || j; }
    else if (j.sourceType === 'INVOICE') {
      if (isCancelledDesc(desc)) continue;
      if (/Advance \S+ applied to/i.test(desc)) {
        if (desc.includes(`Advance ${h.no} applied`)) applyJ[j.sourceId] = applyJ[j.sourceId] || j; // other advances have their own journal
      } else invJ[j.sourceId] = invJ[j.sourceId] || j;
    } else if (j.sourceType === 'RECEIPT') {
      if (!isCancelledDesc(desc)) rcptJ[j.sourceId] = rcptJ[j.sourceId] || j;
    } else if (j.sourceType === 'REFUND') {
      refundRows.push({ date: j.date, voucher: j.journalNo, description: tidyDesc(desc), amount: num(j.amount), reversal: isCancelledDesc(desc) });
    }
  }

  const byInvoice = {};
  const invoices = [];
  for (const a of applied) {
    let inv = byInvoice[a.invoiceId];
    if (!inv) {
      const j = invJ[a.invoiceId];
      inv = byInvoice[a.invoiceId] = {
        no: a.invNo, date: (j && j.date) || a.invDate, voucher: j ? j.journalNo : '-',
        description: j ? tidyDesc(j.description) : `Receivable invoice ${a.invNo}${a.note ? ' - ' + a.note : ''}`,
        total: num(a.invTotal), balance: num(a.invBalance), status: a.invStatus, applies: [],
      };
      invoices.push(inv);
    }
    const j = a.receiptId !== null && a.receiptId !== undefined ? rcptJ[a.receiptId] : applyJ[a.invoiceId];
    inv.applies.push({
      date: (j && j.date) || a.invDate, voucher: j ? j.journalNo : '-',
      description: j ? tidyDesc(j.description) : `Advance ${h.no} applied to ${a.invNo}`, amount: num(a.amount),
    });
  }
  invoices.sort((x, y) => String(x.date).localeCompare(String(y.date)));

  return {
    status: 200,
    body: {
      ok: true, id, no: h.no, date: h.date, status: h.status,
      customerName: cust ? cust.name : '', supplierName: cust ? cust.name : '',
      info: { bank: h.bank ? `${h.bank}${bankName ? ' · ' + bankName : ''}` : '-', method: h.method || '-', ref: h.ref || '-' },
      summary: { total: num(h.total), applied: num(h.adjusted), refunded: num(h.refunded), balance: num(h.balance) },
      advance: {
        date: (advJ && advJ.date) || h.date, voucher: advJ ? advJ.journalNo : '-',
        description: advJ ? tidyDesc(advJ.description) : `Advance receipt ${h.no}`, amount: num(h.total),
      },
      invoices, refunds: refundRows,
    },
  };
};