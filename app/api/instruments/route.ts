import { del, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ALLOWED_PHOTO_TYPES, MAX_PHOTO_SIZE } from "@/lib/instruments";

export const runtime = "nodejs";

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  try {
    const sql = await getDb();
    const search = new URL(request.url).searchParams.get("q")?.trim();
    const records = search
      ? await sql`
          SELECT id, loaded_by, instrument_name, part_number, serial_number,
                 photo_url, photo_blob_path, created_at, updated_at
          FROM instruments
          WHERE loaded_by ILIKE ${`%${search}%`}
             OR instrument_name ILIKE ${`%${search}%`}
             OR part_number ILIKE ${`%${search}%`}
             OR serial_number ILIKE ${`%${search}%`}
          ORDER BY created_at DESC
        `
      : await sql`
          SELECT id, loaded_by, instrument_name, part_number, serial_number,
                 photo_url, photo_blob_path, created_at, updated_at
          FROM instruments
          ORDER BY created_at DESC
        `;

    return NextResponse.json(records);
  } catch (error) {
    console.error("No se pudo consultar el inventario:", error);
    return errorResponse("No se pudo cargar el inventario. Verificá la conexión con la base de datos.", 500);
  }
}

export async function POST(request: Request) {
  let uploadedPath: string | undefined;

  try {
    const formData = await request.formData();
    const loadedBy = String(formData.get("loaded_by") ?? "").trim();
    const instrumentName = String(formData.get("instrument_name") ?? "").trim();
    const partNumber = String(formData.get("part_number") ?? "").trim();
    const serialNumber = String(formData.get("serial_number") ?? "").trim();
    const photo = formData.get("photo");

    if (!loadedBy || !instrumentName || !partNumber || !serialNumber) {
      return errorResponse("Completá todos los campos obligatorios.");
    }
    if (!(photo instanceof File) || photo.size === 0) {
      return errorResponse("Seleccioná una foto del instrumento.");
    }
    if (!Object.hasOwn(ALLOWED_PHOTO_TYPES, photo.type)) {
      return errorResponse("La foto debe estar en formato JPG, PNG o WebP.");
    }
    if (photo.size > MAX_PHOTO_SIZE) {
      return errorResponse("La foto no puede superar los 5 MB.");
    }

    const extension = ALLOWED_PHOTO_TYPES[photo.type as keyof typeof ALLOWED_PHOTO_TYPES];
    const blob = await put(`instrumentos/${randomUUID()}.${extension}`, photo, {
      access: "public",
      addRandomSuffix: true,
      contentType: photo.type,
    });
    uploadedPath = blob.pathname;

    const sql = await getDb();
    const [instrument] = await sql`
      INSERT INTO instruments (loaded_by, instrument_name, part_number, serial_number, photo_url, photo_blob_path)
      VALUES (${loadedBy}, ${instrumentName}, ${partNumber}, ${serialNumber}, ${blob.url}, ${blob.pathname})
      RETURNING id, loaded_by, instrument_name, part_number, serial_number,
                photo_url, photo_blob_path, created_at, updated_at
    `;

    return NextResponse.json(instrument, { status: 201 });
  } catch (error) {
    if (uploadedPath) {
      await del(uploadedPath).catch((cleanupError: unknown) => {
        console.error("No se pudo limpiar la foto subida:", cleanupError);
      });
    }
    console.error("No se pudo guardar el instrumento:", error);
    return errorResponse("No se pudo guardar el instrumento. Revisá la configuración de Vercel Blob y la base de datos.", 500);
  }
}