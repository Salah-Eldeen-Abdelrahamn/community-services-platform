const { sequelize } = require('../config/database');
const User = require('./user');
const HelpRequest = require('./helpRequest');
const Message = require('./message');
const Review = require('./review');
const Report = require('./report');

// ---- Associations ----
// NO ACTION everywhere: SQL Server rejects multiple cascade paths, and users are banned (never deleted).
User.hasMany(HelpRequest, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'needy_id', as: 'createdRequests' });
HelpRequest.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'needy_id', as: 'needy' });
HelpRequest.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'volunteer_id', as: 'volunteer' });

HelpRequest.hasMany(Message, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'request_id', as: 'messages' });
Message.belongsTo(HelpRequest, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'request_id', as: 'request' });
Message.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'sender_id', as: 'sender' });

HelpRequest.hasOne(Review, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'request_id', as: 'review' });
Review.belongsTo(HelpRequest, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'request_id', as: 'request' });
Review.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'reviewer_id', as: 'reviewer' });
Review.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'volunteer_id', as: 'volunteer' });

Report.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'reporter_id', as: 'reporter' });
Report.belongsTo(User, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'reported_user_id', as: 'reportedUser' });
Report.belongsTo(HelpRequest, { onDelete: 'NO ACTION', onUpdate: 'NO ACTION', foreignKey: 'request_id', as: 'request' });

module.exports = { sequelize, User, HelpRequest, Message, Review, Report };
