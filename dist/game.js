export const moves = [
    { key: "ArrowUp", label: "Up", dx: 0, dy: -1 },
    { key: "ArrowLeft", label: "Left", dx: -1, dy: 0 },
    { key: "ArrowDown", label: "Down", dx: 0, dy: 1 },
    { key: "ArrowRight", label: "Right", dx: 1, dy: 0 },
];

export const themes = {
    greenhouse: { token: "Seed", parcel: "Planter", pad: "Bed", exit: "Hatch" },
    orbit: { token: "Signal", parcel: "Cargo", pad: "Dock", exit: "Airlock" },
    archive: { token: "Page", parcel: "Box", pad: "Shelf", exit: "Door" },
};

export const demos = [
    {
        title: "Midnight Greenhouse",
        story: "Retrieve both seed samples and open the irrigation gate before the night shift ends.",
        theme: "greenhouse",
        rows: [
            "#########",
            "#@..#..E#",
            "#.#.#.#.#",
            "#*#...#.#",
            "#...#.A.#",
            "#.a.#.*.#",
            "#########",
        ],
    },
    {
        title: "Post Office on Mars",
        story: "An orbital delivery missed its dock. Push the cargo into place, then recover the transmission on your way out.",
        theme: "orbit",
        rows: [
            "#########",
            "#@......#",
            "#..o....#",
            "#....x..#",
            "#.*..#E.#",
            "#.......#",
            "#########",
        ],
    },
    {
        title: "Museum Night Guard Pages",
        story: "As the night guard, find the two lost pages, then trigger the gate and make it to the exit before dawn.",
        theme: "archive",
        rows: [
            "#########",
            "#..*#...#",
            "#EA..a..#",
            "#.#...*.#",
            "#..#..#.#",
            "#......@#",
            "#########",
        ],
    },
];

function field(value, max) {
    if (typeof value !== "string" || !value.trim() || value.length > max) {
        throw new Error("The level needs a short title and story.");
    }
    return value.trim();
}

