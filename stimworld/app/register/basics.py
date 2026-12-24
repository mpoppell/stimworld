"""Register basics (register)
For: the kinds of places and things, their statuses and details, and the columns the Blueprint table starts with.
Remember: a new detail field goes in DETAIL_FIELDS so it's checked and kept."""

from __future__ import annotations

from typing import Any
import re
from ..work import ValidationError
from ..work import safe_link


PLACE_KINDS = ("home", "floor", "room", "zone", "outside", "place", "person")


THING_KINDS = ("thing", "plant", "group")


KINDS = PLACE_KINDS + THING_KINDS


STATUSES = ("owned", "wishlist", "sell", "lent", "gone")


TIE_KINDS = ("connects_via", "member_of", "lent_to")


# what details can hold; anything else is dropped
DETAIL_FIELDS = {
    "notes": 20000, "width": 0, "depth": 0, "height": 0, "cost": 0, "estimated_cost": 0, "supplier": 200,
    "purchase_date": 10, "serial": 200, "warranty_expiry": 10, "link": 2000, "entity_id": 200,
    "botanical_name": 200, "common_name": 200, "plant_type": 100, "placement": 200, "sun": 200,
    "pruning": 200, "fertiliser": 500, "spacing": 100, "plant_height": 100, "plant_width": 100,
    "growth_speed": 100, "size_notes": 2000, "shape": 100, "floor_area": 0, "airtable_record": 100, "map_room": 40,
    "native": 100, "growth_habit": 200, "root_style": 100, "leaf_colour": 100, "flower_colour": 100, "berry_colour": 100,
    "flower_type": 100, "flower_season": 200, "berry_season": 200, "tolerances": 200, "care_guide": 20000,
}


CUSTOM_KEY = re.compile(r"^x_[a-z0-9_]{1,40}$")


FIELD_TYPES = ("text", "number", "date", "url", "longtext", "select")


BUILT_IN_COLUMNS = ("name", "kind", "where", "status", "open", "files", "width", "depth", "height", "supplier", "cost",
                    "purchase_date", "warranty_expiry", "serial", "entity_id", "botanical_name", "placement", "link", "notes",
                    "estimated_cost", "plant_type", "sun", "plant_height", "plant_width", "spacing", "growth_speed", "pruning", "fertiliser",
                    "native", "growth_habit", "root_style", "leaf_colour", "flower_colour", "flower_type", "flower_season", "berry_colour",
                    "berry_season", "tolerances", "size_notes", "care_guide")


BARE_DOMAIN = re.compile(r"^[a-z0-9-]+(\.[a-z0-9-]+)+(/\S*)?$", re.I)


def _clean_details(raw: Any, before: dict | None = None, link_keys: set[str] = frozenset()) -> dict:
    out = dict(before or {})
    if raw is None:
        return out
    if not isinstance(raw, dict):
        raise ValidationError("Details are a set of named values")
    for key, value in raw.items():
        if key not in DETAIL_FIELDS and not CUSTOM_KEY.match(str(key)):
            continue
        limit = DETAIL_FIELDS.get(key, 2000)  # your own fields hold text
        if value in (None, ""):
            out.pop(key, None)
        elif key == "link" or key in link_keys:
            out[key] = safe_link(value)
        elif limit == 0:  # a number
            try:
                out[key] = round(float(value), 2)
            except (TypeError, ValueError):
                raise ValidationError(f"{key.replace('_', ' ').capitalize()} is a number") from None
        else:
            out[key] = str(value)[:limit]
    return out
