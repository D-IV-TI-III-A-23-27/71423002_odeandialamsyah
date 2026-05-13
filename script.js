const nodeNames = [
  "Sensor A",
  "Hub Riset",
  "Kota Cerdas",
  "Energi",
  "Kesehatan",
  "Mobilitas"
];

const graphNodes = [
  { x: 0.18, y: 0.42, color: "#55f3c3" },
  { x: 0.42, y: 0.25, color: "#69b7ff" },
  { x: 0.68, y: 0.38, color: "#f7c66b" },
  { x: 0.34, y: 0.66, color: "#ff7f72" },
  { x: 0.62, y: 0.72, color: "#a68cff" },
  { x: 0.82, y: 0.58, color: "#55f3c3" }
];

const edges = [
  [0, 1, 0.72],
  [0, 3, 0.45],
  [1, 2, 0.82],
  [1, 3, 0.54],
  [1, 4, 0.63],
  [2, 4, 0.38],
  [2, 5, 0.76],
  [3, 4, 0.68],
  [4, 5, 0.52],
  [0, 4, 0.28]
];

const focusSelect = document.querySelector("#focusNode");
const sharpnessInput = document.querySelector("#sharpness");
const pulseButton = document.querySelector("#pulseButton");
const attentionBars = document.querySelector("#attentionBars");
const gatCanvas = document.querySelector("#gatCanvas");
const gatCtx = gatCanvas.getContext("2d");
const heroCanvas = document.querySelector("#heroCanvas");
const heroCtx = heroCanvas.getContext("2d");

let focusIndex = 0;
let sharpness = 1.2;
let pulseStart = performance.now();
let pointer = { x: 0.5, y: 0.5 };

function resizeCanvas(canvas, ctx) {
  const rect = canvas.getBoundingClientRect();
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.max(1, Math.floor(rect.width * ratio));
  canvas.height = Math.max(1, Math.floor(rect.height * ratio));
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
}

function getNeighbors(index) {
  return edges
    .filter(([a, b]) => a === index || b === index)
    .map(([a, b, score]) => ({
      index: a === index ? b : a,
      raw: score
    }));
}

function softmaxAttention(index) {
  const neighbors = getNeighbors(index);
  const powered = neighbors.map((item) => Math.exp(item.raw * sharpness * 3));
  const total = powered.reduce((sum, value) => sum + value, 0);
  return neighbors.map((item, i) => ({
    ...item,
    weight: powered[i] / total
  }));
}

function drawLine(ctx, x1, y1, x2, y2, alpha, width, color) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawGat() {
  const rect = gatCanvas.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  const t = performance.now();
  const pulse = ((t - pulseStart) % 1800) / 1800;
  const attention = softmaxAttention(focusIndex);

  gatCtx.clearRect(0, 0, width, height);

  edges.forEach(([a, b]) => {
    const from = graphNodes[a];
    const to = graphNodes[b];
    drawLine(
      gatCtx,
      from.x * width,
      from.y * height,
      to.x * width,
      to.y * height,
      0.18,
      2,
      "#d7fff2"
    );
  });

  attention.forEach((item) => {
    const from = graphNodes[focusIndex];
    const to = graphNodes[item.index];
    const x1 = from.x * width;
    const y1 = from.y * height;
    const x2 = to.x * width;
    const y2 = to.y * height;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const px = x1 + dx * pulse;
    const py = y1 + dy * pulse;

    drawLine(gatCtx, x1, y1, x2, y2, 0.34 + item.weight, 4 + item.weight * 12, to.color);

    gatCtx.save();
    gatCtx.shadowBlur = 28;
    gatCtx.shadowColor = to.color;
    gatCtx.fillStyle = to.color;
    gatCtx.globalAlpha = 0.9;
    gatCtx.beginPath();
    gatCtx.arc(px, py, 5 + item.weight * 10, 0, Math.PI * 2);
    gatCtx.fill();
    gatCtx.restore();
  });

  graphNodes.forEach((node, index) => {
    const x = node.x * width;
    const y = node.y * height;
    const active = index === focusIndex;
    const radius = active ? 26 : 19;

    gatCtx.save();
    gatCtx.shadowBlur = active ? 38 : 18;
    gatCtx.shadowColor = node.color;
    gatCtx.fillStyle = node.color;
    gatCtx.beginPath();
    gatCtx.arc(x, y, radius, 0, Math.PI * 2);
    gatCtx.fill();
    gatCtx.restore();

    gatCtx.fillStyle = active ? "#03110d" : "#07110f";
    gatCtx.font = "800 13px Inter, sans-serif";
    gatCtx.textAlign = "center";
    gatCtx.textBaseline = "middle";
    gatCtx.fillText(String(index + 1), x, y);

    gatCtx.fillStyle = "#f4fbf8";
    gatCtx.font = "700 14px Inter, sans-serif";
    gatCtx.fillText(nodeNames[index], x, y + radius + 24);
  });

  requestAnimationFrame(drawGat);
}

