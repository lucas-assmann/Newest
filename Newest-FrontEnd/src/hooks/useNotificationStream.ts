"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { queryKeys } from "@/lib/query-keys";
import { parseSse } from "@/lib/sse";
import { getAccessToken } from "@/services/auth.service";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000";

/** Espera antes de reconectar: 1 s, 2 s, 4 s... até 30 s. */
export const reconnectDelay = (attempt: number) => Math.min(30_000, 1000 * 2 ** attempt);

/**
 * Notificações em tempo real: mantém aberto o canal GET /notification/stream
 * e, a cada aviso "changed", atualiza a lista e o contador.
 *
 * Usa fetch (e não EventSource) porque o EventSource não manda o cabeçalho
 * Authorization, e o token na URL apareceria em logs. Se a conexão cair,
 * reconecta sozinho; enquanto isso, a busca periódica do useNotifications
 * continua como reserva.
 */
export function useNotificationStream() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const abort = new AbortController();
    let attempt = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const connect = async () => {
      const token = getAccessToken();
      if (!token || abort.signal.aborted) return;

      try {
        const res = await fetch(`${API_URL}/notification/stream`, {
          headers: { Authorization: `Bearer ${token}`, Accept: "text/event-stream" },
          signal: abort.signal,
        });
        // Token vencido: quem cuida de sair da conta é o resto do app.
        if (res.status === 401 || !res.body) return;
        if (!res.ok) throw new Error(`HTTP ${res.status}`);

        attempt = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          const parsed = parseSse(buffer + decoder.decode(value, { stream: true }));
          buffer = parsed.rest;
          if (parsed.events.some((e) => e.event === "changed")) {
            queryClient.invalidateQueries({ queryKey: queryKeys.notifications.all });
          }
        }
      } catch {
        if (abort.signal.aborted) return;
      }

      // Caiu (servidor reiniciou, rede oscilou): tenta de novo, cada vez esperando mais.
      if (!abort.signal.aborted) {
        timer = setTimeout(connect, reconnectDelay(attempt++));
      }
    };

    void connect();
    return () => {
      abort.abort();
      clearTimeout(timer);
    };
  }, [queryClient]);
}

/** Componente sem tela: liga o tempo real nas páginas logadas. */
export function NotificationStream() {
  useNotificationStream();
  return null;
}
