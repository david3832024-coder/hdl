import { useEffect, useRef } from "react";
import Phaser from "phaser";
import { CommandoScene, type ProgressPayload } from "./CommandoScene";

type PhaserGameProps = {
  playerName?: string;
  onProgress: (payload: ProgressPayload) => void;
};

export function PhaserGame({ playerName, onProgress }: PhaserGameProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onProgressRef = useRef(onProgress);

  useEffect(() => {
    onProgressRef.current = onProgress;
  }, [onProgress]);

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const scene = new CommandoScene({
      playerName,
      onProgress: (payload) => onProgressRef.current(payload)
    });

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: 960,
      height: 540,
      backgroundColor: "#08110e",
      pixelArt: false,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
      },
      physics: {
        default: "arcade",
        arcade: {
          gravity: { y: 1050, x: 0 },
          debug: false
        }
      },
      scene
    });

    return () => {
      game.destroy(true);
    };
  }, [playerName]);

  return <div className="game-canvas-shell" ref={containerRef} />;
}
