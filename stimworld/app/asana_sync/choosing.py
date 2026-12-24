"""Choosing tasks (asana_sync)
For: picking which Asana tasks come in, previews of a rule change, and suggestions.
Remember: preview never saves; select is what the sync uses."""

from __future__ import annotations

from collections import Counter
import re
from .config import RULE_TYPES, clean_config, new_rule
from .fields import _on, descendants, field_text, option_orders, rank_key, reasons, score, values


class ChoosePart:
    def select(self, cfg: dict, tasks: list[dict] | None = None) -> dict:
        """Which tasks are in, which subtasks nest under them, and what the cap left out."""
        tasks = self.feed() if tasks is None else tasks
        now = self.clock()
        today = now.date()
        by_gid = {t["gid"]: t for t in tasks}
        candidates = {t["gid"]: (t, reasons(t, cfg, today, now)) for t in tasks}
        candidates = {g: (t, why) for g, (t, why) in candidates.items() if why}
        nested: dict[str, list[dict]] = {}
        top = []
        for gid, (t, why) in candidates.items():
            parent = (t.get("parent") or {}).get("gid")
            if parent and parent in candidates:
                continue  # listed inside its parent
            top.append(t)
        orders = option_orders(tasks)
        top.sort(key=lambda t: rank_key(t, cfg, orders))
        chosen, over = top[:cfg["cap"]], top[cfg["cap"]:]
        rank = {t["gid"]: float(len(chosen) - i) for i, t in enumerate(chosen)}  # for ordering here: higher first
        for t in tasks:  # subtasks assigned to you, open or done lately, under chosen parents
            parent = (t.get("parent") or {}).get("gid")
            if parent:
                nested.setdefault(parent, []).append(t)
        # your own open tasks that a chosen one depends on (or that depend on it) come in too, just
        # under it, past the limit: what's in the way is part of the work
        why = {g: w for g, (_, w) in candidates.items()}
        picked = {t["gid"] for t in chosen}
        for t in list(chosen):
            for d in (t.get("dependencies") or []) + (t.get("dependents") or []):
                o = by_gid.get(d.get("gid") or "")
                if not o or o["gid"] in picked or o.get("completed"):
                    continue
                if (o.get("parent") or {}).get("gid") in picked:
                    continue  # comes in as a subtask already
                picked.add(o["gid"])
                chosen.append(o)
                rank[o["gid"]] = rank[t["gid"]] - 0.5
                why[o["gid"]] = why.get(o["gid"]) or ["dependency"]
        over = [t for t in over if t["gid"] not in picked]
        return {"chosen": chosen, "over": over, "nested": nested, "reasons": why,
                "by_gid": by_gid, "orders": orders, "rank": rank}

    def preview(self, draft: dict | None = None) -> dict:
        """Counts for Settings: what a slice would bring in, and the fields there are to pick from."""
        cfg = clean_config(self.work.settings().get("asana") or {}, draft or {}) if draft else self.config()
        tasks = self.feed()
        open_tasks = [t for t in tasks if not t.get("completed")]
        sel = self.select(cfg, tasks)
        chosen = sel["chosen"]

        def project_of(t: dict) -> tuple[str, str]:
            for m in t.get("memberships") or []:
                p = m.get("project") or {}
                if p.get("gid"):
                    return p["gid"], p.get("name") or "Untitled project"
            return "", "No project"

        projects = Counter(project_of(t) for t in chosen)
        all_projects = Counter(project_of(t) for t in open_tasks)
        why = Counter(r for t in chosen for r in sel["reasons"].get(t["gid"], []))
        fields = self.fields(open_tasks, sel["orders"])
        # per field value: how many open tasks have it, and how many of those would come in
        chosen_ids = {t["gid"] for t in chosen}
        for f in fields:
            if f["type"] in ("enum", "multi_enum"):
                inside = Counter(v for t in open_tasks if t["gid"] in chosen_ids for v in values(t, f["name"]))
                for v in f["values"]:
                    v["in"] = inside.get(v["name"], 0)
        shown = [r["field"] for r in _on(cfg)][:3]
        return {
            "config": cfg,
            "suggest": self.suggest(open_tasks, fields),
            "open": len(open_tasks),
            "in_slice": len(chosen) + len(sel["over"]),
            "bringing": len(chosen),
            "over_cap": len(sel["over"]),
            "subtasks_inside": sum(len(descendants(t["gid"], sel["nested"])) for t in chosen),
            "by_reason": dict(why),
            "projects": [{"gid": g, "name": n, "count": projects.get((g, n), 0), "open": c}
                         for (g, n), c in all_projects.most_common()],
            "fields": fields,
            "sample": [{"title": self._title(t, sel), "project": project_of(t)[1], "modified": t.get("modified_at"),
                        "fields": [[n, field_text(t, n)] for n in shown if field_text(t, n)],
                        "why": sel["reasons"].get(t["gid"], [])} for t in chosen[:12]],
        }

    def suggest(self, open_tasks: list[dict], fields: list[dict] | None = None) -> dict:
        """Sensible first fields, worked out from your own fields and values."""
        import re
        fields = fields if fields is not None else self.fields(open_tasks)
        numbers = [f for f in fields if f["type"] == "number" and f["used"]]
        enums = [f for f in fields if f["type"] in ("enum", "multi_enum") and f["used"]]
        prio = next((f for f in numbers if re.search(r"priority|score|rank|rice", f["name"], re.I)), None) \
            or next((f for f in enums if re.search(r"priority|urgency", f["name"], re.I)), None)
        status = next((f for f in enums if re.search(r"^status|status|stage|state|progress", f["name"], re.I)), None)
        rules = []
        if prio and prio["type"] == "number":
            scores = sorted(s for s in (score(t, prio["name"]) for t in open_tasks) if s is not None)
            q = scores[int(len(scores) * 0.75)] if len(scores) >= 4 else None  # the top quarter of your scores
            rules.append(new_rule(prio["name"], sort="high", at_least=None if q is None else (round(q) if q >= 10 else round(q, 1))))
        elif prio:
            rules.append(new_rule(prio["name"], sort="first"))
        if status:
            names = [v["name"] for v in status["values"]]
            bring = [n for n in names if re.search(
                r"progress|doing|block|review|active|current|wip|this week|today|urgent|waiting", n, re.I)]
            leave = [n for n in names if re.search(
                r"hold|backlog|someday|later|done|complete|closed|cancel|park|icebox|archive|won.?t", n, re.I) and n not in bring]
            markers = {}
            for n in names:
                for pattern, marker in ((r"block|wait|stuck|depend", "waiting"), (r"progress|doing|wip|active|current", "in_progress"),
                                        (r"review|watch|qa|test", "watching")):
                    if re.search(pattern, n, re.I):
                        markers[n] = marker
                        break
            rules.append(new_rule(status["name"], bring=bring, leave=leave, markers=markers))
        return {"rules": rules}

    @staticmethod
    def fields(tasks: list[dict], orders: dict[str, list[str]] | None = None) -> list[dict]:
        """Custom fields on your open tasks: how many use each, numbers' range, and dropdown values
        in Asana's order (each multi-select value on its own)."""
        orders = orders if orders is not None else option_orders(tasks)
        info: dict[str, dict] = {}
        for t in tasks:
            for f in t.get("custom_fields") or []:
                name = f.get("name")
                if not name:
                    continue
                entry = info.setdefault(name, {"name": name, "type": f.get("resource_subtype") or "text", "used": 0,
                                               "values": Counter(), "min": None, "max": None})
                if f.get("number_value") is not None:
                    n = float(f["number_value"])
                    entry["used"] += 1
                    entry["min"] = n if entry["min"] is None else min(entry["min"], n)
                    entry["max"] = n if entry["max"] is None else max(entry["max"], n)
                    continue
                vals = values(t, name)
                if vals:
                    entry["used"] += 1
                    if entry["type"] in ("enum", "multi_enum"):
                        entry["values"].update(vals)
        out = []
        for e in sorted(info.values(), key=lambda e: -e["used"]):
            counts = e["values"]
            order = orders.get(e["name"]) or [n for n, _ in counts.most_common()]
            vals = [{"name": n, "count": counts.get(n, 0)} for n in order][:40]
            out.append({**e, "values": vals, "can_decide": e["type"] in RULE_TYPES})
        return out

    @staticmethod
    def _title(t: dict, sel: dict, with_parent: bool = False) -> str:
        parent = t.get("parent") or {}
        name = " ".join((t.get("name") or "").split())[:300] or "(untitled)"
        if parent.get("gid") and not with_parent:  # a subtask on its own: say what it's part of
            return f"{(parent.get('name') or '').strip()[:120]} › {name}"[:300]
        return name
