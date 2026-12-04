const modeButtons = document.querySelectorAll('[data-mode]');
const selectionNote = document.querySelector('#selection-note');

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.mode;
    localStorage.setItem('tugOfWarMode', mode);
    if (selectionNote) selectionNote.textContent = `${mode} mode selected. Choose your tornado next…`;
    modeButtons.forEach((item) => item.classList.toggle('selected', item === button));
    window.setTimeout(() => { window.location.href = 'characters.html'; }, 250);
  });
});

document.querySelectorAll('[data-character], #choose-character').forEach((button) => {
  const name = button.dataset.character || 'Dust Devil';
  const status = document.querySelector('#character-status');
  const mode = localStorage.getItem('tugOfWarMode');
  let isReadyToPlay = false;

  if (status && !status.textContent.trim()) {
    status.textContent = mode ? `Current mode: ${mode}. Select your tornado, then play.` : 'Select your tornado, then start a match.';
  }

  button.addEventListener('click', () => {
    if (isReadyToPlay) {
      window.location.href = 'gameplay.html';
      return;
    }

    localStorage.setItem('tugOfWarCharacter', name);
    isReadyToPlay = true;
    button.textContent = 'Play Match';
    button.classList.add('ready-to-play');
    if (status) status.textContent = `${name} is ready${mode ? ` for ${mode} mode` : ''}. Press Play Match to enter the arena.`;
  });
});

