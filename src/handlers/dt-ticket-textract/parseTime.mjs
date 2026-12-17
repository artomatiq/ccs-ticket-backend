// Normalizes an OCR'd time string to 24-hour "HH:MM", or returns null if it can't be read.
//
// Tickets are handwritten, so am/pm is often missing. When it is, a bare hour
// at or below `pmUpTo` is read as PM:
//   start: 1–4 → PM (shifts start 5am–2pm, so 5–11 are morning starts)
//   stop:  1–8 → PM (a stop of "5" means 5pm, not 5am before the shift began)
// Explicit am/pm always wins, and 13–23 are already 24-hour.
const parseTime = (time, { pmUpTo }) => {
  if (!time) return null
  time = time.toLowerCase().trim()
  time = time
    .replace(/\s+/g, "")
    .replace(/\./g, ":")
    .replace(/(am|pm)\1+/g, "$1")

  const fmt = (h, m) => `${h.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`

  // explicit am/pm: "5pm", "5:30pm", "530pm"
  let match = time.match(/^(\d{1,2})(?::?(\d{2}))?(am|pm)$/)
  if (match) {
    let [, h, m, p] = match
    h = parseInt(h)
    m = parseInt(m ?? "0")
    if (h > 12 || m > 59) return null
    if (p === "pm" && h !== 12) h += 12
    if (p === "am" && h === 12) h = 0
    return fmt(h, m)
  }

  // HH:MM, no am/pm
  match = time.match(/^(\d{1,2}):(\d{1,2})$/)
  if (match) {
    let [, h, m] = match
    h = parseInt(h)
    m = parseInt(m)
    if (h > 23 || m > 59) return null
    if (h >= 1 && h <= pmUpTo) h += 12
    return fmt(h, m)
  }

  // bare integer, no am/pm, no colon
  match = time.match(/^(\d{1,2})$/)
  if (match) {
    let h = parseInt(match[1])
    if (h === 0 || h > 23) return null
    if (h >= 1 && h <= pmUpTo) h += 12
    // otherwise as-is: morning hours, 12 = noon, 13–23 already 24h
    return fmt(h, 0)
  }

  return null
}

export const parseStartTime = (time) => parseTime(time, { pmUpTo: 4 })
export const parseStopTime = (time) => parseTime(time, { pmUpTo: 8 })
