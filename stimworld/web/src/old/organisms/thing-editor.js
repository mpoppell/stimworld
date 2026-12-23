import { register as reg, thingById } from "../../app/state/things";
import { act } from "../../app/state/api";
import { ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, button, chip, el, iconButton, outlined, select } from "../atoms/dom.js";
import { openThingPanel } from "./task-sheet.js";
import { DETAIL_LABELS, THING_KINDS, THING_STATUS, TIE_KINDS, thingOptions } from "../state/things.js";
import { revealThing } from "../pages/blueprint.js";


/* Add or edit a place or thing. */
function openThing(id, preset = {}) {
  if (id) { openThingPanel(id); return; }
  let dlg = $("#thing-dialog");
  if (!dlg) { dlg = el("dialog", { id: "thing-dialog", class: "wizard", "aria-labelledby": "thing-title" }); document.body.append(dlg); }
  const t = id ? thingById(id) : null;
  const st = t ? { name: t.name, kind: t.kind, parent_id: t.parent_id ? String(t.parent_id) : "", status: t.status, details: { ...(t.details || {}) } }
    : { name: "", kind: preset.kind || "thing", parent_id: preset.parent_id ? String(preset.parent_id) : "", status: "owned", details: {} };
  const tie = { kind: "connects_via", to: "" };
  const close = () => dlg.close();
  const save = async () => {
    const body = { name: st.name, kind: st.kind, parent_id: st.parent_id ? Number(st.parent_id) : null, status: st.status, details: st.details };
    const res = t ? await act("PATCH", `api/things/${t.id}`, body, `Saved ${st.name}`) : await act("POST", "api/things", body, `Added ${st.name}`);
    if (res) { close(); if (res.thing) { if (ui.view === "blueprint") revealThing(res.thing.id); openThingPanel(res.thing.id); } }
  };
  const draw = () => {
    const placeish = ["home", "floor", "room", "zone", "outside", "place", "person"].includes(st.kind);
    const show = DETAIL_LABELS.filter(([k]) => {
      if (st.details[k] !== undefined) return true;
      if (st.kind === "plant") return ["botanical_name", "placement", "plant_type", "sun", "plant_height", "plant_width", "spacing", "pruning", "fertiliser", "notes", "cost", "purchase_date", "supplier"].includes(k);
      if (placeish) return ["size_notes", "notes", "entity_id"].includes(k);
      return !["botanical_name", "placement", "plant_type", "sun", "plant_height", "plant_width", "spacing", "pruning", "fertiliser", "growth_speed", "size_notes"].includes(k);
    });
    const long = (k) => k === "notes" || k === "size_notes";
    for (const f of reg().fields || []) if (!show.some(([k]) => k === f.key)) show.push([f.key, f.label, f.type === "longtext" ? "longtext" : f.type === "text" ? undefined : f.type]);
    const field = ([k, text, type]) => {
      const own = (reg().fields || []).find((f) => f.key === k);
      if (own && own.type === "select") return outlined(text, select((own.choices || []).map((c) => [c, c]), st.details[k] || "", (v) => { st.details[k] = v; }, "—"));
      const area = k === "notes" || k === "size_notes" || type === "longtext";
      const input = el(area ? "textarea" : "input", { type: area ? undefined : (type || "text"), placeholder: " ",
        step: type === "number" ? "any" : undefined, rows: k === "notes" ? "4" : k === "size_notes" ? "3" : undefined,
        oninput: (e) => { st.details[k] = e.target.value; } });
      input.value = st.details[k] ?? "";
      return outlined(text, input);
    };
    const fields = show.filter(([k, , type]) => !long(k) && type !== "longtext").map(field);
    const longFields = show.filter(([k, , type]) => long(k) || type === "longtext").map(field);
    const myTies = t ? reg().ties.filter((x) => x.from_id === t.id || x.to_id === t.id) : [];
    const body = el("div", { class: "wizard-body" },
      outlined("Name", el("input", { value: st.name, maxlength: "200", oninput: (e) => { st.name = e.target.value; } })),
      el("div", { class: "two" },
        outlined("Kind", select(Object.entries(THING_KINDS).map(([k, [n]]) => [k, n]), st.kind, (v) => { st.kind = v; draw(); })),
        outlined("Status", select(Object.entries(THING_STATUS), st.status, (v) => { st.status = v; }))),
      outlined("Inside", select(thingOptions(t && t.id), st.parent_id, (v) => { st.parent_id = v; }, "Nowhere (top level)")),
      el("div", { class: "two" }, fields), longFields,
      t ? el("div", { class: "group" }, el("span", { class: "label" }, "Connections"),
        myTies.length ? el("div", { class: "chips" }, myTies.map((x) => {
          const other = thingById(x.from_id === t.id ? x.to_id : x.from_id);
          const words = TIE_KINDS[x.kind] || [x.kind, x.kind];
          return chip(`${x.from_id === t.id ? words[0] : words[1]}: ${other ? other.name : "?"}`, { icon: "close", title: "Remove this connection",
            onclick: async () => { await act("DELETE", `api/ties/${x.id}`, undefined, "Connection removed"); draw(); } });
        })) : null,
        el("div", { class: "two" },
          outlined("Connection", select(Object.entries(TIE_KINDS).map(([k, [n]]) => [k, n]), tie.kind, (v) => { tie.kind = v; })),
          outlined("To", select(thingOptions(t.id), tie.to, (v) => { tie.to = v; }, "Choose…"))),
        button("text", "Connect", async () => {
          if (!tie.to) { toast("Choose what to connect it to"); return; }
          await act("POST", "api/ties", { kind: tie.kind, from_id: t.id, to_id: Number(tie.to) }, "Connected");
          tie.to = ""; draw();
        }, { icon: "add_link" })) : null);
    dlg.replaceChildren(
      el("div", { class: "wizard-head" }, el("h2", { id: "thing-title" }, t ? `Edit ${t.name}` : "Add a place or thing"), iconButton("close", "Close", close)),
      body,
      el("div", { class: "wizard-foot" },
        t ? button("text", "Delete", async () => {
          if (!confirm(`Remove ${t.name}? What's inside it moves up a level, and its tasks stay.`)) return;
          if (await act("DELETE", `api/things/${t.id}`, undefined, `Removed ${t.name}`)) close();
        }, { icon: "delete", cls: "danger" }) : null,
        t ? button("text", "Add inside", () => openThing(null, { parent_id: t.id, kind: ["home"].includes(t.kind) ? "floor" : ["floor", "outside"].includes(t.kind) ? "room" : t.kind === "room" ? "zone" : "thing" }), { icon: "add" }) : null,
        el("span", { class: "spacer" }),
        button("filled", t ? "Save" : "Add", save, { icon: "check" })));
  };
  draw();
  if (!dlg.open) dlg.showModal();
}

export { openThing };
