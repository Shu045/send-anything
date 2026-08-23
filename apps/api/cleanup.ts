import { del } from "@vercel/blob";
import { prisma } from "./db/prisma.js";

export async function cleanupExpiredFiles(): Promise<void> {
  const expired = await prisma.file.findMany({
    where: {
      expiresAt: {
        lt: new Date(),
      },
    },
  });

  const deletedIds: string[] = [];

  for (const file of expired) {
    if (!file.blobUrl) {
      deletedIds.push(file.id);
      continue;
    }

    try {
      // Delete from Vercel Blob
      await del(file.blobUrl);

      // Only delete DB record if Blob deletion succeeded
      deletedIds.push(file.id);
    } catch (error) {
      console.error(`Failed to delete Blob for file ${file.id}:`, error);
    }
  }

  if (deletedIds.length > 0) {
    await prisma.file.deleteMany({
      where: {
        id: {
          in: deletedIds,
        },
      },
    });
  }
}

export function startCleanupLoop(intervalMs = 60 * 60 * 1000): void {
  setInterval(() => {
    cleanupExpiredFiles().catch((error) => {
      console.error("Cleanup failed:", error);
    }); 
  }, intervalMs);
}
