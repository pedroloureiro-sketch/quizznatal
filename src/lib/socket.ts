import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { HostState, PlayerPrivate, PublicState } from '../../shared/types';
import { auth } from './api';

export type Role = 'screen' | 'host' | 'player';
export interface Fx {
  kind: string;
  data: Record<string, any>;
  at: number;
}

/** Desvio do relógio do servidor (ms) — cronómetros centralizados */
let clockOffset = 0;
export const serverNow = () => Date.now() + clockOffset;

async function syncClock(s: Socket) {
  const samples: number[] = [];
  for (let i = 0; i < 4; i++) {
    const t0 = Date.now();
    const st: number = await new Promise((r) => s.timeout(3000).emit('time', t0, (_e: unknown, v: number) => r(v ?? Date.now())));
    const t1 = Date.now();
    samples.push(st - (t0 + t1) / 2);
  }
  samples.sort((a, b) => a - b);
  clockOffset = samples[Math.floor(samples.length / 2)];
}

export function playerTokenKey(code: string) {
  return `tr-player-${code.toUpperCase()}`;
}

export function useGame(code: string | undefined, role: Role, playerToken?: string | null) {
  const [state, setState] = useState<PublicState | null>(null);
  const [host, setHost] = useState<HostState | null>(null);
  const [me, setMe] = useState<PlayerPrivate | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sockRef = useRef<Socket | null>(null);
  const fxListeners = useRef(new Set<(f: Fx) => void>());

  useEffect(() => {
    if (!code) return;
    const s = io({ transports: ['websocket', 'polling'], reconnectionDelayMax: 3000 });
    sockRef.current = s;
    const hello = () =>
      s.emit('hello', { code, role, token: playerToken, userToken: auth.token }, (r: { error?: string }) => {
        if (r?.error) setError(r.error);
        else setError(null);
      });
    s.on('connect', () => {
      setConnected(true);
      void syncClock(s);
      hello();
    });
    s.on('disconnect', () => setConnected(false));
    s.on('state', (st: PublicState) => setState((prev) => (prev && prev.id === st.id && prev.version > st.version ? prev : st)));
    s.on('host', (h: HostState) => setHost(h));
    s.on('me', (m: PlayerPrivate | null) => setMe(m));
    s.on('fx', (f: Fx) => fxListeners.current.forEach((l) => l(f)));
    s.on('closed', () => setError('session_closed'));
    return () => {
      s.disconnect();
      sockRef.current = null;
    };
  }, [code, role, playerToken]);

  const emit = useCallback(<T = any>(event: string, payload?: unknown): Promise<T & { error?: string }> => {
    return new Promise((resolve) => {
      const s = sockRef.current;
      if (!s) return resolve({ error: 'offline' } as never);
      s.timeout(8000).emit(event, payload, (err: unknown, r: T & { error?: string }) => resolve(err ? ({ error: 'timeout' } as never) : r));
    });
  }, []);

  const hostAction = useCallback((type: string, payload?: Record<string, unknown>) => emit('host', { type, payload }), [emit]);

  const onFx = useCallback((fn: (f: Fx) => void) => {
    fxListeners.current.add(fn);
    return () => {
      fxListeners.current.delete(fn);
    };
  }, []);

  return { state, host, me, connected, error, emit, hostAction, onFx };
}

/** Relógio que se atualiza a cada frame/intervalo, alinhado com o servidor */
export function useNow(interval = 250) {
  const [now, setNow] = useState(serverNow());
  useEffect(() => {
    const id = setInterval(() => setNow(serverNow()), interval);
    return () => clearInterval(id);
  }, [interval]);
  return now;
}
