

export interface File {
  id: String;
  roomId: String;
  name: string;
  blobPath: string;
  blobUrl: string;
  size: number;
  createdAt: Date;
  expiresAt: Date;
}

