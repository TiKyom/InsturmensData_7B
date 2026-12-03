# Inventario de instrumentos

Aplicación web en español para registrar, consultar, modificar y eliminar instrumentos. Cada registro guarda quién lo cargó, el nombre del instrumento, número de parte, número de serie y una foto.

## Tecnologías

- Next.js App Router y TypeScript.
- PostgreSQL administrado por Neon desde la integración de base de datos de Vercel.
- Vercel Blob para las fotos (los archivos no se guardan dentro de la base de datos).

## Ejecutar localmente

1. Requiere Node.js 20.9 o superior.
2. Instalá las dependencias con `npm install`.
3. Copiá `.env.example` a `.env.local` y configurá `DATABASE_URL` y `BLOB_READ_WRITE_TOKEN`.
4. Iniciá el sitio con `npm run dev` y abrí `http://localhost:3000`.

La tabla `instruments` se crea automáticamente al primer acceso a la API. También se incluye la definición en `schema.sql` para revisarla o aplicarla manualmente.

## Publicar en Vercel

1. Creá un proyecto en Neon desde el Marketplace de Vercel y vinculalo con este proyecto. La integración debe proporcionar `DATABASE_URL` (preferentemente la URL pooled para las consultas de la aplicación).
2. En **Storage** del proyecto de Vercel, creá un almacén Blob y vinculalo. Vercel configura `BLOB_READ_WRITE_TOKEN`.
3. Confirmá que ambas variables estén disponibles en los entornos que vas a usar (Development, Preview y Production).
4. Importá el repositorio en Vercel y desplegá. El framework se detecta como Next.js; no hace falta un comando de build personalizado.

Para desarrollo local, descargá las variables del proyecto vinculado con la CLI de Vercel (`vercel env pull .env.local`) o copiá las credenciales de prueba desde los paneles de Neon y Blob.

## Campos y operaciones

- Crear instrumento, incluyendo una foto JPG, PNG o WebP de hasta 5 MB.
- Listar y buscar por persona, nombre, número de parte o número de serie.
- Editar los datos y opcionalmente reemplazar la foto.
- Eliminar el registro y su archivo asociado.

Las fotos se sirven con URL pública de Vercel Blob. No subas imágenes confidenciales. La aplicación no incorpora inicio de sesión: tal como está, cualquier persona que pueda acceder al sitio puede administrar el inventario. Antes de usarla con datos sensibles, agregá autenticación y restringí las rutas `/api/instruments`.

## Rutas API

- `GET /api/instruments?q=...`: lista y filtra registros.
- `POST /api/instruments`: crea un registro multipart con los campos y la foto.
- `PATCH /api/instruments/:id`: modifica un registro; la foto es opcional.
- `DELETE /api/instruments/:id`: elimina el registro y su foto.