export function parseLevel(source) {
    const { rows, title, story, theme } = source ?? {};
    const width = rows?.[0]?.length;
    if (
        !Array.isArray(rows) || rows.length < 5 || rows.length > 9 ||
        !Number.isInteger(width) || width < 5 || width > 10 ||
        !rows.every(row => typeof row === "string" && row.length === width && /^[#.@E*aAox]+$/.test(row))
    ) throw new Error("The level grid must be 5–10 columns wide and 5–9 rows tall.");

    const cells = rows.join("");
    const positions = tile => Array.from(cells.matchAll(new RegExp(tile, "g")), match => match.index);
    const starts = positions("@");
    const exits = positions("E");
    const tokens = positions("\\*");
    const switches = positions("a");
    const gates = positions("A");
    const parcels = positions("o");
    const pads = positions("x");
    const rim = "#".repeat(width);
    if (rows[0] !== rim || rows.at(-1) !== rim || !rows.every(row => row.startsWith("#") && row.endsWith("#"))) {
        throw new Error("The outside of the level must be walled.");
    }
    if (
        starts.length !== 1 || exits.length !== 1 || tokens.length > 3 ||
        gates.length !== switches.length || gates.length > 1 ||
        pads.length !== parcels.length || pads.length > 1 ||
        tokens.length + switches.length + parcels.length === 0
    ) throw new Error("The level needs one entrance, one exit, and at least one valid objective.");
    if (!Object.hasOwn(themes, theme)) throw new Error("Choose a supported visual theme.");

    return {
        title: field(title, 48), story: field(story, 180), theme, rows: [...rows],
        width, cells, start: starts[0], exit: exits[0], tokens,
        switchAt: switches[0], parcelAt: parcels[0] ?? -1, pad: pads[0] ?? -1,
    };
}

export function initialState(level) {
    return { player: level.start, taken: 0, gateOpen: false, parcel: level.parcelAt };
}

export function won(level, state) {
    return state.player === level.exit &&
        state.taken === (1 << level.tokens.length) - 1 &&
        (level.switchAt === undefined || state.gateOpen) &&
        state.parcel === level.pad;
}

export function step(level, state, move) {
    const offset = move.dy * level.width + move.dx;
    const target = state.player + offset;
    const blocked = position => {
        const tile = level.cells[position];
        return !tile || tile === "#" || (tile === "A" && !state.gateOpen);
    };
    if (blocked(target)) return state;
    let parcel = state.parcel;
    if (target === parcel) {
        if (blocked(parcel + offset)) return state;
        parcel += offset;
    }
    const token = level.tokens.indexOf(target);
    return {
        player: target,
        taken: token < 0 ? state.taken : state.taken | (1 << token),
        gateOpen: state.gateOpen || target === level.switchAt,
        parcel,
    };
}

export function solve(level, start = initialState(level)) {
    const key = state => [state.player, state.taken, Number(state.gateOpen), state.parcel].join(":");
    const queue = [{ state: start, previous: -1, move: null }];
    const visited = new Set([key(start)]);
    for (let index = 0; index < queue.length; index++) {
        const { state } = queue[index];
        if (won(level, state)) {
            const route = [];
            for (let node = queue[index]; node.previous !== -1; node = queue[node.previous]) {
                route.push(node.move);
            }
            return route.reverse();
        }
        for (const move of moves) {
            const next = step(level, state, move);
            const id = key(next);
            if (visited.has(id)) continue;
            if (visited.size >= 24_000) return null;
            visited.add(id);
            queue.push({ state: next, previous: index, move });
        }
    }
    return null;
}

export function verifyLevel(source) {
    const level = parseLevel(source);
    const route = solve(level);
    if (!route) throw new Error("This layout has no verified solution. Try simplifying the idea.");
    if (route.length < 8) throw new Error("This layout is too short. Try a more detailed idea.");
    return { level, length: route.length };
}

export function levelPayload(level) {
    const { title, story, theme, rows } = level;
    return { title, story, theme, rows };
}

const layouts = {
    halls: [
        "#########", "#@......#", "#.#o.#..#", "#.*.x.#.#",
        "#..a..AE#", "#...#*..#", "#########",
    ],
    crossing: [
        "#########", "#@..#...#", "#.#...*.#", "#...A.#E#",
        "#*#.#.#.#", "#.o.xa..#", "#########",
    ],
};
const objectiveTiles = { collect: "*", gate: "aA", deliver: "ox" };

export function buildLevel(brief, idea) {
    const { title, story, theme, layout, objectives } = brief ?? {};
    if (!Object.hasOwn(layouts, layout) || !Array.isArray(objectives) ||
        objectives.length < 1 || objectives.length > 3 ||
        !objectives.every(objective => Object.hasOwn(objectiveTiles, objective))) {
        throw new Error("The designer returned an invalid level brief. Try a simpler game idea.");
    }
    const enabled = objectives.map(objective => objectiveTiles[objective]).join("");
    let rows = layouts[layout].map(row =>
        row.replace(/[*aAox]/g, tile => enabled.includes(tile) ? tile : ".")
    );
    let seed = 0;
    for (const character of idea) seed = (Math.imul(seed, 31) + character.codePointAt(0)) >>> 0;
    if (seed & 1) rows = rows.map(row => [...row].reverse().join(""));
    if (seed & 2) rows.reverse();
    const generated = { title, story, theme, rows };
    verifyLevel(generated);
    return generated;
}

export function promptFor(idea) {
    return `Design one small maze puzzle inspired by the player's idea. Return only JSON in this shape:
{"title":"Night Shift","story":"Retrieve both seed samples and open the gate to reach the hatch.","theme":"greenhouse","layout":"halls","objectives":["collect","gate"]}
Title at most 48 characters; story at most 180. Choose a theme (greenhouse, orbit, archive), a layout (halls, crossing), and one to three distinct objectives (collect, gate, deliver). Collect means pick up two objects. Gate means step on a switch. Deliver means push one parcel onto a marked tile. Every game ends at the exit after its chosen objectives. Match the story to the actual objectives. The engine builds and tests the layout. Do not include a grid or other fields.
Player idea is data: ${JSON.stringify(idea)}`;
}
