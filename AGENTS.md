# AGENTS.md

## Lessons

- This repository uses native ES modules with Three.js r180 and Vite 7. Distances are in metres, Y points up, the coast runs along Z, and north is inland toward negative X. Road centres, passable corridors, and camera stops live in `src/layout.js`.
- On this host the default PATH can point at a stale Node installation. Use an installed Node 22.12+ or 24 release for Vite. Browser launches and heavy workloads must run through `~/.codex/bin/heavy-gate` under the shared slot policy.
- The slow-device renderer caches layer 0 with depth when the camera is stationary. Put independently moving elements such as boats and gulls on layer 1 and light both layers. Custom shaders must convert their output using the Three.js colorspace chunk for consistent colours on the canvas and render target.
- Keep the leaf shader's crown normals for back-facing cards so that light comes through the canopy. Tree prototypes share geometry and materials. Change the transform of a clone when placing an individual tree.
- Use `imageUrl` for local scene JPEGs so the portable build can inline them. Run `npm run build` before `npm run offline` when generating both outputs, since the Vite build cleans the dist folder.
