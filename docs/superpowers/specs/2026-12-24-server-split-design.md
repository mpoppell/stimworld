# Splitting the server's large files

Stage 4 of the component split (`2026-12-24-component-split-design.md`), approved by Pops on 24 December 2026.

## Why

Five server files are too big for a small model to hold and work on: `asana_sync.py` (54 KB), `work.py` (50 KB), `engine.py` (38 KB), `register.py` (23 KB) and `api.py` (23 KB). In each, one class or one function does several jobs. Access rules come next and change these same files, so they're split first.

## Goals

- Every server file is under 20 KB, and most under 12 KB, the same limits as the screens.
- Each file does one job and starts with a short note: what it's for, and what to remember.
- The local coder can find things from the README's "Where things are" table.

## Not part of this

- Any change to what Stimworld does, its data, its API or its screens. A fault found on the way is listed for Pops and left as it is.
- Splitting any other server file.

## Approaches

1. **By job, with the class kept whole (chosen).** Each class's methods move into small files by job, and the class is put back together from those parts, so nothing that uses it changes. Plain helpers move to files of their own. Lowest risk: the existing tests prove nothing changed. The parts still share one object, so jobs are separated by file, not fully independent.
2. **Separate objects** (`work.streams.create(...)`). More independent, but every caller changes, which mixes a redesign into a move.
3. **Helpers only.** Quick, but each class stays about 35 KB.

## The design

- Each of the five files becomes a folder (a Python package) with the same name, so `from app.work import Work`, `import app.engine` and every other import keep working. The folder's `__init__.py` puts the class together from its parts and names everything the old file offered.
- A part is a plain class holding some of the methods, such as `StreamsPart` in `work/streams.py`. `Work` is `class Work(SettingsPart, HistoryPart, StreamsPart, …)`.
- `api.py`'s one large function becomes small functions, one per group of routes, each adding its routes to the same router.
- A new server test fails if any file in `stimworld/app` is over 20 KB, or if a file in the five new folders doesn't start with its note.
- The note's shape, for Python:

  ```python
  """Streams (work)
  For: making, changing and ordering streams, and which streams a task is in.
  Remember: a stream's key is made from its first name and never changes."""
  ```

## Proof

The 236 server tests and the integration tests pass with no test changed. Released as 0.34.0 when Pops says so.

## Left to the builder

Which methods go in which part, the parts' names, and the notes' words.
