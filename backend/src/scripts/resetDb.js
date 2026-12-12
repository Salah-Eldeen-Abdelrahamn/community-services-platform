/** DANGER: drops ALL tables and recreates them. Development only. */
const config = require('../config/env');
const { sequelize, ensureDatabase } = require('../config/database');
require('../models');

(async () => {
  if (config.env === 'production') {
    console.error('Refusing to reset the database in production.');
    process.exit(1);
  }
  try {
    await ensureDatabase();
    await sequelize.sync({ force: true });
    console.log(`Database "${config.db.name}" was reset. Run "npm run seed" to add demo data.`);
    process.exit(0);
  } catch (err) {
    console.error('reset failed:', err.message);
    process.exit(1);
  }
})();
