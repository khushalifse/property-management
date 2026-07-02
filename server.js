require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const { seed } = require('./src/utils/seed');
const { requireLogin } = require('./src/middleware/auth');
const rentEngine = require('./src/services/rentEngine');
const reminderEngine = require('./src/services/reminderEngine');

const authRoutes = require('./src/routes/auth');
const userRoutes = require('./src/routes/users');
const propertyRoutes = require('./src/routes/properties');
const unitRoutes = require('./src/routes/units');
const tenantRoutes = require('./src/routes/tenants');
const rentRoutes = require('./src/routes/rent');
const agreementRoutes = require('./src/routes/agreements');
const reminderRoutes = require('./src/routes/reminders');
const documentRoutes = require('./src/routes/documents');
const expenseRoutes = require('./src/routes/expenses');
const searchRoutes = require('./src/routes/search');
const dashboardRoutes = require('./src/routes/dashboard');
const reportRoutes = require('./src/routes/reports');
const settingsRoutes = require('./src/routes/settings');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'propertyos-lite-dev-secret',
    resave: false,
    saveUninitialized: false,
    cookie: { maxAge: 30 * 24 * 60 * 60 * 1000 },
  })
);

app.use('/api/auth', authRoutes);

app.use('/api/users', requireLogin, userRoutes);
app.use('/api/properties', requireLogin, propertyRoutes);
app.use('/api/units', requireLogin, unitRoutes);
app.use('/api/tenants', requireLogin, tenantRoutes);
app.use('/api/rent', requireLogin, rentRoutes);
app.use('/api/agreements', requireLogin, agreementRoutes);
app.use('/api/reminders', requireLogin, reminderRoutes);
app.use('/api/documents', requireLogin, documentRoutes);
app.use('/api/expenses', requireLogin, expenseRoutes);
app.use('/api/search', requireLogin, searchRoutes);
app.use('/api/dashboard', requireLogin, dashboardRoutes);
app.use('/api/reports', requireLogin, reportRoutes);
app.use('/api/settings', requireLogin, settingsRoutes);

app.use('/uploads', requireLogin, express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, 'public')));

function runBackgroundJobs() {
  rentEngine.runDaily();
  reminderEngine.runDaily();
}

seed()
  .then(() => {
    runBackgroundJobs();
    setInterval(runBackgroundJobs, 6 * 60 * 60 * 1000);
    app.listen(PORT, () => {
      console.log(`PropertyOS Lite running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
