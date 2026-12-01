import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

const configuredEndpoint = process.env.MINIO_PUBLIC_ENDPOINT || process.env.MINIO_ENDPOINT || "https://storage.wootech.com.br";
const endpoint = configuredEndpoint.replace(/^https?:\/\/mypanel\.wootech\.com\.br/i, "https://storage.wootech.com.br").replace(/\/$/, "");
const region = process.env.MINIO_REGION || "us-east-1";
const accessKeyId = process.env.MINIO_ACCESS_KEY || "";
const secretAccessKey = process.env.MINIO_SECRET_KEY || "";
const bucketName = process.env.MINIO_BUCKET_NAME === "homecare" ? "homecare-uploads" : (process.env.MINIO_BUCKET_NAME || "homecare-uploads");

export const s3Client = new S3Client({
  endpoint,
  region,
  credentials: { accessKeyId, secretAccessKey },
  forcePathStyle: true,
});

export const getUploadPresignedUrl = async (objectKey: string, mimeType: string) => {
  const command = new PutObjectCommand({ Bucket: bucketName, Key: objectKey, ContentType: mimeType });
  const uploadUrl = await getSignedUrl(s3Client, command, { expiresIn: 900 });
  return { uploadUrl, objectKey };
};

export const getDownloadPresignedUrl = async (objectKey: string) => {
  const command = new GetObjectCommand({ Bucket: bucketName, Key: objectKey });
  return getSignedUrl(s3Client, command, { expiresIn: 300 });
};

export const uploadBuffer = async (fileName: string, buffer: Buffer, mimeType: string) => {
  const command = new PutObjectCommand({ Bucket: bucketName, Key: fileName, Body: buffer, ContentType: mimeType });
  await s3Client.send(command);
  return fileName;
};
