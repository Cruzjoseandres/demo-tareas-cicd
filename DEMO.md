# Guion de exposición: CI/CD en 3–4 minutos

Este guion parte de la rama `main`, con `.env` creado y `REPO_URL` apuntando al mismo repositorio remoto que se usará para los `push`. Conviene tener abiertas dos pestañas: la aplicación en `http://localhost:8080` y Jenkins en `http://localhost:8081`.

> Los bloques con cambios de archivos están preparados para copiarlos antes de la exposición o pegarlos rápidamente en el editor. Los comandos se ejecutan desde la raíz del repositorio.

## Escena 1 — Arranque limpio y datos iniciales (0:00–0:45)

**Qué decir:** "Toda la plataforma se levanta con Docker Compose: interfaz, API, PostgreSQL y Jenkins configurado como código".

```bash
cp .env.example .env
docker compose up --build -d
docker compose ps
```

1. Abrir `http://localhost:8080`.
2. Crear estas dos tareas desde el formulario:
   - `Preparar diapositivas`
   - `Ensayar demostración`
3. Abrir `http://localhost:8081` e iniciar sesión con:
   - Usuario: `admin`
   - Contraseña: `admin_demo`
4. Mostrar que no apareció el asistente inicial y que el job `demo-tareas-cicd` ya existe.

Comprobación opcional desde la terminal:

```bash
curl http://localhost:8080/api/health
curl http://localhost:8080/api/tasks
```

## Escena 2 — CI: un fallo detiene el pipeline (0:45–1:35)

**Qué decir:** "Ahora introduciré deliberadamente un error en una expectativa. Jenkins debe detectarlo antes de construir o desplegar".

En `backend/test/validation.test.js`, localizar este test:

```js
test('validateTaskTitle recorta espacios al inicio y al final', () => {
  assert.deepEqual(validateTaskTitle('  Crear pipeline  '), {
    valid: true,
    title: 'Crear pipeline',
  });
});
```

Cambiar **solo** el valor esperado de `title` para romperlo:

```js
test('validateTaskTitle recorta espacios al inicio y al final', () => {
  assert.deepEqual(validateTaskTitle('  Crear pipeline  '), {
    valid: true,
    title: 'Crear pipeline roto',
  });
});
```

Enviar el fallo:

```bash
git add backend/test/validation.test.js
git commit -m "test: demonstrate failing CI gate"
git push origin main
```

En un máximo de un minuto, el SCM Polling (`* * * * *`) iniciará el job. Abrir su ejecución y mostrar:

- `Validar Compose` termina correctamente.
- `Pruebas` falla.
- `Build` y `Despliegue` quedan sin ejecutar.
- `http://localhost:8080` continúa funcionando con la versión anterior y las dos tareas.

## Escena 3 — CD: versión 2.0.0 y tareas completables (1:35–3:15)

**Qué decir:** "Corregiré el test y agregaré una funcionalidad completa. Si todo pasa, Jenkins desplegará la versión 2 sin perder los datos de PostgreSQL".

### 3.1 Corregir y ampliar las pruebas

Restaurar el test roto en `backend/test/validation.test.js`:

```js
test('validateTaskTitle recorta espacios al inicio y al final', () => {
  assert.deepEqual(validateTaskTitle('  Crear pipeline  '), {
    valid: true,
    title: 'Crear pipeline',
  });
});
```

Agregar debajo del test que rechaza un título con espacios:

```js
test('validateTaskTitle rechaza tabulaciones y saltos de línea', () => {
  assert.deepEqual(validateTaskTitle('\t\n'), {
    valid: false,
    error: 'El título es obligatorio',
  });
});
```

### 3.2 Agregar el endpoint de completado

En `backend/src/app.js`, cambiar la versión:

```js
const APP_VERSION = '2.0.0';
```

En el mismo archivo, insertar este bloque **antes** de `app.delete('/api/tasks/:id', ...)`:

```js
app.patch('/api/tasks/:id/toggle', async (req, res, next) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    res.status(404).json({ error: 'Tarea no encontrada' });
    return;
  }

  try {
    const result = await pool.query(
      `UPDATE tasks
       SET completed = NOT completed
       WHERE id = $1
       RETURNING id, title, completed, created_at`,
      [id],
    );

    if (result.rowCount === 0) {
      res.status(404).json({ error: 'Tarea no encontrada' });
      return;
    }

    res.status(200).json(formatTask(result.rows[0]));
  } catch (error) {
    next(error);
  }
});
```

El nuevo contrato es `PATCH /api/tasks/:id/toggle`: responde `200` con la tarea actualizada y `404` si el identificador no existe.

