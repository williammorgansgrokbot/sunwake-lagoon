# Sunwake Lagoon

An original water-park mini golf game. Milestone 1 is the vertical slice: **Atoll Current**, hole 4, par 3, on Coral Atoll.

The other seventeen holes are on the scorecard and are not playable yet. Nothing here is a real water park, and the game is not published.

## Play it locally

From this folder:

```bash
python3 -m http.server 5173
```

Then open [http://127.0.0.1:5173](http://127.0.0.1:5173). There is no build step. `index.html` loads vendored Three.js r160. Prop meshes are GLBs in `assets/models`. Texture credits are in `CREDITS.md`.

## This hole

The tide runs counterclockwise around a sandbar. Aim upstream of the cup (a little east of a straight line) at an easy pace and let the water finish the putt. A straight hit at the flag usually misses. The coral tube on the left is a shortcut if you land in the hopper. The blowhole on the north-east bank is a timed hazard beside the line.

Drag back from the ball to aim and set power, then release. Two fingers orbit, pinch zooms, and Reset view returns to the hole. Keyboard: A/D aim, hold Space to charge. Gamepad: left stick aims, right trigger or right shoulder charges. Q cycles quality, M mutes, C resets the camera, backtick shows FPS, Esc pauses.

Pass-and-play is one to six players, eight strokes maximum on a hole.
