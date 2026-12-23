import { changed as render } from "../../app/state/store";
import { $, button, el, icon, iconButton } from "../atoms/dom.js";


/* ================= guided setup ================= */

/* A step-by-step window. steps: [{ title, body(ctx) -> Node, next?: async (ctx) => true to go on,
   nextLabel?, canNext?(ctx) }]. ctx carries answers between steps; ctx.go(n) jumps to a step. */
function wizard(title, steps, ctx = {}, start = 0) {
  const dlg = $("#wizard");
  let at = start;
  let drawnAt = -1;
  ctx.go = (n) => { at = n; draw(); };
  ctx.redraw = () => draw();
  ctx.close = () => { dlg.close(); render(); };
  function draw() {
    const step = steps[at];
    const stepper = el("ol", { class: "stepper", "aria-label": "Steps" }, steps.map((s, n) => el("li", {
      class: n < at ? "done" : n === at ? "now" : "", "aria-current": n === at ? "step" : null,
    }, el("span", { class: "num" }, n < at ? icon("check") : String(n + 1)), el("span", { class: "name" }, s.title))));
    const body = el("div", { class: "wizard-body" }, el("h3", { class: "step-title" }, step.title), step.body(ctx));
    const nextOk = step.canNext ? step.canNext(ctx) : true;
    const last = at === steps.length - 1;
    const foot = el("div", { class: "wizard-foot" },
      at > 0 && !step.noBack ? button("text", "Back", () => { at -= 1; draw(); }, { icon: "arrow_back" }) : el("span"),
      el("span", { class: "spacer" }),
      step.hideNext ? null : button("filled", step.nextLabel || (last ? "Done" : "Next"), async (e) => {
        const b = e.currentTarget;
        b.disabled = true;
        try {
          const go = step.next ? await step.next(ctx) : true;
          if (go === false) { b.disabled = false; return; }
          if (last) ctx.close(); else { at += 1; draw(); }
        } catch (err) { b.disabled = false; ctx.error = err.message; draw(); }
      }, { disabled: !nextOk }));
    const prev = dlg.querySelector(".wizard-body");
    const keep = prev && drawnAt === at ? prev.scrollTop : 0;
    dlg.replaceChildren(
      el("div", { class: "wizard-head" }, el("h2", { id: "wizard-title" }, title), iconButton("close", "Close", () => ctx.close())),
      stepper, body, foot);
    body.scrollTop = keep;
    drawnAt = at;
    const focus = body.querySelector("[autofocus]");
    if (focus) setTimeout(() => focus.focus(), 0);
  }
  draw();
  if (!dlg.open) dlg.showModal();
}

function note(text, kind = "") {
  return el("p", { class: `note ${kind}` }, kind === "error" ? icon("error") : kind === "ok" ? icon("check_circle_fill") : icon("help"), el("span", {}, text));
}
function stepsList(...items) { return stepsFrom(1, ...items); }
function stepsFrom(start, ...items) { return el("ol", { class: "mini-steps", start: String(start) }, items.map((i) => el("li", {}, ...[].concat(i)))); }
function linkButton(text, href) {
  return el("a", { class: "btn tonal state", href, target: "_blank", rel: "noopener" }, icon("open_in_new"), text);
}

export { linkButton, note, stepsFrom, stepsList, wizard };
