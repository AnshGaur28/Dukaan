const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const ApiError = require('../../lib/apiError');
const env = require('../../config/env');

const LOCAL_DIR = path.join(__dirname, '../../../uploads');
const s3 = env.UPLOADS_BUCKET && new S3Client({ region: env.AWS_REGION, forcePathStyle: Boolean(env.AWS_ENDPOINT_URL) });

// The first bytes say what a file really is. Its name and type can be made up.
const TYPES = [
  { type: 'image/jpeg', extension: 'jpg', matches: (file) => file.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) },
  { type: 'image/png', extension: 'png', matches: (file) => file.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) },
  { type: 'image/webp', extension: 'webp', matches: (file) => file.toString('latin1', 0, 4) === 'RIFF' && file.toString('latin1', 8, 12) === 'WEBP' },
];

/** Stores an image and returns its address. In AWS, CloudFront serves /media from the bucket. */
const saveImage = async (file) => {
  const found = file && TYPES.find(({ matches }) => matches(file));
  if (!found) throw ApiError.badRequest('Please upload a JPEG, PNG or WebP image');
  const key = `products/${randomUUID()}.${found.extension}`;

  if (s3) {
    await s3.send(
      new PutObjectCommand({
        Bucket: env.UPLOADS_BUCKET,
        Key: `media/${key}`,
        Body: file,
        ContentType: found.type,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  } else {
    await fs.mkdir(path.join(LOCAL_DIR, 'products'), { recursive: true });
    await fs.writeFile(path.join(LOCAL_DIR, key), file);
  }
  return `/media/${key}`;
};

module.exports = { saveImage, LOCAL_DIR };
