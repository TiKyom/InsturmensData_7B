import { del, put } from "@vercel/blob";
import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ALLOWED_PHOTO_TYPES, isValidId, MAX_PHOTO_SIZE } from "@/lib/instruments";

export const runtime = "nodejs";

type RouteContext = { params: Promise<{ id: string }> };

function errorResponse(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function PATCH(request: Request, context: RouteContext) {
  let uploadedPath: string | undefined;

  try {
    const { id } = await context.params;
    if (!isValidId(id)) return errorResponse("El identificador del instrumento no es válido.");

    const formData = await request.formData();
    const loadedBy = String(formData.get("loaded_by") ?? "").trim();
    const instrumentName = String(formData.get("instrument_name") ?? "").trim();
    const partNumber = String(formData.get("part_number") ?? "").trim();
    const serialNumber = String(formData.get("serial_number") ?? "").trim();
    const photo = formData.get("photo");

    if (!loadedBy || !instrumentName || !partNumber || !serialNumber) {
      return errorResponse("Completá todos los campos obligatorios.");
    }
    if (photo !== null && !(photo instanceof File)) return errorResponse("El archivo de foto no es válido.");
    if (photo instanceof File && photo.size > 0) {
      if (!Object.hasOwn(ALLOWED_PHOTO_TYPES, photo.type)) {
        return errorResponse("La foto debe estar en formato JPG, PNG o WebP.");
      }
      if (photo.size > MAX_PHOTO_SIZE) return errorResponse("La foto no puede superar los 5 MB.");

      const sql = await getDb();
      const [existing] = await sql`SELECT photo_blob_path FROM instruments WHERE id = ${id}`;
      if (!existing) return errorResponse("No se encontró el instrumento.", 404);

      const extension = ALLOWED_PHOTO_TYPES[photo.type as keyof typeof ALLOWED_PHOTO_TYPES];
      const blob = await put(`instrumentos/${randomUUID()}.${extension}`, photo, {
        access: "public",
        addRandomSuffix: true,
        contentType: photo.type,
      });
      uploadedPath = blob.pathname;

      const [instrument] = await sql`
        UPDATE instruments
        SET loaded_by = ${loadedBy}, instrument_name = ${instrumentName},
            part_number = ${partNumber}, serial_number = ${serialNumber},
            photo_url = ${blob.url}, photo_blob_path = ${blob.pathname}, updated_at = NOW()
        WHERE id = ${id}
        RETURNING id, loaded_by, instrument_name, part_number, serial_number,
                  photo_url, photo_blob_path, created_at, updated_at
      `;

      if (!instrument) {
        await del(uploadedPath);
        return errorResponse("No se encontró el instrumento.", 404);
      }

      await del(String(existing.photo_blob_path)).catch(() => undefined);
      return NextResponse.json(instrument);
    }

    const sql = await getDb();
    const [instrument] = await sql`
      UPDATE instruments
      SET loaded_by = ${loadedBy}, instrument_name = ${instrumentName},
          part_number = ${partNumber}, serial_number = ${serialNumber}, updated_at = NOW()
      WHERE id = ${id}
      RETURNING id, loaded_by, instrument_name, part_number, serial_number,
                photo_url, photo_blob_path, created_at, updated_at
    `;

    if (!instrument) return errorResponse("No se encontró el instrumento.", 404);
    return NextResponse.json(instrument);
  } catch (error) {
    if (uploadedPath) {
      await del(uploadedPath).catch((cleanupError: unknown) => {
        console.error("No se pudo limpiar la foto reemplazada:", cleanupError);
      });
    }
    console.error("No se pudo actualizar el instrumento:", error);
    return errorResponse("No se pudo actualizar el instrumento.", 500);
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    if (!isValidId(id)) return errorResponse("El identificador del instrumento no es válido.");

    const sql = await getDb();
    const [instrument] = await sql`
      DELETE FROM instruments
      WHERE id = ${id}
      RETURNING photo_blob_path
    `;

    if (!instrument) return errorResponse("No se encontró el instrumento.", 404);
    await del(String(instrument.photo_blob_path)).catch((error: unknown) => {
      console.error("No se pudo eliminar la foto del instrumento:", error);
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("No se pudo eliminar el instrumento:", error);
    return errorResponse("No se pudo eliminar el instrumento.", 500);
  }
}