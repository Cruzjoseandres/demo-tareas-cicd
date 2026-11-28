'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  validateTaskTitle,
  formatTask,
  formatHealth,
} = require('../src/validation');

test('validateTaskTitle acepta un título válido', () => {
  assert.deepEqual(validateTaskTitle('Preparar exposición'), {
    valid: true,
    title: 'Preparar exposición',
  });
});

test('validateTaskTitle recorta espacios al inicio y al final', () => {
  assert.deepEqual(validateTaskTitle('  Crear pipeline  '), {
    valid: true,
    title: 'Crear pipeline',
  });
});

test('validateTaskTitle rechaza un título vacío', () => {
  assert.deepEqual(validateTaskTitle(''), {
    valid: false,
    error: 'El título es obligatorio',
  });
});

test('validateTaskTitle rechaza un título con solo espacios', () => {
  assert.deepEqual(validateTaskTitle('   '), {
    valid: false,
    error: 'El título es obligatorio',
  });
});

test('validateTaskTitle rechaza valores que no son strings', () => {
  for (const value of [undefined, null, 42, true, {}, []]) {
    assert.deepEqual(validateTaskTitle(value), {
      valid: false,
      error: 'El título es obligatorio',
    });
  }
});

test('formatTask normaliza los tipos de una fila de PostgreSQL', () => {
  const createdAt = new Date('2026-11-28T12:00:00.000Z');

  assert.deepEqual(
    formatTask({
      id: '7',
      title: 'Probar backend',
      completed: 0,
      created_at: createdAt,
    }),
    {
      id: 7,
      title: 'Probar backend',
      completed: false,
      created_at: createdAt,
    },
  );
});

test('formatHealth devuelve el estado y la versión', () => {
  assert.deepEqual(formatHealth('1.0.0'), {
    status: 'ok',
    version: '1.0.0',
  });
});
