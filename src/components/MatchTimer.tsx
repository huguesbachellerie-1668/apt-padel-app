'use client';

import { useState, useEffect, useRef } from 'react';
import { Timer, Bell, Play, Pause, RotateCcw } from 'lucide-react';

export default function MatchTimer({ initialMinutes }: { initialMinutes: number }) {
  const [timeLeft, setTimeLeft] = useState(initialMinutes * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [endTime, setEndTime] = useState<number | null>(null);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const requestWakeLock = async () => {
    try {
      const nav = navigator as Navigator & { wakeLock?: { request: (type: string) => Promise<{ release: () => Promise<void> }> } };
      if (nav.wakeLock) {
        if (!wakeLockRef.current) {
          wakeLockRef.current = await nav.wakeLock.request('screen');
        }
      }
    } catch (err) {
      console.error("Wake Lock request failed", err);
    }
  };

  const releaseWakeLock = () => {
    if (wakeLockRef.current !== null) {
      try {
        wakeLockRef.current.release().then(() => {
          wakeLockRef.current = null;
        });
      } catch (err) {
        console.error("Wake Lock release failed", err);
      }
    }
  };

  const initAudio = () => {
    try {
      if (!audioCtxRef.current) {
        const win = window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext };
        const AudioCtx = window.AudioContext || win.webkitAudioContext;
        audioCtxRef.current = new AudioCtx();
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
    } catch (e) {
      console.error("Audio Web API init failed", e);
    }
  };

  const playBeep = () => {
    try {
      const audioCtx = audioCtxRef.current;
      if (!audioCtx) return;
      if (audioCtx.state === 'suspended') {
        audioCtx.resume();
      }

      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      // Alarm tone
      oscillator.type = 'square';

      // 5 repeated loud beeps
      for (let i = 0; i < 5; i++) {
        const t = audioCtx.currentTime + i * 0.6;
        oscillator.frequency.setValueAtTime(880, t);
        oscillator.frequency.setValueAtTime(1318.51, t + 0.2);

        gainNode.gain.setValueAtTime(1, t);
        gainNode.gain.setValueAtTime(1, t + 0.4);
        gainNode.gain.linearRampToValueAtTime(0.001, t + 0.5);
      }

      oscillator.start(audioCtx.currentTime);
      oscillator.stop(audioCtx.currentTime + 3);
    } catch (e) {
      console.error("Audio Web API play failed", e);
    }
  };

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isRunning) {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [isRunning]);

  useEffect(() => {
    if (isRunning && endTime) {
      timerRef.current = setInterval(() => {
        const now = Date.now();
        const remaining = Math.max(0, Math.floor((endTime - now) / 1000));
        setTimeLeft(remaining);

        if (remaining <= 0) {
          clearInterval(timerRef.current!);
          setIsRunning(false);
          setEndTime(null);
          releaseWakeLock();
          playBeep();
        }
      }, 500);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning, endTime]);

  const toggleStartPause = () => {
    initAudio();

    if (isRunning) {
      setIsRunning(false);
      setEndTime(null);
      releaseWakeLock();
    } else {
      setIsRunning(true);
      setEndTime(Date.now() + timeLeft * 1000);
      requestWakeLock();
    }
  };

  const stopTimer = () => {
    setIsRunning(false);
    setEndTime(null);
    setTimeLeft(initialMinutes * 60);
    releaseWakeLock();
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div
      className="rounded-[20px] px-5 py-4 flex flex-wrap items-center justify-between gap-3.5 text-white"
      style={{ background: 'linear-gradient(135deg, #0E223D, #173661)' }}
    >
      <div>
        <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#93D5FF]">
          <span>Chronomètre officiel</span>
          <button
            type="button"
            onClick={() => { initAudio(); setTimeout(playBeep, 100); }}
            className="inline-flex items-center gap-1 text-[10px] bg-white/10 hover:bg-white/20 border border-white/15 px-2 py-0.5 rounded-full text-white/80 cursor-pointer"
            title="Tester le volume"
          >
            <Bell size={10} />
            <span>Test bip</span>
          </button>
        </div>
        <div
          className={`font-display font-extrabold leading-none tracking-[0.04em] tabular-nums mt-1 ${
            timeLeft === 0 ? 'text-red-400 animate-pulse text-[52px]' : 'text-white text-[46px]'
          }`}
        >
          {formatTime(timeLeft)}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!isRunning ? (
          <button
            type="button"
            onClick={toggleStartPause}
            className="pro-btn pro-btn-primary pro-btn-sm cursor-pointer"
          >
            <Play size={14} className="fill-current" />
            <span>Démarrer</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleStartPause}
            className="pro-btn pro-btn-primary pro-btn-sm cursor-pointer"
          >
            <Pause size={14} className="fill-current" />
            <span>Pause</span>
          </button>
        )}
        <button
          type="button"
          onClick={stopTimer}
          className="pro-btn pro-btn-sm cursor-pointer"
          style={{ background: 'rgba(255,255,255,0.1)', color: '#fff', border: '1px solid rgba(255,255,255,0.2)' }}
          title="Réinitialiser"
        >
          <RotateCcw size={14} />
          <span>Réinitialiser</span>
        </button>
      </div>
    </div>
  );
}
