"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CloudDownloadIcon,
  Copy,
  FileText,
  RefreshCw,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  Dropzone,
  DropzoneContent,
  DropzoneEmptyState,
} from "@/components/File-Drag-Drop";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import {
  API_BASE,
  fetchFiles,
  handleDownload,
  uploadFile,
  type FileInfo,
} from "@/lib/api";
import { formatBytes, formatDateTime, timeUntil } from "@/lib/format";
import { cn } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

function ExpiryBadge({ expiresAt, now }: { expiresAt: string; now: number }) {
  const expired = new Date(expiresAt).getTime() <= now;

  if (expired) {
    return (
      <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive">
        Expired
      </span>
    );
  }

  return (
    <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
      Expires in {timeUntil(expiresAt)}
    </span>
  );
}

export default function Room({ code }: { code: string }) {
  const router = useRouter();
  const [files, setFiles] = useState<FileInfo[]>([]);
  const [selected, setSelected] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    let cancelled = false;

    fetchFiles(code)
      .then((data) => {
        if (cancelled) return;
        setFiles(
          data.sort(
            (a, b) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          ),
        );
        setError(null);
      })
      .catch(() => {
        if (cancelled) return;
        setNotFound(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [code]);

  const refreshFiles = useCallback(async () => {
    try {
      const data = await fetchFiles(code);
      setFiles(
        data.sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        ),
      );
      setError(null);
    } catch {
      setError("Could not load files. Is the server running?");
    }
  }, [code]);

  const handleUpload = async () => {
    if (!selected || uploading) return;

    setUploading(true);
    setError(null);
    setProgress(0);

    try {
      await uploadFile(code, selected, setProgress);
      setSelected(null);
      await refreshFiles();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (notFound) {
    return (
      <div className="min-h-screen">
        <Header />
        <main className="mx-auto flex w-full max-w-4xl flex-col items-center justify-center px-4 py-24 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">
            Room not found
          </h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            No room exists with code{" "}
            <span className="font-mono font-medium">{code}</span>. Check the
            code or create a new room.
          </p>
          <Button className="mt-6" onClick={() => router.push("/")}>
            <ArrowLeft size={16} />
            Back to start
          </Button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <Header />

      <main className="mx-auto w-full max-w-4xl px-4 py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => router.push("/")}
            >
              <ArrowLeft size={16} />
            </Button>
            <div>
              <h1 className="text-3xl font-semibold tracking-tight">Room</h1>
              <p className="mt-1 text-sm text-muted-foreground">
                Share this code with anyone who should see the files:
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="border-border bg-muted font-mono rounded-lg border px-4 py-2 text-2xl font-semibold tracking-[0.3em]">
              {code}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={handleCopy}
              title="Copy link"
            >
              {copied ? (
                <Check size={16} className="text-emerald-500" />
              ) : (
                <Copy size={16} />
              )}
            </Button>
          </div>
        </div>

        <section className="border-border rounded-xl border p-4">
          <Dropzone
            key={selected?.name}
            src={selected ? [selected] : undefined}
            disabled={uploading}
            maxFiles={1}
            onDrop={(acceptedFiles) => {
              const file = acceptedFiles[0];
              if (file) {
                setSelected(file);
                setError(null);
              }
            }}
          >
            {selected ? (
              <DropzoneContent />
            ) : (
              <DropzoneEmptyState>
                <div className="flex flex-col items-center justify-center">
                  <div className="bg-muted flex size-8 items-center justify-center rounded-md text-muted-foreground">
                    <UploadCloud size={16} />
                  </div>
                  <p className="my-2 w-full truncate text-wrap font-medium text-sm">
                    Upload a file to this room
                  </p>
                  <p className="w-full truncate text-wrap text-muted-foreground text-xs">
                    Drag and drop or click to upload
                  </p>
                </div>
              </DropzoneEmptyState>
            )}
          </Dropzone>

          {selected && (
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{selected.name}</p>
                <p className="text-muted-foreground text-xs">
                  {formatBytes(selected.size)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {uploading && (
                  <div className="bg-muted h-2 w-32 overflow-hidden rounded-full">
                    <div
                      className="bg-primary h-full rounded-full transition-all"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={uploading}
                  onClick={() => setSelected(null)}
                >
                  <Trash2 size={14} className="text-destructive" />
                  <div className="text-destructive">Remove</div>
                </Button>
                <Button size="sm" disabled={uploading} onClick={handleUpload}>
                  {uploading ? "Uploading..." : "Upload"}
                </Button>
              </div>
            </div>
          )}

          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </section>

        <section className="mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-xl font-semibold tracking-tight">
              Files in this room
            </h2>
            <Button
              variant="ghost"
              size="sm"
              onClick={refreshFiles}
              disabled={loading}
            >
              <RefreshCw size={14} className={cn(loading && "animate-spin")} />
              Refresh
            </Button>
          </div>

          {loading ? (
            <p className="text-muted-foreground text-sm">Loading files...</p>
          ) : files.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              No files in this room yet.
            </p>
          ) : (
            <ul className="divide-border divide-y rounded-xl border">
              {files.map((file) => (
                <li key={file.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="bg-muted flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground">
                    <FileText size={16} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{file.name}</p>
                    <p className="text-muted-foreground text-xs">
                      {formatBytes(file.size)} &middot; uploaded{" "}
                      {formatDateTime(file.createdAt)}
                    </p>
                  </div>
                  <ExpiryBadge expiresAt={file.expiresAt} now={now} />
                  {new Date(file.expiresAt).getTime() > now ? (
                    <CloudDownloadIcon
                      size={24}
                      className="cursor-pointer text-muted-foreground hover:text-foreground"
                      onClick={async () => {
                        try {
                          const blob = await handleDownload(file.id);

                          const url = URL.createObjectURL(blob);

                          const a = document.createElement("a");
                          a.href = url;
                          a.download = file.name;

                          document.body.appendChild(a);
                          a.click();
                          a.remove();

                          URL.revokeObjectURL(url);
                        } catch (error) {
                          setError(
                            error instanceof Error
                              ? error.message
                              : "Download failed",
                          );
                        }
                      }}
                    />
                  ) : (
                    <CloudDownloadIcon
                      size={24}
                      className="cursor-not-allowed text-muted-foreground/30"
                    />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <div className="text-destructive/60 mt-5">
          *Uploaded files will be automatically deleted after 10 minutes
        </div>
      </main>
    </div>
  );
}
