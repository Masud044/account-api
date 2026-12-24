import { getConnection, oracledb } from '../../config/db.js';

const opts = { outFormat: oracledb.OUT_FORMAT_OBJECT };

const SELECT_SQL = `
  SELECT ID, NAME, CREATION_BY,
         TO_CHAR(CREATION_DATE, 'YYYY-MM-DD') AS CREATION_DATE,
         UPDATE_BY,
         TO_CHAR(UPDATE_DATE, 'YYYY-MM-DD') AS UPDATE_DATE
    FROM CHICKEN_TYPE`;

const httpError = (statusCode, message) => Object.assign(new Error(message), { statusCode });

const validateName = (name) => {
  const value = String(name ?? '').trim();
  if (!value) throw httpError(400, 'Chicken type name is required.');
  if (value.length > 100) throw httpError(400, 'Name cannot be longer than 100 characters.');
  return value;
};

const execute = async (sql, binds = {}, options = {}) => {
  const conn = await getConnection();
  try {
    return await conn.execute(sql, binds, { autoCommit: true, ...options });
  } catch (err) {
    if (err.errorNum === 1) throw httpError(409, 'This chicken type already exists.');
    if (err.errorNum === 2292) throw httpError(409, 'This chicken type is used in a chicken project.');
    throw err;
  } finally {
    await conn.close();
  }
};

export const createChickenType = async (data) => {
  const name = validateName(data.name);
  const result = await execute(
    `INSERT INTO CHICKEN_TYPE (NAME, CREATION_BY)
     VALUES (:name, :creationBy)
     RETURNING ID INTO :outId`,
    {
      name,
      creationBy: data.creationBy ?? null,
      outId: { type: oracledb.NUMBER, dir: oracledb.BIND_OUT },
    }
  );
  return { id: result.outBinds.outId[0], name };
};

export const getAllChickenTypes = async () => {
  const result = await execute(`${SELECT_SQL} ORDER BY NAME`, {}, opts);
  return result.rows;
};

export const getChickenTypeById = async (id) => {
  const result = await execute(`${SELECT_SQL} WHERE ID = :id`, { id }, opts);
  return result.rows[0] ?? null;
};

export const updateChickenType = async (id, data) => {
  const name = validateName(data.name);
  const result = await execute(
    `UPDATE CHICKEN_TYPE
        SET NAME = :name, UPDATE_BY = :updateBy, UPDATE_DATE = SYSDATE
      WHERE ID = :id`,
    { name, updateBy: data.updateBy ?? null, id }
  );
  if (result.rowsAffected === 0) throw httpError(404, 'Chicken type not found.');
  return { id, rowsAffected: result.rowsAffected };
};

export const deleteChickenType = async (id) => {
  const result = await execute(`DELETE FROM CHICKEN_TYPE WHERE ID = :id`, { id });
  return { rowsAffected: result.rowsAffected };
};