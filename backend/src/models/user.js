const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const User = sequelize.define(
  'User',
  {
    user_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    full_name: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(190), allowNull: false, unique: true },
    password_hash: { type: DataTypes.STRING(255), allowNull: false },
    phone: { type: DataTypes.STRING(20) },
    role: { type: DataTypes.ENUM('needy', 'volunteer', 'admin'), allowNull: false },
    city: { type: DataTypes.STRING(100) },
    latitude: { type: DataTypes.DECIMAL(10, 7) },
    longitude: { type: DataTypes.DECIMAL(10, 7) },
    // stored as JSON text (portable across SQL databases)
    skills: {
      type: DataTypes.TEXT,
      get() {
        try {
          return JSON.parse(this.getDataValue('skills') || '[]');
        } catch (e) {
          return [];
        }
      },
      set(value) {
        this.setDataValue('skills', JSON.stringify(Array.isArray(value) ? value : []));
      },
    },
    is_banned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    rating_avg: { type: DataTypes.DECIMAL(3, 2), allowNull: false, defaultValue: 0 },
    rating_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    completed_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { tableName: 'users' }
);

/** Safe public representation (never exposes password_hash). */
User.prototype.toSafeJSON = function toSafeJSON() {
  return {
    user_id: this.user_id,
    full_name: this.full_name,
    email: this.email,
    phone: this.phone,
    role: this.role,
    city: this.city,
    latitude: this.latitude === null ? null : Number(this.latitude),
    longitude: this.longitude === null ? null : Number(this.longitude),
    skills: this.skills,
    rating_avg: Number(this.rating_avg),
    rating_count: this.rating_count,
    completed_count: this.completed_count,
    is_banned: this.is_banned,
    created_at: this.createdAt,
  };
};

module.exports = User;
