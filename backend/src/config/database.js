const { Sequelize } = require('sequelize');
const config = require('./env');

const { host, port, instance, name, user, password, logging, encrypt, trustServerCertificate } = config.db;

/** Builds a Sequelize connection to the given database name (SQL Server via tedious). */
function connect(database) {
  const dialectOptions = {
    options: {
      encrypt,
      trustServerCertificate,
      ...(instance && { instanceName: instance }), // named instance (SQLEXPRESS) -> no port
    },
  };
  return new Sequelize(database, user, password, {
    host,
    ...(instance ? {} : { port }),
    dialect: 'mssql',
    logging: logging ? console.log : false,
    timezone: '+00:00',
    define: { underscored: true }, // created_at, updated_at ...
    dialectOptions,
    pool: { max: 10, min: 0, acquire: 30000, idle: 10000 },
  });
}

const sequelize = connect(name);

/** Creates the database automatically if it doesn't exist (connects to "master" first). */
async function ensureDatabase() {
  const master = connect('master');
  try {
    await master.query(`IF DB_ID(N'${name}') IS NULL CREATE DATABASE [${name}]`);
  } finally {
    await master.close();
  }
}

module.exports = { sequelize, ensureDatabase };