function renderBars() {
  const attention = softmaxAttention(focusIndex).sort((a, b) => b.weight - a.weight);
  attentionBars.innerHTML = attention.map((item) => {
    const percent = Math.round(item.weight * 100);
    return `
      <div class="bar-row">
        <div class="bar-meta">
          <span>${nodeNames[item.index]}</span>
          <span>${percent}%</span>
        </div>
        <div class="bar-track">
          <div class="bar-fill" style="width: ${percent}%"></div>
        </div>
      </div>
    `;
  }).join("");
}

function drawHero() {
  const rect = heroCanvas.getBoundingClientRect();
  const width = rect.width;
  const height = rect.height;
  const t = performance.now() * 0.00025;
  const points = Array.from({ length: 36 }, (_, i) => {
    const angle = i * 1.71 + t * 3;
    const ring = 0.22 + (i % 5) * 0.11;
    return {
      x: width * (0.68 + Math.cos(angle) * ring * 0.48 + (pointer.x - 0.5) * 0.04),
      y: height * (0.48 + Math.sin(angle * 1.17) * ring * 0.58 + (pointer.y - 0.5) * 0.04),
      c: i % 3 === 0 ? "#55f3c3" : i % 3 === 1 ? "#69b7ff" : "#f7c66b"
    };
  });

  heroCtx.clearRect(0, 0, width, height);
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) {
      const dx = points[i].x - points[j].x;
      const dy = points[i].y - points[j].y;
      const distance = Math.hypot(dx, dy);
      if (distance < 190) {
        drawLine(heroCtx, points[i].x, points[i].y, points[j].x, points[j].y, 1 - distance / 190, 1.3, "#b9fff0");
      }
    }
  }

  points.forEach((point, index) => {
    heroCtx.save();
    heroCtx.globalAlpha = 0.82;
    heroCtx.shadowBlur = 24;
    heroCtx.shadowColor = point.c;
    heroCtx.fillStyle = point.c;
    heroCtx.beginPath();
    heroCtx.arc(point.x, point.y, index % 4 === 0 ? 6 : 3.5, 0, Math.PI * 2);
    heroCtx.fill();
    heroCtx.restore();
  });

  requestAnimationFrame(drawHero);
}

function syncControls() {
  focusIndex = Number(focusSelect.value);
  sharpness = Number(sharpnessInput.value);
  renderBars();
}

window.addEventListener("resize", () => {
  resizeCanvas(gatCanvas, gatCtx);
  resizeCanvas(heroCanvas, heroCtx);
});

window.addEventListener("pointermove", (event) => {
  pointer = {
    x: event.clientX / window.innerWidth,
    y: event.clientY / window.innerHeight
  };
});

focusSelect.addEventListener("change", syncControls);
sharpnessInput.addEventListener("input", syncControls);
pulseButton.addEventListener("click", () => {
  pulseStart = performance.now();
});

resizeCanvas(gatCanvas, gatCtx);
resizeCanvas(heroCanvas, heroCtx);
renderBars();
drawGat();
drawHero();
