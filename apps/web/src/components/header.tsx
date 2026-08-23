"use client";

import { useEffect, useState } from "react";
import { Send, Server, ServerOff } from "lucide-react";
import { fetchHealth } from "@/lib/api";
import { cn } from "@/lib/utils";

export function Header() {
  const [online, setOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;

    const check = async () => {
      const isOnline = await fetchHealth();
      if (!cancelled) setOnline(isOnline);
    };

    check();
    const interval = setInterval(check, 60 * 1000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  const StatusIcon = online === null ? null : online ? Server : ServerOff;

  return (
    <header className="border-border/60 sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
      <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="bg-primary flex size-7 items-center justify-center rounded-md text-primary-foreground">
            <Send size={14} />
          </div>
          <span className="font-semibold tracking-tight">Send Anything</span>
        </div>

        <div
          className={cn(
            "flex items-center gap-1.5 text-xs",
            online === null && "text-muted-foreground",
            online === true && "text-emerald-600 dark:text-emerald-400",
            online === false && "text-destructive",
          )}
          title={
            online === null
              ? "Checking server..."
              : online
                ? "Server online"
                : "Server offline"
          }
        >
          {StatusIcon && <StatusIcon size={14} />}
          <span>
            {online === null ? "Connecting..." : online ? "Online" : "Offline"}
          </span>
        </div>
      </div>
    </header>
  );
}
