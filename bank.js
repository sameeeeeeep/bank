// ../../packages/protocol/dist/version.js
var PROVIDER_GLOBAL = "claude";

// ../../packages/sdk/dist/connect-chip.js
var STYLE = `
:host { all: initial; }
* { box-sizing: border-box; font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
.chip, .btn { display: inline-flex; align-items: center; gap: 9px; cursor: pointer; border: 0;
  font-size: 13px; font-weight: 600; line-height: 1; border-radius: 10px; }
/* The canonical connect lockup \u2014 the SAME mark + wordmark on every wrapp, so users recognize
   "Connect Switchboard" the way they knew the MetaMask button. Dark pill, lime glyph, locked in
   the shadow root so a host app can't restyle it away. */
.btn { padding: 9px 15px 9px 11px; background: #12151C; color: #E8EDF4; border: 1px solid #2C3444; }
.btn.connect:hover { background: #161B24; border-color: #3A4A18; }
.btn.get { color: #C3CAD6; border-color: #262C38; }
.btn.get:hover { color: #E8EDF4; border-color: #3A4353; }
.btn .arr { color: #6E7C90; font-weight: 500; margin-left: -2px; }
/* The Switchboard mark: lime rounded square with the top-right notch (matches the side-panel brand).
   Muted to slate when the sidekick isn't installed yet \u2014 the mark "lights up" once you can connect. */
.glyph { position: relative; width: 16px; height: 16px; border-radius: 5px; background: #C8F250;
  box-shadow: 0 0 12px rgba(200,242,80,.45); flex: none; }
.glyph::after { content: ""; position: absolute; top: 4px; right: 4px; width: 4px; height: 4px;
  border-radius: 50%; background: #0A0C10; }
.btn.get .glyph { background: #6E7C90; box-shadow: none; }
.wrap { position: relative; display: inline-block; }
.chip { background: #1A1F29; border: 1px solid #262C38; padding: 6px 10px 6px 7px; color: #E8EDF4; }
.chip:hover { border-color: #3A4353; }
.av { width: 26px; height: 26px; border-radius: 7px; background: #C8F250; color: #0A0C10; display: grid;
  place-items: center; font-weight: 700; font-size: 12px; overflow: hidden; flex: none; }
.av img { width: 100%; height: 100%; object-fit: cover; }
.who { display: flex; flex-direction: column; gap: 3px; min-width: 0; text-align: left; }
.who .hi { font-size: 12.5px; font-weight: 600; white-space: nowrap; }
.who .proj { font-size: 10.5px; font-weight: 500; color: #99A3B7; white-space: nowrap; }
.caret { color: #6E7C90; font-size: 9px; margin-left: 2px; }
.menu { position: absolute; top: calc(100% + 6px); right: 0; z-index: 2147483000; width: 232px;
  background: #1A1F29; border: 1px solid #262C38; border-radius: 12px; padding: 7px;
  box-shadow: 0 18px 40px -20px rgba(0,0,0,.7); }
.menu .lbl { padding: 8px 10px 6px; font-size: 10px; font-weight: 600; letter-spacing: .06em;
  text-transform: uppercase; color: #6E7C90; }
.menu .proj-row { display: flex; align-items: center; gap: 9px; padding: 8px 10px; border-radius: 8px;
  background: #20262F; cursor: pointer; border: 0; width: 100%; color: #E8EDF4; font-size: 13px; font-weight: 600; }
.menu .proj-row:hover { background: #262d38; }
.menu .proj-row .go { margin-left: auto; color: #C8F250; font-size: 11px; font-weight: 600; }
.menu .sep { height: 1px; background: #262C38; margin: 6px 4px; }
.menu .item { display: block; width: 100%; text-align: left; padding: 8px 10px; border: 0; border-radius: 8px;
  background: transparent; color: #B4BECE; font-size: 13px; font-weight: 500; cursor: pointer; }
.menu .item:hover { background: #20262F; color: #E8EDF4; }
.menu .foot { padding: 8px 10px 4px; font-size: 11px; font-weight: 500; color: #6E7C90; line-height: 1.4; }
`;
function mountConnect(target, opts = {}) {
  const installUrl = opts.installUrl ?? "https://thelastprompt.ai/switchboard/";
  const host = document.createElement("div");
  host.style.display = "inline-block";
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = STYLE;
  root.append(style);
  const mount = document.createElement("div");
  root.append(mount);
  target.append(host);
  let state = { kind: "booting" };
  let menuOpen = false;
  let destroyed = false;
  let relay2 = null;
  let seq = 0;
  let wasConnected = false;
  let sessionDisconnected = false;
  let upgradeAsked = false;
  const onDocClick = (e) => {
    if (menuOpen && !host.contains(e.target)) {
      menuOpen = false;
      render();
    }
  };
  document.addEventListener("click", onDocClick);
  function el(tag2, cls, text) {
    const n = document.createElement(tag2);
    if (cls)
      n.className = cls;
    if (text != null)
      n.textContent = text;
    return n;
  }
  async function refresh() {
    const my = ++seq;
    const r = await whenRelayReady(2500, { installUrl });
    if (destroyed || my !== seq)
      return;
    if (!(r instanceof Relay)) {
      state = { kind: "not-installed", installUrl };
      return render();
    }
    relay2 = r;
    subscribe(r);
    let grant = sessionDisconnected ? null : await r.permissions().catch(() => null);
    if (destroyed || my !== seq)
      return;
    if (!grant) {
      state = { kind: "disconnected", relay: r };
      emitTransition(false);
      return render();
    }
    const wanted = opts.scope?.contextKinds ?? [];
    const granted = grant.contextKinds;
    const covered = Array.isArray(granted) && (granted.length === 0 || wanted.every((k) => granted.includes(k)));
    if (wanted.length && !covered && !upgradeAsked) {
      upgradeAsked = true;
      const upgraded = await r.connect(opts.scope).catch(() => null);
      if (destroyed || my !== seq)
        return;
      if (upgraded)
        grant = upgraded;
    }
    const wantsContext = opts.context !== "none";
    const [user, project] = await Promise.all([
      r.identity(),
      wantsContext ? r.context.active().catch(() => null) : Promise.resolve(null)
    ]);
    if (destroyed || my !== seq)
      return;
    state = { kind: "connected", relay: r, user, project };
    emitTransition(true);
    render();
  }
  function emitTransition(connected) {
    if (connected === wasConnected)
      return;
    wasConnected = connected;
    if (connected && relay2)
      opts.onConnect?.(relay2);
    else if (!connected)
      opts.onDisconnect?.();
  }
  let subscribed2 = false;
  function subscribe(r) {
    if (subscribed2)
      return;
    subscribed2 = true;
    r.on("permissionsChanged", () => {
      void refresh();
    });
    r.on("disconnect", () => {
      void refresh();
    });
  }
  async function doConnect() {
    if (!relay2)
      return;
    try {
      sessionDisconnected = false;
      await relay2.connect(opts.scope);
      await refresh();
    } catch {
    }
  }
  async function doPick() {
    if (!relay2)
      return;
    menuOpen = false;
    render();
    const project = await relay2.context.pick().catch(() => null);
    opts.onProjectChange?.(project);
    await refresh();
  }
  async function doDisconnect() {
    if (!relay2)
      return;
    menuOpen = false;
    sessionDisconnected = true;
    await relay2.disconnect().catch(() => {
    });
    await refresh();
  }
  function render() {
    if (destroyed)
      return;
    mount.textContent = "";
    if (state.kind === "booting")
      return;
    if (state.kind === "not-installed") {
      const b = el("button", "btn get");
      b.append(el("span", "glyph"), el("span", void 0, "Get Switchboard"), el("span", "arr", "\u2197"));
      b.onclick = () => window.open(state.kind === "not-installed" ? state.installUrl : installUrl, "_blank", "noopener");
      mount.append(b);
      return;
    }
    if (state.kind === "disconnected") {
      const b = el("button", "btn connect");
      b.append(el("span", "glyph"), el("span", void 0, "Connect Switchboard"));
      b.onclick = doConnect;
      mount.append(b);
      return;
    }
    const { user, project } = state;
    const rawName = user?.name?.trim();
    const collides = !!rawName && !!project?.name && rawName.toLowerCase() === project.name.toLowerCase();
    const name = !rawName || collides ? "there" : rawName;
    const wrap = el("div", "wrap");
    const chip = el("button", "chip");
    const av = el("div", "av");
    if (user?.avatar) {
      const img = el("img");
      img.src = user.avatar;
      img.alt = name;
      av.append(img);
    } else
      av.textContent = name.charAt(0).toUpperCase();
    const wantsContext = opts.context !== "none";
    const who = el("div", "who");
    who.append(el("div", "hi", `Hi ${name}`));
    who.append(el("div", "proj", wantsContext ? project ? project.name : "No context lent" : "Connected"));
    chip.append(av, who, el("span", "caret", "\u25BE"));
    chip.onclick = (e) => {
      e.stopPropagation();
      menuOpen = !menuOpen;
      render();
    };
    wrap.append(chip);
    if (menuOpen) {
      const menu = el("div", "menu");
      if (wantsContext) {
        menu.append(el("div", "lbl", "Working on"));
        const row = el("button", "proj-row");
        row.append(el("span", void 0, project ? project.name : "Choose a context"));
        row.append(el("span", "go", project ? "Switch \u25B8" : "Choose \u25B8"));
        row.onclick = doPick;
        menu.append(row, el("div", "sep"));
      }
      const dc = el("button", "item", "Disconnect this app");
      dc.onclick = doDisconnect;
      menu.append(dc);
      menu.append(el("div", "foot", "Connectors, budgets & activity live in the Switchboard toolbar panel."));
      wrap.append(menu);
    }
    mount.append(wrap);
  }
  render();
  void refresh();
  return {
    refresh: () => void refresh(),
    destroy: () => {
      destroyed = true;
      document.removeEventListener("click", onDocClick);
      host.remove();
    }
  };
}

