// Indexed surface in millimetres, smooth vertex normals and a software depth buffer.
function buildSurface() {
  const bytes = Uint8Array.from(atob(anatomy), (c) => c.charCodeAt(0)),
    n = new Uint16Array(bytes.buffer)[0];
  const triangles = new Uint16Array(bytes.buffer, 2 + n * 6);
  const points = Float32Array.from(
    new Int16Array(bytes.buffer, 2, n * 3),
    (x) => x / 100,
  );
  const normals = new Float32Array(n * 3);
  for (let i = 0; i < triangles.length; i += 3) {
    let a = triangles[i] * 3,
      b = triangles[i + 1] * 3,
      c = triangles[i + 2] * 3;
    let u = points[b] - points[a],
      v = points[b + 1] - points[a + 1],
      w = points[b + 2] - points[a + 2];
    let x = points[c] - points[a],
      y = points[c + 1] - points[a + 1],
      z = points[c + 2] - points[a + 2];
    for (let j of [a, b, c]) {
      normals[j] += v * z - w * y;
      normals[j + 1] += w * x - u * z;
      normals[j + 2] += u * y - v * x;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    let len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]) || 1;
    for (let k = i; k < i + 3; k++) normals[k] /= len;
  }
  return { n, triangles, points, normals };
}
let surface;
function animate(canvas, score) {
  const { n, triangles, points, normals } = (surface ??= buildSurface());
  const ctx = canvas.getContext("2d"),
    layer = document.createElement("canvas"),
    c = layer.getContext("2d");
  const H =
    (canvas.height =
    layer.height =
      Math.min(940, Math.max(400, Math.round(canvas.clientWidth * 1.8))));
  const W = (canvas.width = layer.width = Math.round(H * 1.22));
  const pixels = c.createImageData(W, H),
    rgba = pixels.data,
    depth = new Float32Array(W * H);
  const X = new Float32Array(n),
    Y = new Float32Array(n),
    Z = new Float32Array(n),
    light = new Float32Array(n);
  const scale = H / 182;
  let seed = 9457;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const nodes = Array.from({ length: 3200 }, () => [
    Math.floor(rnd() * n),
    rnd(),
    rnd() * 6,
  ]);
  let rot,
    dirty = true,
    lights = [],
    queued = false,
    last = -100;
  function turn(axis, t) {
    const a = ((axis + 1) % 3) * 3,
      b = ((axis + 2) % 3) * 3,
      co = Math.cos(t),
      si = Math.sin(t);
    for (let i = 0; i < 3; i++) {
      const u = rot[a + i],
        v = rot[b + i];
      rot[a + i] = co * u - si * v;
      rot[b + i] = si * u + co * v;
    }
    dirty = true;
  }
  function reset() {
    rot = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    turn(1, -0.21);
    turn(0, 0.15);
    turn(2, 0.05);
  }
  reset();
  function renderMesh() {
    const [a, b, d, e, f, g, h, j, k] = rot;
    for (let i = 0; i < n; i++) {
      let q = i * 3,
        x = points[q],
        y = points[q + 1],
        z = points[q + 2];
      Z[i] = h * x + j * y + k * z;
      let s = (scale * 470) / (470 - Z[i]);
      X[i] = W * 0.5 + s * (a * x + b * y + d * z);
      Y[i] = H * 0.487 - s * (e * x + f * y + g * z);
      x = normals[q];
      y = normals[q + 1];
      z = normals[q + 2];
      let nz = Math.abs(h * x + j * y + k * z),
        ny = e * x + f * y + g * z,
        nx = a * x + b * y + d * z;
      light[i] =
        0.1 +
        0.48 * Math.max(0, 0.76 * nz + 0.55 * ny - 0.28 * nx) +
        0.48 * (1 - nz) ** 3;
    }
    depth.fill(-999);
    rgba.fill(0);
    for (let l = 0; l < triangles.length; l += 3) {
      const u = triangles[l],
        v = triangles[l + 1],
        w = triangles[l + 2];
      const x = X[u],
        y = Y[u],
        x1 = X[v],
        x2 = X[w],
        y1 = Y[v],
        y2 = Y[w];
      const minX = Math.max(0, Math.ceil(Math.min(x, x1, x2))),
        maxX = Math.min(W - 1, Math.floor(Math.max(x, x1, x2)));
      const minY = Math.max(0, Math.ceil(Math.min(y, y1, y2))),
        maxY = Math.min(H - 1, Math.floor(Math.max(y, y1, y2)));
      let det = (x1 - x) * (y2 - y) - (x2 - x) * (y1 - y);
      if (Math.abs(det) < 0.001) continue;
      const ax = (y2 - y) / det,
        ay = (x - x2) / det,
        bx = (y - y1) / det,
        by = (x1 - x) / det;
      for (let r = minY; r <= maxY; r++)
        for (let col = minX; col <= maxX; col++) {
          let A = (col - x) * ax + (r - y) * ay,
            B = (col - x) * bx + (r - y) * by,
            C = 1 - A - B;
          if (A < 0 || B < 0 || C < 0) continue;
          const z = Z[u] * C + Z[v] * A + Z[w] * B,
            index = r * W + col;
          if (z <= depth[index]) continue;
          depth[index] = z;
          let m =
            (C * light[u] + A * light[v] + B * light[w]) * (0.72 + z * 0.006);
          let t = col / W,
            i = index * 4;
          let wire = Math.max(0, 1 - 10 * Math.min(A, B, C));
          m += wire * 0.115;
          rgba[i] = 9 + (270 - 245 * t) * m;
          rgba[i + 1] = 12 + (93 + 228 * t * t) * m;
          rgba[i + 2] = 34 + 315 * m;
          rgba[i + 3] = 255;
        }
    }
    c.putImageData(pixels, 0, 0);
    lights = [];
    const visible = [];
    c.globalCompositeOperation = "lighter";
    for (const [id, r, phase] of nodes) {
      let x = X[id],
        y = Y[id],
        z = Z[id];
      if (
        y < 0 ||
        y >= H ||
        x < 0 ||
        x >= W ||
        depth[Math.round(y) * W + Math.round(x)] === -999 ||
        z < depth[Math.round(y) * W + Math.round(x)] - 1.7 ||
        z < -18
      )
        continue;
      let color =
        x < W * 0.38 ? "#cc9aff" : x > W * 0.63 ? "#62fcec" : "#89c6ff";
      c.fillStyle = color;
      c.globalAlpha = 0.75;
      c.beginPath();
      c.arc(x, y, scale * (0.13 + r * 0.26), 0, 7);
      c.fill();
      if (r < 0.045 + 0.23 * score) lights.push([x, y, phase, color]);
      c.strokeStyle = color;
      c.lineWidth = scale * 0.21;
      c.beginPath();
      for (let [xx, yy, zz] of visible) {
        if (
          (x - xx) ** 2 + (y - yy) ** 2 + (z - zz) ** 2 * scale * scale <
          scale * scale * 135
        ) {
          c.moveTo(x, y);
          c.lineTo(xx, yy);
        }
      }
      c.globalAlpha = 0.28;
      c.stroke();
      visible.push([x, y, z]);
    }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
  }
  const motion =
    !state.still && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  function schedule() {
    if (!queued) {
      queued = true;
      requestAnimationFrame(frame);
    }
  }
  function frame(t) {
    queued = false;
    if (!canvas.isConnected) return;
    if (dirty || t - last >= 48) {
      if (dirty) {
        renderMesh();
        dirty = false;
      }
      last = t;
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(layer, 0, 0);
      ctx.globalCompositeOperation = "lighter";
      for (const [x, y, p, color] of lights) {
        const glow =
            0.58 +
            0.42 * Math.sin(p + (motion ? t * (0.0012 + 0.003 * score) : 0)),
          r = scale * 5;
        const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
        grad.addColorStop(0, color);
        grad.addColorStop(1, color + "00");
        ctx.globalAlpha = glow;
        ctx.fillStyle = grad;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x, y, scale * (0.43 + 0.44 * glow), 0, 7);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
    if (motion) schedule();
  }
  const pointers = new Map();
  let tap = 0,
    down = 0,
    moved = 0;
  canvas.tabIndex = 0;
  canvas.title =
    "Вращай в любом направлении. Двойное касание возвращает исходный вид.";
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    down = performance.now();
    moved = pointers.size > 1 ? 100 : 0;
  };
  canvas.onpointermove = (e) => {
    let prev = pointers.get(e.pointerId);
    if (!prev) return;
    let [x, y] = prev,
      dx = e.clientX - x,
      dy = e.clientY - y;
    moved += Math.hypot(dx, dy);
    if (pointers.size === 1) {
      const speed = 5 / canvas.getBoundingClientRect().height;
      turn(1, dx * speed);
      turn(0, dy * speed);
    } else {
      const [u, v] = [...pointers.values()].find((q) => q !== prev);
      turn(
        2,
        Math.atan2(y - v, x - u) - Math.atan2(e.clientY - v, e.clientX - u),
      );
    }
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    schedule();
  };
  canvas.onpointerup = (e) => {
    pointers.delete(e.pointerId);
    let t = performance.now();
    if (moved < 6 && t - down < 320) {
      if (tap && t - tap < 360) {
        reset();
        schedule();
        tap = 0;
      } else tap = t;
    } else tap = 0;
  };
  canvas.onlostpointercapture = canvas.onpointercancel = (e) =>
    pointers.delete(e.pointerId);
  canvas.onkeydown = (e) => {
    const map = {
      ArrowLeft: [1, -0.2],
      ArrowRight: [1, 0.2],
      ArrowUp: [0, -0.2],
      ArrowDown: [0, 0.2],
      q: [2, -0.2],
      e: [2, 0.2],
    };
    if (e.key === "Home") reset();
    else if (Object.hasOwn(map, e.key)) turn(...map[e.key]);
    else return;
    e.preventDefault();
    schedule();
  };
  frame(0);
}
