import { buildLevel, demos, initialState, levelPayload, moves, promptFor, solve, step, themes, verifyLevel, won } from "./game.js";

const API = "https://gen.pollinations.ai";
const MODEL = "openai/gpt-5.4-nano";
const el = id => document.getElementById(id);
const board = el("board");
const status = el("game-status");
const moveButtons = [];
let level, state, par;
let history = [];

function load(source, { focus = false } = {}) {
    const verified = verifyLevel(source);
    level = verified.level;
    par = verified.length;
    state = initialState(level);
    history = [];
    el("level-title").textContent = level.title;
    el("story").textContent = level.story;
    el("par").textContent = `Par ${par}`;
    el("share-link").hidden = true;
    board.dataset.theme = level.theme;
    board.style.setProperty("--columns", level.width);
    status.textContent = "Level solved and verified. Your turn.";
    render();
    if (focus) board.focus();
}

function render() {
    const theme = themes[level.theme];
    const painted = Array.from(level.cells, (tile, pos) => {
        const cell = document.createElement("span");
        cell.className = "tile";
        let kind = "floor";
        let label = "";
        if (pos === state.player) {
            kind = "hero";
            label = "●";
        } else if (pos === state.parcel) {
            kind = pos === level.pad ? "delivered" : "parcel";
            label = "■";
        } else if (tile === "#") kind = "wall";
        else if (tile === "E") {
            kind = "exit";
            label = "↗";
        } else if (tile === "*" && !(state.taken & (1 << level.tokens.indexOf(pos)))) {
            kind = "token";
            label = "◆";
        } else if (tile === "a" || tile === "A") {
            kind = tile === "a" ? "switch" : "gate";
            if (state.gateOpen) kind += " open";
            label = tile === "a" ? "⊙" : "╫";
        } else if (pos === level.pad) {
            kind = "pad";
            label = "□";
        }
        cell.classList.add(...kind.split(" "));
        cell.textContent = label;
        cell.setAttribute("aria-hidden", "true");
        return cell;
    });
    board.replaceChildren(...painted);
    const objectives = [];
    if (level.tokens.length) {
        const count = level.tokens.filter((_, i) => state.taken & (1 << i)).length;
        objectives.push(["◆", `${theme.token} ${count}/${level.tokens.length}`, count === level.tokens.length]);
    }
    if (level.switchAt !== undefined) objectives.push(["⊙", state.gateOpen ? "Gate open" : "Open gate", state.gateOpen]);
    if (level.pad >= 0) {
        const delivered = state.parcel === level.pad;
        objectives.push(["■", delivered ? `${theme.parcel} delivered` : `${theme.parcel} to ${theme.pad.toLowerCase()}`, delivered]);
    }
    objectives.push(["↗", `Reach ${theme.exit.toLowerCase()}`, won(level, state)]);
    el("legend").replaceChildren(...objectives.map(([symbol, label, complete]) => {
        const item = document.createElement("span");
        item.classList.toggle("complete", complete);
        item.textContent = `${complete ? "✓" : symbol} ${label}`;
        return item;
    }));
    el("counter").textContent = `${history.length} ${history.length === 1 ? "move" : "moves"}`;
    el("undo").disabled = !history.length;
    el("hint").disabled = won(level, state);
    for (const button of moveButtons) button.disabled = won(level, state);
}

function apply(move) {
    if (won(level, state)) return;
    const next = step(level, state, move);
    if (next === state) {
        status.textContent = `Blocked going ${move.label.toLowerCase()}.`;
        return;
    }
    history.push(state);
    state = next;
    render();
    if (won(level, state)) status.textContent = `Solved in ${history.length} moves${history.length === par ? " at par" : ""}.`;
    else if (state.player === level.exit) status.textContent = "Finish the remaining objectives before exiting.";
    else status.textContent = `Column ${state.player % level.width + 1}, row ${Math.floor(state.player / level.width) + 1}.`;
}

for (const move of moves) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = move.label;
    button.className = move.label.toLowerCase();
    button.addEventListener("click", () => apply(move));
    el("directions").append(button);
    moveButtons.push(button);
}
board.addEventListener("keydown", event => {
    const move = moves.find(option => option.key === event.key);
    if (!move || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    apply(move);
});
el("undo").addEventListener("click", () => {
    if (!history.length) return;
    state = history.pop();
    render();
    status.textContent = "Last move undone.";
});
el("reset").addEventListener("click", () => load(levelPayload(level), { focus: true }));
el("hint").addEventListener("click", () => {
    const route = solve(level, state);
    status.textContent = route?.length
        ? `One route starts by moving ${route[0].label.toLowerCase()}.`
        : "This position is stuck. Undo a move or restart.";
});
el("share").addEventListener("click", async () => {
    const url = new URL(location.pathname, location.origin);
    url.hash = `level=${encodeURIComponent(JSON.stringify(levelPayload(level)))}`;
    try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = "Shareable level link copied.";
    } catch {
        const input = el("share-link");
        input.value = url.href;
        input.hidden = false;
        input.select();
        status.textContent = "Select and copy the link below.";
    }
});

for (const demo of demos) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = demo.title;
    button.addEventListener("click", () => load(demo, { focus: true }));
    el("demos").append(button);
}
function importSharedLevel() {
    const shared = location.hash.startsWith("#level=") && location.hash.slice(7);
    if (!shared) return;
    try {
        if (shared.length > 4000) throw new Error("This shared level link is too long.");
        load(JSON.parse(decodeURIComponent(shared)));
    } catch {
        load(demos[0]);
        status.textContent = "This shared level is invalid. A demo is loaded instead.";
    }
}
load(demos[0]);
importSharedLevel();
window.addEventListener("hashchange", importSharedLevel);

el("forge").addEventListener("submit", async event => {
    event.preventDefault();
    const idea = el("idea").value.trim();
    const feedback = el("forge-status");
    if (idea.length < 10) {
        feedback.textContent = "Add a little more detail to your game idea.";
        return;
    }
    const key = document.querySelector("polli-connect").apiKey;
    if (!key) {
        feedback.textContent = "Connect your Pollinations account before generating.";
        return;
    }
    el("make").disabled = true;
    feedback.textContent = "Designing your level…";
    try {
        const model = await fetch(`${API}/v1/models/${encodeURIComponent(MODEL)}`, { signal: AbortSignal.timeout(10000) });
        if (!model.ok || (await model.json()).paid_only !== false) {
            throw new Error("The level model is unavailable for Quest balance.");
        }
        const reply = await fetch(`${API}/v1/chat/completions`, {
            method: "POST",
            headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
            body: JSON.stringify({
                model: MODEL,
                max_tokens: 900,
                response_format: { type: "json_object" },
                messages: [{ role: "user", content: promptFor(idea) }],
            }),
            signal: AbortSignal.timeout(45000),
        });
        if (!reply.ok) throw new Error(`Pollinations returned HTTP ${reply.status}. Check your connection and balance.`);
        const content = (await reply.json()).choices?.[0]?.message?.content;
        if (typeof content !== "string" || content.length > 4000) throw new Error("The model returned an invalid level.");
        let source;
        try { source = JSON.parse(content); } catch { throw new Error("The model returned an invalid level. Try again."); }
        load(buildLevel(source, idea), { focus: true });
        feedback.textContent = "Level ready.";
    } catch (error) {
        feedback.textContent = error.name === "TimeoutError" ? "The request timed out. Try again." : error.message;
    } finally {
        el("make").disabled = false;
    }
});
