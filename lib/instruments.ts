export interface Instrument {
  id: string;
  loaded_by: string;
  instrument_name: string;
  part_number: string;
  serial_number: string;
  photo_url: string;
  photo_blob_path: string;
  created_at: string;
  updated_at: string;
}

export const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

export const ALLOWED_PHOTO_TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;

export function isValidId(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}