"""Kinds (connections)
For: the kinds of connection, which ends each joins, what each end calls it, and reading an end from a request.
Remember: a new kind goes in ALLOWED and LABELS together; a new kind of end goes in END_KINDS."""

# Every connection joins two ends, each ("task" | "thing" | "meeting" | "medicine", id), with a kind:
#
# - connected:    the default; any two ends. Stored once, whichever way round it was made.
# - dependency:   a task waits on a task, thing or meeting.
# - subtask:      a task is part of another (one parent). Asana mirrors it.
# - leads_to:     a task leads to a task or a meeting.
# - where:        a task or meeting happens at a thing (a place). A task can have several; one is its
#                 main place, copied to items.thing_id for the rules, the floor map and the Blueprint.
# - get:          a task's list of things (or tasks) to get.
# - connects_via, member_of, lent_to: the Blueprint's ties between things.
#
# "a" is the end the connection reads from ("Drill connects via Hub", "Sweep is in the Garage").
# Every read of connections goes through this class, so who-can-see-what (step 3) has one place.


from __future__ import annotations

from typing import Any
from ..work import ValidationError


END_KINDS = ("task", "thing", "meeting", "medicine")  # a medicine is Health's, by its id there


ANY = set(END_KINDS)


ALLOWED: dict[str, tuple[set[str], set[str]]] = {
    "connected": (ANY, ANY),
    "dependency": ({"task"}, ANY),
    "subtask": ({"task"}, {"task"}),
    "leads_to": ({"task"}, {"task", "meeting"}),
    "where": ({"task", "meeting"}, {"thing"}),
    "get": ({"task"}, {"thing", "task", "medicine"}),
    "connects_via": ({"thing"}, {"thing"}),
    "member_of": ({"thing"}, {"thing"}),
    "lent_to": ({"thing"}, {"thing"}),
}


KINDS = tuple(ALLOWED)


# what the "a" end sees, and what the "b" end sees
LABELS: dict[str, tuple[str, str]] = {
    "connected": ("Connected", "Connected"),
    "dependency": ("Waiting on", "Needed for"),
    "subtask": ("Part of", "Subtasks"),
    "leads_to": ("Leads to", "Led to by"),
    "where": ("Where", "Here"),
    "get": ("To get", "Get on"),
    "connects_via": ("Connects via", "Connected through"),
    "member_of": ("Member of", "Members"),
    "lent_to": ("Lent to", "Borrowing"),
}


FIELDS = ("ticked", "ticked_changed", "main", "auto_waiting", "lead_days", "origin", "note", "met", "asked")


End = tuple[str, int]


class LinkError(ValidationError):
    pass


def as_end(value: Any) -> End:
    """("task", 3), {"kind": "task", "id": 3} or "task:3", checked."""
    if isinstance(value, dict):
        kind, ident = value.get("kind"), value.get("id")
    elif isinstance(value, str) and ":" in value:
        kind, ident = value.split(":", 1)
    else:
        kind, ident = value
    try:
        ident = int(ident)
    except (TypeError, ValueError):
        raise LinkError("Choose what to connect it to") from None
    if kind not in END_KINDS:
        raise LinkError("Choose a task, thing or meeting")
    return kind, ident


def _stamp(updated: Any) -> float:
    from datetime import datetime
    try:
        return datetime.fromisoformat(str(updated)).timestamp()
    except ValueError:
        return 0.0
