// The full 18. Only Atoll Current is playable in M1; the rest of the
// card is real so later holes can flip `status` and register a builder.

export const STROKE_CAP = 8;

export const ZONES = [
  { id: 1, name: "Coral Atoll", par: 29 },
  { id: 2, name: "Ember Springs", par: 34 },
];

export const HOLES = [
  hole(1, "Palmside Tee", 2, 1, "A short straight opening between the palms and a tide-pool green.", "soon"),
  hole(2, "Anemone Pad", 2, 1, "A short dogleg around a coral head, with a splash pad on the inside.", "soon"),
  hole(3, "Boardwalk Reef", 3, 1, "A shallow lagoon splits the fairway. Roll the boards or skip the shallows.", "soon"),
  hole(4, "Atoll Current", 3, 1, "A tidal loop around a sandbar. Aim upstream and let the tide finish the putt.", "play", "atoll-current"),
  hole(5, "Conch Chute", 3, 1, "A narrow palm lane with a coral-and-conch tube on the left.", "soon"),
  hole(6, "Blowhole Garden", 3, 1, "Reef blowholes between the tee and a terraced coral green.", "soon"),
  hole(7, "Outrigger Run", 4, 1, "A circular tide with two drifting rafts and a coral weir.", "soon"),
  hole(8, "Cistern Tide", 4, 1, "A high reef path, a lower channel, and a temple cistern that dumps.", "soon"),
  hole(9, "Tidestone Temple", 5, 1, "Reef terrace, tube, tidal ring, and a lagoon amphitheater. The Atoll finale.", "soon"),
  hole(10, "Steam Shallows", 3, 2, "A warm-spring green where a gentle swell walks a resting ball.", "soon"),
  hole(11, "Stone Flumes", 3, 2, "Two copper-stone flumes split from one shared mouth.", "soon"),
  hole(12, "Copper Bowl", 3, 2, "A splash bowl under a stone slide, with a spring that keeps circulating.", "soon"),
  hole(13, "Vent Field", 3, 2, "Mineral vents between the tee and a raised terrace green.", "soon"),
  hole(14, "Tube Caverns", 4, 2, "Teal, amber, and copper tubes through a sunlit stone cavern.", "soon"),
  hole(15, "Terrace Lift", 4, 2, "A stack of mineral terraces and a line of warm-spring launches.", "soon"),
  hole(16, "Steam Whirl", 4, 2, "A spring whirlpool, a timed gate, and a short exit slide.", "soon"),
  hole(17, "Twin Cascades", 5, 2, "Two open slides into a shared pool, then a climb to a cliff green.", "soon"),
  hole(18, "Ember Crown", 5, 2, "The mountain signature: elevator, helix, rain curtain, and the Crown Green.", "soon"),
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
    zoneName: zone === 1 ? "Coral Atoll" : "Ember Springs",
    blurb,
    status,
    builder: builder || null,
  };
}