### 3.3 Actualizar la interfaz

En `frontend/index.html`, cambiar el contenido inicial del badge. Al cargar, `loadHealth()` lo confirmará con la versión informada por el backend:

```html
<span id="version-badge" class="version-badge" role="status" aria-live="polite">v2.0.0 · conectando</span>
```

Reemplazar la regla CSS `.task-marker` por estas reglas:

```css
.task-toggle {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  accent-color: var(--cyan);
  cursor: pointer;
}

.task-item.completed .task-title {
  color: var(--muted);
  text-decoration: line-through;
}
```

Reemplazar por completo la función `createTaskElement`:

```js
function createTaskElement(task) {
  const item = document.createElement("li");
  item.className = `task-item${task.completed ? " completed" : ""}`;

  const checkbox = document.createElement("input");
  checkbox.className = "task-toggle";
  checkbox.type = "checkbox";
  checkbox.checked = Boolean(task.completed);
  checkbox.setAttribute("aria-label", `Completar tarea: ${String(task.title ?? "")}`);
  checkbox.addEventListener("change", () => toggleTask(task.id, checkbox));

  const content = document.createElement("div");
  content.className = "task-content";

  const title = document.createElement("div");
  title.className = "task-title";
  title.textContent = String(task.title ?? "");

  const date = document.createElement("div");
  date.className = "task-date";
  date.textContent = `Creada ${formatDate(task.created_at)}`;

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "Eliminar";
  deleteButton.setAttribute("aria-label", `Eliminar tarea: ${String(task.title ?? "")}`);
  deleteButton.addEventListener("click", () => deleteTask(task.id, deleteButton));

  content.append(title, date);
  item.append(checkbox, content, deleteButton);
  return item;
}
```

Agregar esta función inmediatamente antes de `deleteTask`:

```js
async function toggleTask(id, checkbox) {
  checkbox.disabled = true;

  try {
    await request(`/tasks/${encodeURIComponent(id)}/toggle`, { method: "PATCH" });
    showToast("Estado de la tarea actualizado.");
    await loadTasks();
  } catch (error) {
    checkbox.checked = !checkbox.checked;
    checkbox.disabled = false;
    formMessage.textContent = `No se pudo actualizar: ${error.message}`;
  }
}
```

Finalmente, actualizar también el texto de respaldo de `loadHealth()`:

```js
versionBadge.textContent = "v2.0.0 · API sin conexión";
```

### 3.4 Enviar y comprobar el despliegue

Ejecutar primero las pruebas localmente y luego enviar el cambio:

```bash
docker compose build backend
docker compose run --rm backend npm test
git add backend/src/app.js backend/test/validation.test.js frontend/index.html
git commit -m "feat: release v2 task completion"
git push origin main
```

Esperar como máximo un minuto al polling y mostrar las cuatro etapas verdes en Jenkins. Después recargar `http://localhost:8080` y comprobar:

- aparece el badge `v2.0.0`;
- cada tarea tiene un checkbox;
- al marcarlo, la tarea queda tachada;
- siguen presentes `Preparar diapositivas` y `Ensayar demostración`.

La permanencia de las dos tareas demuestra que el despliegue recreó `frontend` y `backend`, pero conservó el volumen nombrado `pg_data` de PostgreSQL.

Comprobaciones rápidas opcionales:

```bash
curl http://localhost:8080/api/health
curl http://localhost:8080/api/tasks
```

## Escena 4 — Reproducibilidad con Configuration as Code (3:15–4:00)

**Qué decir:** "La configuración de Jenkins no depende de pasos manuales: forma parte de la imagen y del archivo JCasC".

Recrear solamente Jenkins:

```bash
docker compose rm -sf jenkins
docker compose up -d jenkins
docker compose ps jenkins
docker compose logs --tail=30 jenkins
```

Cuando Jenkins esté disponible, recargar `http://localhost:8081` y mostrar que:

- no aparece el wizard de instalación;
- funcionan `admin` / `admin_demo`;
- el job `demo-tareas-cicd` está listo automáticamente;
- conserva su estado en el volumen nombrado `jenkins_home`.

**Cierre:** "JCasC y Job DSL hacen reproducible la automatización; las pruebas protegen el despliegue; y los volúmenes separan los datos del ciclo de vida de los contenedores".

> **Nota de seguridad:** montar `/var/run/docker.sock` y ejecutar Jenkins con `user: root` le da control elevado sobre el host. Esta configuración es exclusivamente para el laboratorio y la exposición, no para producción.
