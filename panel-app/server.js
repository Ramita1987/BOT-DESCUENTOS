require('dotenv').config();
const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

db.ensureSeedAdmin();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: process.env.SESSION_SECRET || 'cambia-este-secreto-en-produccion',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 30 }, // 30 días
}));

// ---------- Middlewares ----------
function requireAuth(req, res, next) {
  if (!req.session.userId) return res.redirect('/login');
  next();
}
function requireAdmin(req, res, next) {
  const user = db.findUserById(req.session.userId);
  if (!user || !user.is_admin) return res.status(403).send('No autorizado');
  req.user = user;
  next();
}

// ---------- Páginas públicas ----------
app.get('/', (req, res) => {
  res.redirect(req.session.userId ? '/dashboard' : '/login');
});
app.get('/login', (req, res) => res.sendFile(path.join(__dirname, 'public/login.html')));
app.get('/register', (req, res) => res.sendFile(path.join(__dirname, 'public/register.html')));

// ---------- Auth ----------
app.post('/register', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password || password.length < 6) {
    return res.status(400).send('Email inválido o contraseña muy corta (mín. 6 caracteres). <a href="/register">Volver</a>');
  }
  if (db.findUserByEmail(email)) {
    return res.status(400).send('Ese email ya está registrado. <a href="/login">Iniciar sesión</a>');
  }
  const userId = db.createUser(email, password);
  req.session.userId = userId;
  res.redirect('/dashboard');
});

app.post('/login', (req, res) => {
  const { email, password } = req.body;
  const user = db.findUserByEmail(email || '');
  if (!user || !db.verifyPassword(user, password || '')) {
    return res.status(401).send('Email o contraseña incorrectos. <a href="/login">Volver a intentar</a>');
  }
  req.session.userId = user.id;
  res.redirect('/dashboard');
});

app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/login'));
});

// ---------- Dashboard (protegido) ----------
app.get('/dashboard', requireAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'public/dashboard.html'));
});

app.get('/api/me', requireAuth, (req, res) => {
  const user = db.findUserById(req.session.userId);
  res.json({
    email: user.email,
    isActiveSubscriber: !!user.is_active_subscriber,
    isAdmin: !!user.is_admin,
  });
});

// Devuelve datos completos si es suscriptor activo; si no, una vista recortada (paywall)
app.get('/api/benefits', requireAuth, (req, res) => {
  const user = db.findUserById(req.session.userId);
  const raw = fs.readFileSync(path.join(__dirname, 'data/benefits.json'), 'utf-8');
  const data = JSON.parse(raw);

  if (user.is_active_subscriber) {
    return res.json({ locked: false, updated_at: data.updated_at, wallets: data.wallets, apps: data.apps });
  }

  // Preview: solo 1 wallet y 1 app, sin todos los beneficios, para incentivar la suscripción
  const previewWallets = data.wallets.slice(0, 1).map(w => ({ ...w, benefits: w.benefits.slice(0, 1) }));
  const previewApps = data.apps.slice(0, 1).map(a => ({ ...a, benefits: a.benefits.slice(0, 1) }));
  res.json({ locked: true, updated_at: data.updated_at, wallets: previewWallets, apps: previewApps });
});

// ---------- Admin ----------
app.get('/admin', requireAuth, requireAdmin, (req, res) => {
  res.sendFile(path.join(__dirname, 'public/admin.html'));
});

app.get('/api/admin/users', requireAuth, requireAdmin, (req, res) => {
  res.json(db.listUsers());
});

app.post('/api/admin/users/:id/toggle', requireAuth, requireAdmin, (req, res) => {
  const target = db.findUserById(req.params.id);
  if (!target) return res.status(404).json({ error: 'no existe' });
  db.setActiveSubscriber(target.id, !target.is_active_subscriber);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Panel de beneficios corriendo en puerto ${PORT}`);
});
