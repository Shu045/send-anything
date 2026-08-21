"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Send, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/header";
import { createRoom, joinRoom } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setBusy("create");
    setError(null);
    try {
      const { code } = await createRoom();
      router.push(`/room/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create room");
      setBusy(null);
    }
  };

  const handleJoin = async () => {
    if (!/^\d{6}$/.test(code)) {
      setError("Enter the 6-digit room code");
      return;
    }
    setBusy("join");
    setError(null);
    try {
      await joinRoom(code);
      router.push(`/room/${code}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join room");
      setBusy(null);
    }
  };

  return (
    <div className="min-h-screen">
      <Header />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 py-16">
        <div className="mb-10 text-center">
          <div className="bg-primary mx-auto mb-4 flex size-12 items-center justify-center rounded-xl text-primary-foreground">
            <Send size={22} />
          </div>
          <h1 className="text-4xl font-semibold tracking-tight">Send Anything</h1>
          <p className="mt-2 max-w-md text-sm text-muted-foreground">
            Create a private room, share the 6-digit code, and exchange files
            that expire after 24 hours.
          </p>
        </div>

        <div className="border-border w-full max-w-md rounded-xl border p-6">
          <Button
            className="h-10 w-full"
            disabled={busy !== null}
            onClick={handleCreate}
          >
            <Sparkles size={16} />
            {busy === "create" ? "Creating room..." : "Create a new room"}
          </Button>

          <div className="my-5 flex items-center gap-3">
            <div className="bg-border h-px flex-1" />
            <span className="text-muted-foreground text-xs">or join with a code</span>
            <div className="bg-border h-px flex-1" />
          </div>

          <div className="flex gap-2">
            <input
              className="border-input bg-background ring-ring/50 h-10 min-w-0 flex-1 rounded-lg border px-3 text-sm tracking-[0.3em] outline-none focus-visible:ring-3"
              placeholder="000000"
              maxLength={6}
              inputMode="numeric"
              pattern="\d*"
              value={code}
              disabled={busy !== null}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, ""));
                setError(null);
              }}
              onKeyDown={(e) => e.key === "Enter" && handleJoin()}
            />
            <Button
              variant="secondary"
              className="h-10"
              disabled={busy !== null}
              onClick={handleJoin}
            >
              <KeyRound size={16} />
              {busy === "join" ? "Joining..." : "Join"}
            </Button>
          </div>

          {error && <p className="mt-3 text-sm text-destructive">{error}</p>}
        </div>
      </main>
    </div>
  );
}