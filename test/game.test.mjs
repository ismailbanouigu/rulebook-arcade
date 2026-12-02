import assert from "node:assert/strict";
import test from "node:test";
import { buildLevel, demos, initialState, levelPayload, moves, parseLevel, solve, step, verifyLevel, won } from "../dist/game.js";

test("each demo has a verified route playable by the same movement rules", () => {
    for (const demo of demos) {
        const { level, length } = verifyLevel(demo);
        const route = solve(level);
        assert.equal(route.length, length);
        assert.ok(length >= 8);
        const ending = route.reduce((state, move) => step(level, state, move), initialState(level));
        assert.ok(won(level, ending));
    }
});

test("a closed gate blocks movement until the switch is pressed", () => {
    const level = parseLevel({
        title: "Gate", story: "Open the path.", theme: "archive",
        rows: ["#######", "#@A..E#", "#a....#", "#.....#", "#######"],
    });
    const start = initialState(level);
    const right = moves.find(move => move.label === "Right");
    const down = moves.find(move => move.label === "Down");
    const up = moves.find(move => move.label === "Up");
    assert.strictEqual(step(level, start, right), start);
    const switched = step(level, start, down);
    assert.ok(switched.gateOpen);
    assert.notEqual(step(level, step(level, switched, up), right).player, start.player);
});

test("cargo stuck in a corner prevents the layout from being accepted", () => {
    assert.throws(() => verifyLevel({
        title: "Stuck", story: "Try to reach the goal.", theme: "orbit",
        rows: ["#######", "#o...E#", "#.....#", "#@.x..#", "#######"],
    }), /no verified solution/);
});

test("shared level payload round-trips without state or credentials", () => {
    const { level } = verifyLevel(demos[1]);
    const fragment = encodeURIComponent(JSON.stringify(levelPayload(level)));
    const restored = JSON.parse(decodeURIComponent(fragment));
    assert.deepEqual(restored, demos[1]);
    assert.deepEqual(Object.keys(restored), ["title", "story", "theme", "rows"]);
    assert.throws(() => verifyLevel({ ...restored, rows: ["#####", "#@.E#", "#.*<#", "#...#", "#####"] }));
});

test("the designer's allowed layout and objective combinations are solvable", () => {
    const all = ["collect", "gate", "deliver"];
    for (const layout of ["halls", "crossing"]) {
        for (let mask = 1; mask < 8; mask++) {
            const brief = {
                title: "Round", story: "Complete the marked objectives.", theme: "archive",
                layout, objectives: all.filter((_, index) => mask & (1 << index)),
            };
            for (const idea of ["A", "B", "C", "D"]) {
                assert.doesNotThrow(() => buildLevel(brief, idea), `${layout}/${brief.objectives.join("+")}/${idea}`);
            }
        }
    }
});
