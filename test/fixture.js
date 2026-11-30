// Made-up checklist the behaviour tests run on, in place of the page's built-in example,
// so changing the example never breaks or weakens them.
const EXAMPLE_PACK = {
  config: {
    format: 1, game: "Example Game", version: "1.0.0",
    // Written into progress files; an import with another id is refused
    saveId: "example-game-checklist",
    // Start of every localStorage key. Unique per game: pages on one web address share storage
    storagePrefix: "example_game_",
    exportName: "example-game",
    // Areas follow the order of the cards, except these: { "area": "the area it is listed after" }
    areaAfter: { "Example Annex": "Example Harbour" }
  },
  // In the order they are listed. A card id is the prefix plus a number.
  categories: [
    { key: "puzzle", prefix: "pz", tag: "Puzzle", title: "Puzzles and Codes", color: "red" },
    { key: "key", prefix: "k", tag: "Key Item", title: "Keys and Key Items", color: "gold" },
    { key: "tool", prefix: "t", tag: "Tool", title: "Tools", color: "gold" },
    { key: "token", prefix: "tk", tag: "Token", title: "Tokens", color: "purple" },
    { key: "quest", prefix: "q", tag: "Side Quest", title: "Side Quests", color: "blue" }
  ],
  // Things you carry that other cards need. "how" is only for gear with no card.
  gear: [
    { id: "g_boathouse_key", group: "Keys and key items", label: "Boathouse Key" },
    { id: "g_lamp_key", group: "Keys and key items", label: "Keeper's Lamp Key" },
    { id: "g_annex_key", group: "Keys and key items", label: "Annex Key" },
    { id: "g_crank", group: "Tools", label: "Winch Crank" },
    { id: "g_lantern", group: "Tools", label: "Paper Lantern", how: "You start the example game with it." },
    { id: "g_locker_open", group: "Progress", label: "Solved: Harbour Locker" },
    { id: "g_token1", group: "Tokens", label: "Token 1" },
    { id: "g_token2", group: "Tokens", label: "Token 2" },
    { id: "g_token10", group: "Tokens", label: "Token 10" }
  ],
  // "gives" is the gear a card hands you: ticking one ticks the other
  cards: [
    { id: "k1", type: "key", area: "Example Harbour", title: "Boathouse Key",
      requiresGear: [], gives: "g_boathouse_key",
      req: "Nothing. This is the start of the example.",
      guide: "https://example.com/walkthrough#boathouse-key",
      desc: "Opens the made-up boathouse.",
      steps: ["Ground floor of the ticket booth, north wall: take the key from the hook."] },
    { id: "pz1", type: "puzzle", area: "Example Harbour", title: "Harbour Locker",
      requiresGear: ["g_boathouse_key"], gives: "g_locker_open",
      req: "The boathouse must be open.",
      guide: "https://example.com/walkthrough#harbour-locker",
      desc: "A locker with a number lock and a tide table beside it.",
      steps: [
        "Boathouse, ground floor, east side: read the tide table next to the radio.",
        "Set the locker to [[?4182]]. Then choose [[?LEFT, LEFT, RIGHT]] on the dial.",
        "See [[k1|the Boathouse Key]] if the boathouse is still shut."
      ] },
    // Listed before the Winch Crank on purpose: the page draws a card after the cards it needs
    { id: "k2", type: "key", area: "Example Harbour", title: "Keeper's Lamp Key",
      requiresGear: ["g_crank"], gives: "g_lamp_key",
      req: "The winch needs its crank.",
      guide: "https://example.com/walkthrough#lamp-key",
      desc: "A key on a line under the pier.",
      steps: [
        "Pier, lower level, south end: fit the crank to the winch and raise the line.",
        "Take the key from the hook."
      ] },
    { id: "t1", type: "tool", area: "Example Harbour", title: "Winch Crank",
      requiresGear: ["g_locker_open"], gives: "g_crank",
      req: "Solve the locker first.",
      missable: "Example warning: the locker is cleared out after the first night.",
      guide: "https://example.com/walkthrough#winch-crank",
      desc: "Turns the winch under the pier.",
      steps: ["Boathouse, ground floor, east side: take the crank from the open locker."] },
    { id: "tk1", type: "token", area: "Example Harbour", title: "Token 1 — Pier",
      requiresGear: [], gives: "g_token1",
      req: "Nothing.",
      guide: "https://example.com/walkthrough#token-1",
      desc: "The first example collectible.",
      steps: ["Pier, upper level, west end: look under the bench."] },
    { id: "pz2", type: "puzzle", area: "Example Lighthouse", title: "Lamp Room Dial",
      requiresGear: ["g_lamp_key", ["g_lantern", "g_crank"]],
      req: "You need to see the dial: bring the lantern, or wind the lamp with the crank.",
      guide: "https://example.com/walkthrough#lamp-room-dial",
      desc: "A dial that wants three numbers.",
      steps: [
        "Lighthouse, 3F, north side: unlock the lamp room.",
        "Turn the dial to [[?7, 2, 9]]."
      ] },
    { id: "tk2", type: "token", area: "Example Lighthouse", title: "Token 2 — Stairs",
      requiresGear: ["g_lamp_key"], gives: "g_token2",
      req: "The lighthouse must be open.",
      guide: "https://example.com/walkthrough#token-2",
      desc: "The second example collectible.",
      steps: ["Lighthouse, 2F, south-west: it sits on the window ledge."] },
    { id: "k3", type: "key", area: "Example Lighthouse", title: "Annex Key",
      requiresGear: ["g_lamp_key"], gives: "g_annex_key",
      req: "The lighthouse must be open.",
      guide: "https://example.com/walkthrough#annex-key",
      desc: "Opens the annex.",
      steps: ["Lighthouse, 1F, east side: open the keeper's desk."] },
    { id: "tk3", type: "token", area: "Example Annex", title: "Token 10 — Annex",
      requiresGear: ["g_annex_key"], gives: "g_token10",
      req: "The annex must be open.",
      guide: "https://example.com/walkthrough#token-10",
      desc: "The third example collectible.",
      steps: ["Annex, basement, location unconfirmed: search the crates."] },
    { id: "q1", type: "quest", area: "Example Annex", title: "The Night Caller",
      requiresGear: ["g_annex_key", "tk1", "tk2", "tk3"],
      req: "All three tokens.",
      guide: "https://example.com/walkthrough#night-caller",
      desc: "An example side quest that waits for all three tokens.",
      steps: [
        "Annex, ground floor, west wall: use the telephone at 21:00.",
        "Dial [[?5550142]]."
      ] }
  ],
  // Each code is written exactly as its card writes it.
  codes: [
    { card: "pz1", where: "Boathouse locker", code: "4182" },
    { card: "pz1", where: "Locker dial", code: "LEFT, LEFT, RIGHT", note: "Example of a note under a code" },
    { card: "pz2", where: "Lamp room dial", code: "7, 2, 9" },
    { card: "q1", where: "Annex telephone", code: "5550142" }
  ],
  // Who made the guides the cards were written from, shown at the bottom of the page
  credits: [],
  // Written by the editor: ids never to be used again, and old step key -> current step key
  history: { retired: [], stepKeys: {} }
};
