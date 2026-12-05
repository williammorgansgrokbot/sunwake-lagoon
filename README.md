# Sunwake Lagoon

An original water-park mini golf game. The park is pirate-themed: Pirate Cove, then Skull Mountain. Milestone 1 is **Atoll Current**, hole 4, par 3, in Pirate Cove.

The other seventeen holes are on the scorecard and are not playable yet. Nothing here is a real water park, and the game is not published.

## Play it locally

From this folder:

```bash
python3 -m http.server 5173
```

Then open [http://127.0.0.1:5173](http://127.0.0.1:5173). There is no build step. `index.html` loads vendored Three.js r160. Prop meshes are GLBs in `assets/models`. Texture credits are in `CREDITS.md`.

## This hole

The tide runs counterclockwise around the cove. Aim upstream of the cup (a little east of a straight line) at an easy pace and let the water finish the putt. A straight hit at the flag usually misses. The slide on the left leaves the galleon if you land in the hopper. The blowhole on the north-east bank is a timed hazard beside the line. After the hole, a short skippable cutscene plays, then the scorecard.

Drag back from the ball to aim and set power, then release. Two fingers orbit, pinch zooms, and Reset view returns to the hole. Keyboard: A/D aim, hold Space to charge. Gamepad: left stick aims, right trigger or right shoulder charges. Q cycles quality, M mutes, C resets the camera, backtick shows FPS, Esc pauses.

Pass-and-play is one to six players, eight strokes maximum on a hole.
