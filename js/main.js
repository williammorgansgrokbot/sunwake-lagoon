import { createGame } from "./game.js";

const canvas = document.getElementById("c");
const boot = document.getElementById("boot");

try {
  const game = await createGame(canvas);
  window.__SUNWAKE__ = game.debug();
  if (boot) boot.classList.add("hidden");
} catch (err) {
  if (boot) {
    boot.classList.remove("hidden");
    boot.textContent = "Sunwake Lagoon needs WebGL to open the water.";
  }
  console.error(err);
}
