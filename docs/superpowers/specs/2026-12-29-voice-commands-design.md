# Voice commands through Assist (roadmap #14)

**Why:** run the day hands-free around the house: ask what's next, tick things off and plan them without opening Stimworld.

**Decided with Pops (29 Dec 2026):** fixed sentences for the usual phrasings, so they're fast and work on the no-AI pipeline, plus the same commands as tools for the AI assistant (Qwen on "Local voice"), plus a read-only "list my tasks" tool for the AI only. Starting a task needs "start timing X" or "work on X", so "start the vacuum" stays a device command.

**Commands:** what's next · complete {task} · plan {task} for {when} · start timing {task} · move the rest · (AI only) list a day's tasks.

**Approaches:** (1) intents in the companion integration, with sentences in custom_sentences, and the app deciding what each does (picked: works with both pipelines, logic testable in the app's tests); (2) only AI tools (slow, no-AI pipeline can't use them); (3) Home Assistant scripts per command (logic outside Stimworld, no task matching).

**Claude's calls:** anyone may ask, following the rule that Home Assistant's side shows anything but Health, since voice satellites don't say who's speaking. No Home/Work filter for voice. A weekday means the next one after today; a bare hour 1–7 is afternoon. Matching: exact name, then every word said, then close-sounding names; several matches → "Which one?". Tasks with no time list first, then timed ones. The integration copies the sentences into custom_sentences/en/stimworld.yaml and reloads Assist when they change.
