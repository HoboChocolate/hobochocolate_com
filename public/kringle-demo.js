/* ==========================================================
   Kringle Blocks — the web version.

   Designed and directed by HoboChocolate and Caius Johnson,
   Built with lots of help from Claude (Anthropic).

   This is kringle_step9.py translated from Python + tkinter to
   JavaScript + <canvas>. The rules, the numbers and the artwork are
   the same; only the three things the browser does differently have
   changed:

     - the Top 5 Super Elves live in the browser's localStorage
       instead of superelves.txt,
     - sounds are <audio> instead of a .wav player, and they can only
       start after the player's first click (every browser insists),
     - the controller is read through the browser's Gamepad API
       instead of pygame.

   No reindeer were harmed in the making of this game. Several were rotated.
   ========================================================== */

(function () {
  "use strict";

  const stage = document.querySelector("[data-kringle]");
  if (!stage) return;                      // not the Kringle page; nothing to do

  const canvas = stage.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const nameBox = stage.querySelector("[data-kringle-name]");

  // The score strip under the board. A phone screen is too narrow to read the
  // side panel, so there the canvas is cropped down to the board alone and
  // these take the panel's place as ordinary page text.
  const readout = {};
  for (const spot of stage.querySelectorAll("[data-stat]")) readout[spot.dataset.stat] = spot;
  const nextBox = stage.querySelector("[data-next]");
  const nextCtx = nextBox ? nextBox.getContext("2d") : null;

  // ---- Make it Pretty ----

  // ---- Board settings ----
  const COLUMNS = 10;
  const ROWS = 20;
  const CELL = 45;        // pixel size of one square (10 x 45 = 450 wide, 20 x 45 = 900 tall)

  // ---- Speed settings ----
  const START_FALL_MS = 500;   // drop speed at level 1 (smaller = faster)
  const SPEEDUP_MS = 40;       // how much faster each new level gets
  const MIN_FALL_MS = 80;      // the game never gets faster than this
  const LINES_PER_LEVEL = 10;  // clear this many lines to go up a level
  const FLASH_MS = 150;        // how long full rows flash before they vanish

  // ---- Scoring ----
  // Points for clearing 1, 2, 3 or 4 lines at once (multiplied by your level)
  const LINE_POINTS = { 1: 100, 2: 300, 3: 500, 4: 800 };
  const SOFT_DROP_POINTS = 1;    // per row when you press Down
  const HARD_DROP_POINTS = 2;    // per row when you press Space
  const SLAM_COOLDOWN_MS = 500;  // after a Chimney Slam, wait this long before the next one
  const NAUGHTY_BONUS = 1.25;    // line points x 1.25 for pieces played all the way in Naughty mode

  // ---- Krampus (Caius's idea) ----
  const KRAMPUS_NOT_BEFORE_S = 30;   // he never comes in the first 30 seconds of a game
  const KRAMPUS_MIN_GAP_S = 45;      // ...and waits at least this long between visits
  const KRAMPUS_CHANCE = 0.15;       // after that, each new piece has this chance of being him
  const KRAMPUS_FALL_SPEED = 0.6;    // he falls in 60% of the normal time (a bit faster)
  const COAL_COLOR = "#2b2b30";      // coal squares, if the coal picture is missing
  const KRAMPUS_COLOR = "#7a382c";   // Krampus's squares, if his pictures are missing

  // ---- Top 5 Super Elves ----
  // The browser keeps these for this browser on this computer, the way the
  // desktop game keeps them in superelves.txt next to the program.
  const SCORES_KEY = "kringle.superelves";
  const TOP_COUNT = 5;
  const NAME_LENGTH = 12;

  // ---- Colors ----
  const BG_COLOR = "#0b1d2e";
  const GRID_COLOR = "#14304a";
  const TEXT_COLOR = "#e0e0e0";
  const FLASH_COLOR = "#ffffff";
  const NICE_COLOR = "#2d9a4a";     // green
  const NAUGHTY_COLOR = "#d62828";  // red
  const GOLD = "#e9c46a";
  const FRAME_COLOR = "#1a1210";    // iron frame around the board
  const BRICK_GAP = "#2a1612";      // shows through if the brick picture is missing

  // ---- Window layout ----
  const MARGIN = 20;                // space around the edges (bricks show here)
  const SIDE_WIDTH = 212;           // width of the side panel (wider = roomier text)
  const BOARD_X = MARGIN, BOARD_Y = MARGIN;
  const SIDE_X = BOARD_X + COLUMNS * CELL + 24;
  const WINDOW_W = SIDE_X + SIDE_WIDTH + MARGIN;    // 726
  const WINDOW_H = BOARD_Y + ROWS * CELL + MARGIN;  // 940
  const PANEL_BOTTOM = BOARD_Y + 730;               // tall enough for the controls list
  const TEXT_X = SIDE_X + 16;
  const BOARD_W = COLUMNS * CELL, BOARD_H = ROWS * CELL;

  // ---- Holly in the top corners (behind the blocks) ----
  const HOLLY_SIZE = 56;          // how long the longest leaf is, in pixels
  const HOLLY_LEAF = "#2f8f4c";   // Christmas green
  const HOLLY_EDGE = "#0f3f22";   // near-black green outline, like the piece art
  const HOLLY_BERRY = "#d62828";  // the berries

  // ---- Falling snow (behind the blocks) ----
  const SNOW_FLAKES = 45;            // how many flakes
  const SNOW_MS = 50;                // the step the flake speeds were set for
  const SNOW_FAINTNESS = [0.10, 0.22];   // 0 = invisible, 1 = pure white

  // ---- Sound ----
  const SOUND_DIR = "/kringle/sounds/";
  let sound_on = true;
  let music_on = true;

  // ---- The elf on his shelf ----
  const ELF_SCALE = 3 / 5;

  // ---- Game controller ----
  // The browser hands every controller back in the same "standard" layout, so
  // these are positions in that layout rather than pygame's button names.
  // On a Nintendo Switch Pro Controller they come out as the labels on the right.
  const PAD_CONTROLS = {
    12: "none",         // D-pad up does nothing, so there are no surprise slams
    13: "down",         // D-pad down
    14: "left",         // D-pad left
    15: "right",        // D-pad right
    0:  "slam",         // B — the only Chimney Slam button, so no accidents
    6:  "rotate_back",  // ZL: turn counter-clockwise
    7:  "rotate",       // ZR: turn clockwise, like the Up key
    9:  "start_pause",  // +
    8:  "music",        // -
  };
  const PAD_REPEATS = ["left", "right", "down"];  // these keep going while held
  const PAD_REPEAT_DELAY_MS = 170;  // hold this long before a move starts repeating
  const PAD_REPEAT_MS = 50;         // then repeat this often
  const STICK_PUSHED = 0.5;         // the left stick counts once pushed past halfway
  const KRINGLE_RUMBLE = 1.0;       // how hard the controller shakes for 4 lines at once
  const KRINGLE_RUMBLE_MS = 600;    // and for how long

  const ART_DIR = "/kringle/blocks45/";
  const DECOR_DIR = "/kringle/decor/";

  // Each shape is a list of [row, col] squares, a color, and its artwork.
  // The color is used for the ghost outline, and as a backup if the art is missing.
  const PIECES = {
    "Santa":      { cells: [[0, 0], [0, 1], [0, 2], [0, 3]], color: "#d62828", art: "santa_I" },
    "Present":    { cells: [[0, 0], [0, 1], [1, 0], [1, 1]], color: "#e9c46a", art: "gift_O" },
    "Candy L":    { cells: [[0, 0], [1, 0], [2, 0], [2, 1]], color: "#ff6b81", art: "candycane_L" },
    "Candy J":    { cells: [[0, 1], [1, 1], [2, 1], [2, 0]], color: "#ff6b81", art: "candycane_J" },
    "Reindeer S": { cells: [[0, 1], [0, 2], [1, 0], [1, 1]], color: "#b5793f", art: "reindeer_S" },
    "Reindeer Z": { cells: [[0, 0], [0, 1], [1, 1], [1, 2]], color: "#b5793f", art: "reindeer_Z" },
    "Tree":       { cells: [[0, 1], [1, 0], [1, 1], [1, 2]], color: "#2d9a4a", art: "tree_T" },
  };

  // Krampus is a bar 3 blocks long: horns on top, then his face, then his body.
  const KRAMPUS = "Krampus";
  PIECES[KRAMPUS] = { cells: [[0, 0], [1, 0], [2, 0]], color: KRAMPUS_COLOR, art: "krampus_bar" };
  // The everyday pieces: Krampus is never picked as the "next" piece.
  const NORMAL_PIECES = Object.keys(PIECES).filter((name) => name !== KRAMPUS);

  // ---- Game state ----
  let board = emptyBoard();
  let piece_name = "";
  let piece_rot = 0;        // 0-3: how many times the piece has been turned
  let piece_cells = [];
  let piece_color = "";
  let piece_row = 0;
  let piece_col = 0;
  let next_name = null;     // the shape coming after this one
  let game_over = false;
  let paused = false;
  let started = false;      // false = showing the title screen
  let ghost_on = true;      // Nice mode shows the ghost piece, Naughty mode hides it
  let flashing = [];        // rows that are full and flashing before they clear
  let flash_left = 0;       // milliseconds left of that flash
  let fall_left = 0;        // milliseconds until the next automatic drop
  let score = 0;
  let lines = 0;
  let level = 1;
  let piece_naughty = false;  // true while this piece has been played in Naughty mode
  let entering_name = false;  // true while a new Super Elf is typing their name
  let showing_scores = false; // true when H has paused the game to show the table
  let new_entry = null;       // which row of the table to highlight (the newest elf)
  let play_ms = 0;            // how long this game has been played (pauses don't count)
  let last_krampus_ms = null; // when Krampus last came (null = not yet this game)
  let last_slam = 0;          // when the last Chimney Slam happened

  function emptyBoard() {
    const rows = [];
    for (let r = 0; r < ROWS; r++) rows.push(new Array(COLUMNS).fill(null));
    return rows;
  }

  // ---- Setting up the Mechanics

  // ---- Top 5 Super Elves ----
  function load_scores() {
    // A browser with storage switched off just means no saved scores.
    try {
      const saved = JSON.parse(localStorage.getItem(SCORES_KEY) || "[]");
      const table = saved
        .filter((e) => Number.isFinite(e[0]))
        .map((e) => [Math.floor(e[0]), String(e[1] || "Elf").slice(0, NAME_LENGTH)]);
      table.sort((a, b) => b[0] - a[0]);
      return table.slice(0, TOP_COUNT);
    } catch (err) {
      return [];
    }
  }

  function save_scores() {
    try {
      localStorage.setItem(SCORES_KEY, JSON.stringify(super_elves));
    } catch (err) {
      /* couldn't save; the game still works */
    }
  }

  function best_score() {
    return super_elves.length ? super_elves[0][0] : 0;
  }

  /** Is this score good enough for the Top 5? */
  function qualifies(points) {
    if (points <= 0) return false;
    return super_elves.length < TOP_COUNT || points > super_elves[super_elves.length - 1][0];
  }

  /** Put a new elf in the table and return which row they landed on. */
  function add_score(name, points) {
    const entry = [points, name];
    super_elves.push(entry);
    // Sort by score, and on a tie leave the older score ahead.
    super_elves.sort((a, b) => b[0] - a[0]);
    super_elves.length = Math.min(super_elves.length, TOP_COUNT);
    save_scores();
    return super_elves.indexOf(entry);
  }

  let super_elves = load_scores();

  // ---- Sound effects ----
  // Every browser refuses to play anything until the player has clicked or
  // pressed a key, so nothing is loaded until the first game starts.
  const sounds = {};
  let music = null;
  let audio_ready = false;

  function wake_audio() {
    if (audio_ready) return;
    audio_ready = true;
    for (const name of ["jingle", "hohoho", "giggle"]) {
      const clip = new Audio(SOUND_DIR + name + ".mp3");
      clip.preload = "auto";
      sounds[name] = clip;
    }
    music = new Audio(SOUND_DIR + "music.mp3");
    music.loop = true;
    music.volume = 0.5;      // it plays under the sound effects, not over them
    music_check();
  }

  /** Play sounds/<name>.mp3 without making the game wait for it. */
  function play_sound(name) {
    if (!sound_on || !sounds[name]) return;
    // A fresh copy, so two jingles close together don't cut each other off.
    const clip = sounds[name].cloneNode();
    clip.volume = 1;
    clip.play().catch(() => {});      // no sound tonight; the game carries on
  }

  // ---- Music ----
  function music_check() {
    if (!music) return;
    if (music_on) music.play().catch(() => {});
    else music.pause();
  }

  // ---- Rules ----
  /** How long between automatic drops at the current level.
   *  Krampus is in a hurry, so he falls a bit faster than everyone else. */
  function fall_ms() {
    const normal = Math.max(MIN_FALL_MS, START_FALL_MS - (level - 1) * SPEEDUP_MS);
    if (piece_name === KRAMPUS) return Math.floor(normal * KRAMPUS_FALL_SPEED);
    return normal;
  }

  /** True while the game is running (not paused, not over, not flashing). */
  function playing() {
    return started && !game_over && !paused && flashing.length === 0;
  }

  /** True when the player may move, turn or drop the falling piece.
   *  Nobody steers Krampus: he goes where he likes. */
  function can_steer() {
    return playing() && piece_name !== KRAMPUS;
  }

  /** Turn a shape 90 degrees clockwise. */
  function rotate(cells) {
    const turned = cells.map(([r, c]) => [c, -r]);
    const min_r = Math.min(...turned.map(([r]) => r));
    const min_c = Math.min(...turned.map(([, c]) => c));
    return turned.map(([r, c]) => [r - min_r, c - min_c]);
  }

  /** Turn a shape 90 degrees the other way (three clockwise turns = one back). */
  function rotate_back(cells) {
    return rotate(rotate(rotate(cells)));
  }

  /** Can this shape sit at this spot without hitting a wall or a block? */
  function fits(cells, row, col) {
    for (const [r, c] of cells) {
      const rr = row + r, cc = col + c;
      if (cc < 0 || cc >= COLUMNS || rr >= ROWS) return false;
      if (rr >= 0 && board[rr][cc] !== null) return false;
    }
    return true;
  }

  /** How many columns wide a shape is. */
  function piece_width(cells) {
    return Math.max(...cells.map(([, c]) => c)) + 1;
  }

  /** Has the game run long enough, and has it been long enough since his last visit? */
  function krampus_allowed() {
    if (play_ms < KRAMPUS_NOT_BEFORE_S * 1000) return false;
    if (last_krampus_ms !== null && play_ms - last_krampus_ms < KRAMPUS_MIN_GAP_S * 1000) return false;
    return true;
  }

  function choice(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  /** Bring in the 'next' shape, or now and then let Krampus jump in instead.
   *  Krampus doesn't use up the 'next' piece: it is still waiting after him. */
  function spawn_piece() {
    if (krampus_allowed() && Math.random() < KRAMPUS_CHANCE) {
      last_krampus_ms = play_ms;
      place_piece(KRAMPUS, Math.floor(Math.random() * 4), null);   // any way up...
      play_sound("giggle");
      return;
    }
    const name = next_name || choice(NORMAL_PIECES);
    next_name = choice(NORMAL_PIECES);
    place_piece(name, 0, Math.floor((COLUMNS - piece_width(PIECES[name].cells)) / 2));
  }

  /** Put a new shape at the top of the board, turned 'turns' times clockwise.
   *  column = null picks a random column where it fits across the board. */
  function place_piece(name, turns, column) {
    let cells = PIECES[name].cells;
    for (let i = 0; i < turns; i++) cells = rotate(cells);
    if (column === null) {
      // ...anywhere across
      column = Math.floor(Math.random() * (COLUMNS - piece_width(cells) + 1));
    }
    piece_name = name;
    piece_rot = turns;
    piece_cells = cells;
    piece_color = PIECES[name].color;
    piece_row = 0;
    piece_col = column;
    piece_naughty = !ghost_on;
    fall_left = fall_ms();
    if (!fits(piece_cells, piece_row, piece_col)) end_game();
  }

  /** The chimney is full. Ask for a name if it's a Top 5 score. */
  function end_game() {
    game_over = true;
    new_entry = null;
    if (qualifies(score)) ask_for_name();
  }

  /** Put a typing box on the board for the new Super Elf's name. */
  function ask_for_name() {
    entering_name = true;
    nameBox.value = "";
    nameBox.hidden = false;
    nameBox.focus();
  }

  /** Enter pressed in the name box: add them to the table and show it. */
  function save_name() {
    const name = nameBox.value.trim().slice(0, NAME_LENGTH) || "Elf";
    new_entry = add_score(name, score);
    nameBox.hidden = true;
    nameBox.value = "";
    entering_name = false;
    stage.focus();                 // the keys go back to the game
    play_sound("jingle");
  }

  /** Stick the falling shape onto the board, then check for full rows. */
  function lock_piece() {
    for (const [r, c] of piece_cells) {
      board[piece_row + r][piece_col + c] = piece_look(r, c);
    }
    if (krampus_leaves_coal() && !push_coal_row()) {
      end_game();            // the coal pushed the stack out of the chimney
      return;
    }
    const full_rows = [];
    for (let r = 0; r < ROWS; r++) {
      if (!board[r].includes(null)) full_rows.push(r);
    }
    if (full_rows.length) {
      if (full_rows.length >= 4) {
        play_sound("hohoho");      // a Kringle! (4 lines at once)
        pad_rumble();              // ...and the controller shakes with it
      } else {
        play_sound("jingle");
      }
      flashing = full_rows;        // flash them first...
      flash_left = FLASH_MS;       // ...then clear
    } else {
      spawn_piece();
    }
  }

  /** Krampus only leaves coal for naughty players (Naughty mode, no ghost).
   *  Coal already on the board stays there if the player switches back to Nice. */
  function krampus_leaves_coal() {
    return piece_name === KRAMPUS && !ghost_on;
  }

  /** Krampus's mischief: everything moves up one row and a row of coal comes
   *  in at the bottom. One gap is left in it, so it can be cleared like any line.
   *  Returns false if a block was already in the top row (no room to push up). */
  function push_coal_row() {
    if (board[0].some((look) => look !== null)) return false;
    const gap = Math.floor(Math.random() * COLUMNS);
    const coal_row = [];
    for (let c = 0; c < COLUMNS; c++) coal_row.push(c === gap ? null : coal_look());
    board = board.slice(1).concat([coal_row]);
    return true;
  }

  /** Remove the flashing rows, drop everything above them, and score it. */
  function finish_clear() {
    const count = flashing.length;
    const kept = board.filter((row, i) => !flashing.includes(i));
    const fresh = [];
    for (let i = 0; i < count; i++) fresh.push(new Array(COLUMNS).fill(null));
    board = fresh.concat(kept);
    let points = (LINE_POINTS[count] || 800) * level;
    if (piece_naughty) {
      points = Math.floor(points * NAUGHTY_BONUS);   // a little reward for living dangerously
    }
    score += points;
    lines += count;
    level = Math.floor(lines / LINES_PER_LEVEL) + 1;
    flashing = [];
    flash_left = 0;
    spawn_piece();
  }

  /** Try to move the shape. Returns true if it moved. */
  function move(d_row, d_col) {
    if (game_over) return false;
    if (fits(piece_cells, piece_row + d_row, piece_col + d_col)) {
      piece_row += d_row;
      piece_col += d_col;
      return true;
    }
    return false;
  }

  /** How many rows the shape could fall before it lands. */
  function drop_distance() {
    let d = 0;
    while (fits(piece_cells, piece_row + d + 1, piece_col)) d++;
    return d;
  }

  // ---- Artwork ----
  // Every picture is loaded up front. Any that fails to load is simply left
  // out, and the piece falls back to its plain color — the same as the
  // desktop game does with a missing file.
  const art = {};          // art[name][rotation] = the picture for that rotation
  const next_art = {};     // next_art[name] = small picture for the NEXT box
  let coal_art = null;     // the picture of one lump of coal (null = use COAL_COLOR)
  const decor = {};        // decor.brick, decor.elf

  /** Load one picture. Never rejects: a missing file gives back null. */
  function load_image(src) {
    return new Promise((done) => {
      const img = new Image();
      img.onload = () => done(img);
      img.onerror = () => done(null);
      img.src = src;
    });
  }

  async function load_art() {
    const jobs = [];
    for (const name of Object.keys(PIECES)) {
      const base = PIECES[name].art;
      art[name] = [];
      for (let rot = 0; rot < 4; rot++) {
        jobs.push(load_image(ART_DIR + base + "_r" + rot + ".png")
          .then((img) => { art[name][rot] = img; }));
      }
      jobs.push(load_image(ART_DIR + base + "_next.png")
        .then((img) => { if (img) next_art[name] = img; }));
    }
    jobs.push(load_image(ART_DIR + "coal.png").then((img) => { coal_art = img; }));
    jobs.push(load_image(DECOR_DIR + "brick.png").then((img) => { if (img) decor.brick = img; }));
    jobs.push(load_image(DECOR_DIR + "shelf_elf.png").then((img) => { if (img) decor.elf = img; }));
    await Promise.all(jobs);
    // A piece is only drawn with pictures if all four rotations arrived.
    for (const name of Object.keys(PIECES)) {
      if (art[name].some((img) => !img)) delete art[name];
    }
  }

  /** What one square of the falling piece looks like: a picture, or its color. */
  function piece_look(r, c) {
    if (art[piece_name]) {
      // The square is cut out of the picture when it is drawn, so all we have
      // to remember is which picture and which square of it.
      return { img: art[piece_name][piece_rot], row: r, col: c };
    }
    return piece_color;
  }

  /** What one square of coal looks like: the picture, or a dark color. */
  function coal_look() {
    return coal_art ? { img: coal_art, row: 0, col: 0 } : COAL_COLOR;
  }

  // ---- Drawing ----
  // The bricks, the iron frame, the side panel's plaque, the controls list and
  // the elf never change, so they are painted once onto their own canvas and
  // then stamped down in one go at the start of every frame.
  let backdrop = null;

  function make_backdrop() {
    backdrop = document.createElement("canvas");
    backdrop.width = WINDOW_W;
    backdrop.height = WINDOW_H;
    const b = backdrop.getContext("2d");

    b.fillStyle = BRICK_GAP;
    b.fillRect(0, 0, WINDOW_W, WINDOW_H);

    // Chimney bricks, tiled across the whole window
    if (decor.brick) {
      const bw = decor.brick.width, bh = decor.brick.height;
      for (let x = 0; x < WINDOW_W; x += bw) {
        for (let y = 0; y < WINDOW_H; y += bh) b.drawImage(decor.brick, x, y);
      }
    }

    // Iron frame around the board, like a fireplace opening
    b.fillStyle = FRAME_COLOR;
    b.strokeStyle = "#000000";
    b.lineWidth = 1;
    b.fillRect(BOARD_X - 7, BOARD_Y - 7, BOARD_W + 14, BOARD_H + 14);
    b.strokeRect(BOARD_X - 7.5, BOARD_Y - 7.5, BOARD_W + 15, BOARD_H + 15);
    b.strokeStyle = GOLD;
    b.strokeRect(BOARD_X - 2.5, BOARD_Y - 2.5, BOARD_W + 4, BOARD_H + 4);

    // Side panel: a dark plaque hung on the bricks
    b.fillStyle = "#000000";
    b.fillRect(SIDE_X + 4, BOARD_Y + 4, SIDE_WIDTH, PANEL_BOTTOM - BOARD_Y);   // shadow
    b.fillStyle = BG_COLOR;
    b.fillRect(SIDE_X, BOARD_Y, SIDE_WIDTH, PANEL_BOTTOM - BOARD_Y);
    b.strokeStyle = GOLD;
    b.lineWidth = 2;
    b.strokeRect(SIDE_X + 1, BOARD_Y + 1, SIDE_WIDTH - 2, PANEL_BOTTOM - BOARD_Y - 2);

    // The NEXT box
    b.fillStyle = GRID_COLOR;
    b.fillRect(TEXT_X, BOARD_Y + 32, SIDE_WIDTH - 32, 80);

    // The headings down the panel. draw() writes the numbers next to them.
    b.textAlign = "left";
    b.textBaseline = "top";
    for (const [text, y, x] of panel_rows()) {
      b.fillStyle = TEXT_COLOR;
      b.font = "bold 13px " + UI_FONT;
      b.fillText(text, x, y);
    }

    // The controls list, under a hairline. SOUND and MUSIC share one row, so
    // the six rows above it take six steps, not seven.
    const list_y = BOARD_Y + 122 + PANEL_STEP * 6;
    b.strokeStyle = GRID_COLOR;
    b.lineWidth = 1;
    b.beginPath();
    b.moveTo(TEXT_X, list_y - 4.5);
    b.lineTo(SIDE_X + SIDE_WIDTH - 14, list_y - 4.5);
    b.stroke();
    CONTROLS.forEach(([key, action], i) => {
      const row_y = list_y + 8 + i * 18;    // 18 pixels per line keeps the list above the elf
      b.fillStyle = GOLD;
      b.font = "bold 11px " + UI_FONT;
      b.fillText(key, TEXT_X, row_y);
      b.fillStyle = TEXT_COLOR;
      b.font = "11px " + UI_FONT;
      b.fillText(action, TEXT_X + 58, row_y);
    });

    // The elf, sitting on his shelf in the bottom right corner
    if (decor.elf) {
      const w = decor.elf.width * ELF_SCALE, h = decor.elf.height * ELF_SCALE;
      b.drawImage(decor.elf, SIDE_X + SIDE_WIDTH / 2 - w / 2, WINDOW_H - 2 - h, w, h);
    }
  }

  const UI_FONT = "Arial, Helvetica, sans-serif";
  const PANEL_STEP = 60;      // one heading plus its number, with a little air

  // The headings in the side panel: text, y, x. MODE's text changes, so draw()
  // paints that one itself rather than leaving it to the backdrop.
  function panel_rows() {
    const y = BOARD_Y + 122;
    return [
      ["NEXT", BOARD_Y + 8, TEXT_X],
      ["SCORE", y, TEXT_X],
      ["LINES", y + PANEL_STEP, TEXT_X],
      ["LEVEL", y + PANEL_STEP * 2, TEXT_X],
      ["BEST", y + PANEL_STEP * 3, TEXT_X],
      ["SOUND", y + PANEL_STEP * 5, TEXT_X],
      ["MUSIC", y + PANEL_STEP * 5, TEXT_X + 96],
    ];
  }

  // The desktop game lists Esc for Quit and F11 for fullscreen. In a browser
  // there is nothing to quit, and F11 belongs to the browser, so F does it here.
  const CONTROLS = [
    ["←  →", "Move"], ["↑", "Rotate"], ["↓", "Drop a Step"],
    ["Space", "Chimney Slam"], ["P", "Pause"], ["R", "Restart"],
    ["N", "Naughty / Nice"], ["S", "Sound"], ["M", "Music"],
    ["H", "Super Elves"], ["Enter", "Start"], ["F", "Fullscreen"],
  ];

  /** Draw one square of the board. 'look' is either a picture or a color. */
  function draw_cell(row, col, look) {
    const x = col * CELL, y = row * CELL;
    if (typeof look === "string") {
      ctx.fillStyle = look;
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
    } else {
      // Cut this square out of the piece's picture as it is drawn.
      ctx.drawImage(look.img, look.col * CELL, look.row * CELL, CELL, CELL,
                    x, y, CELL, CELL);
    }
  }

  /** An outline showing where the shape will land. */
  function draw_ghost(row, col, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(col * CELL + 3, row * CELL + 3, CELL - 6, CELL - 6);
  }

  /** Show the upcoming shape in the side panel. */
  function draw_next() {
    const box_x = TEXT_X, box_y = BOARD_Y + 32;
    const box_w = SIDE_WIDTH - 32, box_h = 80;
    ctx.fillStyle = GRID_COLOR;
    ctx.fillRect(box_x, box_y, box_w, box_h);
    if (next_name === null) return;
    if (next_art[next_name]) {
      const img = next_art[next_name];
      ctx.drawImage(img, box_x + (box_w - img.width) / 2, box_y + (box_h - img.height) / 2);
      return;
    }
    const cells = PIECES[next_name].cells;
    const size = 24;
    const w = (Math.max(...cells.map(([, c]) => c)) + 1) * size;
    const h = (Math.max(...cells.map(([r]) => r)) + 1) * size;
    const x0 = box_x + (box_w - w) / 2, y0 = box_y + (box_h - h) / 2;
    ctx.fillStyle = PIECES[next_name].color;
    for (const [r, c] of cells) {
      ctx.fillRect(x0 + c * size + 1, y0 + r * size + 1, size - 2, size - 2);
    }
  }

  /** Text across the board. height: 0 = top, 0.5 = middle, 1 = bottom.
   *  Several lines sit centred on that height, the way tkinter does it. */
  function draw_message(text, height, color, size) {
    height = height === undefined ? 0.5 : height;
    color = color || "white";
    size = size || 18;
    const rows = text.split("\n");
    const step = Math.round(size * 1.3);
    const middle = BOARD_H * height;
    let y = middle - ((rows.length - 1) * step) / 2;
    ctx.font = "bold " + size + "px " + UI_FONT;
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const row of rows) {
      ctx.fillText(row, BOARD_W / 2, y);
      y += step;
    }
  }

  /** A dark, gold-edged board to sit behind a message, so the words don't have
   *  to fight the grid and the snow. Heights work like draw_message's. */
  function draw_plaque(top, bottom, width) {
    width = width || 420;
    const x0 = (BOARD_W - width) / 2;
    const y0 = Math.round(BOARD_H * top), y1 = Math.round(BOARD_H * bottom);
    ctx.fillStyle = "#000000";
    ctx.fillRect(x0 + 6, y0 + 6, width, y1 - y0);        // shadow
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(x0, y0, width, y1 - y0);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.strokeRect(x0 + 1.5, y0 + 1.5, width - 3, y1 - y0 - 3);
  }

  /** The Top 5 Super Elves, in a gold-edged box. height works like draw_message. */
  function draw_score_table(height) {
    const w = 380, h = 76 + TOP_COUNT * 36;
    const x0 = (BOARD_W - w) / 2;
    const y0 = Math.round(BOARD_H * height);
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(x0, y0, w, h);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2);
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = GOLD;
    ctx.font = "bold 16px " + UI_FONT;
    ctx.fillText("★  TOP 5 SUPER ELVES  ★", x0 + w / 2, y0 + 30);
    ctx.font = "bold 15px " + UI_FONT;
    for (let i = 0; i < TOP_COUNT; i++) {
      const y = y0 + 76 + i * 36;
      let points = "", name = "- - -";
      if (i < super_elves.length) {
        points = commas(super_elves[i][0]);
        name = super_elves[i][1];
      }
      const color = i === new_entry ? NICE_COLOR : TEXT_COLOR;
      ctx.textAlign = "left";
      ctx.fillStyle = GOLD;
      ctx.fillText((i + 1) + ".", x0 + 26, y);
      ctx.fillStyle = color;
      ctx.fillText(name, x0 + 60, y);
      ctx.textAlign = "right";
      ctx.fillText(points, x0 + w - 26, y);
    }
    ctx.textAlign = "center";
  }

  /** 12345 -> "12,345", the way Python's f"{n:,}" does it. */
  function commas(n) {
    return n.toLocaleString("en-US");
  }

  function draw() {
    ctx.drawImage(backdrop, 0, 0);

    // ---- the board ----
    ctx.save();
    ctx.translate(BOARD_X, BOARD_Y);
    ctx.beginPath();
    ctx.rect(0, 0, BOARD_W, BOARD_H);
    ctx.clip();

    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, BOARD_W, BOARD_H);
    draw_snow();
    draw_holly();

    ctx.lineWidth = 1;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        if (flashing.includes(r)) {
          draw_cell(r, c, FLASH_COLOR);
        } else if (board[r][c] !== null) {
          draw_cell(r, c, board[r][c]);
        } else {
          ctx.strokeStyle = GRID_COLOR;
          ctx.strokeRect(c * CELL + 0.5, r * CELL + 0.5, CELL - 1, CELL - 1);
        }
      }
    }

    if (started && !game_over && flashing.length === 0) {
      if (ghost_on) {
        const ghost_row = piece_row + drop_distance();
        for (const [r, c] of piece_cells) draw_ghost(ghost_row + r, piece_col + c, piece_color);
      }
      for (const [r, c] of piece_cells) draw_cell(piece_row + r, piece_col + c, piece_look(r, c));
    }

    if (!started) {
      draw_message("KRINGLE BLOCKS\n\nClick or press Enter to start\n(or + on a controller)\n\n"
                 + "N  switches Naughty / Nice\n"
                 + "(Naughty scores 25% more!)", 0.2);
      draw_score_table(0.42);
    } else if (entering_name) {
      // Hard to miss on purpose: this is the one screen you must not walk
      // away from, because the name box is waiting for you.
      draw_plaque(0.25, 0.56);
      draw_message("GAME OVER", 0.285, TEXT_COLOR, 15);
      draw_message("★  NEW SUPER ELF!  ★", 0.335, GOLD, 24);
      draw_message("Score: " + commas(score), 0.395, GOLD, 19);
      draw_message("Type your name, then press Enter", 0.45, TEXT_COLOR, 14);
    } else if (game_over) {
      // 380 wide, the same as the score table underneath it, so the two
      // boards line up down the middle of the chimney.
      draw_plaque(0.138, 0.262, 380);
      draw_message("GAME OVER\nScore: " + commas(score) + "\nPress R (or +) to try again", 0.2, GOLD);
      draw_score_table(0.36);
    } else if (showing_scores) {
      draw_score_table(0.3);
      draw_plaque(0.629, 0.691, 340);
      draw_message("Press H to keep playing", 0.66);
    } else if (paused) {
      draw_message("PAUSED\nPress P (or +) to keep playing");
    }
    ctx.restore();

    // ---- the side panel's numbers ----
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    const y = BOARD_Y + 122;
    panel_value(commas(score), y + 20, TEXT_X, GOLD);
    panel_value(String(lines), y + PANEL_STEP + 20, TEXT_X, GOLD);
    panel_value(String(level), y + PANEL_STEP * 2 + 20, TEXT_X, GOLD);
    panel_value(commas(best_score()), y + PANEL_STEP * 3 + 20, TEXT_X, GOLD);

    // MODE: the heading itself changes, so it is painted here, not on the backdrop.
    const mode_y = y + PANEL_STEP * 4;
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(TEXT_X - 2, mode_y - 2, SIDE_WIDTH - 28, 52);
    ctx.fillStyle = TEXT_COLOR;
    ctx.font = "bold 13px " + UI_FONT;
    ctx.fillText(ghost_on ? "MODE" : "MODE  (+25% lines)", TEXT_X, mode_y);
    panel_value(ghost_on ? "NICE" : "NAUGHTY", mode_y + 20, TEXT_X,
                ghost_on ? NICE_COLOR : NAUGHTY_COLOR);

    const toggles_y = y + PANEL_STEP * 5 + 20;
    panel_value(sound_on ? "ON" : "OFF", toggles_y, TEXT_X, sound_on ? GOLD : "#8a8a8a");
    panel_value(music_on ? "ON" : "OFF", toggles_y, TEXT_X + 96, music_on ? GOLD : "#8a8a8a");

    draw_next();
    update_readout();
  }

  // ---- The score strip under the board ----
  // Writing to the page on every frame would be wasteful, so each spot is only
  // touched when its number has actually changed.
  const shown = {};

  /** Put 'text' in the named spot. Returns true if it was different. */
  function set_stat(name, text) {
    const spot = readout[name];
    if (!spot || shown[name] === text) return false;
    shown[name] = text;
    spot.textContent = text;
    return true;
  }

  function update_readout() {
    set_stat("score", commas(score));
    set_stat("lines", String(lines));
    set_stat("level", String(level));
    set_stat("best", commas(best_score()));
    if (set_stat("mode", ghost_on ? "Nice" : "Naughty")) {
      readout.mode.style.color = ghost_on ? NICE_COLOR : NAUGHTY_COLOR;
    }
    draw_next_box();
  }

  let shown_next;      // which shape the little NEXT box is showing

  /** The upcoming shape, in the small box beside the numbers. */
  function draw_next_box() {
    if (!nextCtx || shown_next === next_name) return;
    shown_next = next_name;
    nextCtx.clearRect(0, 0, nextBox.width, nextBox.height);
    if (next_name === null) return;
    const img = next_art[next_name];
    if (img) {
      // Shrink it only as far as it has to go to fit the box.
      const room = Math.min(1, (nextBox.width - 8) / img.width,
                               (nextBox.height - 8) / img.height);
      const w = img.width * room, h = img.height * room;
      nextCtx.drawImage(img, (nextBox.width - w) / 2, (nextBox.height - h) / 2, w, h);
      return;
    }
    const cells = PIECES[next_name].cells;
    const size = 14;
    const w = (Math.max(...cells.map(([, c]) => c)) + 1) * size;
    const h = (Math.max(...cells.map(([r]) => r)) + 1) * size;
    const x0 = (nextBox.width - w) / 2, y0 = (nextBox.height - h) / 2;
    nextCtx.fillStyle = PIECES[next_name].color;
    for (const [r, c] of cells) {
      nextCtx.fillRect(x0 + c * size + 1, y0 + r * size + 1, size - 2, size - 2);
    }
  }

  /** A number in the side panel, painted over whatever was there last frame. */
  function panel_value(text, y, x, color) {
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(x - 2, y - 2, x === TEXT_X ? 94 : SIDE_WIDTH - 112, 32);
    ctx.fillStyle = color;
    ctx.font = "bold 23px " + UI_FONT;
    ctx.fillText(text, x, y);
  }

  // ---- Holly ----
  // One leaf, drawn as a spiky outline pointing right, one unit long. The same
  // shape is stretched, spun and mirrored to make all six leaves.
  const HOLLY_OUTLINE = [
    [0.00, 0.00], [0.12, -0.09], [0.23, -0.23], [0.35, -0.10],
    [0.49, -0.25], [0.63, -0.11], [0.78, -0.22], [0.92, -0.08],
    [1.00, 0.00], [0.92, 0.08], [0.78, 0.22], [0.63, 0.11],
    [0.49, 0.25], [0.35, 0.10], [0.23, 0.23], [0.12, 0.09],
  ];

  /** One leaf growing out of (x, y). 'angle' is the way it points, in degrees
   *  (0 = straight across, 90 = straight down). 'facing' is 1 for the left
   *  corner and -1 to mirror the leaf for the right one. */
  function holly_leaf(x, y, angle, length, facing) {
    const turn = (angle * Math.PI) / 180;
    ctx.beginPath();
    HOLLY_OUTLINE.forEach(([unit_x, unit_y], i) => {
      const long_x = unit_x * length, long_y = unit_y * length;          // stretch it
      const spun_x = long_x * Math.cos(turn) - long_y * Math.sin(turn);  // spin it
      const spun_y = long_x * Math.sin(turn) + long_y * Math.cos(turn);
      const px = x + facing * spun_x, py = y + spun_y;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = HOLLY_LEAF;
    ctx.fill();
    ctx.strokeStyle = HOLLY_EDGE;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /** A sprig of holly in each top corner of the board. The blocks are drawn on
   *  top of it, so a piece landing up there simply covers it. */
  function draw_holly() {
    for (const [facing, x] of [[1, 6], [-1, BOARD_W - 6]]) {
      for (const [angle, share] of [[14, 1.0], [62, 0.88]]) {
        holly_leaf(x, 8, angle, HOLLY_SIZE * share, facing);
      }
      for (const [across, down, size] of [[9, 9, 5], [19, 15, 5], [8, 21, 4]]) {
        ctx.beginPath();
        ctx.arc(x + facing * across, 8 + down, size, 0, Math.PI * 2);
        ctx.fillStyle = HOLLY_BERRY;
        ctx.fill();
        ctx.strokeStyle = HOLLY_EDGE;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }

  // ---- Falling snow ----
  const snowflakes = [];    // each flake: {x, y, size, speed, drift, color}

  /** A color part way between the background and white (amount 0 to 1). */
  function mix(color, amount) {
    const parts = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
    const lit = parts.map((v) => Math.round(v + (255 - v) * amount));
    return "rgb(" + lit.join(",") + ")";
  }

  function between(low, high) {
    return low + Math.random() * (high - low);
  }

  /** Scatter the flakes across the board. They sit behind everything else. */
  function make_snow() {
    for (let i = 0; i < SNOW_FLAKES; i++) {
      const size = between(1.5, 3.5);
      snowflakes.push({
        x: between(0, BOARD_W),
        y: between(0, BOARD_H),
        size: size,
        speed: size * 0.45,          // bigger flakes are closer, so faster
        drift: between(-0.3, 0.3),
        color: mix(BG_COLOR, between(SNOW_FAINTNESS[0], SNOW_FAINTNESS[1])),
      });
    }
  }

  /** Move every flake down a little; one that leaves the bottom starts again
   *  at the top. 'steps' keeps the speed the same however fast the screen is. */
  function snow_step(steps) {
    for (const flake of snowflakes) {
      flake.x += flake.drift * steps;
      flake.y += flake.speed * steps;
      if (flake.y > BOARD_H || flake.x < -4 || flake.x > BOARD_W) {
        flake.x = between(0, BOARD_W);
        flake.y = -4;
      }
      if (Math.random() < 0.02 * steps) {     // now and then, the wind changes
        flake.drift = between(-0.3, 0.3);
      }
    }
  }

  function draw_snow() {
    for (const flake of snowflakes) {
      ctx.fillStyle = flake.color;
      ctx.fillRect(flake.x, flake.y, flake.size, flake.size);
    }
  }

  // ---- The game clock ----
  // The desktop game asks tkinter to call tick() again after fall_ms(). A
  // browser hands us one frame at a time instead, so we count the milliseconds
  // down ourselves and drop the piece whenever the count runs out.
  let last_frame = 0;

  function frame(now) {
    const dt = Math.min(now - last_frame, 100);   // a long pause shouldn't dump
    last_frame = now;                             // a pile of drops all at once

    snow_step(dt / SNOW_MS);
    pad_check(now);

    if (flashing.length) {
      flash_left -= dt;
      if (flash_left <= 0) finish_clear();
    } else if (playing()) {
      play_ms += dt;            // for Krampus's clock; pauses don't count
      fall_left -= dt;
      if (fall_left <= 0) {
        fall_left += fall_ms();
        if (!move(1, 0)) lock_piece();
      }
    }

    draw();
    requestAnimationFrame(frame);
  }

  /** Start a fresh game (used by the title screen and the R key). */
  function restart() {
    if (entering_name) return;    // they're typing a name; 'r' is just a letter right now
    wake_audio();
    started = true;
    showing_scores = false;
    new_entry = null;
    board = emptyBoard();
    game_over = false;
    paused = false;
    flashing = [];
    flash_left = 0;
    next_name = null;
    score = 0; lines = 0; level = 1;
    play_ms = 0; last_krampus_ms = null;   // Krampus's clock starts again too
    spawn_piece();
  }

  // ---- Keyboard controls ----
  function key_left() {
    if (can_steer()) move(0, -1);
  }

  function key_right() {
    if (can_steer()) move(0, 1);
  }

  /** Soft drop: one step down, with a small bonus. */
  function key_down() {
    if (!can_steer()) return;
    if (move(1, 0)) score += SOFT_DROP_POINTS;
    else lock_piece();
  }

  /** Rotate the falling shape, nudging sideways if it's near a wall. */
  function turn_piece(clockwise) {
    if (!can_steer()) return;
    const turned = clockwise ? rotate(piece_cells) : rotate_back(piece_cells);
    const step = clockwise ? 1 : -1;
    for (const shift of [0, -1, 1, -2, 2]) {
      if (fits(turned, piece_row, piece_col + shift)) {
        piece_cells = turned;
        piece_rot = (piece_rot + step + 4) % 4;   // use the matching picture
        piece_col += shift;
        break;
      }
    }
  }

  /** Hard drop: straight to the bottom, with a bigger bonus. */
  function key_space() {
    if (!can_steer()) return;
    const now = performance.now();
    if (now - last_slam < SLAM_COOLDOWN_MS) return;   // probably a double-tap
    last_slam = now;
    const d = drop_distance();
    piece_row += d;
    score += d * HARD_DROP_POINTS;
    lock_piece();
  }

  function key_pause() {
    if (game_over || !started) return;
    paused = !paused;
    showing_scores = false;
  }

  /** Enter or a click starts the game, but only from the title screen. */
  function key_start() {
    if (!started && !entering_name) restart();
  }

  /** Switch between Nice (ghost piece on) and Naughty (ghost piece off). */
  function key_mode() {
    if (entering_name) return;
    ghost_on = !ghost_on;
    if (ghost_on) piece_naughty = false;    // peeked at the ghost: no bonus for this piece
  }

  /** S turns the sound effects on and off. */
  function key_sound() {
    if (entering_name) return;
    sound_on = !sound_on;
  }

  /** M turns the music on and off. */
  function key_music() {
    if (entering_name) return;
    music_on = !music_on;
    music_check();
  }

  /** H shows the Top 5 Super Elves (and pauses the game while it's up). */
  function key_scores() {
    if (entering_name || !started || game_over) return;   // already showing there
    showing_scores = !showing_scores;
    paused = showing_scores;
  }

  /** F fills the screen with the game. (F11 is the browser's own key.) */
  function key_fullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stage.requestFullscreen) stage.requestFullscreen().catch(() => {});
  }

  // Which key does what. Everything here also stops the browser from using the
  // key itself, so the arrows steer the piece instead of scrolling the page.
  const KEYS = {
    ArrowLeft: key_left,
    ArrowRight: key_right,
    ArrowDown: key_down,
    ArrowUp: () => turn_piece(true),
    " ": key_space,
    p: key_pause,
    r: restart,
    Enter: key_start,
    n: key_mode,
    s: key_sound,
    m: key_music,
    h: key_scores,
    f: key_fullscreen,
  };

  // The game only listens while it has focus, so someone reading the page can
  // still scroll with the arrow keys.
  stage.addEventListener("keydown", (event) => {
    if (entering_name) return;        // the name box is using the keyboard
    const action = KEYS[event.key] || KEYS[event.key.toLowerCase()];
    if (!action) return;
    event.preventDefault();
    wake_audio();
    action();
  });

  canvas.addEventListener("pointerdown", () => {
    stage.focus();
    key_start();
  });

  nameBox.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      save_name();
    }
  });
  nameBox.addEventListener("input", () => {
    if (nameBox.value.length > NAME_LENGTH) nameBox.value = nameBox.value.slice(0, NAME_LENGTH);
  });

  // ---- Touch controls ----
  // A phone has no keyboard, so the buttons under the board do the same jobs.
  // They repeat while held, like a held key.
  const TOUCH_ACTIONS = {
    left: key_left, right: key_right, down: key_down,
    rotate: () => turn_piece(true), slam: key_space, pause: key_pause,
  };

  for (const button of stage.querySelectorAll("[data-key]")) {
    const action = TOUCH_ACTIONS[button.dataset.key];
    if (!action) continue;
    let repeat = null;
    const press = (event) => {
      event.preventDefault();
      wake_audio();
      if (!started) { restart(); return; }
      action();
      if (PAD_REPEATS.includes(button.dataset.key)) {
        clearTimeout(repeat);
        repeat = setTimeout(function again() {
          action();
          repeat = setTimeout(again, PAD_REPEAT_MS);
        }, PAD_REPEAT_DELAY_MS);
      }
    };
    const release = () => { clearTimeout(repeat); repeat = null; };
    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointercancel", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  // ---- Game controller ----
  // Every frame, pad_check() asks the browser which buttons are held. A button
  // that has just gone down does its action once; a move button that stays
  // down repeats, the way a held keyboard key does.
  const pad_held = {};      // button position -> time (ms) when it next repeats

  /** The + button: start from the title screen, restart after Game Over,
   *  otherwise pause and unpause. */
  function pad_start_pause() {
    if (!started) key_start();
    else if (game_over) restart();
    else key_pause();
  }

  // Each action name in PAD_CONTROLS, and what it does.
  const PAD_ACTIONS = {
    left: key_left,
    right: key_right,
    down: key_down,
    slam: key_space,
    rotate: () => turn_piece(true),
    rotate_back: () => turn_piece(false),
    start_pause: pad_start_pause,
    music: key_music,
    none: () => {},
  };

  /** The first controller the browser can see, or null. */
  function connected_pad() {
    if (!navigator.getGamepads) return null;
    for (const pad of navigator.getGamepads()) {
      if (pad && pad.connected) return pad;
    }
    return null;
  }

  /** Which buttons are held right now, as positions in the standard layout.
   *  The left stick counts as the D-pad once it is pushed past halfway. */
  function pad_buttons(pad) {
    const held = new Set();
    pad.buttons.forEach((button, i) => {
      if (button.pressed || button.value > 0.5) held.add(i);
    });
    const [stick_x, stick_y] = [pad.axes[0] || 0, pad.axes[1] || 0];
    if (stick_x < -STICK_PUSHED) held.add(14);
    if (stick_x > STICK_PUSHED) held.add(15);
    if (stick_y > STICK_PUSHED) held.add(13);   // pushing it up does nothing,
    return held;                                // so there are no surprise slams
  }

  /** Do the action for each button that was just pressed or is repeating. */
  function pad_press(held, now) {
    for (const button of held) {
      const action = PAD_CONTROLS[button];
      if (!action || entering_name) continue;     // names are typed on the keyboard
      if (!(button in pad_held)) {                // just pressed
        wake_audio();
        PAD_ACTIONS[action]();
        pad_held[button] = now + PAD_REPEAT_DELAY_MS;
      } else if (PAD_REPEATS.includes(action) && now >= pad_held[button]) {
        PAD_ACTIONS[action]();                    // still held: repeat
        pad_held[button] = now + PAD_REPEAT_MS;
      }
    }
    for (const button of Object.keys(pad_held)) { // forget let-go buttons
      if (!held.has(Number(button))) delete pad_held[button];
    }
  }

  /** Shake the controller for a Kringle. No controller, no shake, no fuss. */
  function pad_rumble() {
    const pad = connected_pad();
    if (!pad || !pad.vibrationActuator) return;
    pad.vibrationActuator.playEffect("dual-rumble", {
      duration: KRINGLE_RUMBLE_MS,
      strongMagnitude: KRINGLE_RUMBLE,
      weakMagnitude: KRINGLE_RUMBLE,
    }).catch(() => {});      // this controller can't rumble; the ho-ho-ho still plays
  }

  function pad_check(now) {
    const pad = connected_pad();
    if (!pad) {
      for (const button of Object.keys(pad_held)) delete pad_held[button];
      return;
    }
    pad_press(pad_buttons(pad), now);
  }

  // ---- Meat and Potatoes ----
  load_art().then(() => {
    make_backdrop();       // the bricks, the frame, the panel and the elf
    make_snow();           // scatter the snowflakes behind the board
    stage.dataset.ready = "true";
    requestAnimationFrame((now) => {
      last_frame = now;
      frame(now);          // show the title screen; the game starts when the player is ready
    });
  });
})();

/* HoboChocolate (R. Johnson), Caius Johnson & Claude (Anthropic) 12/2026 */
