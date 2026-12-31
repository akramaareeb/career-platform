const app = require('./app');
const { env, validateEnv } = require('./config/env');
const { connectDb } = require('./config/db');

async function start() {
  validateEnv();
  await connectDb();
  app.listen(env.port, () => console.log(`Career Platform API listening on port ${env.port}`));
}

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
