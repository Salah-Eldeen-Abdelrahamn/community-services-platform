/**
 * npm run seed            -> admin + demo data (needy, volunteers, sample request)
 * npm run seed:admin      -> admin only
 * Safe to run many times (uses findOrCreate by email).
 */
const config = require('../config/env');
const bcrypt = require('bcryptjs');
const { sequelize, ensureDatabase } = require('../config/database');
const { User, HelpRequest } = require('../models');

const adminOnly = process.argv.includes('--admin-only');
const hash = (p) => bcrypt.hash(p, config.bcryptRounds);

async function upsertUser(data) {
  const { password, ...rest } = data;
  const [user, created] = await User.findOrCreate({
    where: { email: rest.email },
    defaults: { ...rest, password_hash: await hash(password) },
  });
  console.log(`${created ? 'created' : 'exists '} ${user.role.padEnd(9)} ${user.email}`);
  return user;
}

(async () => {
  try {
    await ensureDatabase();
    await sequelize.sync();

    await upsertUser({
      full_name: config.admin.name,
      email: config.admin.email,
      password: config.admin.password,
      role: 'admin',
    });

    if (!adminOnly) {
      const needy = await upsertUser({
        full_name: 'الحاج محمود', email: 'needy@example.com', password: 'Password123!',
        phone: '01100000000', role: 'needy', city: 'القاهرة', latitude: 30.045, longitude: 31.236,
      });
      await upsertUser({
        full_name: 'أحمد محمود', email: 'volunteer@example.com', password: 'Password123!',
        phone: '01000000000', role: 'volunteer', city: 'القاهرة', latitude: 30.046, longitude: 31.237,
        skills: ['توصيل', 'طبي'],
      });
      await upsertUser({
        full_name: 'سارة علي', email: 'volunteer2@example.com', password: 'Password123!',
        phone: '01200000000', role: 'volunteer', city: 'الجيزة', latitude: 30.09, longitude: 31.3,
        skills: ['تقني'],
      });

      const exists = await HelpRequest.findOne({ where: { needy_id: needy.user_id } });
      if (!exists) {
        await HelpRequest.create({
          needy_id: needy.user_id,
          title: 'محتاج حد يشتريلي دواء من الصيدلية',
          description: 'أنا كبير في السن ومش بقدر أنزل السلم ومحتاج علاج الضغط ضروري النهاردة',
          category: 'طبي / صيدلية', urgency_level: 'عاجل', latitude: 30.045, longitude: 31.236,
        });
        console.log('created sample request');
      }
    }
    console.log('seed done');
    process.exit(0);
  } catch (err) {
    console.error('seed failed:', err.message);
    process.exit(1);
  }
})();
