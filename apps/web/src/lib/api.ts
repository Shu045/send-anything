
export interface FileInfo {
  id: string;
  name: string;
  size: number;
  createdAt: string;
  expiresAt: string;
}

export const API_BASE = process.env.NEXT_PUBLIC_API_URL + "/api";

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;

    try {
      const body = await res.json();

      if (body?.error) {
        message = body.error;
      }
    } catch {
      // ignore
    }

    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export function createRoom(): Promise<{ code: string }> {
  return fetch(`${API_BASE}/room`, {
    method: "POST",
  }).then(handle<{ code: string }>);
}

export async function handleDownload(id: string): Promise<Blob> {
  const res = await fetch(`${API_BASE}/room/files/${id}/download`, {
    method: "GET",
  });

  if (!res.ok) {
    let message = `Download failed (${res.status})`;

    try {
      const body = await res.json();

      if (body?.error) {
        message = body.error;
      }
    } catch {
      // Response wasn't JSON
    }

    throw new Error(message);
  }

  return res.blob();
}

export function joinRoom(code: string): Promise<{ code: string }> {
  return fetch(`${API_BASE}/room/join`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ code }),
  }).then(handle<{ code: string }>);
}

export function fetchFiles(code: string): Promise<FileInfo[]> {
  return fetch(`${API_BASE}/room/${code}/files`).then(handle<FileInfo[]>);
}

export async function fetchHealth(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    return res.ok;
  } catch {
    return false;
  }
}

export function uploadFile(
  code: string,
  file: File,
  onProgress?: (percent: number) => void,
): Promise<FileInfo> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append("file", file);

    const xhr = new XMLHttpRequest();

    xhr.open("POST", `${API_BASE}/room/${code}/upload`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress?.(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as FileInfo);
        } catch {
          reject(new Error("Invalid server response"));
        }
      } else {
        let message = `Upload failed (${xhr.status})`;

        try {
          const body = JSON.parse(xhr.responseText);

          if (body?.error) {
            message = body.error;
          }
        } catch {
          // ignore
        }

        reject(new Error(message));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Upload failed: network error"));
    };

    xhr.send(formData);
  });
}
