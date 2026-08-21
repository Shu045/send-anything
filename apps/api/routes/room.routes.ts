import { basename } from "node:path";

import { put } from "@vercel/blob";
import { Hono } from "hono";

import { rateLimit } from "../middleware/security";
import { prisma } from "../db/prisma";
import type { File } from "../generated/prisma/client";

const roomRouter = new Hono();

const MAX_FILE_SIZE = Number(process.env.MAX_FILE_SIZE ?? 25 * 1024 * 1024);

const generateCode = () =>
  Math.floor(100000 + Math.random() * 900000).toString();

const isValidCode = (code: string) => /^\d{6}$/.test(code);

const safeName = (name: string) =>
  basename(name)
    .replace(/[\\/\0]/g, "_")
    .trim() || "file";

/* -------------------- CREATE ROOM -------------------- */

roomRouter.post("/", rateLimit("room:create", 60_000, 5), async (c) => {
  let code = generateCode();

  // Make sure the generated code is unique
  while (
    await prisma.room.findUnique({
      where: {
        code,
      },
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
  const body = await c.req.json().catch(() => null);

  const code = body?.code;

  if (typeof code !== "string" || !isValidCode(code)) {
    return c.json({ error: "Invalid room code" }, 400);
  }

  const room = await prisma.room.findUnique({
    where: {
      code,
    },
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
      where: {
        code,
      },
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

    const fileResponse = files.map((file: File) => ({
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
      where: {
        code,
      },
    });

    if (!room) {
      return c.json({ error: "Room not found" }, 404);
    }

    const body = await c.req.parseBody();

    const uploadFile = body["file"];

    if (!(uploadFile instanceof File)) {
      return c.json({ error: "No file provided" }, 400);
    }

    if (uploadFile.size > MAX_FILE_SIZE) {
      return c.json(
        {
          error: "File exceeds the size limit",
        },
        413,
      );
    }

    const folder = "send-anything";

    const blobPath = `${folder}/${safeName(uploadFile.name)}`;

    let blobUrl: string;

    try {
      const blob = await put(blobPath, uploadFile, {
        access: "public",
        addRandomSuffix: true,
      });

      blobUrl = blob.url;
    } catch (e) {
      return c.json(
        {
          error: "Upload failed. Please try again." + e,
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
        expiresAt: new Date(now.getTime() + 10 * 60 * 60 * 1000),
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

roomRouter.get("/files/:id/download", async (c) => {
  const id = c.req.param("id");

  const file = await prisma.file.findUnique({
    where: { id },
  });

  if (!file) {
    return c.json({ error: "File not found" }, 404);
  }

  const response = await fetch(file.blobUrl);

  if (!response.ok) {
    return c.json({ error: "Failed to fetch file" }, 500);
  }

  const headers = new Headers();

  headers.set(
    "Content-Disposition",
    `attachment; filename="${encodeURIComponent(file.name)}"`,
  );
  headers.set(
    "Content-Type",
    response.headers.get("content-type") ?? "application/octet-stream",
  );

  return new Response(response.body, {
    status: 200,
    headers,
  });
});

export default roomRouter;
