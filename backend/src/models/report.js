const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Report = sequelize.define(
  'Report',
  {
    report_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    reporter_id: { type: DataTypes.INTEGER, allowNull: true }, // null when created automatically by the AI/safety check
    reported_user_id: { type: DataTypes.INTEGER, allowNull: true },
    request_id: { type: DataTypes.INTEGER, allowNull: true },
    reason: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.ENUM('open', 'resolved', 'dismissed'), allowNull: false, defaultValue: 'open' },
    is_auto: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    admin_note: { type: DataTypes.TEXT },
  },
  { tableName: 'reports' }
);

module.exports = Report;
