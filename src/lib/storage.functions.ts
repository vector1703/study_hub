import { createServerFn } from "@tanstack/react-start";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { z } from "zod";

function getS3Client() {
  const accountId = process.env["R2_ACCOUNT_ID"];
  const accessKeyId = process.env["R2_ACCESS_KEY_ID"];
  const secretAccessKey = process.env["R2_SECRET_ACCESS_KEY"];

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error(
      "Missing R2 environment variables. Ensure R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY are set.",
    );
  }

  return new S3Client({
    region: "auto",
    endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId,
      secretAccessKey,
    },
  });
}

export const getUploadUrl = createServerFn({ method: "POST" })
  .validator((input) =>
    z
      .object({
        path: z.string(),
        contentType: z.string().default("image/jpeg"),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const bucket = process.env["R2_BUCKET_NAME"] || "docko-photos";
    const s3 = getS3Client();

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: data.path,
      ContentType: data.contentType,
    });

    const url = await getSignedUrl(s3, command, { expiresIn: 3600 });
    return { url };
  });

export const getDownloadUrls = createServerFn({ method: "POST" })
  .validator((input) =>
    z
      .object({
        paths: z.array(z.string()),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const bucket = process.env["R2_BUCKET_NAME"] || "docko-photos";
    const s3 = getS3Client();

    const result: Record<string, string> = {};

    await Promise.all(
      data.paths.map(async (path) => {
        const command = new GetObjectCommand({
          Bucket: bucket,
          Key: path,
        });
        const url = await getSignedUrl(s3, command, { expiresIn: 3600 });
        result[path] = url;
      }),
    );

    return result;
  });
