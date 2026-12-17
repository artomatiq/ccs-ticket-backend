import { test } from "node:test"
import assert from "node:assert/strict"
import { parseStartTime, parseStopTime } from "./parseTime.mjs"

const cases = (fn, table) => {
  for (const [input, expected] of table) {
    assert.equal(fn(input), expected, `${fn.name}(${JSON.stringify(input)})`)
  }
}

test("stop: bare hour 1–8 with no am/pm is read as PM", () => {
  cases(parseStopTime, [
    ["1", "13:00"],
    ["4", "16:00"],
    ["5", "17:00"],
    ["6", "18:00"],
    ["8", "20:00"],
  ])
})

test("stop: HH:MM with hour 1–8 and no am/pm is read as PM", () => {
  cases(parseStopTime, [
    ["5:30", "17:30"],
    ["05:30", "17:30"],
    ["8:00", "20:00"],
    ["6.15", "18:15"],
    ["1:45", "13:45"],
  ])
})

test("stop: 9–12 and 13–23 without am/pm are unchanged", () => {
  cases(parseStopTime, [
    ["9", "09:00"],
    ["11", "11:00"],
    ["12", "12:00"],
    ["9:30", "09:30"],
    ["12:15", "12:15"],
    ["17", "17:00"],
    ["23:00", "23:00"],
  ])
})

test("stop: explicit am/pm always wins", () => {
  cases(parseStopTime, [
    ["5am", "05:00"],
    ["5:30 AM", "05:30"],
    ["5pm", "17:00"],
    ["11pm", "23:00"],
    ["12am", "00:00"],
    ["12pm", "12:00"],
    ["530pm", "17:30"],
  ])
})

test("start: bare hour 5–8 stays AM (unchanged rule: only 1–4 are PM)", () => {
  cases(parseStartTime, [
    ["5", "05:00"],
    ["7", "07:00"],
    ["8", "08:00"],
    ["7:30", "07:30"],
    ["1", "13:00"],
    ["4:00", "16:00"],
    ["12", "12:00"],
  ])
})

test("start and stop differ only for bare hours 5–8", () => {
  for (const input of ["5", "6", "7", "8", "5:00", "8:45"]) {
    assert.notEqual(parseStartTime(input), parseStopTime(input), input)
  }
  for (const input of ["1", "4", "9", "12", "13", "3:15", "10:00", "7pm", "7am", ""]) {
    assert.equal(parseStartTime(input), parseStopTime(input), input)
  }
})

test("invalid or empty input returns null", () => {
  for (const fn of [parseStartTime, parseStopTime]) {
    cases(fn, [
      ["", null],
      [null, null],
      [undefined, null],
      ["0", null],
      ["24", null],
      ["13pm", null],
      ["7:75", null],
      ["abc", null],
    ])
  }
})
