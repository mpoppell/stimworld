/* task-streams (state)
   For: what pressing a stream does to the ones a task is in. One of them is its main stream.
   Remember: press one to add it, again to make it the main one, and once more to take it away. A task always keeps one. */
export type InStreams = { streams: number[]; primary_stream_id: number };

export function pressStream({ streams, primary_stream_id: main }: InStreams, id: number): InStreams {
  if (!streams.includes(id)) return { streams: [...streams, id], primary_stream_id: streams.includes(main) ? main : id };
  if (main !== id) return { streams, primary_stream_id: id };
  if (streams.length === 1) return { streams, primary_stream_id: main };
  const left = streams.filter((s) => s !== id);
  return { streams: left, primary_stream_id: left[0] };
}
