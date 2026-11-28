'use strict';

function validateTaskTitle(title) {
  if (typeof title !== 'string') {
    return { valid: false, error: 'El título es obligatorio' };
  }

  const trimmedTitle = title.trim();

  if (trimmedTitle.length === 0) {
    return { valid: false, error: 'El título es obligatorio' };
  }

  return { valid: true, title: trimmedTitle };
}

function formatTask(row) {
  return {
    id: Number(row.id),
    title: row.title,
    completed: Boolean(row.completed),
    created_at: row.created_at,
  };
}

function formatHealth(version) {
  return { status: 'ok', version };
}

module.exports = {
  validateTaskTitle,
  formatTask,
  formatHealth,
};
