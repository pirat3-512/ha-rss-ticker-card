(() => {
  const TYPE = "rss-feed-ticker-card";
  const DEFAULTS = {
    entity: "", titles_attr: "titles", links_attr: "links", speed: 100,
    font_size: "20px", font_family: "monospace", background: "#000000",
    text_color: "#ffffff", hover_pause: true, colors: ["#00aaff", "#ff3333", "#ffffff"],
    width: "100%", gap: 32, padding: 6, max_items: 0, show_bullet: true,
    open_new_tab: true, mix_mode: "alternate", color_mode: "headline",
    deduplicate: true, source_limit: 0, default_icon: "mdi:rss"
  };
  function configWithDefaults(c) {
    const result = {...DEFAULTS, ...c};
    result.speed = Math.max(1, Number(result.speed) || 100);
    result.gap = Math.max(0, Number(result.gap) || 0);
    result.padding = Math.max(0, Number(result.padding) || 0);
    result.max_items = Math.max(0, Math.floor(Number(result.max_items) || 0));
    result.colors = Array.isArray(result.colors) ? result.colors.filter(x => typeof x === "string" && x.trim()) : DEFAULTS.colors;
    result.source_limit = Math.max(0, Math.floor(Number(result.source_limit) || 0));
    result.sources = normalizeSources(c);
    result.show_source = c.show_source === undefined ? result.sources.length > 1 : Boolean(c.show_source);
    result.prefix_mode = ["bullet", "label", "icon", "icon_label", "none", "legacy"].includes(c.prefix_mode) ? c.prefix_mode : "legacy";
    return result;
  }
  function headlinePrefix(config, item) {
    switch (config.prefix_mode) {
      case "bullet": return {text: "● ", icon: ""};
      case "label": return {text: `[${item.source}] `, icon: ""};
      case "icon": return {text: "", icon: item.icon || config.default_icon || "mdi:rss"};
      case "icon_label": return {text: `[${item.source}] `, icon: item.icon || config.default_icon || "mdi:rss"};
      case "none": return {text: "", icon: ""};
      default: return {text: (config.show_bullet ? "● " : "") + (config.show_source ? `[${item.source}] ` : ""), icon: ""};
    }
  }
  function createHeadline(config, item) {
    const text = document.createElement(item.link ? "a" : "span");
    const prefix = headlinePrefix(config, item);
    if (prefix.icon) {
      const icon = document.createElement("ha-icon");
      icon.setAttribute("icon", prefix.icon);
      icon.setAttribute("aria-hidden", "true");
      icon.className = "source-icon";
      text.append(icon);
    }
    const label = document.createElement("span");
    label.textContent = prefix.text + item.title;
    text.append(label);
    if (item.link) {
      text.href = item.link;
      if (config.open_new_tab) { text.target = "_blank"; text.rel = "noopener noreferrer"; }
    }
    return text;
  }
  function normalizeSources(config) {
    const raw = Array.isArray(config.entities) ? config.entities : config.entity ? [config.entity] : [];
    const seen = new Set();
    return raw.map(x => typeof x === "string" ? {entity: x} : x)
      .filter(x => x && typeof x.entity === "string" && x.entity.trim())
      .map(x => ({...x, entity: x.entity.trim()}))
      .filter(x => { if (seen.has(x.entity)) return false; seen.add(x.entity); return true; });
  }
  function collectItems(config, states) {
    const groups = [], warnings = [];
    config.sources.forEach((source, sourceIndex) => {
      const state = states[source.entity];
      if (!state || ["unavailable", "unknown"].includes(state.state)) {
        warnings.push(`${source.entity}: unavailable or not found`); return;
      }
      const titles = state.attributes[source.titles_attr || config.titles_attr];
      const links = state.attributes[source.links_attr || config.links_attr];
      if (!Array.isArray(titles) || !Array.isArray(links)) {
        warnings.push(`${source.entity}: headline attributes must be arrays`); return;
      }
      const name = source.name || state.attributes.friendly_name || state.attributes.feed_title || source.entity;
      const headlines = titles.map((title, i) => ({title: String(title ?? "").trim(),
        link: safeLink(links[i]), source: String(name), entity: source.entity,
        sourceIndex, color: source.color || "", icon: source.icon || ""})).filter(x => x.title);
      groups.push(config.source_limit ? headlines.slice(0, config.source_limit) : headlines);
    });
    let ordered = [];
    if (config.mix_mode === "grouped") ordered = groups.flat();
    else {
      const longest = Math.max(0, ...groups.map(g => g.length));
      for (let i = 0; i < longest; i++) for (const group of groups) if (group[i]) ordered.push(group[i]);
    }
    if (config.deduplicate) {
      const seen = new Set();
      ordered = ordered.filter(item => {
        const key = item.link ? `link:${item.link}` : `title:${item.title}`;
        if (seen.has(key)) return false; seen.add(key); return true;
      });
    }
    return {items: config.max_items ? ordered.slice(0, config.max_items) : ordered, warnings};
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
        .source-icon { --mdc-icon-size:1em; width:1em; height:1em; margin-right:.35em; vertical-align:-.15em; color:inherit; }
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
      if (!c.sources.length) return this._status("Add an RSS source in the card editor.");
      const {items, warnings} = collectItems(c, this._hass.states);
      this._bar.title = warnings.join("\n");
      if (!items.length) return this._status(warnings.length ? warnings.join("; ") : "No headlines in the selected feeds yet.");
      const signature = JSON.stringify(items);
      if (signature === this._signature) return;
      this._signature = signature;
      this._hasItems = true;
      this._animation?.cancel();
      this._track.replaceChildren();
      items.forEach((headline, i) => {
        const {sourceIndex, color} = headline;
        const item = document.createElement("span"); item.className = "item";
        item.style.marginRight = `${c.gap}px`;
        const text = createHeadline(c, headline);
        text.style.color = c.color_mode === "source"
          ? color || (c.colors.length ? c.colors[sourceIndex % c.colors.length] : c.text_color)
          : (c.colors.length ? c.colors[i % c.colors.length] : c.text_color);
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
      this._ensureSelectors();
      if (signature !== this._signature) { this._signature = signature; this._render(); }
    }
    set hass(hass) {
      this._hass = hass;
      this._populateEntities();
      this.shadowRoot.querySelectorAll("ha-selector").forEach(el => {el.hass = hass;});
      this._ensureSelectors();
    }
    _ensureSelectors() {
      if (customElements.get("ha-selector") || this._selectorLoad) return;
      this._selectorLoad = (async () => {
        try {
          const helpers = await window.loadCardHelpers?.();
          if (!customElements.get("ha-selector")) await helpers?.importSelector?.();
          if (!customElements.get("ha-selector") && helpers?.createCardElement) {
            const card = helpers.createCardElement({type: "button"});
            await card.constructor.getConfigElement?.();
          }
        } catch (error) {
          console.warn("RSS Ticker: native icon picker loader failed; keeping text fallback", error);
        }
        if (customElements.get("ha-selector")) {
          if (this._config) this._render();
        } else {
          customElements.whenDefined("ha-selector").then(() => {if (this._config) this._render();});
        }
      })();
    }
    _iconControl(title, value, onChange, help = "") {
      const wrapper = document.createElement("div"); wrapper.className = "icon-control";
      let saved = value || "";
      if (customElements.get("ha-selector")) {
        const picker = document.createElement("ha-selector");
        picker.hass = this._hass;
        picker.selector = {icon: {}};
        picker.label = title;
        picker.required = false;
        picker.value = saved || undefined;
        picker.addEventListener("value-changed", event => {
          event.stopPropagation();
          if (!event.detail || !Object.prototype.hasOwnProperty.call(event.detail, "value")) return;
          const next = typeof event.detail.value === "string" ? event.detail.value : "";
          if (next === saved) return;
          saved = next; onChange(next);
        });
        wrapper.append(picker);
      } else {
        const label = document.createElement("label"); label.append(document.createTextNode(title));
        const input = document.createElement("input"); input.type = "text"; input.value = saved;
        input.addEventListener("change", () => {saved = input.value.trim(); onChange(saved);});
        label.append(input); wrapper.append(label);
        const notice = document.createElement("small");
        notice.textContent = "Native icon picker is loading or unavailable in this frontend. Icon names can still be entered here.";
        wrapper.append(notice);
      }
      if (help) {const hint = document.createElement("small"); hint.textContent = help; wrapper.append(hint);}
      return wrapper;
    }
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
    _editableSources() {
      const raw = Array.isArray(this._config.entities) ? this._config.entities : this._config.entity ? [this._config.entity] : [];
      return raw.map(x => typeof x === "string" ? {entity: x} : {...x});
    }
    _saveSources(sources) {
      // Make the single-feed default label behavior explicit before adding a source.
      if (this._config.show_source === undefined) this._config = {...this._config, show_source: normalizeSources(this._config).length > 1};
      this._emit("entities", sources);
    }
    _renderSources(container) {
      container.replaceChildren();
      const sources = this._editableSources();
      sources.forEach((source, index) => {
        const row = document.createElement("div"); row.className = "source-row";
        const title = document.createElement("h3"); title.textContent = `Source ${index + 1}`; row.append(title);
        [["entity", "RSS sensor"], ["name", "Source label (optional)"], ["color", "Source color (optional, e.g. #00aaff)"]].forEach(([key, text]) => {
          const label = document.createElement("label"); label.append(document.createTextNode(text));
          const input = document.createElement("input"); input.type = "text"; input.value = source[key] || "";
          if (key === "entity") input.setAttribute("list", "rss-entities");
          input.addEventListener("change", () => {
            const current = this._editableSources();
            current[index] = {...current[index], [key]: input.value.trim()}; this._saveSources(current);
          });
          label.append(input); row.append(label);
        });
        row.append(this._iconControl("Source icon (optional)", source.icon || "", value => {
          const current = this._editableSources();
          if (!current[index]) return;
          current[index] = {...current[index], icon: value}; this._saveSources(current);
        }, "Search and select an icon. Clear it to use the default icon."));
        const button = (text, disabled, callback) => {
          const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.disabled = disabled;
          b.addEventListener("click", callback); row.append(b);
        };
        const move = delta => {
          const current = this._editableSources();
          [current[index],current[index+delta]] = [current[index+delta],current[index]];
          this._saveSources(current); this._renderSources(container);
        };
        button("Move up", index === 0, () => move(-1));
        button("Move down", index === sources.length - 1, () => move(1));
        button("Remove", false, () => { const current = this._editableSources(); current.splice(index,1); this._saveSources(current); this._renderSources(container); });
        container.append(row);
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
        input:not([type=checkbox]),textarea,select {display:block; box-sizing:border-box; width:100%; margin-top:5px;
          padding:10px; color:var(--primary-text-color); background:var(--secondary-background-color);
          border:1px solid var(--divider-color); border-radius:5px; font:inherit;}
        input[type=checkbox] {margin-right:8px;}
        .icon-control {margin:14px 0;}
        ha-selector {display:block; width:100%; min-width:0;}
        .source-row {border:1px solid var(--divider-color); border-radius:8px; padding:0 12px 12px; margin:10px 0;}
        button {padding:8px 12px; margin:4px 6px 4px 0; color:var(--primary-color); background:var(--secondary-background-color); border:1px solid var(--divider-color); border-radius:6px; cursor:pointer;}
        button:disabled {opacity:.4; cursor:default;}
        small {display:block; color:var(--secondary-text-color); margin-top:4px;}
      `;
      this.shadowRoot.append(style);
      const p = document.createElement("p");
      p.textContent = "Add or edit feed URLs and update intervals in Settings → Devices & services → RSS Ticker. Add one or more sensor sources below and choose their order and appearance here. Existing sensors with headline arrays also work.";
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
      const select = (key, title, choices) => {
        const label = document.createElement("label"); label.append(document.createTextNode(title));
        const input = document.createElement("select");
        choices.forEach(([value, name]) => { const option = document.createElement("option"); option.value = value; option.textContent = name; input.append(option); });
        input.value = c[key]; input.addEventListener("change", () => this._emit(key, input.value));
        label.append(input); this.shadowRoot.append(label);
      };
      heading("Feed sources");
      const list = document.createElement("datalist"); list.id = "rss-entities"; this.shadowRoot.append(list);
      const rows = document.createElement("div"); this.shadowRoot.append(rows);
      this._renderSources(rows);
      const add = document.createElement("button"); add.type = "button"; add.textContent = "Add source";
      add.addEventListener("click", () => {
        const sources = this._editableSources(); sources.push({entity: ""});
        this._saveSources(sources); this._renderSources(rows);
      });
      this.shadowRoot.append(add);
      select("mix_mode", "Headline order", [["alternate", "Alternate sources (A1, B1, A2, B2)"], ["grouped", "Group by source (A1, A2, B1, B2)"]]);
      select("prefix_mode", "Article prefix", [["bullet", "Bullet"], ["label", "Source label"], ["icon", "Home Assistant icon"], ["icon_label", "Icon + source label"], ["none", "None"], ["legacy", "Keep existing bullet / label settings"]]);
      this.shadowRoot.append(this._iconControl("Default icon", c.default_icon, value => this._emit("default_icon", value),
        "Search and select a Home Assistant icon. A source's icon overrides this. Blank uses mdi:rss."));
      field("show_source", "Legacy: show source name before each headline", "checkbox", "Only used when Article prefix is Keep existing bullet / label settings.");
      select("color_mode", "Headline coloring", [["headline", "Cycle colors for each headline"], ["source", "Use one color per source"]]);
      field("deduplicate", "Hide duplicate links across sources", "checkbox", "For headlines without links, exact matching titles are treated as duplicates. The first occurrence wins.");
      field("source_limit", "Maximum headlines per source", "number", "0 = all supplied by each sensor.", 0, 100);
      field("max_items", "Total headlines to display", "number", "0 = all combined headlines; applies after ordering and deduplication.", 0, 1000);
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
      field("show_bullet", "Legacy: show a bullet before each headline", "checkbox", "Only used when Article prefix is Keep existing bullet / label settings.");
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
    type: TYPE, name: "RSS Ticker", description: "Combine multiple RSS/Atom sources in one scrolling ticker",
    preview: true
  });
})();
