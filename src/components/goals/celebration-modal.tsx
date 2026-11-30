"use client";

import { useEffect, useRef, useState } from "react";
import { PartyPopper, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import type { Goal } from "@/lib/types";
import { useSignedUrl } from "./hooks";

export function CelebrationModal({ goal, onClose }: { goal: Goal | null; onClose(): void }) {
  const url = useSignedUrl(goal?.celebration_media_path ?? null);
  const mediaRef = useRef<HTMLAudioElement & HTMLVideoElement>(null);
  const [blocked, setBlocked] = useState(false);

  const play = (restart = false) => {
    const media = mediaRef.current;
    if (!media) return;
    if (restart) media.currentTime = 0;
    media.play().then(() => setBlocked(false), () => setBlocked(true));
  };

  useEffect(() => {
    setBlocked(false);
    if (url) play();
  }, [url]);

  return (
    <Modal
      open={goal !== null}
      title="¡Meta cumplida!"
      onClose={onClose}
      footer={
        <>
          {goal?.celebration_media_path && (
            <Button variant="secondary" onClick={() => play(true)} disabled={!url}>
              <RotateCcw className="size-4" /> Repetir
            </Button>
          )}
          <Button variant="accent" onClick={onClose}>Seguir avanzando</Button>
        </>
      }
    >
      {goal && (
        <div className="relative overflow-hidden rounded-2xl border border-pulse/30 bg-gradient-to-br from-pulse/15 via-abyss to-nebula/15 p-5 text-center shadow-[0_0_40px_-12px_rgba(255,61,142,0.6)]">
          <span className="mx-auto mb-3 flex size-14 items-center justify-center rounded-full bg-pulse/20 text-pulse shadow-[0_0_24px_rgba(255,61,142,0.5)]">
            <PartyPopper className="size-7" />
          </span>
          <p className="font-display text-2xl font-semibold text-fg">{goal.title}</p>
          {goal.motivation_note && (
            <blockquote className="mx-auto mt-3 max-w-md text-base italic leading-relaxed text-fg/90">“{goal.motivation_note}”</blockquote>
          )}
          {goal.celebration_media_path && (
            <div className="mt-4">
              {!url ? (
                <p className="text-sm text-muted">Cargando tu recompensa…</p>
              ) : goal.celebration_media_type === "video" ? (
                <video ref={mediaRef} src={url} controls playsInline className="mx-auto max-h-72 w-full rounded-xl bg-deep" />
              ) : (
                <audio ref={mediaRef} src={url} controls className="mx-auto w-full" />
              )}
              {blocked && (
                <Button size="sm" variant="primary" className="mt-3" onClick={() => play()}>
                  <Play className="size-4" /> Reproducir recompensa
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
