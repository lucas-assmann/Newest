import { describe, expect, it } from "vitest"
import { groupByPeriod, notificationPeriod } from "./notifications"

// Segunda, 7/12/2026, 15h no fuso local.
const now = new Date(2026, 11, 7, 15, 0)
const at = (day: number, hour = 10) => new Date(2026, 11, day, hour).toISOString()

describe("notificationPeriod", () => {
  it("separa por dia do calendário, não por 24 horas", () => {
    expect(notificationPeriod(at(7, 0), now)).toBe("Hoje")
    expect(notificationPeriod(at(6, 23), now)).toBe("Ontem")
    expect(notificationPeriod(at(1), now)).toBe("Nos últimos 7 dias")
    expect(notificationPeriod(new Date(2026, 10, 15).toISOString(), now)).toBe("Mais antigas")
  })
})

describe("groupByPeriod", () => {
  it("agrupa em ordem e não cria grupos vazios", () => {
    const items = [
      { id: "a", createdAt: at(7) },
      { id: "b", createdAt: at(7, 8) },
      { id: "c", createdAt: at(5) },
    ]
    expect(groupByPeriod(items, now)).toEqual([
      { period: "Hoje", items: [items[0], items[1]] },
      { period: "Nos últimos 7 dias", items: [items[2]] },
    ])
  })

  it("lista vazia → nenhum grupo", () => {
    expect(groupByPeriod([], now)).toEqual([])
  })
})
