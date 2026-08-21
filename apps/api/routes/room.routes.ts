import { basename } from "node:path";

import { put } from "@vercel/blob";
import { Hono } from "hono";

import { prisma } from "../db/prisma.js";
import { rateLimit } from "../middleware/security.js";

const roomRouter = new Hono();

const MAX_FILE_SIZE = Number(process.env.MAX_FILE_SIZE ?? 25 * 1024 * 1024);

const FILE_EXPIRY_MS = 10 * 60 * 60 * 1000;

const generateCode = (): string => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

const isValidCode = (code: string): boolean => {
  return /^\d{6}$/.test(code);
};

const safeName = (name: string): string => {
  return (
    basename(name)
      .replace(/[\\/\0]/g, "_")
      .trim() || "file"
  );
};

/* -------------------- CREATE ROOM -------------------- */

roomRouter.post("/", rateLimit("room:create", 60_000, 5), async (c) => {
  let code = generateCode();

  // Make sure generated code is unique
  while (
    await prisma.room.findUnique({
      where: { code },
    })
  ) {
    code = generateCode();
  }

  const room = await prisma.room.create({
    data: {
      code,
    },
  });

  return c.json(
    {
      code: room.code,
    },
    201,
  );
});

/* -------------------- JOIN ROOM -------------------- */

roomRouter.post("/join", rateLimit("room:join", 60_000, 20), async (c) => {
  const body: unknown = await c.req.json().catch(() => null);

  if (
    typeof body !== "object" ||
    body === null ||
    !("code" in body) ||
    typeof body.code !== "string"
  ) {
    return c.json({ error: "Invalid room code" }, 400);
  }

  const code = body.code;

  if (!isValidCode(code)) {
    return c.json({ error: "Invalid room code" }, 400);
  }

  const room = await prisma.room.findUnique({
    where: { code },
  });

  if (!room) {
    return c.json({ error: "Room not found" }, 404);
  }

  return c.json({
    code: room.code,
  });
});

/* -------------------- GET ROOM FILES -------------------- */

roomRouter.get(
  "/:code/files",
  rateLimit("room:files", 60_000, 120),
  async (c) => {
    const code = c.req.param("code");

    if (!isValidCode(code)) {
      return c.json({ error: "Invalid room code" }, 400);
    }

    const room = await prisma.room.findUnique({
      where: { code },
    });

    if (!room) {
      return c.json({ error: "Room not found" }, 404);
    }

    const files = await prisma.file.findMany({
      where: {
        roomId: room.id,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const fileResponse = files.map((file) => ({
      id: file.id,
      name: file.name,
      roomId: file.roomId,
      size: file.size,
      createdAt: file.createdAt,
      expiresAt: file.expiresAt,
    }));

    return c.json(fileResponse);
  },
);

/* -------------------- UPLOAD FILE -------------------- */

roomRouter.post(
  "/:code/upload",
  rateLimit("room:upload", 60_000, 10),
  async (c) => {
    const code = c.req.param("code");

    if (!isValidCode(code)) {
      return c.json({ error: "Invalid room code" }, 400);
    }

    const room = await prisma.room.findUnique({
      where: { code },
    });

    if (!room) {
      return c.json({ error: "Room not found" }, 404);
    }

    const body = await c.req.parseBody();
    const uploadFile = body.file;

    /*
     * Hono parseBody() can return:
     * - string
     * - File
     * - undefined
     *
     * This File is the Web API File, NOT Prisma's File model.
     */
    if (!(uploadFile instanceof File)) {
      return c.json({ error: "No file provided" }, 400);
    }

    if (uploadFile.size > MAX_FILE_SIZE) {
      return c.json(
        {
          error: `File exceeds the ${MAX_FILE_SIZE} byte size limit`,
        },
        413,
      );
    }

    const blobPath = `send-anything/${safeName(uploadFile.name)}`;

    let blobUrl: string;

    try {
      const blob = await put(blobPath, uploadFile, {
        access: "public",
        addRandomSuffix: true,
      });

      blobUrl = blob.url;
    } catch (error: unknown) {
      console.error("Vercel Blob upload failed:", error);

      return c.json(
        {
          error: "Upload failed. Please try again.",
        },
        500,
      );
    }

    const now = new Date();

    const fileInfo = await prisma.file.create({
      data: {
        name: uploadFile.name,
        blobPath,
        blobUrl,
        roomId: room.id,
        size: uploadFile.size,
        createdAt: now,
        expiresAt: new Date(now.getTime() + FILE_EXPIRY_MS),
      },
    });

    const fileResponse = {
      id: fileInfo.id,
      name: fileInfo.name,
      roomId: fileInfo.roomId,
      size: fileInfo.size,
      createdAt: fileInfo.createdAt,
      expiresAt: fileInfo.expiresAt,
    };

    return c.json(fileResponse, 201);
  },
);

/* -------------------- DOWNLOAD FILE -------------------- */

roomRouter.get("/files/:id/download", async (c) => {
  const id = c.req.param("id");

  const file = await prisma.file.findUnique({
    where: { id },
  });

  if (!file) {
    return c.json({ error: "File not found" }, 404);
  }

  let response: Response;

  try {
    response = await fetch(file.blobUrl);
  } catch (error: unknown) {
    console.error("Failed to fetch blob:", error);

    return c.json({ error: "Failed to fetch file" }, 500);
  }

  if (!response.ok) {
    return c.json({ error: "Failed to fetch file" }, 500);
  }

  const headers = new Headers();

  /*
   * Use RFC 5987 filename* so filenames containing
   * spaces/unicode/special characters work correctly.
   */
  headers.set(
    "Content-Disposition",
    `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
  );

  headers.set(
    "Content-Type",
    response.headers.get("content-type") ?? "application/octet-stream",
  );

  if (response.headers.has("content-length")) {
    headers.set("Content-Length", response.headers.get("content-length")!);
  }

  return new Response(response.body, {
    status: 200,
    headers,
  });
});

export default roomRouter;
