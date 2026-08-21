import { prisma } from "./db/prisma";

async function getAllRooms() {
  const rooms = await prisma.room.findMany();
  return rooms;
}

console.log(await getAllRooms());
