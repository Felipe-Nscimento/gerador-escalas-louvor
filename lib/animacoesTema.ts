import { TemaId } from "./datasComemorativas";

type Ctx = CanvasRenderingContext2D;

const TAU = Math.PI * 2;

/** Número "aleatório" fixo entre 0 e 1 para cada (i, s): as animações dependem só do tempo, sem estado. */
const H = (i: number, s = 0): number => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

function circulo(c: Ctx, x: number, y: number, r: number) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
}

function estrela(c: Ctx, x: number, y: number, r: number, rot: number) {
  c.beginPath();
  for (let k = 0; k < 10; k++) {
    const a = rot + (k * Math.PI) / 5 - Math.PI / 2;
    const q = k % 2 ? r * 0.45 : r;
    if (k) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  c.closePath();
  c.fill();
}

function confete(c: Ctx, t: number, w: number, h: number, cores: string[], n: number) {
  for (let i = 0; i < n; i++) {
    const x = H(i, 1) * w + Math.sin(t * 2 + i) * 14;
    const y = ((t * (50 + H(i, 2) * 70) + H(i, 3) * h) % (h + 20)) - 10;
    c.save();
    c.translate(x, y);
    c.rotate(t * (2 + H(i, 4) * 4) + i);
    c.fillStyle = cores[i % cores.length];
    c.fillRect(-4, -2.5, 8, 5);
    c.restore();
  }
}

let bandeiraPronta: HTMLCanvasElement | null = null;
function bandeira(): HTMLCanvasElement {
  if (bandeiraPronta) return bandeiraPronta;
  const f = document.createElement("canvas");
  f.width = 150;
  f.height = 105;
  const c = f.getContext("2d")!;
  c.fillStyle = "#009c3b";
  c.fillRect(0, 0, 150, 105);
  c.fillStyle = "#ffdf00";
  c.beginPath();
  c.moveTo(10, 52);
  c.lineTo(75, 10);
  c.lineTo(140, 52);
  c.lineTo(75, 95);
  c.fill();
  c.fillStyle = "#002776";
  circulo(c, 75, 52, 24);
  c.save();
  c.clip();
  c.strokeStyle = "#fff";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(75, 92, 50, Math.PI * 1.18, Math.PI * 1.82);
  c.stroke();
  c.restore();
  bandeiraPronta = f;
  return f;
}

type Desenho = (c: Ctx, t: number, w: number, h: number) => void;

const DESENHOS: Record<TemaId, Desenho> = {
  // Neve caindo e um fio de luzinhas piscando no topo
  natal(c, t, w, h) {
    for (let i = 0; i < 120; i++) {
      c.fillStyle = "rgba(255,255,255,.85)";
      circulo(c, (H(i) * w + Math.sin(t * 0.8 + i) * 18 + w) % w, (t * (25 + H(i, 2) * 45) + H(i, 3) * h) % h, 1.5 + H(i, 1) * 3.2);
    }
    const fio = (k: number) => ({ x: (k * w) / 14, y: 12 + Math.sin((k / 14) * Math.PI) * 22 });
    c.strokeStyle = "rgba(255,255,255,.35)";
    c.lineWidth = 2;
    c.beginPath();
    for (let k = 0; k <= 14; k++) {
      const p = fio(k);
      if (k) c.lineTo(p.x, p.y);
      else c.moveTo(p.x, p.y);
    }
    c.stroke();
    for (let k = 0; k <= 14; k++) {
      const p = fio(k);
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5 + k * 1.7);
      c.fillStyle = ["#ff4d4d", "#ffd34d", "#4dff88", "#4db8ff"][k % 4];
      circulo(c, p.x, p.y + 8, 6);
    }
    c.globalAlpha = 1;
  },

  // Fogos dourados subindo e explodindo, com confetes
  ano_novo(c, t, w, h) {
    for (let b = 0; b < 7; b++) {
      const dt = (t - b * 0.5 + 9) % 3.2;
      const cx = w * (0.15 + 0.7 * H(b, 5));
      const cy = h * (0.12 + 0.35 * H(b, 6));
      const hue = H(b, 7) * 50 + 30;
      if (dt < 0.5) {
        c.fillStyle = "#fff";
        c.fillRect(cx, cy + (0.5 - dt) * h * 0.9, 2, 8);
      } else {
        const u = dt - 0.5;
        for (let p = 0; p < 42; p++) {
          const a = (p / 42) * TAU;
          const sp = 60 + H(p, b) * 70;
          c.globalAlpha = Math.max(0, 1 - u / 1.9);
          c.fillStyle = `hsl(${hue + H(p, 2) * 30},100%,${p % 3 ? 65 : 90}%)`;
          circulo(c, cx + Math.cos(a) * sp * u, cy + Math.sin(a) * sp * u + 34 * u * u, 2.2);
        }
      }
    }
    c.globalAlpha = 1;
    confete(c, t, w, h, ["#ffd34d", "#e5e7eb", "#ffffff"], 50);
  },

  // Ovos coloridos quicando no gramado e um coelho pulando
  pascoa(c, t, w, h) {
    c.fillStyle = "#bbf7d0";
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) c.lineTo(x, h * 0.9 + Math.sin(x * 0.02) * 9);
    c.lineTo(w, h);
    c.fill();
    for (let i = 0; i < 10; i++) {
      const periodo = 1.4 + H(i, 3) * 0.6;
      const u = (t / periodo + H(i, 2)) % 1;
      const x = w * (0.08 + 0.84 * H(i, 1));
      const y = h * 0.88 - Math.abs(Math.sin(u * Math.PI)) * h * 0.5;
      c.save();
      c.translate(x, y);
      c.rotate(Math.sin(t * 2 + i) * 0.25);
      c.fillStyle = `hsl(${H(i, 4) * 360},70%,72%)`;
      c.beginPath();
      c.ellipse(0, 0, 15, 20, 0, 0, TAU);
      c.fill();
      c.save();
      c.clip();
      c.fillStyle = "rgba(255,255,255,.75)";
      c.fillRect(-20, -3, 40, 6);
      for (let z = -16; z < 16; z += 8) {
        c.beginPath();
        c.moveTo(z, -10);
        c.lineTo(z + 4, -5);
        c.lineTo(z + 8, -10);
        c.lineTo(z + 4, -14);
        c.fill();
      }
      c.restore();
      c.restore();
    }
    c.font = "34px serif";
    c.fillText("🐰", (t * 55) % (w + 60) - 30, h * 0.95 - Math.abs(Math.sin(t * 6)) * 18);
  },

  // Sol com raios girando, ondas do mar e objetos de praia subindo
  ferias(c, t, w, h) {
    const sx = w / 2;
    const sy = h * 0.27;
    c.fillStyle = "#fde047";
    c.shadowColor = "#fde047";
    c.shadowBlur = 30;
    circulo(c, sx, sy, 36);
    c.shadowBlur = 0;
    c.strokeStyle = "#fde047";
    c.lineWidth = 4;
    c.lineCap = "round";
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU + t * 0.5;
      const r = 66 + 8 * Math.sin(t * 3 + i);
      c.beginPath();
      c.moveTo(sx + Math.cos(a) * 48, sy + Math.sin(a) * 48);
      c.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r);
      c.stroke();
    }
    c.font = "26px serif";
    ["🕶️", "🍉", "🩴", "🌴", "🏄"].forEach((e, i) => c.fillText(e, w * (0.1 + 0.2 * i), h * 0.78 - ((t * 0.1 + i * 0.2) % 1) * h * 0.4));
    for (let l = 0; l < 3; l++) {
      c.fillStyle = `rgba(${l ? 3 : 255},${l ? 105 + l * 30 : 255},${l ? 161 + l * 20 : 255},${0.55 - l * 0.08})`;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x += 6) c.lineTo(x, h * (0.8 + 0.05 * l) + Math.sin(x * 0.03 + t * (1.2 + l * 0.4) + l) * 8);
      c.lineTo(w, h);
      c.fill();
    }
  },

  // Bandeira do Brasil tremulando, fitas e confetes verde e amarelo
  independencia(c, t, w, h) {
    const f = bandeira();
    const s = 1.7;
    const ox = (w - 150 * s) / 2;
    const oy = h * 0.1;
    c.fillStyle = "#d1d5db";
    c.fillRect(ox - 6, oy - 6, 4, 190);
    for (let x = 0; x < 150; x += 3) {
      const dy = Math.sin(x * 0.06 - t * 5) * 6 * (x / 150);
      c.drawImage(f, x, 0, 3, 105, ox + x * s, oy + dy, 3 * s + 0.6, 105 * s);
    }
    for (let k = 0; k < 2; k++) {
      c.strokeStyle = ["#ffdf00", "#ffffff"][k];
      c.lineWidth = 5;
      c.beginPath();
      for (let y = 0; y < h * 0.6; y += 6) {
        const x = (k ? w : 0) + (k ? -1 : 1) * (18 + y * 0.25 + Math.sin(y * 0.05 + t * 3 + k) * 14);
        if (y) c.lineTo(x, y);
        else c.moveTo(x, y);
      }
      c.stroke();
    }
    confete(c, t, w, h, ["#009c3b", "#ffdf00", "#ffffff", "#4f8cff"], 70);
  },

  // Balões subindo e estrelinhas coloridas piscando
  criancas(c, t, w, h) {
    for (let i = 0; i < 16; i++) {
      const x = w * (0.06 + 0.88 * H(i, 1)) + Math.sin(t * 1.2 + i) * 10;
      const y = h + 60 - ((t * 0.14 * (0.7 + H(i, 2) * 0.6) + H(i, 3)) % 1.3) * (h + 160);
      c.strokeStyle = "rgba(255,255,255,.7)";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(x, y + 22);
      for (let z = 0; z <= 40; z += 5) c.lineTo(x + Math.sin(z * 0.2 + t * 3 + i) * 4, y + 22 + z);
      c.stroke();
      c.fillStyle = `hsl(${H(i, 4) * 360},85%,62%)`;
      c.beginPath();
      c.ellipse(x, y, 16, 20, 0, 0, TAU);
      c.fill();
      c.beginPath();
      c.moveTo(x, y + 20);
      c.lineTo(x - 4, y + 27);
      c.lineTo(x + 4, y + 27);
      c.fill();
      c.fillStyle = "rgba(255,255,255,.4)";
      c.beginPath();
      c.ellipse(x - 6, y - 7, 3, 6, 0.5, 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 30; i++) {
      c.fillStyle = `hsl(${H(i, 6) * 360},90%,70%)`;
      c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i);
      estrela(c, H(i, 7) * w, H(i, 8) * h, 4 + H(i, 9) * 5, t + i);
    }
    c.globalAlpha = 1;
  },

  // Raios verde e amarelo girando, estrelas piscando e a faixa "Ordem e Progresso"
  republica(c, t, w, h) {
    const px = w / 2;
    const py = h * 0.38;
    for (let i = 0; i < 20; i++) {
      c.fillStyle = i % 2 ? "rgba(255,223,0,.22)" : "rgba(0,156,59,.3)";
      c.beginPath();
      c.moveTo(px, py);
      c.arc(px, py, h, (i / 20) * TAU + t * 0.25, ((i + 1) / 20) * TAU + t * 0.25);
      c.fill();
    }
    for (let i = 0; i < 34; i++) {
      c.fillStyle = "#fff";
      c.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(t * 2 + i));
      estrela(c, H(i, 1) * w, H(i, 2) * h * 0.8, 2 + H(i, 3) * 4, i);
    }
    c.globalAlpha = 1;
    const p = Math.min(1, t / 0.9);
    const e = 1 - Math.pow(1 - p, 3);
    const bw = w * 0.86;
    const bx = (w - bw) / 2 - (1 - e) * w;
    const by = h * 0.68;
    c.fillStyle = "#fff";
    c.beginPath();
    if (typeof c.roundRect === "function") c.roundRect(bx, by, bw, 38, 6);
    else c.rect(bx, by, bw, 38); // navegadores antigos: faixa sem cantos arredondados
    c.fill();
    c.fillStyle = "#002776";
    c.font = "700 17px sans-serif";
    c.textAlign = "left";
    const texto = "ORDEM E PROGRESSO";
    let x = bx + (bw - texto.length * 15.5) / 2;
    for (let k = 0; k < texto.length; k++) {
      c.fillText(texto[k], x, by + 25 + Math.sin(t * 4 + k * 0.5) * 3);
      x += 15.5;
    }
  },
};

/** Desenha um quadro da animação do tema no instante `t` (segundos desde o início). */
export function desenhar(tema: TemaId, c: Ctx, t: number, w: number, h: number): void {
  c.save();
  DESENHOS[tema](c, t, w, h);
  c.restore();
}
