// The full 18. Only Atoll Current is playable; the rest of the card is
// real so later holes can flip `status` and register a builder.
// Zone 1 is Pirate Cove. Zone 2 is Skull Mountain. Pars stay put.

export const STROKE_CAP = 8;

export const ZONES = [
  { id: 1, name: "Pirate Cove", par: 29 },
  { id: 2, name: "Skull Mountain", par: 34 },
];

export const HOLES = [
  hole(1, "Dockside Tee", 2, 1, "A short opening off the plank dock, between palms and a turf pad.", "soon"),
  hole(2, "Barrel Bend", 2, 1, "A short dogleg around stacked barrels, with a splash on the inside.", "soon"),
  hole(3, "Plank Walk", 3, 1, "Wood walls split the fairway. Roll the planks or skip the shallows.", "soon"),
  hole(4, "Atoll Current", 3, 1, "A tide around the cove. Aim upstream and let the current finish the putt.", "play", "atoll-current"),
  hole(5, "Gunport Lane", 3, 1, "A narrow rock lane with a cannon mouth on the left.", "soon"),
  hole(6, "Cave Garden", 3, 1, "A skull-rock cave and timed blowholes between the tee and a turf shelf.", "soon"),
  hole(7, "Anchor Ring", 4, 1, "A circular tide around a wreck chain and a timber weir.", "soon"),
  hole(8, "Treasure Hold", 4, 1, "A high plank path, a lower channel, and a hold that opens into the cove.", "soon"),
  hole(9, "Cove Finale", 5, 1, "Shipwreck, tidal ring, and a lagoon green. The Pirate Cove finale.", "soon"),
  hole(10, "Skull Shallows", 3, 2, "A lagoon green on the volcano shore, where a swell walks a resting ball.", "soon"),
  hole(11, "Split Rock", 3, 2, "Two stone channels split under the fort.", "soon"),
  hole(12, "Caldera Spring", 3, 2, "A bowl in the caldera, with a spring that keeps circulating.", "soon"),
  hole(13, "Geyser Field", 3, 2, "Geysers between the tee and a raised terrace green.", "soon"),
  hole(14, "Fort Hold", 4, 2, "Passages through the pirate fort.", "soon"),
  hole(15, "Fort Stairs", 4, 2, "A stack of rock terraces and a line of geyser launches.", "soon"),
  hole(16, "Whirl Gate", 4, 2, "A whirlpool and a timed gate on the way to the green.", "soon"),
  hole(17, "Twin Falls", 5, 2, "Two falls into a shared lagoon, then a climb to a cliff green.", "soon"),
  hole(18, "Fort Finale", 5, 2, "The Skull Mountain signature: the fort, the rain curtain, and the cliff green.", "soon"),
];

export const COURSE_PAR = HOLES.reduce((sum, h) => sum + h.par, 0);

export function holeByNumber(n) {
  return HOLES[n - 1] || null;
}

export function playableHoles() {
  return HOLES.filter((h) => h.status === "play");
}

function hole(number, name, par, zone, blurb, status, builder) {
  return {
    number,
    name,
    par,
    zone,
    zoneName: ZONES[zone - 1].name,
    blurb,
    status,
    builder: builder || null,
    // Filled in by later holes. Hole 4 plays the cannon send-off.
    cutscene: number === 4 ? "cannon-sendoff" : null,
  };
}
