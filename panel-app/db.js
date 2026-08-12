const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const path = require('path');

// En Render el disco del plan free NO es persistente entre deploys.
// Para producción real, agregá un "Disk" pago en Render (Settings > Disks)
// y apuntá DB_PATH a ese disco (ej: /var/data/db.sqlite), o migrá a Postgres.
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'db.sqlite');
const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    is_admin INTEGER DEFAULT 0,
    is_active_subscriber INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    activated_at TEXT
  );
`);

function createUser(email, password) {
  const hash = bcrypt.hashSync(password, 10);
  const stmt = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)');
  const info = stmt.run(email.toLowerCase().trim(), hash);
  return info.lastInsertRowid;
}

function findUserByEmail(email) {
  return db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase().trim());
}

function findUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function verifyPassword(user, password) {
  return bcrypt.compareSync(password, user.password_hash);
}

function listUsers() {
  return db.prepare('SELECT id, email, is_admin, is_active_subscriber, created_at, activated_at FROM users ORDER BY created_at DESC').all();
}

function setActiveSubscriber(userId, active) {
  db.prepare('UPDATE users SET is_active_subscriber = ?, activated_at = CASE WHEN ? = 1 THEN CURRENT_TIMESTAMP ELSE activated_at END WHERE id = ?')
    .run(active ? 1 : 0, active ? 1 : 0, userId);
}

function makeAdmin(userId) {
  db.prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(userId);
}

// Crea un admin inicial a partir de variables de entorno, si no existe todavía.
function ensureSeedAdmin() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  const existing = findUserByEmail(email);
  if (existing) {
    if (!existing.is_admin) makeAdmin(existing.id);
    return;
  }
  const id = createUser(email, password);
  makeAdmin(id);
  setActiveSubscriber(id, true);
  console.log(`[seed] admin creado: ${email}`);
}

module.exports = {
  db,
  createUser,
  findUserByEmail,
  findUserById,
  verifyPassword,
  listUsers,
  setActiveSubscriber,
  makeAdmin,
  ensureSeedAdmin,
};
