'use strict';

const express = require('express');
const { pool } = require('./db');
const { validateTaskTitle, formatTask, formatHealth } = require('./validation');

const APP_VERSION = '1.0.0';

const app = express();

app.use(express.json());

app.get('/api/health', (req, res) => {
  res.status(200).json(formatHealth(APP_VERSION));
});

app.get('/api/tasks', async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, title, completed, created_at FROM tasks ORDER BY id DESC',
    );
    res.status(200).json(result.rows.map(formatTask));
  } catch (error) {
    next(error);
  }
});

app.post('/api/tasks', async (req, res, next) => {
  const validation = validateTaskTitle(req.body?.title);

  if (!validation.valid) {
    res.status(400).json({ error: validation.error });
    return;
  }

  try {
    const result = await pool.query(
      `INSERT INTO tasks (title)
       VALUES ($1)
       RETURNING id, title, completed, created_at`,
      [validation.title],
    );
    res.status(201).json(formatTask(result.rows[0]));
  } catch (error) {
    next(error);
  }
});

app.delete('/api/tasks/:id', async (req, res, next) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }

  try {
    const result = await pool.query(
      'DELETE FROM tasks WHERE id = $1 RETURNING id',
      [id],
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Tarea no encontrada' });
      return;
    }

    res.status(200).json({ deleted: true });
  } catch (error) {
    next(error);
  }
});

module.exports = {
  app,
  APP_VERSION,
};