// ../../packages/sdk/dist/index.js
var Relay = class {
  provider;
  constructor(provider) {
    this.provider = provider;
  }
  get version() {
    return this.provider.version;
  }
  capabilities() {
    return this.provider.request({ method: "claude_capabilities" });
  }
  connect(scope) {
    return this.provider.request({ method: "claude_connect", params: scope });
  }
  /** Drop this app's connection for the current page session. The grant persists (a later connect()
   *  won't reprompt) — this is "disconnect from this tab", not "revoke". Full revoke lives in the panel. */
  disconnect() {
    return this.provider.request({ method: "claude_disconnect" });
  }
  permissions() {
    return this.provider.request({ method: "claude_permissions" });
  }
  /** The paired user's public identity (name/avatar), or null if unavailable. Convenience over
   *  capabilities().user — what the connect chip greets with ("Hi Sameep"). */
  identity() {
    return this.capabilities().then((c) => c.user ?? null).catch(() => null);
  }
  /** Synthesize speech ON-DEVICE via a local model/engine (no cloud, no connector, no credits).
   *  Returns audio as a playable data: URL, or null if no local TTS is available.
   *
   *    const clip = await relay.speak("hey, it's Maya");
   *    if (clip) new Audio(clip.audio).play();
   */
  speak(text, opts) {
    return this.provider.request({ method: "claude_speak", params: { text, voice: opts?.voice } }).catch(() => null);
  }
  listTools() {
    return this.provider.request({ method: "claude_listTools" }).then((r) => r.tools);
  }
  callTool(name, args) {
    const call = { name, arguments: args };
    return this.provider.request({ method: "claude_callTool", params: call });
  }
  complete(params) {
    return this.provider.request({ method: "claude_complete", params });
  }
  /** Streamed completion as an async iterator of deltas. Ends after a `done`/`error` delta. */
  async *stream(params) {
    const { streamId } = await this.provider.request({ method: "claude_stream", params });
    const queue = [];
    let notify = null;
    let ended = false;
    const handler = (payload) => {
      const p = payload;
      if (p.streamId !== streamId)
        return;
      queue.push(p);
      if (p.type === "done" || p.type === "error")
        ended = true;
      notify?.();
    };
    this.provider.on("delta", handler);
    try {
      while (true) {
        if (queue.length === 0) {
          if (ended)
            break;
          await new Promise((r) => notify = r);
          notify = null;
          continue;
        }
        yield queue.shift();
      }
    } finally {
      this.provider.removeListener("delta", handler);
    }
  }
  on(event, handler) {
    this.provider.on(event, handler);
  }
  /**
   * Per-origin local storage — a private on-disk key/value store for this app, plus `bind` to point
   * it at a real folder the user picks. Values are opaque strings (store JSON). Isolated per origin;
   * reads are free, writes need the site not to be read-only, and `bind` prompts for the exact path.
   *
   *   await relay.storage.set("workspace", JSON.stringify(data));
   *   const raw = await relay.storage.get("workspace");
   *   await relay.storage.bind("~/Documents/Projects/brandbrain/.data"); // existing files appear as records
   */
  get storage() {
    const req = (params) => this.provider.request({ method: "claude_storage", params });
    return {
      get: (key) => req({ op: "get", key }).then((r) => r.value ?? null),
      set: (key, value) => req({ op: "set", key, value }).then(() => void 0),
      delete: (key) => req({ op: "delete", key }).then((r) => r.ok),
      list: () => req({ op: "list" }).then((r) => r.keys ?? []),
      info: () => req({ op: "info" }).then((r) => r.info),
      /** Point this app's store at a real folder (triggers a path-consent click). */
      bind: (path) => req({ op: "bind", path }).then((r) => r.info)
    };
  }
  /**
   * Shared, cross-app context — your portable brand knowledge. Publish a whole context; read the one
   * the user selected for this app; or open the picker. Selection happens in the side panel, so an
   * app only ever receives the context the user chose to lend it — never the whole library.
   *
   *   await relay.context.publish({ name: "Aamras", kind: "brand", data: brand });
   *   const active = await relay.context.active();   // the brand the user loaded for this app, or null
   */
  get context() {
    const req = (params) => this.provider.request({ method: "claude_context", params });
    return {
      publish: (context) => req({ op: "publish", context }).then((r) => r.id),
      list: () => req({ op: "list" }).then((r) => r.contexts ?? []),
      active: () => req({ op: "active" }).then((r) => r.context ?? null),
      pick: () => req({ op: "pick" }).then((r) => r.context ?? null),
      /** Read ONE context listed via `list()` in full, and make it this app's selection. Needs the
       *  kind granted at connect (ScopeRequest.contextKinds) — powers in-app brand dropdowns. */
      use: (id) => req({ op: "use", id }).then((r) => r.context ?? null)
    };
  }
};
var DEFAULT_INSTALL_URL = "https://thelastprompt.ai/switchboard/";
function getRelay(opts) {
  const provider = globalThis[PROVIDER_GLOBAL];
  if (provider?.isRelay)
    return new Relay(provider);
  return { installed: false, installUrl: opts?.installUrl ?? DEFAULT_INSTALL_URL };
}
function whenRelayReady(timeoutMs = 3e3, opts) {
  const now = getRelay(opts);
  if (now instanceof Relay)
    return Promise.resolve(now);
  return new Promise((resolve) => {
    const onInit = () => {
      cleanup();
      resolve(getRelay(opts));
    };
    const timer = setTimeout(() => {
      cleanup();
      resolve({ installed: false, installUrl: opts?.installUrl ?? DEFAULT_INSTALL_URL });
    }, timeoutMs);
    function cleanup() {
      clearTimeout(timer);
      window.removeEventListener(`${PROVIDER_GLOBAL}#initialized`, onInit);
    }
    window.addEventListener(`${PROVIDER_GLOBAL}#initialized`, onInit);
  });
}

