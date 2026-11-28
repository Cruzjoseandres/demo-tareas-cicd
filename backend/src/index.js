'use strict';

const { app } = require('./app');
const { initDb } = require('./db');

async function start() {
  await initDb();

  const port = Number(process.env.PORT) || 3000;

  app.listen(port, '0.0.0.0', () => {
    console.log(`Backend escuchando en el puerto ${port}`);
  });
}

start().catch((error) => {
  console.error('No se pudo iniciar el backend:', error);
  process.exitCode = 1;
});
