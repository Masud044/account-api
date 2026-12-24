import { Router } from 'express';
import * as chickenTypeController from './controller.js';

const router = Router();

router.get('/', chickenTypeController.getAll);
router.get('/:id', chickenTypeController.getSingle);
router.post('/', chickenTypeController.create);
router.put('/:id', chickenTypeController.update);
router.delete('/:id', chickenTypeController.remove);

export default router;