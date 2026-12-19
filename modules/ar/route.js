// import express from 'express';
// import * as controller from './controller.js';

// const router = express.Router();

// router.get('/customers', controller.listCustomers);
// router.get('/coa', controller.getCoa);
// router.get('/customer/:id', controller.getCustomer);
// router.post('/customers', controller.createCustomer);
// router.post('/record_advance', controller.recordAdvance);
// router.post('/save_invoice', controller.saveInvoice);
// router.post('/settle', controller.settle);
// router.post('/cancel_invoice', controller.cancelInvoice);
// router.post('/cancel_receipt', controller.cancelReceipt);
// router.post('/refund_advance', controller.refundAdvance);
// router.post('/cancel_refund', controller.cancelRefund);

// export default router;

import express from 'express';
import * as controller from './controller.js';

const router = express.Router();

router.get('/customers', controller.listCustomers);
router.get('/coa', controller.getCoa);
router.get('/customer/:id', controller.getCustomer);
router.get('/transaction/:sourceType/:sourceId', controller.getTransaction);
router.get('/advance_detail/:id', controller.getAdvanceDetail);
router.post('/customers', controller.createCustomer);
router.post('/record_advance', controller.recordAdvance);
router.post('/save_invoice', controller.saveInvoice);
router.post('/settle', controller.settle);
router.post('/cancel_invoice', controller.cancelInvoice);
router.post('/cancel_receipt', controller.cancelReceipt);
router.post('/refund_advance', controller.refundAdvance);
router.post('/cancel_refund', controller.cancelRefund);

router.get('/edit_data/:type/:id', controller.getEditData);
router.post('/update_advance', controller.updateAdvance);
router.post('/update_invoice', controller.updateInvoice);
router.post('/update_refund', controller.updateRefund);
router.post('/update_receipt', controller.updateReceipt);
router.post('/update_settlement', controller.updateSettlement);

export default router;
