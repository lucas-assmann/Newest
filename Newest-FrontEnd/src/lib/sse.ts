/** Um evento de Server-Sent Events (só o que usamos: nome e dados). */
export interface SseEvent {
  event: string;
  data: string;
}

/**
 * Separa os eventos completos de um pedaço de texto do stream.
 * Eventos terminam com uma linha em branco; o que sobrar (evento pela
 * metade) volta em `rest` para juntar com o próximo pedaço.
 */
export function parseSse(buffer: string): { events: SseEvent[]; rest: string } {
  const normalized = buffer.replace(/\r\n/g, "\n");
  const blocks = normalized.split("\n\n");
  const rest = blocks.pop() ?? "";

  const events = blocks
    .map((block) => {
      let event = "message";
      const data: string[] = [];
      for (const line of block.split("\n")) {
        if (line.startsWith("event:")) event = line.slice(6).trim();
        else if (line.startsWith("data:")) data.push(line.slice(5).trim());
      }
      return { event, data: data.join("\n") };
    })
    .filter((e) => e.data !== "" || e.event !== "message");

  return { events, rest };
}
