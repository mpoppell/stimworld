import { expect, test } from "vitest";
import { pressStream } from "./task-streams";

test("pressing a stream adds it, makes it the main one, then takes it away", () => {
  const added = pressStream({ streams: [1], primary_stream_id: 1 }, 2);
  expect(added).toEqual({ streams: [1, 2], primary_stream_id: 1 });
  const main = pressStream(added, 2);
  expect(main).toEqual({ streams: [1, 2], primary_stream_id: 2 });
  expect(pressStream(main, 2)).toEqual({ streams: [1], primary_stream_id: 1 });
});

test("the last stream stays", () => {
  expect(pressStream({ streams: [1], primary_stream_id: 1 }, 1)).toEqual({ streams: [1], primary_stream_id: 1 });
});
