import { test } from "node:test";
import assert from "node:assert/strict";
import { discoverDurations } from "../lib/discover-durations";

test("discovery labels the two distinct programme activities without inventing time", () => {
  assert.deepEqual(discoverDurations({durationLabel:"Экскурсия 1 час 30 минут + мастер-класс 2 часа 30 минут"}),[
    {label:"Экскурсия",value:"1 ч 30 мин"},{label:"Мастер-класс",value:"2 ч 30 мин"},
  ]);
});
test("discovery abbreviates exact durations and retains authored ranges", () => {
  assert.deepEqual(discoverDurations({durationLabel:"2 часа 00 минут"}),[{label:"Продолжительность",value:"2 ч"}]);
  assert.deepEqual(discoverDurations({duration:90}),[{label:"Продолжительность",value:"1 ч 30 мин"}]);
  assert.deepEqual(discoverDurations({durationLabel:"3 часа - 3 часа 30 минут"}),[{label:"Продолжительность",value:"3 часа - 3 часа 30 минут"}]);
  assert.deepEqual(discoverDurations({durationLabel:"Варианты: 1 час 15 минут или 2 часа; требуется сверка."}),[{label:"Продолжительность",value:"Варианты: 1 час 15 минут или 2 часа; требуется сверка."}]);
  assert.deepEqual(discoverDurations({}),[]);
});
