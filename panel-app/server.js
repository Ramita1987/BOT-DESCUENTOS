require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// ========== CACHE BENEFITS IN MEMORY ==========
let benefitsCache = null;
let benefitsCachePath = path.join(__dirname, 'data/benefits.json');

// Load benefits from file
function loadBenefits() {
  try {
    const raw = fs.readFileSync(benefitsCachePath, 'utf-8');
    benefitsCache = JSON.parse(raw);
    console.log('✓ benefits.json cargado en caché');
    return benefitsCache;
  } catch (err) {
    console.error('Error cargando benefits.json:', err.message);
    return null;
  }
}

// Watch for file changes (reload caché when file changes)
fs.watch(benefitsCachePath, (eventType, filename) => {
  if (eventType === 'change') {
    console.log('📝 benefits.json cambió, recargando caché...');
    loadBenefits();
  }
});

// Initial load
loadBenefits();

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ========== ROUTES ==========
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/dashboard.html'));
});

// API: get benefits (cached)
app.get('/api/benefits', (req, res) => {
  if (!benefitsCache) {
    return res.status(500).json({ error: 'Benefits data not loaded' });
  }
  res.json({ locked: false, ...benefitsCache });
});

// Serve static files
app.use(express.static(path.join(__dirname, 'public')));

app.listen(PORT, () => {
  console.log(`✓ Panel de beneficios en http://localhost:${PORT}`);
});
