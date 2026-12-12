const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const HelpRequest = sequelize.define(
  'HelpRequest',
  {
    request_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    needy_id: { type: DataTypes.INTEGER, allowNull: false },
    volunteer_id: { type: DataTypes.INTEGER, allowNull: true },
    title: { type: DataTypes.STRING(200), allowNull: false },
    description: { type: DataTypes.TEXT, allowNull: false },
    category: { type: DataTypes.STRING(100), allowNull: false, defaultValue: 'أخرى' },
    urgency_level: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'عادي' },
    // pending -> accepted -> completed | flagged (AI) -> pending/rejected (admin) | cancelled
    status: {
      type: DataTypes.ENUM('pending', 'accepted', 'completed', 'flagged', 'rejected', 'cancelled'),
      allowNull: false,
      defaultValue: 'pending',
    },
    latitude: { type: DataTypes.DECIMAL(10, 7) },
    longitude: { type: DataTypes.DECIMAL(10, 7) },
    ai_confidence: { type: DataTypes.DECIMAL(4, 3) },
    accepted_at: { type: DataTypes.DATE },
    completed_at: { type: DataTypes.DATE },
  },
  { tableName: 'help_requests', indexes: [{ fields: ['status'] }] }
);

module.exports = HelpRequest;
