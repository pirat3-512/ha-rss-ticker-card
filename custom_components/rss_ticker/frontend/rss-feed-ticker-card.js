(() => {
  const TYPE = "rss-feed-ticker-card";
  const DEFAULTS = {
    entity: "", titles_attr: "titles", links_attr: "links", speed: 100,
    font_size: "20px", font_family: "monospace", background: "#000000",
    text_color: "#ffffff", hover_pause: true, colors: ["#00aaff", "#ff3333", "#ffffff"],
    width: "100%", gap: 32, padding: 6, max_items: 0, show_bullet: true,
    open_new_tab: true
  };
  function configWithDefaults(c) {
    const result = {...DEFAULTS, ...c};
    result.speed = Math.max(1, Number(result.speed) || 100);
    result.gap = Math.max(0, Number(result.gap) || 0);
    result.padding = Math.max(0, Number(result.padding) || 0);
    result.max_items = Math.max(0, Math.floor(Number(result.max_items) || 0));
    result.colors = Array.isArray(result.colors) ? result.colors.filter(x => typeof x === "string" && x.trim()) : DEFAULTS.colors;
    return result;
  }
  function safeLink(raw) {
    try {
      const u = new URL(String(raw));
      return ["http:", "https:"].includes(u.protocol) && !u.username && !u.password ? u.href : "";
    } catch { return ""; }
  }
  class RssFeedTickerCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode: "open"});
      this._hovered = false;
      this._focused = false;
    }
    static getConfigElement() { return document.createElement(`${TYPE}-editor`); }
    static getStubConfig(hass) {
      const states = Object.values(hass?.states || {});
      const entity = states.find(s => s.attributes.rss_ticker)?.entity_id ||
        states.find(s => Array.isArray(s.attributes.titles))?.entity_id || "";
      return {type: `custom:${TYPE}`, entity, speed: 100, font_size: "20px",
        background: "#000000", hover_pause: true, colors: [...DEFAULTS.colors],
        grid_options: {columns: "full", rows: "auto"}};
    }
    setConfig(config) {
      this._config = configWithDefaults(config);
      this._signature = undefined;
      this._build();
      if (this._hass) this._update();
    }
    set hass(hass) { this._hass = hass; if (this._config) this._update(); }
    connectedCallback() {
      if (this._bar) { this._observe(); this._schedule(); }
    }
    disconnectedCallback() {
      this._observer?.disconnect();
      this._animation?.cancel();
      cancelAnimationFrame(this._raf);
    }
    _build() {
      this._observer?.disconnect();
      this._animation?.cancel();
      cancelAnimationFrame(this._raf);
      this._hovered = false; this._focused = false;
      this.shadowRoot.replaceChildren();
      const style = document.createElement("style");
      style.textContent = `
        :host { display:block; width:100%; min-width:0; max-width:100%; }
        ha-card { display:block; box-sizing:border-box; margin:0 auto; overflow:hidden; min-width:0; max-width:100%; }
        .bar { position:relative; width:100%; box-sizing:border-box; overflow:hidden; white-space:nowrap; }
        .track { display:inline-flex; align-items:center; width:max-content; white-space:nowrap; will-change:transform; }
        .item { flex:none; font-weight:bold; }
        a { text-decoration:none; }
        a:focus-visible { outline:2px solid currentColor; outline-offset:2px; }
        .status { padding:0 12px; white-space:normal; overflow-wrap:anywhere; }
      `;
      const c = this._config;
      const card = document.createElement("ha-card");
      card.style.width = c.width || "100%";
      card.style.background = c.background;
      const bar = document.createElement("div"); bar.className = "bar";
      bar.style.background = c.background; bar.style.color = c.text_color;
      bar.style.fontSize = c.font_size; bar.style.fontFamily = c.font_family;
      bar.style.padding = `${c.padding}px 0`;
      const track = document.createElement("div"); track.className = "track";
      bar.append(track); card.append(bar); this.shadowRoot.append(style, card);
      this._bar = bar; this._track = track;
      bar.addEventListener("mouseenter", () => {this._hovered = true; this._syncPause();});
      bar.addEventListener("mouseleave", () => {this._hovered = false; this._syncPause();});
      bar.addEventListener("focusin", () => {this._focused = true; this._syncPause();});
      bar.addEventListener("focusout", e => {this._focused = bar.contains(e.relatedTarget); this._syncPause();});
      if (this.isConnected) this._observe();
    }
    _observe() {
      this._observer?.disconnect();
      this._observer = new ResizeObserver(() => this._schedule());
      this._observer.observe(this._bar); this._observer.observe(this._track);
    }
    _update() {
      const c = this._config;
      const s = this._hass.states[c.entity];
      if (!c.entity) return this._status("Choose an RSS sensor in the card editor.");
      if (!s) return this._status(`Entity ${c.entity} not found.`);
      if (["unavailable", "unknown"].includes(s.state)) return this._status("RSS feed unavailable. Check the integration and its logs.");
      const titles = s.attributes[c.titles_attr];
      const links = s.attributes[c.links_attr];
      if (!Array.isArray(titles) || !Array.isArray(links)) {
        return this._status(`Attributes ${c.titles_attr} and ${c.links_attr} must be arrays.`);
      }
      const items = titles.slice(0, c.max_items || titles.length).map((t, i) => [String(t), safeLink(links[i])]);
      if (!items.length) return this._status("No headlines in this feed yet.");
      const signature = JSON.stringify(items);
      if (signature === this._signature) return;
      this._signature = signature;
      this._hasItems = true;
      this._animation?.cancel();
      this._track.replaceChildren();
      items.forEach(([title, link], i) => {
        const item = document.createElement("span"); item.className = "item";
        item.style.marginRight = `${c.gap}px`;
        const text = document.createElement(link ? "a" : "span");
        text.textContent = (c.show_bullet ? "● " : "") + title;
        text.style.color = c.colors.length ? c.colors[i % c.colors.length] : c.text_color;
        if (link) {
          text.href = link;
          if (c.open_new_tab) { text.target = "_blank"; text.rel = "noopener noreferrer"; }
        }
        item.append(text); this._track.append(item);
      });
      this._schedule();
    }
    _status(message) {
      if (this._signature === `status:${message}`) return;
      this._signature = `status:${message}`; this._hasItems = false;
      this._animation?.cancel(); this._track.replaceChildren();
      const status = document.createElement("span"); status.className = "status";
      status.textContent = message; this._track.append(status);
    }
    _schedule() {
      cancelAnimationFrame(this._raf);
      this._raf = requestAnimationFrame(() => this._animate());
    }
    _animate() {
      if (!this.isConnected || !this._hasItems) return;
      const start = this._bar.clientWidth;
      const end = this._track.scrollWidth;
      if (!start || !end) return;
      const distance = start + end;
      const duration = distance / this._config.speed * 1000;
      const key = `${start}:${end}:${duration}`;
      if (this._animation && this._animation.playState !== "idle" && key === this._animationKey) return;
      this._animation?.cancel(); this._animationKey = key;
      this._animation = this._track.animate([
        {transform: `translateX(${start}px)`}, {transform: `translateX(${-end}px)`}
      ], {duration, iterations: Infinity, easing: "linear"});
      this._syncPause();
    }
    _syncPause() {
      if (!this._animation) return;
      if (this._focused || (this._config.hover_pause && this._hovered)) this._animation.pause();
      else this._animation.play();
    }
    getCardSize() { return 1; }
    getGridOptions() { return {columns: "full", rows: "auto", min_columns: 3}; }
  }
  class RssFeedTickerEditor extends HTMLElement {
    constructor() {super(); this.attachShadow({mode: "open"});}
    setConfig(config) {
      const signature = JSON.stringify(config);
      this._config = {...config};
      if (signature !== this._signature) { this._signature = signature; this._render(); }
    }
    set hass(hass) { this._hass = hass; this._populateEntities(); }
    _emit(key, value) {
      this._config = {...this._config, [key]: value};
      this._signature = JSON.stringify(this._config);
      this.dispatchEvent(new CustomEvent("config-changed", {
        detail: {config: this._config}, bubbles: true, composed: true
      }));
    }
    _populateEntities() {
      const list = this.shadowRoot.querySelector("datalist");
      if (!list || !this._hass) return;
      list.replaceChildren();
      Object.values(this._hass.states).filter(s => s.entity_id.startsWith("sensor.") &&
        (s.attributes.rss_ticker || Array.isArray(s.attributes.titles))).forEach(s => {
          const option = document.createElement("option"); option.value = s.entity_id;
          option.label = s.attributes.friendly_name || s.entity_id; list.append(option);
        });
    }
    _render() {
      this.shadowRoot.replaceChildren();
      const style = document.createElement("style");
      style.textContent = `
        :host {display:block; color:var(--primary-text-color);}
        p {font-size:14px; line-height:1.5;}
        h3 {margin:20px 0 8px; font-size:16px;}
        label {display:block; margin:12px 0; font-size:14px;}
        input:not([type=checkbox]),textarea {display:block; box-sizing:border-box; width:100%; margin-top:5px;
          padding:10px; color:var(--primary-text-color); background:var(--secondary-background-color);
          border:1px solid var(--divider-color); border-radius:5px; font:inherit;}
        input[type=checkbox] {margin-right:8px;}
        small {display:block; color:var(--secondary-text-color); margin-top:4px;}
      `;
      this.shadowRoot.append(style);
      const p = document.createElement("p");
      p.textContent = "Add or edit feed URLs and update intervals in Settings → Devices & services → RSS Ticker. Choose the sensor and appearance here. Existing sensors with headline arrays also work.";
      this.shadowRoot.append(p);
      const c = configWithDefaults(this._config);
      const heading = title => { const h = document.createElement("h3"); h.textContent = title; this.shadowRoot.append(h); };
      const field = (key, title, type = "text", help = "", min, max) => {
        const label = document.createElement("label");
        const input = document.createElement(type === "textarea" ? "textarea" : "input");
        if (type !== "textarea") input.type = type;
        if (type === "checkbox") {input.checked = Boolean(c[key]); label.append(input, title);}
        else {label.append(document.createTextNode(title)); input.value = key === "colors" ? c.colors.join("\n") : c[key]; label.append(input);}
        if (min !== undefined) input.min = String(min);
        if (max !== undefined) input.max = String(max);
        if (key === "entity") input.setAttribute("list", "rss-entities");
        if (type === "textarea") input.rows = 3;
        input.addEventListener("change", () => {
          if (type === "number" && !input.reportValidity()) return;
          let value = type === "checkbox" ? input.checked : type === "number" ? Number(input.value) : input.value;
          if (key === "colors") value = input.value.split(/[\n,]+/).map(x => x.trim()).filter(Boolean);
          this._emit(key, value);
        });
        if (help) {const small = document.createElement("small"); small.textContent = help; label.append(small);}
        this.shadowRoot.append(label);
      };
      heading("Feed");
      field("entity", "RSS sensor", "text", "Select a suggestion or enter your existing sensor entity ID.");
      const list = document.createElement("datalist"); list.id = "rss-entities"; this.shadowRoot.append(list);
      field("max_items", "Headlines to display", "number", "0 = all headlines supplied by the sensor.", 0, 100);
      heading("Scrolling");
      field("speed", "Scroll speed (pixels per second)", "number", "100 matches your current card.", 1, 2000);
      field("hover_pause", "Pause while the mouse is over the ticker", "checkbox");
      field("gap", "Space between headlines (pixels)", "number", "", 0, 500);
      heading("Appearance");
      field("font_size", "Font size", "text", "For example: 20px");
      field("font_family", "Font family");
      field("background", "Background color", "text", "For example: #000000 or transparent");
      field("text_color", "Fallback text color");
      field("colors", "Headline colors (one per line)", "textarea", "Colors repeat through the headlines. Leave empty to use the fallback text color.");
      field("padding", "Top / bottom padding (pixels)", "number", "", 0, 100);
      field("width", "Card width", "text", "100% fills the available card width. Optional override: 1680px. The card remains constrained by its dashboard container.");
      field("show_bullet", "Show a bullet before each headline", "checkbox");
      field("open_new_tab", "Open headline links in a new tab", "checkbox");
      heading("Existing sensor compatibility");
      field("titles_attr", "Titles attribute");
      field("links_attr", "Links attribute");
      this._populateEntities();
    }
  }
  if (!customElements.get(`${TYPE}-editor`)) customElements.define(`${TYPE}-editor`, RssFeedTickerEditor);
  if (!customElements.get(TYPE)) customElements.define(TYPE, RssFeedTickerCard);
  window.customCards = window.customCards || [];
  if (!window.customCards.some(c => c.type === TYPE)) window.customCards.push({
    type: TYPE, name: "RSS Ticker", description: "Scrolling RSS/Atom headlines with a visual editor",
    preview: true
  });
})();
