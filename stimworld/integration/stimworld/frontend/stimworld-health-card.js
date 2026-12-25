// Stimworld Health card: the next dose with a Log button, today's doses, last night and what's running out.
// It asks Stimworld through Home Assistant, which says who's signed in; Stimworld shows Health
// only to Everything accounts, so for anyone else the card stays empty and hidden.
// Added to dashboards automatically by the Stimworld integration. ASCII only on purpose.

const STYLE = `
  :host { display: block; }
  :host([hidden]) { display: none; }
  ha-card { padding: 16px; }
  .head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }
  .title { font-size: var(--ha-card-header-font-size, 1.25rem); font-weight: 500; color: var(--ha-card-header-color, var(--primary-text-color)); }
  a.open { color: var(--primary-color); font-size: 0.875rem; text-decoration: none; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  button.log { border: none; border-radius: 18px; padding: 8px 16px; font: inherit; font-weight: 500; cursor: pointer;
    background: var(--primary-color); color: var(--text-primary-color, #fff); }
  button.log:disabled { opacity: 0.6; cursor: default; }
  .note { font-size: 0.875rem; color: var(--secondary-text-color); margin-top: 6px; }
  .big { font-size: 1.125rem; font-weight: 500; color: var(--primary-text-color); }
  .small { font-size: 0.875rem; color: var(--secondary-text-color); }
  section + section { margin-top: 12px; padding-top: 10px; border-top: 1px solid var(--divider-color); }
  .low { display: flex; justify-content: space-between; gap: 8px; font-size: 0.9375rem; padding: 2px 0; }
  .urgent { color: var(--error-color); font-weight: 500; }
`;

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function length(min) {
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? (m ? h + " h " + m + " min" : h + " h") : m + " min";
}

function day(iso) {
  return iso ? new Date(iso + "T12:00:00").toLocaleDateString([], { day: "numeric", month: "short" }) : "";
}

class StimworldHealthCard extends HTMLElement {
  setConfig(config) {
    this._config = config || {};
    if (!this.shadowRoot) this.attachShadow({ mode: "open" });
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) {
      this._load();
      this._timer = setInterval(() => this._load(), 60000);
    }
  }

  disconnectedCallback() {
    clearInterval(this._timer);
    this._timer = null;
    this._hass = null;
  }

  getCardSize() { return 3; }

  static getStubConfig() { return {}; }

  async _load() {
    if (!this._hass) return;
    try {
      this._data = await this._hass.callApi("GET", "stimworld/health_card");
    } catch (err) {
      this._data = { allowed: false };
    }
    this._render();
  }

  _render() {
    const d = this._data || { allowed: false };
    if (!d.allowed) {
      this.hidden = true;
      this.shadowRoot.innerHTML = "";
      return;
    }
    this.hidden = false;
    const next = d.next_dose
      ? `<div class="row"><div><div class="big">${esc(d.next_dose.name)} at ${esc(d.next_dose.time)}</div><div class="small">${esc(d.next_dose.amount)} - ${d.doses.taken} of ${d.doses.total} taken today</div></div><button class="log" type="button">Log</button></div>${this._note ? `<div class="note">${esc(this._note)}</div>` : ""}`
      : `<div class="big">No more doses today</div><div class="small">${d.doses.taken} of ${d.doses.total} taken</div>`;
    const night = d.last_night
      ? `<section><div class="small">Last night</div><div class="big">${length(d.last_night.asleep_min)} asleep</div></section>`
      : "";
    const low = d.running_out.length
      ? `<section><div class="small">Running out</div>${d.running_out.map((m) =>
          `<div class="low"><span>${esc(m.name)}</span><span class="${m.days_left < 5 ? "urgent" : ""}">${m.days_left} days, ${esc(day(m.runs_out))}</span></div>`).join("")}</section>`
      : "";
    const open = d.open ? `<a class="open" href="${esc(d.open)}">Open</a>` : "";
    this.shadowRoot.innerHTML = `<style>${STYLE}</style><ha-card>
      <div class="head"><span class="title">${esc(this._config.title || "Health")}</span>${open}</div>
      <section>${next}</section>${night}${low}</ha-card>`;
    const log = this.shadowRoot.querySelector("button.log");
    if (log) log.addEventListener("click", () => this._log(log));
  }

  async _log(button) {
    button.disabled = true;
    try {
      const out = await this._hass.callApi("POST", "stimworld/health_card/log");
      this._note = out.logged ? "Logged " + out.logged + "." : (out.error || "");
    } catch (err) {
      this._note = (err && err.body && err.body.error) || "Couldn't log it. Try in Stimworld's Health page.";
    }
    await this._load();
  }
}

if (!customElements.get("stimworld-health-card")) customElements.define("stimworld-health-card", StimworldHealthCard);
window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === "stimworld-health-card")) {
  window.customCards.push({ type: "stimworld-health-card", name: "Stimworld Health", description: "Your next dose, last night and what's running out. Shows only for accounts Stimworld allows." });
}
