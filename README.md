# Demo de tareas con CI/CD

Proyecto de demostración para la materia **Taller de Ingeniería Web**. La aplicación permite crear, listar y eliminar tareas, y muestra un flujo completo de integración y despliegue continuos con Docker Compose y Jenkins.

El objetivo es presentar, en un entorno de laboratorio reproducible, cómo un cambio enviado al repositorio pasa por validación, pruebas, construcción de imágenes y despliegue automático.

## Arquitectura

```mermaid
flowchart LR
    U["Navegador"] -->|"localhost:8080"| F["frontend<br/>nginx:alpine<br/>puerto interno 80"]
    F -->|"/api/"| B["backend<br/>Node.js 22 Alpine<br/>puerto interno 3000"]
    B -->|"PostgreSQL :5432"| D[("db<br/>postgres:16-alpine<br/>pg_data")]

    U -->|"localhost:8081"| J["jenkins<br/>imagen personalizada<br/>puerto interno 8080"]
    J -->|"Docker Compose<br/>/var/run/docker.sock"| F
    J -->|"Docker Compose<br/>/var/run/docker.sock"| B
    J --- V[("jenkins_home")]
```

Los cuatro servicios pertenecen al proyecto Compose `demo-tareas-cicd`:

| Servicio | Función | Acceso |
| --- | --- | --- |
| `frontend` | Sirve la interfaz con Nginx y redirige `/api/` a `http://backend:3000/api/`. | `http://localhost:8080` (`8080:80`) |
| `backend` | Expone la API HTTP con Node.js. | Puerto interno `3000` |
| `db` | Guarda las tareas en PostgreSQL y verifica su disponibilidad con `pg_isready`. | Puerto interno `5432` |
| `jenkins` | Detecta cambios, ejecuta pruebas, construye y despliega la aplicación. | `http://localhost:8081` (`8081:8080`) |

PostgreSQL usa el volumen nombrado `pg_data:/var/lib/postgresql/data` y Jenkins usa `jenkins_home:/var/jenkins_home`. Por eso los datos sobreviven a la recreación de sus contenedores.

## Requisitos previos

- Docker Desktop, o Docker Engine con Docker Compose v2.
- Git.
- Puertos `8080` y `8081` libres en el equipo anfitrión.

Puede comprobar las herramientas con:

```bash
docker --version
docker compose version
git --version
```

## Inicio rápido

1. Clone el repositorio y entre en su directorio.
2. Cree la configuración local a partir del ejemplo:

   ```bash
   cp .env.example .env
   ```

3. Edite `.env` y configure `REPO_URL` con la URL del repositorio que Jenkins debe observar. Los valores de demostración son:

   ```dotenv
   POSTGRES_DB=tareas_db
   POSTGRES_USER=tareas_user
   POSTGRES_PASSWORD=tareas_pass
   JENKINS_ADMIN_USER=admin
   JENKINS_ADMIN_PASSWORD=admin_demo
   REPO_URL=https://github.com/Cruzjoseandres/demo-tareas-cicd.git
   ```

4. Construya e inicie el entorno:

   ```bash
   docker compose up --build -d
   docker compose ps
   ```

5. Abra la aplicación en `http://localhost:8080` y Jenkins en `http://localhost:8081`.

Las credenciales predeterminadas de Jenkins son `admin` / `admin_demo`. Son credenciales de laboratorio; cámbielas si el entorno se comparte.

Para consultar el estado de la API:

```bash
curl http://localhost:8080/api/health
```

La respuesta inicial esperada es:

```json
{"status":"ok","version":"1.0.0"}
```

## API HTTP v1.0.0

| Método y ruta | Resultado |
| --- | --- |
| `GET /api/health` | `200` con `{ "status": "ok", "version": "1.0.0" }` |
| `GET /api/tasks` | `200` con las tareas ordenadas por `id DESC` |
| `POST /api/tasks` | `201` con la tarea creada; `400` si `title` está vacío |
| `DELETE /api/tasks/:id` | `200` con `{ "deleted": true }`; `404` si no existe |

Ejemplo de una tarea:

```json
{
  "id": 1,
  "title": "Preparar exposición",
  "completed": false,
  "created_at": "2026-11-28T12:00:00.000Z"
}
```

## Automatización con Jenkins

Jenkins se configura sin asistente manual mediante dos mecanismos:

- **Jenkins Configuration as Code (JCasC):** `ci/jenkins/jenkins.yaml` crea el usuario administrador y aplica la configuración de seguridad.
- **Job DSL:** el mismo archivo crea automáticamente el pipeline `demo-tareas-cicd`, conectado a `REPO_URL` y a la rama `main`.

El job realiza **SCM Polling cada minuto** con la expresión `* * * * *`. Cuando encuentra un commit nuevo, ejecuta el `Jenkinsfile` en orden:

1. **Validar Compose:** valida `compose.yaml`.
2. **Pruebas:** construye el backend y ejecuta `npm test` dentro de una imagen aislada.
3. **Build:** construye las imágenes de `frontend` y `backend`.
4. **Despliegue:** recrea ambos servicios y comprueba que respondan.

Si una etapa falla, las etapas posteriores no se ejecutan. En particular, un test fallido impide tanto `Build` como `Despliegue`, por lo que la versión que ya funciona en `http://localhost:8080` permanece disponible.

## Compatibilidad con Windows y Docker Desktop

Los servicios `frontend` y `backend` **no usan bind mounts relativos del host**. Sus Dockerfiles incorporan el código con `COPY`, y Compose solo declara los volúmenes nombrados `pg_data` y `jenkins_home`.

Esta decisión es importante cuando Jenkins, dentro de su propio contenedor, ejecuta Docker Compose mediante `/var/run/docker.sock`. Docker Desktop resuelve los bind mounts en el host, no dentro del contenedor de Jenkins; una ruta relativa del workspace de Jenkins no necesariamente existe o está compartida en Windows. Incluir los archivos en las imágenes evita esos errores de rutas y hace el despliegue reproducible.

## Seguridad del entorno de demostración

> **Advertencia:** Jenkins se ejecuta con `user: root` y monta `/var/run/docker.sock`. Esa combinación concede al contenedor control prácticamente total sobre Docker y, por extensión, sobre el equipo anfitrión. Se utiliza únicamente para este laboratorio/exposición. No debe trasladarse a producción ni exponerse a usuarios o repositorios no confiables.

## Comandos útiles

```bash
# Ver contenedores y su estado
docker compose ps

# Seguir los registros
docker compose logs -f backend frontend jenkins

# Detener los servicios sin borrar los datos
docker compose down

# Detener y borrar también pg_data y jenkins_home
docker compose down -v
```

El último comando elimina datos persistentes; úselo solo cuando quiera reiniciar completamente la demostración.