const arena = document.querySelector('#arena');
if (arena) {
  const canvas = document.querySelector('#arena-art');
  const ctx = canvas.getContext('2d');
  const playerName = localStorage.getItem('tugOfWarCharacter') || 'Dust Devil';
  const waterMatch = playerName.toLowerCase() === 'waterspout';
  const opponentName = waterMatch ? pick(['Dust Devil', 'Gustnado', 'Landspout', 'Multi-Vortex Tornado', 'Satellite Tornado', 'Wedge Tornado']) : 'Waterspout';
  const waterTerrains = ['Open Ocean', 'Stormy Coast', 'Tropical Lagoon'];
  const landTerrains = ['Prairie', 'Pine Forest', 'Red-rock Badlands', 'Farmland'];
  const terrain = pick(waterMatch ? waterTerrains : landTerrains);
  const terrainLabel = document.querySelector('#terrain-label');
  const playerLabel = document.querySelector('#player-label');
  const opponentLabel = document.querySelector('#opponent-label');
  const message = document.querySelector('#match-message');
  const meter = document.querySelector('#match-meter');
  const pullButton = document.querySelector('#pull-button');
  let score = 0;
  let animationFrame;

  playerLabel.textContent = playerName;
  opponentLabel.textContent = opponentName;
  terrainLabel.textContent = `${terrain} arena`;
  document.querySelector('#mode-label').textContent = localStorage.getItem('tugOfWarMode') || 'Practice';

  function resizeCanvas() {
    const bounds = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(bounds.width * ratio);
    canvas.height = Math.round(bounds.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawArena();
  }

  function drawArena() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, waterMatch ? '#125071' : '#173d62');
    sky.addColorStop(1, waterMatch ? '#8bbbc4' : '#c6a878');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // Sun glow and layered clouds are drawn directly in canvas—no external image assets needed.
    ctx.fillStyle = waterMatch ? 'rgba(255,221,151,.72)' : 'rgba(255,229,168,.8)';
    ctx.beginPath(); ctx.arc(w * .82, h * .22, Math.min(w, h) * .075, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const x = ((i * .23 + .08) * w) % w;
      const y = h * (.19 + (i % 2) * .07);
      ctx.fillStyle = 'rgba(240,249,250,.28)';
      ctx.beginPath(); ctx.ellipse(x, y, w * .09, h * .035, 0, 0, Math.PI * 2); ctx.fill();
    }

    const horizon = h * .66;
    if (waterMatch) drawWater(w, h, horizon);
    else drawLand(w, h, horizon, terrain);

    // Center tug rope and marker
    ctx.strokeStyle = 'rgba(255,244,218,.85)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
    ctx.beginPath(); ctx.moveTo(w / 2, horizon - 7); ctx.lineTo(w / 2, h - 4); ctx.stroke(); ctx.setLineDash([]);
    drawTornado(w * .26, horizon - 3, Math.min(w, h) * .12, '#a9dbeb', performance.now() / 850, playerName);
    drawTornado(w * .74, horizon - 3, Math.min(w, h) * .12, '#e8c48d', -performance.now() / 950, opponentName);
    animationFrame = requestAnimationFrame(drawArena);
  }

  function drawWater(w, h, horizon) {
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#278cac'); sea.addColorStop(1, '#0b496d');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, w, h - horizon);
    for (let row = 0; row < 7; row++) {
      const y = horizon + 9 + row * (h - horizon) / 8;
      ctx.strokeStyle = `rgba(174,235,239,${.35 - row * .025})`; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 8) {
        const wave = Math.sin(x / 23 + row * 1.4 + performance.now() / 800) * 3;
        if (x === 0) ctx.moveTo(x, y + wave); else ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }
  }

  function drawLand(w, h, horizon, landType) {
    const palette = landType.includes('Forest') ? ['#46705c', '#214b43'] : landType.includes('Badlands') ? ['#bd8052', '#714a45'] : landType.includes('Farmland') ? ['#9b9b58', '#4d6247'] : ['#a9a16c', '#60704f'];
    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, palette[0]); ground.addColorStop(1, palette[1]);
    ctx.fillStyle = ground; ctx.fillRect(0, horizon, w, h - horizon);
    if (landType.includes('Forest')) {
      for (let i = 0; i < 12; i++) {
        const x = (i / 11) * w;
        const treeH = h * (.12 + (i % 3) * .025);
        ctx.fillStyle = i % 2 ? '#183c3a' : '#285244';
        ctx.beginPath(); ctx.moveTo(x, horizon - treeH); ctx.lineTo(x - treeH * .22, horizon); ctx.lineTo(x + treeH * .22, horizon); ctx.fill();
      }
    } else if (landType.includes('Badlands')) {
      for (let i = 0; i < 6; i++) {
        const x = i * w / 5;
        ctx.fillStyle = i % 2 ? '#98634b' : '#c18a61';
        ctx.beginPath(); ctx.moveTo(x - 25, horizon + 2); ctx.lineTo(x + 15, horizon - h * (.08 + (i % 3) * .025)); ctx.lineTo(x + 65, horizon + 3); ctx.fill();
      }
    } else {
      for (let row = 0; row < 4; row++) {
        ctx.strokeStyle = landType.includes('Farmland') ? 'rgba(227,204,120,.35)' : 'rgba(229,219,157,.25)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, horizon + 14 + row * 13); ctx.quadraticCurveTo(w / 2, horizon + 3 + row * 16, w, horizon + 14 + row * 13); ctx.stroke();
      }
      if (landType.includes('Farmland')) {
        for (let x = 12; x < w; x += 36) { ctx.strokeStyle = 'rgba(238,220,147,.42)'; ctx.beginPath(); ctx.moveTo(x, horizon + 4); ctx.lineTo(x - 10, h); ctx.stroke(); }
      }
    }
  }

  function drawTornado(x, base, size, color, phase, name) {
    const sway = Math.sin(phase) * size * .12;
    ctx.save(); ctx.translate(x + sway, base);
    const isWater = name === 'Waterspout';
    for (let i = 0; i < 6; i++) {
      const width = size * (.22 + i * .105);
      const y = -size * (1.3 - i * .18);
      ctx.fillStyle = isWater ? `rgba(137,231,245,${.38 + i * .07})` : `rgba(222,213,190,${.38 + i * .07})`;
      ctx.beginPath(); ctx.ellipse(Math.sin(phase * 2 + i) * size * .06, y, width / 2, size * .085, 0, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = `700 ${Math.max(11, size * .15)}px sans-serif`; ctx.textAlign = 'center'; ctx.fillText(name, 0, size * .23);
    ctx.restore();
  }

  pullButton.addEventListener('click', () => {
    if (pullButton.disabled) return;
    score = Math.max(-100, Math.min(100, score + (Math.random() < .72 ? 12 : -8)));
    meter.value = score;
    if (score >= 100 || score <= -100) {
      pullButton.disabled = true;
      message.textContent = score >= 100 ? `${playerName} wins the tug of war!` : `${opponentName} wins this round!`;
      message.classList.add('match-over');
      return;
    }
    message.textContent = score > 0 ? `${playerName} is pulling ahead!` : score < 0 ? `${opponentName} is pulling ahead—keep going!` : 'The rope is holding at center. Pull!';
  });
  document.querySelector('#restart-match').addEventListener('click', () => window.location.reload());
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function pick(items) { return items[Math.floor(Math.random() * items.length)]; }
}

function pick(items) { return items[Math.floor(Math.random() * items.length)]; }
