import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'crypto';

const MAX_IMAGE_BYTES = 9 * 1024 * 1024;
const PHOTO_FOLDER = 'svsu';
const PHOTO_REFERENCE_PREFIX = 'cloudinary://';
const PHOTO_LINK_TTL_SECONDS = 5 * 60;

type PhotoFields = {
  photo?: string | null;
  photoUrl?: string | null;
  visitorPhoto?: string | null;
};

type ProfilePhotoFields = {
  rcPhoto?: string | null;
  idCardFront?: string | null;
  idCardBack?: string | null;
  profilePhoto?: string | null;
};

function configureCloudinary() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new Error('Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.');
  }

  cloudinary.config({ cloud_name: cloudName, api_key: apiKey, api_secret: apiSecret });
  return cloudName;
}

export async function uploadPhoto(dataUri: string, category: string): Promise<string> {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z\d+/]+={0,2})$/i.exec(dataUri);
  if (!match) {
    throw new Error('Photo must be a base64 JPEG, PNG, or WebP image.');
  }

  const image = Buffer.from(match[2], 'base64');
  if (image.byteLength === 0 || image.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Photo must be smaller than 9 MB. Please choose or capture a smaller image.');
  }

  configureCloudinary();
  const safeCategory = category.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'photo';
  try {
    const result = await cloudinary.uploader.upload(dataUri, {
      folder: `${PHOTO_FOLDER}/${safeCategory}`,
      public_id: randomUUID(),
      overwrite: false,
      resource_type: 'image',
      type: 'authenticated',
    });

    return `${PHOTO_REFERENCE_PREFIX}${result.public_id}.${result.format}`;
  } catch (error: unknown) {
    if (error instanceof Error) throw error;
    const message =
      typeof error === 'object' &&
      error !== null &&
      'message' in error &&
      typeof error.message === 'string'
        ? error.message
        : 'Check Cloudinary configuration and try again.';
    throw new Error(message);
  }
}

export async function resolvePhotoUrl(photo: string | null | undefined): Promise<string | null | undefined> {
  if (!photo || !photo.startsWith(PHOTO_REFERENCE_PREFIX)) return photo;

  const asset = parsePhotoReference(photo);
  if (!asset) throw new Error('Invalid Cloudinary photo reference.');

  configureCloudinary();
  return cloudinary.utils.private_download_url(asset.publicId, asset.format, {
    resource_type: 'image',
    type: 'authenticated',
    expires_at: Math.floor(Date.now() / 1000) + PHOTO_LINK_TTL_SECONDS,
    attachment: false,
  });
}

export async function resolvePhotoFields<T extends PhotoFields>(record: T): Promise<T> {
  const [photo, photoUrl, visitorPhoto] = await Promise.all([
    record.photo === undefined ? undefined : resolvePhotoUrl(record.photo),
    record.photoUrl === undefined ? undefined : resolvePhotoUrl(record.photoUrl),
    record.visitorPhoto === undefined ? undefined : resolvePhotoUrl(record.visitorPhoto),
  ]);

  return {
    ...record,
    ...(record.photo === undefined ? {} : { photo }),
    ...(record.photoUrl === undefined ? {} : { photoUrl }),
    ...(record.visitorPhoto === undefined ? {} : { visitorPhoto }),
  };
}

export async function resolveProfilePhotoFields<T extends ProfilePhotoFields>(profile: T): Promise<T> {
  const [rcPhoto, idCardFront, idCardBack, profilePhoto] = await Promise.all([
    profile.rcPhoto === undefined ? undefined : resolvePhotoUrl(profile.rcPhoto),
    profile.idCardFront === undefined ? undefined : resolvePhotoUrl(profile.idCardFront),
    profile.idCardBack === undefined ? undefined : resolvePhotoUrl(profile.idCardBack),
    profile.profilePhoto === undefined ? undefined : resolvePhotoUrl(profile.profilePhoto),
  ]);

  return {
    ...profile,
    ...(profile.rcPhoto === undefined ? {} : { rcPhoto }),
    ...(profile.idCardFront === undefined ? {} : { idCardFront }),
    ...(profile.idCardBack === undefined ? {} : { idCardBack }),
    ...(profile.profilePhoto === undefined ? {} : { profilePhoto }),
  };
}

export function isExistingPhotoInput(input: string, existingPhoto: string | null | undefined): boolean {
  if (!existingPhoto) return false;
  if (input === existingPhoto) return true;
  if (!existingPhoto.startsWith(PHOTO_REFERENCE_PREFIX)) return false;

  try {
    const asset = parsePhotoReference(existingPhoto);
    const url = new URL(input);
    return !!asset &&
      url.hostname === 'api.cloudinary.com' &&
      url.searchParams.get('public_id') === asset.publicId &&
      url.searchParams.get('format') === asset.format;
  } catch {
    return false;
  }
}

export async function deletePhoto(photoReference: string): Promise<void> {
  const asset = parsePhotoReference(photoReference);
  if (!asset) return;

  try {
    configureCloudinary();
    const result = await cloudinary.uploader.destroy(asset.publicId, {
      resource_type: 'image',
      type: 'authenticated',
      invalidate: true,
    });
    if (result.result !== 'ok' && result.result !== 'not found') {
      throw new Error(`Cloudinary deletion failed: ${result.result}`);
    }
  } catch (error) {
    console.error('Error deleting Cloudinary photo:', error);
  }
}

function parsePhotoReference(reference: string): { publicId: string; format: string } | null {
  const match = /^cloudinary:\/\/(svsu\/[A-Za-z0-9/_-]+)\.(jpe?g|png|webp|avif)$/i.exec(reference);
  return match ? { publicId: match[1], format: match[2] } : null;
}
