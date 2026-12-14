import * as SQLite from 'expo-sqlite';
import { DEFAULT_CATEGORIES } from '../colors';

// ---------------------------------------------------------------------------
// Banco local (SQLite). Três tabelas:
//   boards    -> as mesas (cadastro): nome, cor, câmera, categorias
//   elements  -> tudo que está na mesa (post-its, molduras, imagens,
//                traços de desenho e ligações), um registro por elemento
//   settings  -> preferências simples (tema, fundo, mídias recentes)
// ---------------------------------------------------------------------------

let dbPromise = null;

export function getDb() {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('mesa.db');
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS boards (
          id TEXT PRIMARY KEY NOT NULL,
          name TEXT NOT NULL,
          color TEXT NOT NULL,
          camera TEXT NOT NULL,
          categories TEXT NOT NULL,
          created_at INTEGER NOT NULL,
          updated_at INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS elements (
          id TEXT PRIMARY KEY NOT NULL,
          board_id TEXT NOT NULL,
          kind TEXT NOT NULL,
          z INTEGER NOT NULL DEFAULT 0,
          data TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_elements_board ON elements (board_id);
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        );
      `);
      return db;
    })();
  }
  return dbPromise;
}

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const DEFAULT_CAMERA = { x: 0, y: 0, k: 1 };

// ------------------------------- Mesas -------------------------------------

export async function listBoards() {
  const db = await getDb();
  const rows = await db.getAllAsync(`
    SELECT b.id, b.name, b.color, b.created_at, b.updated_at,
           (SELECT COUNT(*) FROM elements e WHERE e.board_id = b.id AND e.kind = 'note') AS notes,
           (SELECT COUNT(*) FROM elements e WHERE e.board_id = b.id AND e.kind = 'stroke') AS strokes
    FROM boards b
    ORDER BY b.updated_at DESC
  `);
  return rows;
}

export async function createBoard(name, color) {
  const db = await getDb();
  const id = uid();
  const now = Date.now();
  await db.runAsync(
    'INSERT INTO boards (id, name, color, camera, categories, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, name.trim() || 'Nova mesa', color, JSON.stringify(DEFAULT_CAMERA), JSON.stringify(DEFAULT_CATEGORIES), now, now]
  );
  return id;
}

export async function renameBoard(id, name) {
  const db = await getDb();
  await db.runAsync('UPDATE boards SET name = ?, updated_at = ? WHERE id = ?', [
    name.trim() || 'Sem nome',
    Date.now(),
    id,
  ]);
}

export async function deleteBoard(id) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM elements WHERE board_id = ?', [id]);
    await db.runAsync('DELETE FROM boards WHERE id = ?', [id]);
  });
}

export async function duplicateBoard(id) {
  const db = await getDb();
  const board = await db.getFirstAsync('SELECT * FROM boards WHERE id = ?', [id]);
  if (!board) return null;
  const rows = await db.getAllAsync('SELECT * FROM elements WHERE board_id = ?', [id]);
  const newId = uid();
  const now = Date.now();
  // Os ids dos elementos mudam, então as ligações precisam ser remapeadas.
  const map = {};
  rows.forEach((r) => (map[r.id] = uid()));
  await db.withTransactionAsync(async () => {
    await db.runAsync(
      'INSERT INTO boards (id, name, color, camera, categories, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [newId, `${board.name} (cópia)`, board.color, board.camera, board.categories, now, now]
    );
    for (const r of rows) {
      const data = JSON.parse(r.data);
      data.id = map[r.id];
      if (data.type === 'link') {
        data.from = map[data.from];
        data.to = map[data.to];
      }
      await db.runAsync(
        'INSERT INTO elements (id, board_id, kind, z, data) VALUES (?, ?, ?, ?, ?)',
        [data.id, newId, r.kind, r.z, JSON.stringify(data)]
      );
    }
  });
  return newId;
}

// Carrega uma mesa inteira (dados da mesa + todos os elementos).
export async function loadBoard(id) {
  const db = await getDb();
  const board = await db.getFirstAsync('SELECT * FROM boards WHERE id = ?', [id]);
  if (!board) return null;
  const rows = await db.getAllAsync(
    'SELECT data FROM elements WHERE board_id = ? ORDER BY z ASC',
    [id]
  );
  return {
    id: board.id,
    name: board.name,
    color: board.color,
    camera: JSON.parse(board.camera),
    categories: JSON.parse(board.categories),
    elements: rows.map((r) => JSON.parse(r.data)),
  };
}

// Salvamento automático: regrava os elementos da mesa em uma transação.
export async function saveBoard(id, { camera, categories, elements }) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM elements WHERE board_id = ?', [id]);
    for (let i = 0; i < elements.length; i++) {
      const el = elements[i];
      await db.runAsync(
        'INSERT INTO elements (id, board_id, kind, z, data) VALUES (?, ?, ?, ?, ?)',
        [el.id, id, el.type, i, JSON.stringify(el)]
      );
    }
    await db.runAsync(
      'UPDATE boards SET camera = ?, categories = ?, updated_at = ? WHERE id = ?',
      [JSON.stringify(camera), JSON.stringify(categories), Date.now(), id]
    );
  });
}

// Só a câmera (zoom e posição): barato, não regrava os elementos.
export async function saveCamera(id, camera) {
  const db = await getDb();
  await db.runAsync('UPDATE boards SET camera = ? WHERE id = ?', [JSON.stringify(camera), id]);
}

// ----------------------------- Preferências --------------------------------

export async function getSetting(key, fallback = null) {
  const db = await getDb();
  const row = await db.getFirstAsync('SELECT value FROM settings WHERE key = ?', [key]);
  if (!row) return fallback;
  try {
    return JSON.parse(row.value);
  } catch {
    return fallback;
  }
}

export async function setSetting(key, value) {
  const db = await getDb();
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, JSON.stringify(value)]
  );
}
