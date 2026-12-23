import { act, api } from "../../app/state/api";
import { S, setState, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, button, el, outlined, seg, select } from "../atoms/dom.js";
import { MARKER_NAMES, previewBlock, rulesEditor } from "./asana-card.js";
import { linkButton, note, stepsList, wizard } from "./wizard.js";


/* ----- Asana: token, fields, slice, where they go ----- */

function asanaWizard(startAt = 0) {
  const st = S.asana_status || {};
  const ctx = { cfg: {}, preview: null };
  const loadPreview = async (c) => {
    c.preview = await api("POST", "api/asana/preview", c.cfg);
    if (!c.seeded) {  // start from what your own data suggests
      const sug = c.preview.suggest || {};
      const cur = c.preview.config;
      c.suggested = !cur.rules.length && (sug.rules || []).length;
      c.cfg = {
        rules: cur.rules.length ? cur.rules : (sug.rules || []), all_open: cur.all_open,
        modified_days: cur.modified_days, due_days: cur.due_days, default_stream: cur.default_stream,
      };
      c.seeded = true;
      c.preview = await api("POST", "api/asana/preview", c.cfg);
    }
  };
  const refresh = (c) => { clearTimeout(c.t); c.t = setTimeout(async () => { await loadPreview(c); c.redraw(); }, 200); };
  const steps = [
    { title: "Make a token", nextLabel: "I've copied it", body: () => el("div", {},
      el("p", {}, "A personal access token lets Stimworld read the tasks assigned to you and tick them off. It's kept in your Home Assistant, never anywhere else, and you can revoke it in Asana at any time."),
      el("div", { class: "inline" }, linkButton("Open Asana's developer console", "https://app.asana.com/0/my-apps")),
      stepsList(
        ["Click ", el("b", {}, "Create new token"), "."],
        ["Call it ", el("b", {}, "Stimworld"), ", tick the agreement and click ", el("b", {}, "Create token"), "."],
        ["Click ", el("b", {}, "Copy"), ". Asana only shows it once."])) },
    { title: "Paste it", nextLabel: "Connect", canNext: (c) => !!(c.token || st.configured), body: (c) => {
      if (st.configured && !c.replacing) {
        return el("div", {}, note(`Already connected${st.user ? ` as ${st.user}` : ""}: ${st.cached || 0} open tasks assigned to you.`, "ok"),
          st.token_source === "config" ? el("p", { class: "muted" }, "The token is set in Home Assistant's app Configuration.") :
            button("text", "Use a different token", () => { c.replacing = true; c.redraw(); }));
      }
      const input = el("input", { type: "password", value: c.token || "", autocomplete: "off", placeholder: " ", autofocus: true,
        oninput: (e) => { c.token = e.target.value.trim(); const nb = $("#wizard .wizard-foot .btn.filled"); if (nb) nb.disabled = !c.token; } });
      return el("div", {}, outlined("Personal access token", input), c.error ? note(c.error, "error") : null);
    }, next: async (c) => {
      if (st.configured && !c.replacing) { await loadPreview(c); return true; }
      c.error = null;
      const data = await api("POST", "api/asana/token", { token: c.token });
      setState(data);
      c.me = data.asana_me;
      await loadPreview(c);
      return true;
    } },
    { title: "Your fields", body: (c) => {
      const p = c.preview;
      return el("div", {},
        c.me ? note(`Hi ${c.me.name}. Stimworld has read ${p.open} open tasks assigned to you.`, "ok") : null,
        el("p", {}, "Which fields do you use to decide what to work on? Tick as many as you like. The first sorts your tasks and the next settles ties, so put the one that matters most at the top."),
        c.suggested ? el("p", { class: "suggested" }, "Suggested from your own tasks: change anything.") : null,
        rulesEditor(c.cfg.rules, p.fields, (next) => { c.cfg.rules = next; c.redraw(); refresh(c); }),
        el("div", { class: "preview mini", "aria-live": "polite" }, el("b", {}, `${p.bringing}`), ` of ${p.open} open tasks would come in.`));
    } },
    { title: "What comes in", body: (c) => {
      const p = c.preview;
      const num = (key, text) => outlined(text, el("input", { type: "number", value: c.cfg[key] ?? "", placeholder: " ",
        onchange: (e) => { c.cfg[key] = e.target.value === "" ? null : Number(e.target.value); refresh(c); } }), "dense");
      return el("div", {},
        el("p", {}, "Choose a slice of your Asana, what you'd look at this week, or everything that's open."),
        seg([["slice", "A slice"], ["all", "All my open tasks"]], c.cfg.all_open ? "all" : "slice", (v) => { c.cfg.all_open = v === "all"; c.redraw(); refresh(c); }),
        el("p", { class: "muted" }, c.cfg.all_open ? "Every open task assigned to you, apart from any a field says Never to, in your fields' order. Up to 150, which you can raise in Settings."
          : "Besides your fields, these bring tasks in too (unless a field says Never)."),
        c.cfg.all_open ? null : el("div", { class: "grid2" },
          num("modified_days", "Changed in the last (days)"),
          num("due_days", "Due in the next (days)")),
        previewBlock(p));
    } },
    { title: "Bring them in", body: (c) => {
      const p = c.preview;
      const marked = c.cfg.rules.filter((r) => r.on).flatMap((r) => Object.entries(r.markers || {}));
      return el("div", {},
        el("div", { class: "preview" }, el("div", { class: "big" }, `${p.bringing}`, el("span", {}, " tasks will come in")),
          p.subtasks_inside ? el("p", {}, `with ${p.subtasks_inside} subtasks inside them`) : null),
        outlined("They go to", select(S.streams.filter((x) => !x.archived && x.context === "work").map((x) => [x.key, x.name]),
          c.cfg.default_stream || "projects", (v) => { c.cfg.default_stream = v; })),
        marked.length ? el("p", { class: "muted" }, `Shown as markers: ${marked.map(([k, v]) => `${k} → ${MARKER_NAMES.find(([m]) => m === v)[1]}`).join(", ")}.`) : null,
        el("p", { class: "muted" }, "Completing a task here completes it in Asana. Deleting one only hides it here. You can change any of this later in Settings → Asana."));
    }, nextLabel: "Bring them in", next: async (c) => {
      await act("PATCH", "api/settings", { asana: { ...c.cfg, enabled: true } }, `Asana is on: ${c.preview.bringing} tasks coming in`);
      ui.asana.preview = null;
      return true;
    } },
  ];
  if (startAt >= 2) {  // straight to the fields: read the preview first
    loadPreview(ctx).then(() => wizard("Connect Asana", steps, ctx, startAt)).catch((err) => toast(err.message, { error: true }));
    return;
  }
  wizard("Connect Asana", steps, ctx, startAt);
}

export { asanaWizard };
