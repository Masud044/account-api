import * as chickenTypeService from './service.js';

const fail = (res, err) =>
  res.status(err.statusCode ?? 500).json({ success: false, message: err.message });

const notFound = (res) =>
  res.status(404).json({ success: false, message: 'Chicken type not found.' });

export const create = async (req, res) => {
  try {
    const result = await chickenTypeService.createChickenType(req.body);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    fail(res, err);
  }
};

export const getAll = async (req, res) => {
  try {
    const rows = await chickenTypeService.getAllChickenTypes();
    res.json({ success: true, data: rows });
  } catch (err) {
    fail(res, err);
  }
};

export const getSingle = async (req, res) => {
  try {
    const row = await chickenTypeService.getChickenTypeById(Number(req.params.id));
    if (!row) return notFound(res);
    res.json({ success: true, data: row });
  } catch (err) {
    fail(res, err);
  }
};

export const update = async (req, res) => {
  try {
    const result = await chickenTypeService.updateChickenType(Number(req.params.id), req.body);
    res.json({ success: true, data: result });
  } catch (err) {
    fail(res, err);
  }
};

export const remove = async (req, res) => {
  try {
    const result = await chickenTypeService.deleteChickenType(Number(req.params.id));
    if (result.rowsAffected === 0) return notFound(res);
    res.json({ success: true, message: 'Chicken type deleted successfully.' });
  } catch (err) {
    fail(res, err);
  }
};