const config = require('./config/env'); // must be first: loads dev.env / prod.env
const app = require('./app');
const { sequelize, ensureDatabase } = require('./config/database');
require('./models');

async function start() {
  try {
    await ensureDatabase(); // creates the DB if missing
    await sequelize.authenticate();
    console.log(`[db] connected to "${config.db.name}" on ${config.db.host}:${config.db.port}`);

    if (config.db.sync) {
      await sequelize.sync({ alter: config.db.syncAlter });
      console.log('[db] tables are ready');
    }

    app.listen(config.port, () => {
      console.log(`[server] ${config.env} (${config.envFile}) -> http://localhost:${config.port}/api/v1`);
    });
  } catch (err) {
    console.error('[server] failed to start:', err.message);
    console.error('Check: SQL Server is running? TCP/IP enabled? SQL authentication (mixed mode) on? DB_USER / DB_PASSWORD / DB_PORT in your env file are correct?');
    process.exit(1);
  }
}

start();
