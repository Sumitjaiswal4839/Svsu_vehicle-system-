import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  configure: vi.fn(),
  upload: vi.fn(),
  destroy: vi.fn(),
  privateDownloadUrl: vi.fn(),
}));

vi.mock('cloudinary', () => ({
  v2: {
    config: mocks.configure,
    uploader: {
      upload: mocks.upload,
      destroy: mocks.destroy,
    },
    utils: {
      private_download_url: mocks.privateDownloadUrl,
    },
  },
}));

import {
  deletePhoto,
  isExistingPhotoInput,
  resolvePhotoUrl,
  uploadPhoto,
} from './cloudinary';

describe('Cloudinary photo storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CLOUDINARY_CLOUD_NAME = 'test-cloud';
    process.env.CLOUDINARY_API_KEY = 'test-key';
    process.env.CLOUDINARY_API_SECRET = 'test-secret';
    mocks.upload.mockResolvedValue({
      public_id: 'svsu/profile/photo-id',
      format: 'jpg',
    });
    mocks.destroy.mockResolvedValue({ result: 'ok' });
    mocks.privateDownloadUrl.mockReturnValue(
      'https://api.cloudinary.com/v1_1/test-cloud/image/download?public_id=svsu%2Fprofile%2Fphoto-id&format=jpg&expires_at=123'
    );
  });

  it('uploads photos as authenticated assets and stores only an internal reference', async () => {
    const url = await uploadPhoto(
      `data:image/jpeg;base64,${Buffer.from('test-image').toString('base64')}`,
      'Profile selfie'
    );

    expect(url).toBe('cloudinary://svsu/profile/photo-id.jpg');
    expect(mocks.upload).toHaveBeenCalledWith(
      expect.stringMatching(/^data:image\/jpeg;base64,/),
      expect.objectContaining({
        folder: 'svsu/profileselfie',
        overwrite: false,
        resource_type: 'image',
        type: 'authenticated',
        public_id: expect.any(String),
      })
    );
  });

  it('creates short-lived signed URLs only when a stored photo is returned', async () => {
    await expect(resolvePhotoUrl('cloudinary://svsu/profile/photo-id.jpg')).resolves.toContain(
      '/image/download?'
    );

    expect(mocks.privateDownloadUrl).toHaveBeenCalledWith(
      'svsu/profile/photo-id',
      'jpg',
      expect.objectContaining({
        resource_type: 'image',
        type: 'authenticated',
        attachment: false,
        expires_at: expect.any(Number),
      })
    );
    await expect(resolvePhotoUrl('https://legacy.example/photo.jpg')).resolves.toBe(
      'https://legacy.example/photo.jpg'
    );
  });

  it('recognizes the existing signed image during a profile update', () => {
    expect(
      isExistingPhotoInput(
        'https://api.cloudinary.com/v1_1/test-cloud/image/download?public_id=svsu%2Fprofile%2Fphoto-id&format=jpg&expires_at=123',
        'cloudinary://svsu/profile/photo-id.jpg'
      )
    ).toBe(true);
    expect(
      isExistingPhotoInput(
        'https://api.cloudinary.com/v1_1/test-cloud/image/download?public_id=svsu%2Fprofile%2Fother&format=jpg&expires_at=123',
        'cloudinary://svsu/profile/photo-id.jpg'
      )
    ).toBe(false);
  });

  it('rejects non-image data before contacting Cloudinary', async () => {
    await expect(uploadPhoto('data:text/plain;base64,dGVzdA==', 'profile')).rejects.toThrow(
      'Photo must be a base64 JPEG, PNG, or WebP image.'
    );
    expect(mocks.upload).not.toHaveBeenCalled();
  });

  it('deletes only assets in this Cloudinary account and application folder', async () => {
    await deletePhoto(
      'cloudinary://svsu/profile/photo-id.jpg'
    );
    await deletePhoto('https://example.com/svsu/profile/photo.jpg');

    expect(mocks.destroy).toHaveBeenCalledTimes(1);
    expect(mocks.destroy).toHaveBeenCalledWith('svsu/profile/photo-id', {
      resource_type: 'image',
      type: 'authenticated',
      invalidate: true,
    });
  });

  it('normalizes plain object rejections from the Cloudinary SDK into Error instances', async () => {
    mocks.upload.mockRejectedValueOnce({
      message: 'Invalid cloud_name demo',
      name: 'Error',
      http_code: 401,
    });

    await expect(
      uploadPhoto(
        `data:image/jpeg;base64,${Buffer.from('test-image').toString('base64')}`,
        'profile'
      )
    ).rejects.toThrow('Invalid cloud_name demo');
  });

  it('trims accidental leading or trailing whitespace in Cloudinary credentials', async () => {
    process.env.CLOUDINARY_CLOUD_NAME = '  test-cloud \n';
    process.env.CLOUDINARY_API_KEY = ' test-key ';
    process.env.CLOUDINARY_API_SECRET = ' test-secret ';

    await uploadPhoto(
      `data:image/jpeg;base64,${Buffer.from('test-image').toString('base64')}`,
      'profile'
    );

    expect(mocks.configure).toHaveBeenCalledWith({
      cloud_name: 'test-cloud',
      api_key: 'test-key',
      api_secret: 'test-secret',
    });
  });
});
