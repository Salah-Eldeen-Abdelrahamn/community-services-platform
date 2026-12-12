const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Review = sequelize.define(
  'Review',
  {
    review_id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    request_id: { type: DataTypes.INTEGER, allowNull: false, unique: true }, // one review per request
    reviewer_id: { type: DataTypes.INTEGER, allowNull: false },
    volunteer_id: { type: DataTypes.INTEGER, allowNull: false },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: { args: [1], msg: 'التقييم من 1 إلى 5' }, max: { args: [5], msg: 'التقييم من 1 إلى 5' } },
    },
    comment: { type: DataTypes.TEXT },
  },
  { tableName: 'reviews', updatedAt: false }
);

module.exports = Review;