// src/bank.js
var $ = (id) => document.getElementById(id);
var INSTALL_URL = "https://thelastprompt.ai/switchboard/";
var KINDS = ["brand", "personal", "persona", "project", "csv", "gsheet", "note"];
var DEFAULT_FOLDER = "~/SwitchboardBrain";
var relay = null;
var notInstalled = false;
var notes = [];
var contexts = [];
var filterLink = null;
var asking = false;
var askSeq = 0;
var syncing = false;
var syncSeq = 0;
var showDone = false;
var selectedList = "Inbox";
var TASKS_KEY = "tasks.md";
var SYNC_KEY = "n-synced-todos.md";
var SYNC_TITLE = "Synced to-dos";
var PREFIX_CACHE = "bank:channel-prefixes";
var CHANNELS = [
  { key: "gmail", label: "Gmail", tools: "search_threads, get_thread, list_labels", what: "unresolved threads that need a reply or an action FROM you \u2014 skip newsletters, receipts, notifications" },
  { key: "whatsapp", label: "WhatsApp", tools: "chat / message reading tools", what: "messages where someone is asking you to do something or owes you a follow-up" },
  { key: "granola", label: "Granola", tools: "query_granola_meetings, list_meetings, get_meeting_transcript", what: "action items assigned to you in recent meeting notes" }
];
var SAMPLE_NOTES = [
  { key: "n-launch-plan.md", body: "# Diwali launch plan\n\nGifting bundles for [[Haazma]] \u2014 3 SKUs, kraft boxes.\n\n- [ ] finalize bundle pricing with [[Piqual]] learnings\n- [ ] brief [[Studio]] shots for the gift box\n- [x] lock the festive palette" },
  { key: "n-vendor-notes.md", body: "# Vendor notes\n\nCuticle oil vendor quotes 18% lower at 5k MOQ. Relevant to [[Haazma]] restock.\n\n- [ ] counter at 4k MOQ" },
  { key: "n-positioning-idea.md", body: `# Positioning idea

"Premium without the city tax" also works for tier-2 men's skincare \u2014 see [[Sela]].` }
];
var SAMPLE_PROJECTS = [
  { key: "project-switchboard.md", body: "# Switchboard\n\n> BYO-Claude broker \u2014 MetaMask, but for AI. A local sidekick brokers your model + MCP tools to any website through window.claude, under per-origin, out-of-band consent.\n\n- **status:** MIT\n- **stack:** TypeScript, esbuild, MCP\n- **repo:** https://github.com/sameeeeeeep/switchboard\n\n## Roadmap\n- Daemon (packages/sidekick): gated agentic loop via the Agent SDK\n- MCP + connectors: auto-imports the user's existing ~/.claude.json servers\n- Extension (MV3): injects window.claude into every page\n- claude.context primitive: the shared, cross-app CONTEXT layer\n- Projects (scoping unit) + consumer side panel\n\n## Docs\n- Vision Spec \u2014 docs/VISION.md\n- Building a Wrapp \u2014 docs/BUILDING-A-WRAPP.md\n- Context Kinds \u2014 docs/CONTEXT-KINDS.md\n- Security & Bindings \u2014 docs/SECURITY-AND-BINDINGS.md\n\n## Packages\n- protocol\n- sdk\n- sidekick\n- extension\n- bank-mcp\n- menubar\n\n## Wrapps\n- brandbrain\n- bank\n- imagegen\n- persona\n- adforge\n- adpulse\n- studio\n- aplus\n" }
];
function parseNote(key, body) {
  const lines = String(body || "").split("\n");
  const h = lines.find((l) => l.startsWith("# "));
  const title = (h ? h.slice(2) : lines.find((l) => l.trim()) || key).trim().slice(0, 120);
  const links = [...new Set([...body.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => m[1].trim()).filter(Boolean))];
  const tasks = [];
  let section = "";
  lines.forEach((l, i) => {
    const hs = /^##\s+(.+)$/.exec(l);
    if (hs) {
      section = hs[1].trim();
      return;
    }
    const m = /^\s*- \[( |x|X)\] (.+)$/.exec(l);
    if (m) tasks.push({ line: i, done: m[1] !== " ", text: m[2].trim(), section });
  });
  return { key, body, title, links, tasks, backlinks: [] };
}
function wireBacklinks(list) {
  for (const n of list) n.backlinks = [];
  for (const n of list) for (const l of n.links) {
    const target = list.find((t) => t.title.toLowerCase() === l.toLowerCase());
    if (target && target !== n) target.backlinks.push(n.title);
  }
}
var slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "note";
mountConnect($("chip-dock"), {
  scope: { reason: "Bank \u2014 your context bank: notes, tasks and your library in one place", models: ["sonnet"], contextKinds: KINDS },
  context: "none",
  // the Bank shows the WHOLE library — pinning one "working on" here is the category error
  installUrl: INSTALL_URL,
  onConnect: (r) => {
    relay = r;
    void boot();
  },
  onDisconnect: () => {
    relay = null;
    reflect();
  }
});
(async () => {
  const r = await whenRelayReady(2e3, { installUrl: INSTALL_URL });
  if (r && "connect" in r) {
    const grant = await r.permissions().catch(() => null);
    if (grant) {
      relay = r;
      void boot();
      return;
    }
  } else if (r && r.installed === false) notInstalled = true;
  renderSample();
  reflect();
})();
var lastBoot = 0;
async function bootThrottled() {
  if (!relay || Date.now() - lastBoot < 2500) return;
  await boot();
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") void bootThrottled();
});
var subscribed = false;
function subscribeLive() {
  if (subscribed || !relay) return;
  subscribed = true;
  try {
    relay.on("permissionsChanged", () => void bootThrottled());
  } catch {
  }
}
async function boot() {
  lastBoot = Date.now();
  subscribeLive();
  try {
    const [metas, keys, info] = await Promise.all([
      relay.context.list().catch(() => []),
      relay.storage.list().catch(() => []),
      relay.storage.info().catch(() => null)
    ]);
    contexts = metas || [];
    const mdKeys = (keys || []).filter((k) => k.endsWith(".md"));
    const bodies = await Promise.all(mdKeys.map((k) => relay.storage.get(k).catch(() => null)));
    notes = mdKeys.map((k, i) => parseNote(k, bodies[i] ?? "")).filter((n) => n.body.trim());
    wireBacklinks(notes);
    renderVault(info);
    renderAll();
  } catch (e) {
    sysline("couldn't open the bank \u2014 " + String(e?.message || e).slice(0, 120));
  }
  reflect();
}
function reflect() {
  const on = !!relay;
  $("bank-it").disabled = !on;
  $("ask-go").disabled = !on || asking;
  const sg = $("sync-go");
  if (sg) {
    sg.disabled = !on || syncing;
    sg.textContent = syncing ? "pulling\u2026" : "\u27F2 pull from channels";
  }
  const ta = $("task-add");
  if (ta) ta.disabled = !on;
  const ti = $("task-in");
  if (ti) ti.disabled = !on;
  const tl = $("task-list");
  if (tl) tl.disabled = !on;
  $("capture-hint").textContent = on ? "" : notInstalled ? "sample brain below \u2014 install Switchboard to start your own" : "sample brain below \u2014 connect (top right) to start your own";
}
function sysline(t) {
  const e = $("sysline");
  e.hidden = !t;
  e.textContent = t || "";
}
function renderVault(info) {
  const bar = $("vault");
  bar.hidden = false;
  $("vault-path").textContent = info?.folder || "private sandbox";
  $("vault-state").textContent = info?.autoAssigned ? "sandbox \u2014 bind a real folder and it becomes a portable vault" : "bound \u2014 this folder IS your vault (Obsidian opens it as-is)";
  $("vault-bind").hidden = !info?.autoAssigned;
}
$("vault-bind").addEventListener("click", async () => {
  if (!relay) return;
  const path = prompt("Folder for your brain (an existing Obsidian vault works):", DEFAULT_FOLDER);
  if (!path) return;
  const info = await relay.storage.bind(path.trim()).catch(() => null);
  if (info) {
    sysline("");
    await boot();
  } else sysline("bind declined or failed \u2014 the sandbox keeps working meanwhile.");
});
var CAPTURE_CHIPS = [
  ["note", "# Idea\n\n"],
  ["task", "# Today\n\n- [ ] "],
  ["linked note", "# \n\nRe [[]]: "]
];
var chipBox = $("capture-chips");
for (const [label, tpl] of CAPTURE_CHIPS) {
  const b = document.createElement("button");
  b.className = "chip";
  b.type = "button";
  b.textContent = label;
  b.onclick = () => {
    const c = $("capture");
    c.value = tpl;
    c.focus();
    c.selectionStart = c.selectionEnd = tpl.indexOf("\n") === 1 ? 2 : tpl.length;
  };
  chipBox.append(b);
}
$("bank-it").addEventListener("click", bankIt);
$("capture").addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key === "Enter") bankIt();
});
async function bankIt() {
  const body = $("capture").value.trim();
  if (!body || !relay) return;
  const n = parseNote("", body);
  let key = `n-${slug(n.title)}.md`;
  if (notes.some((x) => x.key === key)) key = `n-${slug(n.title)}-${Date.now().toString(36)}.md`;
  $("bank-it").disabled = true;
  try {
    await relay.storage.set(key, body);
    $("capture").value = "";
    await boot();
  } catch (e) {
    sysline("couldn't bank that \u2014 " + String(e?.message || e).slice(0, 120));
  } finally {
    $("bank-it").disabled = !relay;
  }
}
function renderSample() {
  notes = [...SAMPLE_NOTES, ...SAMPLE_PROJECTS].map((s) => parseNote(s.key, s.body));
  wireBacklinks(notes);
  contexts = [];
  renderAll(true);
}
function renderAll(sample = false) {
  renderShelf(sample);
  renderProjects(sample);
  renderBoard(sample);
  renderNotes(sample);
}
var isProjectKey = (k) => /(^|\/)project-[^/]+\.md$/i.test(k || "");
function parseProjectCard(note) {
  const meta = {};
  const sections = {};
  let summary = "";
  let cur = null;
  for (const l of note.body.split("\n")) {
    const h2 = /^##\s+(.+)$/.exec(l);
    if (h2) {
      cur = h2[1].trim();
      sections[cur] = [];
      continue;
    }
    if (!cur) {
      if (!summary && l.trim().startsWith("> ")) summary = l.replace(/^\s*>\s?/, "").trim();
      const mm = /^-\s+\*\*([^:]+):\*\*\s*(.+)$/.exec(l);
      if (mm) (meta[mm[1].trim().toLowerCase()] ||= []).push(mm[2].trim());
    } else {
      const b = /^\s*[-*]\s+(.+)$/.exec(l);
      if (b) sections[cur].push(b[1].trim());
    }
  }
  return { key: note.key, title: note.title, summary, meta, sections };
}
function renderProjects(sample) {
  const box = $("projects");
  const note = $("projects-note");
  box.textContent = "";
  const projNotes = notes.filter((n) => isProjectKey(n.key));
  const openBy = /* @__PURE__ */ new Map();
  for (const n of notes) for (const t of n.tasks) if (!t.done) {
    const k = (t.section || n.title).toLowerCase();
    openBy.set(k, (openBy.get(k) || 0) + 1);
  }
  note.textContent = projNotes.length ? `${projNotes.length} project${projNotes.length === 1 ? "" : "s"} \u2014 extracted into your Bank` : sample ? "sample \u2014 this is Switchboard, extracted into itself" : "";
  if (!projNotes.length) {
    box.append(chipEl(sample ? "" : "no projects yet \u2014 run the Bank connector\u2019s extract-project on any repo, or publish one from a wrapp", "shelf-empty"));
    if (sample) box.lastChild.remove();
    if (!sample) return;
  }
  const URL_RE = /^https?:\/\//i;
  for (const n of projNotes) {
    const p = parseProjectCard(n);
    const card = document.createElement("div");
    card.className = "projcard";
    const head = document.createElement("div");
    head.className = "projhead";
    head.append(Object.assign(document.createElement("b"), { textContent: p.title }));
    const status = (p.meta.status || [])[0];
    if (status) head.append(Object.assign(document.createElement("i"), { className: "pstatus", textContent: status }));
    card.append(head);
    if (p.summary) card.append(Object.assign(document.createElement("div"), { className: "psum", textContent: p.summary }));
    const metaRow = document.createElement("div");
    metaRow.className = "pmeta";
    for (const s of (p.meta.stack || []).join(", ").split(", ").filter(Boolean)) metaRow.append(tag(s));
    for (const [k, vals] of Object.entries(p.meta)) {
      if (k === "status" || k === "stack") continue;
      for (const v of vals) if (URL_RE.test(v)) {
        const a = document.createElement("a");
        a.className = "plink";
        a.href = v;
        a.target = "_blank";
        a.rel = "noopener";
        a.textContent = k;
        metaRow.append(a);
      }
    }
    const openN = openBy.get(p.title.toLowerCase()) || 0;
    if (openN) metaRow.append(Object.assign(document.createElement("span"), { className: "ptasks", textContent: `${openN} open task${openN === 1 ? "" : "s"}` }));
    if (metaRow.children.length) card.append(metaRow);
    const stats = ["Packages", "Wrapps", "Docs"].map((s) => p.sections[s]?.length ? `${p.sections[s].length} ${s.toLowerCase()}` : null).filter(Boolean);
    if (stats.length) card.append(Object.assign(document.createElement("div"), { className: "pstats", textContent: stats.join(" \xB7 ") }));
    const road = p.sections.Roadmap || [];
    if (road.length) {
      const rl = document.createElement("div");
      rl.className = "proad";
      rl.append(Object.assign(document.createElement("span"), { className: "proadk", textContent: "roadmap" }));
      for (const item of road.slice(0, 4)) rl.append(Object.assign(document.createElement("div"), { className: "proaditem", textContent: item }));
      if (road.length > 4) rl.append(Object.assign(document.createElement("div"), { className: "proadmore", textContent: `+${road.length - 4} more` }));
      card.append(rl);
    }
    if (!sample && relay) {
      const foot = document.createElement("div");
      foot.className = "pfoot";
      const pub = document.createElement("button");
      pub.className = "linklike";
      pub.textContent = "publish to library \u2192";
      pub.title = "share this project as a context every wrapp can borrow";
      pub.onclick = () => void publishProject(p, pub);
      foot.append(pub);
      card.append(foot);
    }
    box.append(card);
  }
}
function tag(text) {
  const s = document.createElement("span");
  s.className = "ptag";
  s.textContent = text;
  return s;
}
async function publishProject(p, btn) {
  if (!relay) return;
  const data = {
    summary: p.summary,
    status: (p.meta.status || [])[0] || "",
    stack: (p.meta.stack || []).join(", ").split(", ").filter(Boolean),
    links: Object.entries(p.meta).flatMap(([k, vals]) => vals.filter((v) => /^https?:\/\//i.test(v)).map((url) => ({ label: k, url }))),
    roadmap: p.sections.Roadmap || [],
    docs: p.sections.Docs || [],
    packages: p.sections.Packages || [],
    wrapps: p.sections.Wrapps || []
  };
  btn.disabled = true;
  btn.textContent = "publishing\u2026";
  try {
    await relay.context.publish({ id: p.key.replace(/\.md$/, "").replace(/^.*project-/, ""), name: p.title, kind: "project", data });
    btn.textContent = "in your library \u2713";
    sysline("");
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "publish to library \u2192";
    sysline("couldn't publish \u2014 " + String(e?.message || e).slice(0, 120));
  }
}
function renderShelf(sample) {
  const box = $("shelf");
  box.textContent = "";
  if (sample || !contexts.length) {
    box.append(chipEl(sample ? "your brands + personal card appear here on connect" : "nothing in the library yet \u2014 build a brand in brandbrain, or add your details in the panel", "shelf-empty"));
    return;
  }
  const KIND_LABEL = { brand: "brand", personal: "you", csv: "live data", gsheet: "live data" };
  for (const c of contexts) {
    const chip = document.createElement("button");
    chip.className = "shelfchip" + (filterLink && c.name.toLowerCase() === filterLink.toLowerCase() ? " on" : "");
    const mk = document.createElement("b");
    mk.textContent = c.name[0]?.toUpperCase() ?? "\u2022";
    const nm = document.createElement("span");
    nm.textContent = c.name;
    const kd = document.createElement("i");
    kd.textContent = KIND_LABEL[(c.kind || "").toLowerCase()] || c.kind || "";
    chip.append(mk, nm, kd);
    chip.onclick = () => {
      filterLink = filterLink?.toLowerCase() === c.name.toLowerCase() ? null : c.name;
      renderAll();
    };
    box.append(chip);
  }
}
function chipEl(text, cls) {
  const d = document.createElement("div");
  d.className = cls || "chip";
  d.textContent = text;
  return d;
}
var DUE_RE = /^(.*?)\s+—\s+by\s+(.+)$/;
function renderBoard(sample) {
  const box = $("board");
  box.textContent = "";
  const groups = /* @__PURE__ */ new Map();
  for (const n of notes) for (const t of n.tasks) {
    const list = (t.section || n.title || "Inbox").trim() || "Inbox";
    if (!groups.has(list)) groups.set(list, { open: [], done: [] });
    groups.get(list)[t.done ? "done" : "open"].push({ n, t });
  }
  let totalOpen = 0, totalDone = 0;
  for (const g of groups.values()) {
    totalOpen += g.open.length;
    totalDone += g.done.length;
  }
  $("tasks-count").textContent = totalOpen || totalDone ? `${totalOpen} open${totalDone ? ` \xB7 ${totalDone} done` : ""}` : sample ? "sample board" : "all clear";
  populateLists([...groups.keys()]);
  $("show-done").hidden = !totalDone;
  $("show-done").textContent = showDone ? "hide done" : `show done${totalDone ? ` (${totalDone})` : ""}`;
  if (!groups.size) {
    box.append(chipEl(sample ? "your tasks land here as list cards \u2014 connect to start" : "no tasks yet \u2014 add one above, pull from your channels, or send them in from any Claude thread", "shelf-empty"));
    return;
  }
  const order = [...groups.entries()].sort((a, b) => b[1].open.length - a[1].open.length);
  for (const [list, g] of order) {
    if (!g.open.length && !(showDone && g.done.length)) continue;
    const card = document.createElement("div");
    card.className = "listcard";
    const head = document.createElement("div");
    head.className = "listhead";
    head.append(Object.assign(document.createElement("b"), { textContent: list }));
    head.append(Object.assign(document.createElement("i"), { textContent: g.open.length ? `${g.open.length} open` : "done" }));
    card.append(head);
    const rows = g.open.concat(showDone ? g.done : []);
    for (const { n, t } of rows) card.append(taskRow(n, t, sample));
    box.append(card);
  }
}
function taskRow(n, t, sample) {
  const row = document.createElement("label");
  row.className = "trow" + (t.done ? " done" : "");
  const cb = document.createElement("input");
  cb.type = "checkbox";
  cb.checked = t.done;
  cb.disabled = sample || !relay;
  cb.onchange = () => void toggleTask(n, t);
  const dm = DUE_RE.exec(t.text);
  const span = document.createElement("span");
  span.textContent = dm ? dm[1] : t.text;
  row.append(cb, span);
  if (dm && !t.done) row.append(Object.assign(document.createElement("span"), { className: "due", textContent: dm[2] }));
  return row;
}
function populateLists(lists) {
  const sel = $("task-list");
  if (!sel) return;
  const opts = [.../* @__PURE__ */ new Set(["Inbox", selectedList, ...lists])];
  sel.textContent = "";
  for (const l of opts) sel.append(new Option(l, l, false, l === selectedList));
  sel.append(new Option("\uFF0B new list\u2026", "__new__"));
}
var escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var normText = (s) => String(s || "").toLowerCase().replace(/\s+—\s+by\s+.*$/i, "").replace(/\s+/g, " ").trim();
function appendTask(existing, text, list) {
  const clean = text.trim();
  if (!clean) return null;
  for (const l of String(existing || "").split("\n")) {
    const m = /^\s*- \[( |x|X)\] (.+)$/.exec(l);
    if (m && normText(m[2]) === normText(clean)) return null;
  }
  const line = `- [ ] ${clean}`;
  let doc = existing && existing.trim() ? existing.replace(/\n+$/, "\n") : "# Tasks\n";
  const lines = doc.split("\n");
  const hi = lines.findIndex((l) => new RegExp(`^##\\s+${escapeRe(list)}\\s*$`, "i").test(l));
  if (hi === -1) {
    if (!doc.endsWith("\n")) doc += "\n";
    return `${doc}
## ${list}
${line}
`;
  }
  let j = hi + 1;
  while (j < lines.length && !/^##\s+/.test(lines[j])) j++;
  let at = j;
  while (at - 1 > hi && lines[at - 1].trim() === "") at--;
  lines.splice(at, 0, line);
  return lines.join("\n");
}
async function addTask() {
  const input = $("task-in");
  const text = input.value.trim();
  if (!text || !relay) return;
  const list = (selectedList || "Inbox").trim() || "Inbox";
  $("task-add").disabled = true;
  try {
    const existing = await relay.storage.get(TASKS_KEY).catch(() => null);
    const next = appendTask(existing || "", text, list);
    if (next) {
      await relay.storage.set(TASKS_KEY, next);
      input.value = "";
      await boot();
    } else {
      sysline(`\u201C${text.slice(0, 40)}\u201D is already on the ${list} list.`);
    }
  } catch (e) {
    sysline("couldn't add that \u2014 " + String(e?.message || e).slice(0, 100));
  } finally {
    $("task-add").disabled = !relay;
  }
}
async function toggleTask(note, task) {
  const lines = note.body.split("\n");
  lines[task.line] = task.done ? lines[task.line].replace(/- \[[xX]\]/, "- [ ]") : lines[task.line].replace("- [ ]", "- [x]");
  try {
    await relay.storage.set(note.key, lines.join("\n"));
    await boot();
  } catch (e) {
    sysline("couldn't update that \u2014 " + String(e?.message || e).slice(0, 100));
  }
}
function renderNotes(sample) {
  const box = $("notes");
  box.textContent = "";
  $("brain-note").textContent = sample ? "sample brain \u2014 connect to start yours" : filterLink ? `filtered by [[${filterLink}]] \u2014 click the chip again to clear` : `${notes.length} note${notes.length === 1 ? "" : "s"}, newest first`;
  const shown = notes.filter((n) => !isProjectKey(n.key)).filter((n) => !filterLink || n.links.some((l) => l.toLowerCase() === filterLink.toLowerCase()) || n.title.toLowerCase() === filterLink.toLowerCase()).slice().reverse();
  if (!shown.length) {
    box.append(chipEl(filterLink ? "nothing links here yet" : "empty brain \u2014 bank the first note above", "shelf-empty"));
    return;
  }
  for (const n of shown) {
    const card = document.createElement("div");
    card.className = "note";
    const h = document.createElement("div");
    h.className = "nt";
    h.textContent = n.title;
    card.append(h);
    const snippet = n.body.split("\n").filter((l) => l.trim() && !l.startsWith("# ")).slice(0, 3).join(" \xB7 ").slice(0, 220);
    if (snippet) card.append(Object.assign(document.createElement("div"), { className: "nb", textContent: snippet }));
    if (n.links.length || n.backlinks.length) {
      const lr = document.createElement("div");
      lr.className = "nlinks";
      for (const l of n.links) {
        const b = document.createElement("button");
        b.className = "wikilink";
        b.textContent = `[[${l}]]`;
        b.onclick = () => {
          filterLink = filterLink?.toLowerCase() === l.toLowerCase() ? null : l;
          renderAll(sample);
        };
        lr.append(b);
      }
      if (n.backlinks.length) lr.append(Object.assign(document.createElement("span"), { className: "backl", textContent: `\u2190 ${n.backlinks.join(", ")}` }));
      card.append(lr);
    }
    if (!sample && relay) {
      const del = document.createElement("button");
      del.className = "ndel";
      del.textContent = "forget";
      del.onclick = async () => {
        if (confirm(`Forget \u201C${n.title}\u201D? The .md file is deleted.`)) {
          await relay.storage.delete(n.key).catch(() => {
          });
          await boot();
        }
      };
      card.append(del);
    }
    box.append(card);
  }
}
var ASK_CHIPS = ["what's on my plate this week?", "summarize everything about the launch", "which brand do my notes mention most?"];
var askChipBox = $("ask-chips");
for (const q of ASK_CHIPS) {
  const b = document.createElement("button");
  b.className = "chip";
  b.type = "button";
  b.textContent = q;
  b.onclick = () => {
    $("ask-in").value = q;
  };
  askChipBox.append(b);
}
$("ask-go").addEventListener("click", ask);
$("ask-in").addEventListener("keydown", (e) => {
  if (e.key === "Enter") ask();
});
async function ask() {
  const q = $("ask-in").value.trim();
  if (!q || !relay || asking) return;
  const my = ++askSeq;
  asking = true;
  reflect();
  const out = $("ask-out");
  out.hidden = false;
  out.textContent = "";
  let corpus = "";
  for (const n of notes) {
    if (corpus.length > 24e3) {
      corpus += "\n[...more notes truncated]";
      break;
    }
    corpus += `
--- ${n.title} (${n.key}) ---
${n.body}
`;
  }
  const shelfNames = contexts.map((c) => `${c.name} (${c.kind || "context"})`).join(", ");
  const prompt2 = [
    "You are the user's context bank \u2014 answer from THEIR notes below, plus the names of what's in their library. Cite note titles when you draw on them. If the notes don't cover it, say so plainly. Be concise and direct; second person.",
    shelfNames ? `LIBRARY (names only): ${shelfNames}` : "",
    `NOTES:${corpus || "\n(none yet)"}`,
    `QUESTION: ${q}`
  ].filter(Boolean).join("\n\n");
  try {
    for await (const d of relay.stream({ prompt: prompt2 })) {
      if (my !== askSeq) return;
      if (d.type === "text") out.textContent += d.text;
      else if (d.type === "error") throw new Error(d.error?.message || "stream error");
    }
  } catch (e) {
    out.textContent += `
[the brain went quiet \u2014 ${String(e?.message || e).slice(0, 100)}]`;
  } finally {
    if (my === askSeq) {
      asking = false;
      reflect();
    }
  }
}
$("task-add").addEventListener("click", addTask);
$("task-in").addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTask();
});
$("task-list").addEventListener("change", (e) => {
  const v = e.target.value;
  if (v === "__new__") {
    const name = (prompt("New list name:", "") || "").trim();
    selectedList = name || "Inbox";
    renderAll();
  } else selectedList = v;
});
$("show-done").addEventListener("click", () => {
  showDone = !showDone;
  renderAll();
});
$("sync-go").addEventListener("click", syncTasks);
function setSync(on, line) {
  syncing = on;
  if (line != null) {
    const s = $("sync-line");
    s.hidden = !line;
    s.textContent = line;
  }
  reflect();
}
async function gatherProjects(myRun) {
  const projs = contexts.filter((c) => (c.kind || "").toLowerCase() === "project");
  if (!projs.length) return "";
  let out = "";
  for (const p of projs) {
    if (myRun !== syncSeq) return "";
    if (out.length > 12e3) break;
    const full = await relay.context.use(p.id).catch(() => null);
    const data = full && "data" in full ? full.data : full;
    const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
    out += `
### PROJECT: ${p.name}
${text.slice(0, 4e3)}
`;
  }
  return out;
}
async function discoverChannels(myRun) {
  try {
    const c = JSON.parse(localStorage.getItem(PREFIX_CACHE) || "null");
    if (c) return c;
  } catch {
  }
  const spec = CHANNELS.map((c) => `"${c.key}" (tools like ${c.tools})`).join("; ");
  let text = "";
  for await (const d of relay.stream({
    prompt: `Look at the MCP tool names available to you. For each of these sources find the connector that serves it: ${spec}. Reply with ONLY a JSON object mapping each key (${CHANNELS.map((c) => c.key).join(", ")}) to that connector's tool-name prefix up to and INCLUDING the trailing double underscore \u2014 e.g. "mcp__aaae5ded_1234__" \u2014 or null if you have no such tools. No prose, no fences.`,
    agentic: true
  })) {
    if (myRun !== syncSeq) return null;
    if (d.type === "text") text += d.text;
    else if (d.type === "error") throw new Error(d.error?.message || "stream error");
  }
  let obj = null;
  const m = text.replace(/```[a-z]*\n?/gi, "").match(/\{[\s\S]*\}/);
  if (m) {
    try {
      obj = JSON.parse(m[0]);
    } catch {
    }
  }
  obj = obj || {};
  try {
    localStorage.setItem(PREFIX_CACHE, JSON.stringify(obj));
  } catch {
  }
  return obj;
}
function buildSyncPrompt(found, projectText) {
  const channelLines = found.map((c) => `- ${c.label}: ${c.what}. Use its tools (${c.tools}). Look back ~30 days; make as few calls as possible.`).join("\n");
  return [
    "You are the user's chief of staff, assembling their personal to-do list by pulling OPEN action items that are theirs to do, from several channels. Only real, still-open, actionable items \u2014 short, imperative, specific, deduplicated. Skip anything already done or handled, FYIs, newsletters, receipts, and automated notifications.",
    found.length ? "CHANNELS TO PULL:\n" + channelLines : "",
    projectText ? "BRANDBRAIN PROJECTS \u2014 extract open next-steps / TODOs mentioned in each; use the project name as the source:\n" + projectText : "",
    "Then reply with ONLY a JSON array \u2014 no prose, no markdown fences. Each element exactly:",
    '{"text": "<short imperative action>", "source": "<Gmail|WhatsApp|Granola|the project name>", "due": "<optional short due hint, else empty>"}',
    'At most 40 items, most important first. Fold a due hint into text when it matters (e.g. "Reply to Acme re: renewal \u2014 by Fri"). If a tool is denied or a channel is empty, skip it silently. If there is genuinely nothing open anywhere, reply with exactly []'
  ].filter(Boolean).join("\n\n");
}
function parseTodoJson(text) {
  const t = text.replace(/```[a-z]*\n?/gi, "");
  const s = t.indexOf("[");
  const e = t.lastIndexOf("]");
  if (s === -1 || e <= s) return null;
  let arr;
  try {
    arr = JSON.parse(t.slice(s, e + 1));
  } catch {
    return null;
  }
  if (!Array.isArray(arr)) return null;
  return arr.map((x) => ({ text: String(x?.text ?? "").trim(), source: String(x?.source ?? "").trim() })).filter((x) => x.text);
}
function buildSyncedNote(existingBody, items) {
  const state = /* @__PURE__ */ new Map();
  const add = (rawText, source, done) => {
    const text = String(rawText || "").trim();
    if (!text) return;
    const k = text.toLowerCase().replace(/\s+/g, " ");
    if (state.has(k)) return;
    state.set(k, { done: !!done, text, source: (source || "Synced").trim() || "Synced" });
  };
  if (existingBody) for (const tk of parseNote(SYNC_KEY, existingBody).tasks) add(tk.text, tk.section || "Synced", tk.done);
  for (const it of items) add(it.text, it.source, false);
  const groups = /* @__PURE__ */ new Map();
  for (const v of state.values()) {
    if (!groups.has(v.source)) groups.set(v.source, []);
    groups.get(v.source).push(v);
  }
  const stamp = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10);
  let md = `# ${SYNC_TITLE}

_synced ${stamp} \xB7 ${[...groups.keys()].join(" \xB7 ") || "nothing open"}_
`;
  for (const [src, arr] of groups) {
    md += `
## ${src}
`;
    for (const v of arr) md += `- [${v.done ? "x" : " "}] ${v.text}
`;
  }
  return md;
}
async function syncTasks() {
  if (!relay || syncing) return;
  const myRun = ++syncSeq;
  sysline("");
  setSync(true, "reading your brandbrain projects\u2026");
  try {
    const projectText = await gatherProjects(myRun);
    if (myRun !== syncSeq) return;
    setSync(true, "finding your gmail, whatsapp & granola connectors\u2026");
    const prefixes = await discoverChannels(myRun);
    if (myRun !== syncSeq) return;
    const valid = /^mcp__[A-Za-z0-9_]+__$/;
    const found = CHANNELS.filter((c) => valid.test(prefixes?.[c.key] || ""));
    if (!found.length && !projectText) {
      throw new Error("nothing to sync yet \u2014 no gmail / whatsapp / granola connector on your Claude, and no brandbrain projects in your library. Add a connector on claude.ai (Settings \u2192 Connectors), or publish a project from brandbrain.");
    }
    if (found.length) {
      const names = found.map((c) => c.label).join(", ");
      setSync(true, `asking your consent to read ${names}\u2026`);
      await relay.connect({
        reason: `sync your open to-dos from ${names} (read-only)`,
        tools: found.map((c) => prefixes[c.key] + "*"),
        models: ["sonnet"],
        contextKinds: KINDS
      });
      if (myRun !== syncSeq) return;
    }
    setSync(true, "gathering your open to-dos across channels\u2026");
    let text = "";
    for await (const d of relay.stream({ prompt: buildSyncPrompt(found, projectText), agentic: true })) {
      if (myRun !== syncSeq) return;
      if (d.type === "tool_proposed") setSync(true, "reading " + d.call.name.split("__").pop() + "\u2026");
      else if (d.type === "tool_result" && !d.result.ok) setSync(true, "\u26D4 " + (d.result.error?.message || "denied") + " \u2014 continuing\u2026");
      else if (d.type === "text") text += d.text;
      else if (d.type === "error") throw new Error(d.error?.message || "stream error");
    }
    if (myRun !== syncSeq) return;
    const items = parseTodoJson(text);
    if (!items) throw new Error("your Claude answered but not with a parseable to-do list \u2014 Sync again, it usually lands on the second pass.");
    const before = notes.find((n) => n.key === SYNC_KEY)?.tasks.length ?? 0;
    const existing = await relay.storage.get(SYNC_KEY).catch(() => null);
    await relay.storage.set(SYNC_KEY, buildSyncedNote(existing, items));
    await boot();
    const after = notes.find((n) => n.key === SYNC_KEY)?.tasks.length ?? 0;
    const added = Math.max(0, after - before);
    setSync(false, added ? `\u2713 synced \u2014 ${added} new to-do${added === 1 ? "" : "s"} added` : "\u2713 synced \u2014 nothing new, you're all caught up");
  } catch (err) {
    if (myRun !== syncSeq) return;
    try {
      localStorage.removeItem(PREFIX_CACHE);
    } catch {
    }
    setSync(false, "");
    sysline("sync failed \u2014 " + String(err?.message || err).slice(0, 240));
  } finally {
    if (myRun === syncSeq) setSync(false);
  }
}
//# sourceMappingURL=bank.js.map
