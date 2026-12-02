# Rulebook Arcade

[![Made with pollinations.ai](https://raw.githubusercontent.com/pollinations/pollinations/main/packages/ui/src/brand/badge-made-with.svg)](https://pollinations.ai/?ref=badge)

Describe an idea and play a small grid puzzle that reflects it. The puzzle can require collecting objects, opening a gate, or pushing a parcel to its destination before reaching the exit.

A Pollinations text model writes the story and selects the visual theme, layout and objectives in a JSON brief. The browser assembles a grid from that brief and computes the shortest route using the game's movement rules. That route provides the move count to beat and the optional hint. The solver rejects unsolvable layouts and trivial routes before play.

The official Pollinations Connect component lets visitors generate levels from their own Pollen balance. The app checks that its model, `openai/gpt-5.4-nano`, is available to Quest balance before generating. Players can open the demos or a shared level without signing in. Share links store only the level data in the URL fragment.

The *Museum Night Guard Pages* demo came from an actual Pollinations request for a night guard who collects two lost pages and opens a gate. The solver found an 11-move route. The other two demos are hand-built.

Built for [Quest #20021](https://github.com/pollinations/pollinations/issues/20021).

[Play Rulebook Arcade](https://rulebook-arcade.jm716111.chatgpt.site/)

![Rulebook Arcade showing the Midnight Greenhouse demo](screenshot.png)

## Run locally

Serve `dist/` with any static HTTP server. Run `npm test` with Node.js 20 or newer to verify the engine, solver, and shared level format.
