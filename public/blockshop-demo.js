/* ==========================================================
   Jack's Block Shop — the bit you can play with on the page.
   A trimmed-down copy of the desktop app: paint a 16x16 face,
   link sides together, watch the block turn, and download a
   resource pack Minecraft will actually load.

   No libraries. The PNGs come out of a canvas and the .zip is
   assembled by hand a few lines further down.
   ========================================================== */
(function () {
  "use strict";

  var root = document.getElementById("demo");
  if (!root) return;

  /* ---------- the block ---------- */
  var GRID = 16, NPIX = GRID * GRID;
  var FACES = ["up", "down", "north", "south", "east", "west"];
  var LABEL = { up: "Top", down: "Bottom", north: "Front", south: "Back", east: "Right", west: "Left" };
  var STRIP = ["up", "north", "east", "south", "west", "down"];

  /* where each face sits on the cube: corner, texture-x, texture-y, facing */
  var GEOM = {
    up:    [[-.5,  .5, -.5], [1, 0, 0], [0, 0,  1], [0,  1, 0]],
    down:  [[-.5, -.5,  .5], [1, 0, 0], [0, 0, -1], [0, -1, 0]],
    north: [[ .5,  .5, -.5], [-1, 0, 0], [0, -1, 0], [0, 0, -1]],
    south: [[-.5,  .5,  .5], [1, 0, 0], [0, -1, 0], [0, 0,  1]],
    east:  [[ .5,  .5,  .5], [0, 0, -1], [0, -1, 0], [1, 0, 0]],
    west:  [[-.5,  .5, -.5], [0, 0,  1], [0, -1, 0], [-1, 0, 0]]
  };
  /* the same shading Minecraft puts on a block's sides */
  var SHADE = { up: 1, down: .5, north: .8, south: .8, east: .6, west: .6 };

  var PRESETS = [
    ["All six", FACES],
    ["Four sides", ["north", "south", "east", "west"]],
    ["Top + bottom", ["up", "down"]],
    ["Top", ["up"]],
    ["Bottom", ["down"]]
  ];

  var SWATCHES = [
    "#f9fffe", "#9d9d97", "#474f52", "#1d1d21", "#835432", "#b02e26", "#f9801d", "#fed83d",
    "#80c71f", "#5e7c16", "#169c9c", "#3ab3da", "#3c44aa", "#8932b8", "#c74ebd", "#f38baa",
    "#7f7f7f", "#5d9c3c", "#dbd3a0", "#9c7f4e", "#4a7a2a", "#3f76e4", "#ff6d00", "#d8d8d8",
    "#c9a227", "#6b4630", "#41281a", "#2b1810", "#ffffff", "#343434", "#8a5c3e", "#2d7f4f"
  ];

  var TARGETS = [
    ["white_wool", "White Wool"], ["white_concrete", "White Concrete"], ["stone", "Stone"],
    ["dirt", "Dirt"], ["oak_planks", "Oak Planks"], ["bricks", "Bricks"],
    ["iron_block", "Block of Iron"], ["gold_block", "Block of Gold"],
    ["diamond_block", "Block of Diamond"], ["glowstone", "Glowstone"],
    ["obsidian", "Obsidian"], ["glass", "Glass"]
  ];

  /* The block the demo starts with: a cocoa bar with gold foil. */
  var START = {"palette":["#6b4630","#2b1810","#c9a227","#8a5c3e","#41281a"],"faces":{"up":"0000000110000000000000011000000002030001100000230030000110000000000000011330000000000001100302000200000110000000111113111211111111311111111111110230000110000030000000011030000200000021100030300000000310000000000000011000000320000001100000000000000110000003000000011000000000000001100300000","down":"1111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111111","north":"1344444411444444134444441144444413444424114444441344244411444444134444441144444413444444114424441344444411444444134443441144444413444444114444441344444411444424134444441144444413444444114444441344444411444444134444441144424441344444411444444134444441144444413444444114444441344444411444444","south":"1344444411444444134444441144444413444424114444441344244411444444134444441144444413444444114424441344444411444444134443441144444413444444114444441344444411444424134444441144444413444444114444441344444411444444134444441144424441344444411444444134444441144444413444444114444441344444411444444","east":"1344444411444444134444441144444413444424114444441344244411444444134444441144444413444444114424441344444411444444134443441144444413444444114444441344444411444424134444441144444413444444114444441344444411444444134444441144424441344444411444444134444441144444413444444114444441344444411444444","west":"1344444411444444134444441144444413444424114444441344244411444444134444441144444413444444114424441344444411444444134443441144444413444444114444441344444411444424134444441144444413444444114444441344444411444444134444441144424441344444411444444134444441144444413444444114444441344444411444444"}};
  var KEY = "0123456789abcdefghijklmnopqrstuvwxyz";

  /* ---------- state ---------- */
  var faces, selected, primary, tool = "pencil", colour = "#c9a227";
  var yaw = 215, pitch = 20, spinning = true, dragging = false, painting = false;
  var cubeDirty = true;
  var history = [], lastCell = null, blockName = "cocoa_block";

  function freshBlock() {
    var out = {};
    FACES.forEach(function (key) {
      var row = START.faces[key], face = new Array(NPIX);
      for (var i = 0; i < NPIX; i++) {
        var ch = row.charAt(i);
        face[i] = ch === "." ? null : START.palette[KEY.indexOf(ch)];
      }
      out[key] = face;
    });
    return out;
  }

  function snapshot() {
    var copy = {};
    FACES.forEach(function (k) { copy[k] = faces[k].slice(); });
    return copy;
  }
  function pushHistory() {
    history.push(snapshot());
    if (history.length > 40) history.shift();
  }

  /* ---------- colours ---------- */
  function shade(hex, factor) {
    if (factor === 1) return hex;
    var n = parseInt(hex.slice(1), 16);
    var r = Math.round((n >> 16 & 255) * factor);
    var g = Math.round((n >> 8 & 255) * factor);
    var b = Math.round((n & 255) * factor);
    return "rgb(" + r + "," + g + "," + b + ")";
  }
  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }

  /* ---------- building the controls ---------- */
  function el(tag, cls, parent, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }

  var paintCanvas = root.querySelector("[data-paint]");
  var cubeCanvas = root.querySelector("[data-cube]");
  var stripWrap = root.querySelector("[data-strip]");
  var paletteWrap = root.querySelector("[data-palette]");
  var presetWrap = root.querySelector("[data-presets]");
  var toolWrap = root.querySelector("[data-tools]");
  var nowPainting = root.querySelector("[data-now]");
  var targetSelect = root.querySelector("[data-target]");
  var statusLine = root.querySelector("[data-status]");
  var spinButton = root.querySelector("[data-spin]");

  var stripCanvases = {};
  var swatchNodes = [];
  var toolNodes = {};

  function buildControls() {
    STRIP.forEach(function (key) {
      var cell = el("button", "demo__face", stripWrap);
      cell.type = "button";
      cell.setAttribute("data-face", key);
      cell.setAttribute("aria-label", "Paint the " + LABEL[key].toLowerCase());
      var canvas = el("canvas", "demo__facecanvas", cell);
      canvas.width = canvas.height = GRID * 4;
      stripCanvases[key] = canvas;
      el("span", "demo__facename", cell, LABEL[key]);
      cell.addEventListener("click", function () { selectFaces([key]); });
    });

    PRESETS.forEach(function (preset) {
      var button = el("button", "demo__chip", presetWrap, preset[0]);
      button.type = "button";
      button.addEventListener("click", function () {
        selectFaces(preset[1]);
        say("Linked " + preset[1].length + " side" + (preset[1].length === 1 ? "" : "s") +
            " — paint once and they all change.");
      });
    });

    [["pencil", "Pencil"], ["fill", "Fill"], ["eraser", "Rub out"], ["pick", "Pick"]]
      .forEach(function (item) {
        var button = el("button", "demo__chip", toolWrap, item[1]);
        button.type = "button";
        button.addEventListener("click", function () { chooseTool(item[0]); });
        toolNodes[item[0]] = button;
      });

    SWATCHES.forEach(function (hex) {
      var button = el("button", "demo__swatch", paletteWrap);
      button.type = "button";
      button.style.background = hex;
      button.setAttribute("aria-label", "Colour " + hex);
      button.addEventListener("click", function () { chooseColour(hex); });
      swatchNodes.push(button);
    });

    TARGETS.forEach(function (item) {
      var option = el("option", null, targetSelect, item[1]);
      option.value = item[0];
    });
  }

  function chooseTool(name) {
    tool = name;
    Object.keys(toolNodes).forEach(function (key) {
      toolNodes[key].classList.toggle("is-on", key === name);
    });
  }
  function chooseColour(hex) {
    colour = hex;
    swatchNodes.forEach(function (node, i) {
      node.classList.toggle("is-on", SWATCHES[i] === hex);
    });
  }
  function say(message) { statusLine.textContent = message; }

  function selectFaces(keys) {
    selected = new Set(keys);
    primary = keys[0];
    STRIP.forEach(function (key) {
      var cell = stripWrap.querySelector('[data-face="' + key + '"]');
      cell.classList.toggle("is-linked", selected.has(key));
      cell.classList.toggle("is-primary", key === primary);
    });
    var extra = selected.size - 1;
    nowPainting.textContent = "Painting the " + LABEL[primary] +
      (extra ? "  ·  " + extra + " more side" + (extra === 1 ? "" : "s") + " linked" : "");
    drawPaint();
  }

  /* ---------- painting ---------- */
  function put(x, y, value) {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    var i = y * GRID + x;
    selected.forEach(function (key) { faces[key][i] = value; });
  }

  function lineCells(a, b, visit) {
    var x0 = a[0], y0 = a[1], x1 = b[0], y1 = b[1];
    var dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0);
    var sx = x1 >= x0 ? 1 : -1, sy = y1 >= y0 ? 1 : -1, err = dx - dy;
    for (;;) {
      visit(x0, y0);
      if (x0 === x1 && y0 === y1) return;
      var e2 = err * 2;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
  }

  function floodFill(face, x, y, value) {
    var target = face[y * GRID + x];
    if (target === value) return;
    var stack = [[x, y]];
    while (stack.length) {
      var p = stack.pop(), cx = p[0], cy = p[1];
      if (cx < 0 || cy < 0 || cx >= GRID || cy >= GRID) continue;
      var i = cy * GRID + cx;
      if (face[i] !== target) continue;
      face[i] = value;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }

  function applyAt(x, y) {
    if (tool === "pick") {
      var found = faces[primary][y * GRID + x];
      if (found) { chooseColour(found); say("Picked up " + found + "."); }
      return false;
    }
    if (tool === "fill") {
      selected.forEach(function (key) { floodFill(faces[key], x, y, colour); });
      return true;
    }
    put(x, y, tool === "eraser" ? null : colour);
    return true;
  }

  function cellFromEvent(event) {
    var box = paintCanvas.getBoundingClientRect();
    var x = Math.floor((event.clientX - box.left) / box.width * GRID);
    var y = Math.floor((event.clientY - box.top) / box.height * GRID);
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return null;
    return [x, y];
  }

  /* ---------- drawing the 16x16 ---------- */
  function sizeCanvas(canvas, cssSize) {
    var ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssSize * ratio);
    canvas.height = Math.round(cssSize * ratio);
    return canvas.getContext("2d");
  }

  function drawPaint() {
    var ctx = paintCanvas.getContext("2d");
    var size = paintCanvas.width, cell = size / GRID;
    var face = faces[primary];
    for (var y = 0; y < GRID; y++) {
      for (var x = 0; x < GRID; x++) {
        var value = face[y * GRID + x];
        ctx.fillStyle = value || ((x + y) % 2 ? "#c7c1b2" : "#d9d4c7");
        ctx.fillRect(x * cell, y * cell, cell + .5, cell + .5);
      }
    }
    ctx.strokeStyle = "rgba(42,26,18,.18)";
    ctx.lineWidth = Math.max(1, size / 420);
    ctx.beginPath();
    for (var i = 1; i < GRID; i++) {
      ctx.moveTo(i * cell, 0); ctx.lineTo(i * cell, size);
      ctx.moveTo(0, i * cell); ctx.lineTo(size, i * cell);
    }
    ctx.stroke();
    drawStrip();
  }

  function drawStrip() {
    STRIP.forEach(function (key) {
      var canvas = stripCanvases[key], ctx = canvas.getContext("2d");
      var cell = canvas.width / GRID, face = faces[key];
      for (var y = 0; y < GRID; y++) {
        for (var x = 0; x < GRID; x++) {
          var value = face[y * GRID + x];
          ctx.fillStyle = value || ((x + y) % 2 ? "#c7c1b2" : "#d9d4c7");
          ctx.fillRect(x * cell, y * cell, cell + .5, cell + .5);
        }
      }
    });
  }

  /* ---------- drawing the block ---------- */
  function rotate(p, cy, sy, cp, sp) {
    var rx = p[0] * cy + p[2] * sy;
    var rz = -p[0] * sy + p[2] * cy;
    return [rx, p[1] * cp - rz * sp, p[1] * sp + rz * cp];
  }

  /* Greedy rectangles of one colour. A painted face is mostly flat patches,
     and merging them before drawing is what lets the block keep every one of
     its 16x16 pixels while being turned -- a solid face is one shape instead
     of 256. Identical output: the squares have no outline, so a run of the
     same colour and one big shape are indistinguishable. */
  function mergeRects(face) {
    var used = new Uint8Array(GRID * GRID), rects = [], row, col, k;
    for (row = 0; row < GRID; row++) {
      for (col = 0; col < GRID; col++) {
        var at = row * GRID + col;
        if (used[at]) continue;
        var colour = face[at];
        if (!colour) { used[at] = 1; continue; }
        var width = 1;
        while (col + width < GRID && !used[at + width]
               && face[at + width] === colour) width++;
        var height = 1;
        grow: while (row + height < GRID) {
          var below = (row + height) * GRID + col;
          for (k = 0; k < width; k++) {
            if (used[below + k] || face[below + k] !== colour) break grow;
          }
          height++;
        }
        for (var r = row; r < row + height; r++) {
          for (var c = col; c < col + width; c++) used[r * GRID + c] = 1;
        }
        rects.push([col, row, width, height, colour]);
      }
    }
    return rects;
  }

  function drawCube() {
    var ctx = cubeCanvas.getContext("2d");
    var size = cubeCanvas.width;
    ctx.clearRect(0, 0, size, size);

    var yawRad = yaw * Math.PI / 180, pitchRad = pitch * Math.PI / 180;
    var cy = Math.cos(yawRad), sy = Math.sin(yawRad);
    var cp = Math.cos(pitchRad), sp = Math.sin(pitchRad);
    var scale = size * .36, mid = size / 2, lift = size * .47;

    FACES.forEach(function (key) {
      var geom = GEOM[key];
      if (rotate(geom[3], cy, sy, cp, sp)[2] <= 1e-6) return;   // facing away
      var face = faces[key], factor = SHADE[key];

      // rotate() is a pure rotation, so it distributes over the sum
      // origin + u*uf + v*vf: rotating the three basis vectors once each
      // places every corner with two multiplies and two adds.
      var ro = rotate(geom[0], cy, sy, cp, sp);
      var ru = rotate(geom[1], cy, sy, cp, sp);
      var rv = rotate(geom[2], cy, sy, cp, sp);
      var ox = mid + ro[0] * scale, oy = lift - ro[1] * scale;
      var ux = ru[0] * scale, uy = -ru[1] * scale;
      var vx = rv[0] * scale, vy = -rv[1] * scale;

      mergeRects(face).forEach(function (rect) {
        var u0 = rect[0] / GRID, v0 = rect[1] / GRID;
        var u1 = (rect[0] + rect[2]) / GRID, v1 = (rect[1] + rect[3]) / GRID;
        ctx.fillStyle = shade(rect[4], factor);
        ctx.beginPath();
        ctx.moveTo(ox + u0 * ux + v0 * vx, oy + u0 * uy + v0 * vy);
        ctx.lineTo(ox + u1 * ux + v0 * vx, oy + u1 * uy + v0 * vy);
        ctx.lineTo(ox + u1 * ux + v1 * vx, oy + u1 * uy + v1 * vy);
        ctx.lineTo(ox + u0 * ux + v1 * vx, oy + u0 * uy + v1 * vy);
        ctx.closePath();
        ctx.fill();
      });
    });
    cubeDirty = false;
  }

  function tick() {
    if (spinning && !dragging) { yaw = (yaw + .35) % 360; cubeDirty = true; }
    if (cubeDirty) drawCube();
    requestAnimationFrame(tick);
  }

  /* ---------- PNG and ZIP, by hand ---------- */
  var crcTable = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(bytes) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  function facePNG(face, scale, fillEmpty) {
    var size = GRID * scale;
    var canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    var ctx = canvas.getContext("2d");
    var image = ctx.createImageData(size, size);
    for (var y = 0; y < size; y++) {
      for (var x = 0; x < size; x++) {
        var value = face[(y / scale | 0) * GRID + (x / scale | 0)] || fillEmpty;
        var at = (y * size + x) * 4;
        if (!value) { image.data[at + 3] = 0; continue; }
        var parts = rgb(value);
        image.data[at] = parts[0];
        image.data[at + 1] = parts[1];
        image.data[at + 2] = parts[2];
        image.data[at + 3] = 255;
      }
    }
    ctx.putImageData(image, 0, 0);
    return new Promise(function (resolve) {
      canvas.toBlob(function (blob) { resolve(blob.arrayBuffer()); }, "image/png");
    }).then(function (buffer) { return new Uint8Array(buffer); });
  }

  function zip(entries) {
    var parts = [], central = [], offset = 0;
    entries.forEach(function (entry) {
      var name = new TextEncoder().encode(entry.name);
      var data = entry.data;
      var crc = crc32(data);
      var local = new Uint8Array(30 + name.length);
      var view = new DataView(local.buffer);
      view.setUint32(0, 0x04034B50, true);
      view.setUint16(4, 20, true);
      view.setUint16(8, 0, true);           // stored, no compression
      view.setUint32(14, crc, true);
      view.setUint32(18, data.length, true);
      view.setUint32(22, data.length, true);
      view.setUint16(26, name.length, true);
      local.set(name, 30);
      parts.push(local, data);

      var dir = new Uint8Array(46 + name.length);
      var dirView = new DataView(dir.buffer);
      dirView.setUint32(0, 0x02014B50, true);
      dirView.setUint16(4, 20, true);
      dirView.setUint16(6, 20, true);
      dirView.setUint16(10, 0, true);
      dirView.setUint32(16, crc, true);
      dirView.setUint32(20, data.length, true);
      dirView.setUint32(24, data.length, true);
      dirView.setUint16(28, name.length, true);
      dirView.setUint32(42, offset, true);
      dir.set(name, 46);
      central.push(dir);
      offset += local.length + data.length;
    });
    var dirSize = central.reduce(function (sum, c) { return sum + c.length; }, 0);
    var end = new Uint8Array(22);
    var endView = new DataView(end.buffer);
    endView.setUint32(0, 0x06054B50, true);
    endView.setUint16(8, entries.length, true);
    endView.setUint16(10, entries.length, true);
    endView.setUint32(12, dirSize, true);
    endView.setUint32(16, offset, true);
    return new Blob(parts.concat(central, [end]), { type: "application/zip" });
  }

  function save(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function tidyName() {
    var typed = (root.querySelector("[data-name]").value || "my_block").toLowerCase();
    return typed.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "") || "my_block";
  }

  function blockJSON(name) {
    var rows = {};
    FACES.forEach(function (key) {
      var out = [];
      for (var y = 0; y < GRID; y++) out.push(faces[key].slice(y * GRID, y * GRID + GRID));
      rows[key] = out;
    });
    return {
      format: 1, app: "Jack's Block Shop", name: name,
      attributes: {
        display_name: "", target_block: targetSelect.value,
        light_level: 0, see_through: anyHoles(), notes: "Painted on hobochocolate.com"
      },
      faces: rows
    };
  }

  function anyHoles() {
    return FACES.some(function (key) {
      return faces[key].some(function (p) { return p === null; });
    });
  }

  function buildPack() {
    var name = tidyName(), target = targetSelect.value;
    var holes = anyHoles();
    var texture = function (key) { return "minecraft:block/jackcraft_" + name + "_" + key; };
    var textures = {};
    FACES.forEach(function (key) {
      textures[key] = holes ? { force_translucent: true, sprite: texture(key) } : texture(key);
    });
    textures.particle = texture("north");

    var meta = {
      pack: {
        description: name + "\n§7painted on hobochocolate.com",
        pack_format: 97, min_format: [69, 0], max_format: [130, 0]
      }
    };
    var model = { parent: "minecraft:block/cube", textures: textures };
    var text = function (value) { return new TextEncoder().encode(value); };

    var jobs = FACES.map(function (key) {
      return facePNG(faces[key], 1, holes ? null : "#ffffff").then(function (bytes) {
        return { name: "assets/minecraft/textures/block/jackcraft_" + name + "_" + key + ".png", data: bytes };
      });
    });
    jobs.push(facePNG(faces.north, 8, "#ffffff").then(function (bytes) {
      return { name: "pack.png", data: bytes };
    }));

    say("Building the pack...");
    Promise.all(jobs).then(function (files) {
      files.push({ name: "pack.mcmeta", data: text(JSON.stringify(meta, null, 2)) });
      files.push({ name: "assets/minecraft/models/block/" + target + ".json", data: text(JSON.stringify(model, null, 2)) });
      files.push({ name: "jackcraft_block.json", data: text(JSON.stringify(blockJSON(name), null, 1)) });
      save(zip(files), "jackcraft_" + name + ".zip");
      say("Pack downloaded. Drop it in .minecraft/resourcepacks, then turn it on in Options → Resource Packs.");
    }).catch(function () {
      say("Something went wrong building the pack. Try a different browser?");
    });
  }

  /* ---------- wiring ---------- */
  function resize() {
    var paintSize = Math.min(paintCanvas.parentNode.clientWidth, 420);
    sizeCanvas(paintCanvas, paintSize);
    paintCanvas.style.width = paintSize + "px";
    paintCanvas.style.height = paintSize + "px";
    var cubeSize = Math.min(cubeCanvas.parentNode.clientWidth, 360);
    sizeCanvas(cubeCanvas, cubeSize);
    cubeCanvas.style.width = cubeSize + "px";
    cubeCanvas.style.height = cubeSize + "px";
    drawPaint();
    drawCube();
  }

  paintCanvas.addEventListener("pointerdown", function (event) {
    event.preventDefault();
    paintCanvas.setPointerCapture(event.pointerId);
    var cell = cellFromEvent(event);
    if (!cell) return;
    pushHistory();
    painting = true;
    lastCell = cell;
    if (applyAt(cell[0], cell[1])) drawPaint();
  });
  paintCanvas.addEventListener("pointermove", function (event) {
    if (!painting) return;
    var cell = cellFromEvent(event);
    if (!cell) return;
    if (tool === "pencil" || tool === "eraser") {
      lineCells(lastCell, cell, function (x, y) { put(x, y, tool === "eraser" ? null : colour); });
      drawPaint();
    }
    lastCell = cell;
  });
  ["pointerup", "pointercancel"].forEach(function (name) {
    paintCanvas.addEventListener(name, function () { painting = false; });
  });

  cubeCanvas.addEventListener("pointerdown", function (event) {
    dragging = true;
    cubeCanvas.setPointerCapture(event.pointerId);
    cubeCanvas._last = [event.clientX, event.clientY];
  });
  cubeCanvas.addEventListener("pointermove", function (event) {
    if (!dragging) return;
    yaw = (yaw + (event.clientX - cubeCanvas._last[0]) * .7 + 360) % 360;
    pitch = Math.max(-89, Math.min(89, pitch + (event.clientY - cubeCanvas._last[1]) * .7));
    cubeCanvas._last = [event.clientX, event.clientY];
    cubeDirty = true;
  });
  ["pointerup", "pointercancel"].forEach(function (name) {
    cubeCanvas.addEventListener(name, function () {
      if (!dragging) return;
      dragging = false;
      drawCube();
    });
  });

  spinButton.addEventListener("click", function () {
    spinning = !spinning;
    spinButton.textContent = spinning ? "Stop spinning" : "Spin it";
    if (!spinning) drawCube();
  });
  root.querySelector("[data-undo]").addEventListener("click", function () {
    if (!history.length) { say("Nothing left to undo."); return; }
    faces = history.pop();
    drawPaint(); drawCube();
  });
  root.querySelector("[data-clear]").addEventListener("click", function () {
    pushHistory();
    selected.forEach(function (key) { faces[key] = new Array(NPIX).fill(null); });
    drawPaint(); drawCube();
    say("Emptied the sides you had linked.");
  });
  root.querySelector("[data-reset]").addEventListener("click", function () {
    pushHistory();
    faces = freshBlock();
    drawPaint(); drawCube();
    say("Back to the cocoa block.");
  });
  root.querySelector("[data-pack]").addEventListener("click", buildPack);
  root.querySelector("[data-json]").addEventListener("click", function () {
    var name = tidyName();
    save(new Blob([JSON.stringify(blockJSON(name), null, 1)], { type: "application/json" }),
         name + ".json");
    say("Saved " + name + ".json — the desktop app opens this straight up.");
  });

  var musicButton = root.querySelector("[data-music]");
  var volumeSlider = root.querySelector("[data-volume]");
  if (musicButton && volumeSlider) {
    musicLevel = (parseInt(recall("volume", "55"), 10) || 55) / 100;
    volumeSlider.value = Math.round(musicLevel * 100);
    volumeSlider.addEventListener("input", function () {
      setMusicLevel(parseInt(volumeSlider.value, 10) / 100);
    });
    musicButton.addEventListener("click", function () {
      // The first click is also what lets the browser make sound at all.
      if (musicOn) {
        musicStop();
      } else if (!musicStart()) {
        return;
      }
      musicButton.classList.toggle("is-on", musicOn);
      musicButton.textContent = musicOn ? "Stop the music" : "Play music";
      say(musicOn ? "Music on — it makes up a new piece as it goes."
                  : "Music off.");
    });
  }

  window.addEventListener("resize", resize);

  /* ---------- the music ----------
     The same idea as the desktop app's music.py, but played rather than
     rendered: the browser gives us oscillators and gain envelopes, so notes
     are scheduled a couple of seconds ahead instead of being written into a
     buffer. Nothing is downloaded and nothing is licensed -- the page makes
     it up as it goes.

     A minor pentatonic over a slow Am-F-C-G drone. A pentatonic scale has no
     semitone clashes, so notes picked at random cannot land wrong. */
  var NOTES = [220.00, 261.63, 293.66, 329.63, 392.00,
               440.00, 523.25, 587.33, 659.25, 784.00, 880.00];
  var PADS = [[110.00, 164.81], [87.31, 130.81], [130.81, 196.00], [98.00, 146.83]];
  var PARTIALS = [[1.000, 1.00], [2.003, 0.38], [3.010, 0.14], [4.98, 0.05]];
  var CHORD_SECONDS = 16;

  var audio = null, master = null, dry = null, wet = null;
  var musicTimer = null, musicOn = false, musicLevel = 0.55;
  var nextNote = 0, nextChord = 0, chordIndex = 0, walk = 4;

  function remember(key, value) {
    try { window.localStorage.setItem("blockshop." + key, value); } catch (e) { /* private mode */ }
  }
  function recall(key, fallback) {
    try {
      var found = window.localStorage.getItem("blockshop." + key);
      return found === null ? fallback : found;
    } catch (e) { return fallback; }
  }

  function makeTail(ctx) {
    /* A reverb tail built from decaying noise -- two seconds of it is enough
       to turn the bare tones into something that sounds like a room. */
    var length = Math.floor(ctx.sampleRate * 2.2);
    var buffer = ctx.createBuffer(2, length, ctx.sampleRate);
    for (var ch = 0; ch < 2; ch++) {
      var data = buffer.getChannelData(ch);
      for (var i = 0; i < length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6) * 0.5;
      }
    }
    var convolver = ctx.createConvolver();
    convolver.buffer = buffer;
    return convolver;
  }

  function voice(when, freq, dur, amp, levels) {
    var env = audio.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(amp, when + 0.025);
    env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    env.connect(dry);
    env.connect(wet);
    levels.forEach(function (part) {
      var osc = audio.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq * part[0];
      var gain = audio.createGain();
      gain.gain.value = part[1];
      osc.connect(gain);
      gain.connect(env);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    });
  }

  function chord(when) {
    var pair = PADS[chordIndex % PADS.length];
    chordIndex++;
    var hold = CHORD_SECONDS + 3;
    var env = audio.createGain();
    env.gain.setValueAtTime(0.0001, when);
    env.gain.linearRampToValueAtTime(0.085, when + 3);      // breathe in
    env.gain.setValueAtTime(0.085, when + CHORD_SECONDS);
    env.gain.linearRampToValueAtTime(0.0001, when + hold);  // and out
    env.connect(dry);
    env.connect(wet);
    [[pair[0], 1.0], [pair[1], 0.6], [pair[0] * 2, 0.3]].forEach(function (part) {
      var osc = audio.createOscillator();
      osc.type = "sine";
      osc.frequency.value = part[0];
      var gain = audio.createGain();
      gain.gain.value = part[1];
      osc.connect(gain);
      gain.connect(env);
      osc.start(when);
      osc.stop(when + hold + 0.05);
    });
  }

  function schedule() {
    if (!audio) return;
    var horizon = audio.currentTime + 2.0;          // schedule two seconds out
    while (nextChord < horizon) {
      chord(nextChord);
      nextChord += CHORD_SECONDS;
    }
    while (nextNote < horizon) {
      if (Math.random() < 0.18) {                   // a rest
        nextNote += 2.0 + Math.random() * 2.5;
        continue;
      }
      walk = Math.max(0, Math.min(NOTES.length - 1,
                                  walk + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
      var freq = NOTES[walk];
      var dur = 2.4 + Math.random() * 2.6;
      var amp = (0.18 + Math.random() * 0.24) * (freq > 600 ? 0.75 : 1);
      voice(nextNote, freq, dur, amp, PARTIALS);
      if (Math.random() < 0.22 && walk >= 3) {      // a quiet fifth below
        voice(nextNote, NOTES[walk - 3], dur * 0.8, amp * 0.45, PARTIALS);
      }
      nextNote += 1.6 + Math.random() * 1.8;
    }
  }

  function musicStart() {
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) { say("This browser cannot play the music."); return false; }
    if (!audio) {
      audio = new Ctx();
      master = audio.createGain();
      master.gain.value = musicLevel * 0.5;
      master.connect(audio.destination);
      dry = audio.createGain();
      dry.gain.value = 0.75;
      dry.connect(master);
      wet = audio.createGain();
      wet.gain.value = 0.45;
      wet.connect(makeTail(audio)).connect(master);
    }
    if (audio.state === "suspended") audio.resume();
    nextNote = audio.currentTime + 0.4;
    nextChord = audio.currentTime + 0.1;
    schedule();
    musicTimer = window.setInterval(schedule, 500);
    musicOn = true;
    return true;
  }

  function musicStop() {
    musicOn = false;
    if (musicTimer) { window.clearInterval(musicTimer); musicTimer = null; }
    if (audio) {
      // Fade the master down before closing, so it does not end on a click.
      master.gain.setTargetAtTime(0.0001, audio.currentTime, 0.25);
      var dying = audio;
      audio = null;
      window.setTimeout(function () { dying.close(); }, 1400);
    }
  }

  function setMusicLevel(level) {
    musicLevel = Math.max(0, Math.min(1, level));
    remember("volume", String(Math.round(musicLevel * 100)));
    if (audio && musicOn) {
      master.gain.setTargetAtTime(musicLevel * 0.5, audio.currentTime, 0.08);
    }
  }

  /* ---------- go ---------- */
  buildControls();
  faces = freshBlock();
  chooseTool("pencil");
  chooseColour("#c9a227");
  selectFaces(["north", "south", "east", "west"]);
  resize();
  requestAnimationFrame(tick);
  root.classList.add("is-ready");
})();
