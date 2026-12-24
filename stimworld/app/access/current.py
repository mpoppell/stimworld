"""Who's asking (access)
For: the account behind the request being handled now, so any part of Stimworld can ask without being passed it.
Remember: outside a request (the background loop, syncs) there's no viewer, and the work is Stimworld's own."""

from __future__ import annotations

from contextvars import ContextVar

VIEWER: ContextVar = ContextVar("stimworld_viewer", default=None)


def viewer():
    return VIEWER.get()


def user_id() -> str | None:
    v = VIEWER.get()
    return v.user_id if v else None
