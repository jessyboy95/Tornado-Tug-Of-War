const modeButtons = document.querySelectorAll('[data-mode]');
const selectionNote = document.querySelector('#selection-note');

modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    localStorage.setItem('tugOfWarMode', button.dataset.mode);
    if (selectionNote) selectionNote.textContent = `${button.dataset.mode} mode selected. Choose your tornado next…`;
    modeButtons.forEach((item) => item.classList.toggle('selected', item === button));
    window.setTimeout(() => { window.location.href = 'characters.html'; }, 250);
  });
});

document.querySelectorAll('[data-character], #choose-character').forEach((button) => {
  const name = button.dataset.character || 'Dust Devil';
  const status = document.querySelector('#character-status');
  let ready = false;
  if (status && !status.textContent.trim()) status.textContent = 'Choose your tornado, then start a match.';
  button.addEventListener('click', () => {
    if (ready) { window.location.href = 'gameplay.html'; return; }
    localStorage.setItem('tugOfWarCharacter', name);
    ready = true;
    button.textContent = 'Play Match';
    button.classList.add('ready-to-play');
    if (status) status.textContent = `${name} selected. Press Play Match to enter the arena.`;
  });
});

if (document.querySelector('#arena')) startArena();

function startArena() {
  const canvas = document.querySelector('#arena-art');
  const ctx = canvas.getContext('2d');
  const playerName = localStorage.getItem('tugOfWarCharacter') || 'Dust Devil';
  const playerIsWater = playerName.toLowerCase() === 'waterspout';
  const landNames = ['Dust Devil', 'Gustnado', 'Landspout', 'Multi-Vortex Tornado', 'Satellite Tornado', 'Wedge Tornado'];
  const rivalName = playerIsWater ? choose(landNames) : 'Waterspout';
  const terrain = choose(playerIsWater ? ['Open Ocean', 'Stormy Coast', 'Tropical Lagoon'] : ['Prairie', 'Pine Forest', 'Red-rock Badlands', 'Farmland']);
  const player = { x: .25, y: .68, spin: 0, pulling: 0, vx: 0, vy: 0 };
  const rival = { x: .75, y: .68, spin: 0, pulling: 0, vx: 0, vy: 0 };
  const keys = new Set();
  const props = [];
  const people = [];
  let debris = [];
  let tug = 0;
  let lastAiPull = performance.now() + 1200;
  let lastTime = performance.now();
  let finished = false;
  const message = document.querySelector('#match-message');
  const meter = document.querySelector('#match-meter');
  const pullButton = document.querySelector('#pull-button');

  document.querySelector('#player-label').textContent = playerName;
  document.querySelector('#opponent-label').textContent = rivalName;
  document.querySelector('#terrain-label').textContent = `${terrain} arena`;
  document.querySelector('#mode-label').textContent = localStorage.getItem('tugOfWarMode') || 'Practice';
  document.querySelector('#meter-player').textContent = playerName;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seedGround();
  }

  function seedGround() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    props.length = 0; people.length = 0;
    for (let i = 0; i < 38; i++) props.push({
      x: Math.random() * w, y: h * (.70 + Math.random() * .28),
      kind: choose(['leaf', 'leaf', 'branch', 'rock', 'flower']),
      phase: Math.random() * Math.PI * 2, vx: 0, vy: 0, airborne: false
    });
    for (let i = 0; i < 6; i++) people.push({ x: w * (.08 + Math.random() * .84), phase: Math.random() * 8 });
  }

  function draw(now) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) { requestAnimationFrame(draw); return; }
    const dt = Math.min((now - lastTime) / 16.67, 2); lastTime = now;
    const ground = h * .84;
    movePlayer(dt, w, h);
    moveRival(now, dt, w, h);
    updateTug(dt);
    drawLandscape(w, h, now);
    drawScenery(w, ground, dt);
    drawPeople(w, ground, dt);
    drawRope(w, ground);
    updateDebris(w, h, dt);

    const funnelHeight = Math.min(h * .48, 190);
    drawTornado(player, funnelHeight, now, playerName, playerIsWater, '#b7f4ef');
    drawTornado(rival, funnelHeight * .96, now, rivalName, !playerIsWater, '#ffe0b0');
    requestAnimationFrame(draw);
  }

  function movePlayer(dt, w, h) {
    const speed = .0032 * dt;
    if (keys.has('a')) player.x -= speed;
    if (keys.has('d')) player.x += speed;
    if (keys.has('w')) player.y -= speed * .7;
    if (keys.has('s')) player.y += speed * .7;
    player.x = clamp(player.x, .08, .47);
    player.y = clamp(player.y, .35, .76);
    if (keys.size) {
      player.spin += .09 * dt;
      player.pulling = Math.max(player.pulling, .16);
      liftNearby(player, w, h, dt);
    }
  }

  function moveRival(now, dt) {
    // The rival patrols on its own and actively steers around the arena.
    rival.x = .75 + Math.sin(now / 1700) * .085;
    rival.y = .65 + Math.sin(now / 1250 + 1.4) * .07;
    rival.spin += .045 * dt;
    rival.pulling = Math.max(0, rival.pulling - .012 * dt);
    if (!finished && now >= lastAiPull) {
      lastAiPull = now + 1900 + Math.random() * 1700;
      rival.pulling = 1;
      tug = clamp(tug - (5 + Math.random() * 7), -100, 100);
      burst(rival.x * canvas.clientWidth, rival.y * canvas.clientHeight + 48, '#ffe0b0');
      updateMeter();
      if (tug <= -100) endMatch(false);
      else setMessage(`${rivalName} is pulling and throwing debris. Move with WASD and pull back!`);
    }
  }

  function updateTug(dt) {
    if (finished) return;
    player.pulling = Math.max(0, player.pulling - .009 * dt);
    if (player.pulling > .25) {
      tug = clamp(tug + .05 * dt, -100, 100);
      updateMeter();
    }
    if (tug >= 100) endMatch(true);
  }

  function drawLandscape(w, h, now) {
    const water = playerIsWater;
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, water ? '#103c62' : '#173653');
    sky.addColorStop(.58, water ? '#77b9c9' : '#d4b989');
    sky.addColorStop(1, water ? '#145d7a' : '#68764e');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    // Clouds and the high funnel origins are drawn shapes, not emoji or image assets.
    for (let i = 0; i < 6; i++) {
      const x = (i * w / 4.7 - (now / 120 % (w + 120)) + w + 120) % (w + 120) - 60;
      const y = h * (.13 + (i % 3) * .035);
      ctx.fillStyle = 'rgba(230,242,241,.43)';
      ctx.beginPath(); ctx.ellipse(x, y, w * .085, h * .035, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x - 18, y + 3, w * .05, h * .04, 0, 0, Math.PI * 2); ctx.fill();
    }
    const horizon = h * .64;
    if (water) drawOcean(w, h, horizon, now);
    else drawLand(w, h, horizon);
  }

  function drawOcean(w, h, horizon, now) {
    const sea = ctx.createLinearGradient(0, horizon, 0, h);
    sea.addColorStop(0, '#2487a5'); sea.addColorStop(1, '#083a5b');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, w, h - horizon);
    for (let r = 0; r < 11; r++) {
      const y = horizon + 6 + r * (h - horizon) / 10;
      ctx.strokeStyle = `rgba(177,235,237,${.35 - r * .019})`; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x < w + 5; x += 8) {
        const py = y + Math.sin(x / 23 + r * 1.8 + now / 450) * 2.8;
        if (x === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py);
      }
      ctx.stroke();
    }
  }

  function drawLand(w, h, horizon) {
    const forest = terrain.includes('Forest'), badlands = terrain.includes('Badlands'), farm = terrain.includes('Farmland');
    const colors = forest ? ['#477159', '#183e39'] : badlands ? ['#bd8052', '#714a45'] : farm ? ['#989853', '#435d43'] : ['#a9a16c', '#596b49'];
    const ground = ctx.createLinearGradient(0, horizon, 0, h);
    ground.addColorStop(0, colors[0]); ground.addColorStop(1, colors[1]);
    ctx.fillStyle = ground; ctx.fillRect(0, horizon, w, h - horizon);
    if (forest) {
      for (let i = 0; i < 13; i++) {
        const x = i * w / 12, th = h * (.11 + (i % 4) * .022);
        ctx.fillStyle = i % 2 ? '#183c38' : '#285344';
        ctx.beginPath(); ctx.moveTo(x, horizon - th); ctx.lineTo(x - th * .24, horizon); ctx.lineTo(x + th * .24, horizon); ctx.fill();
        ctx.fillRect(x - 2, horizon - 5, 4, 8);
      }
    } else if (badlands) {
      for (let i = 0; i < 7; i++) {
        const x = i * w / 6; ctx.fillStyle = i % 2 ? '#98634b' : '#c18a61';
        ctx.beginPath(); ctx.moveTo(x - 32, horizon + 3); ctx.lineTo(x + 13, horizon - h * (.07 + (i % 3) * .025)); ctx.lineTo(x + 66, horizon + 4); ctx.fill();
      }
    } else {
      for (let r = 0; r < 7; r++) {
        ctx.strokeStyle = farm ? 'rgba(227,204,120,.35)' : 'rgba(229,219,157,.25)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(0, horizon + 10 + r * 13); ctx.quadraticCurveTo(w / 2, horizon + r * 17, w, horizon + 10 + r * 13); ctx.stroke();
      }
      if (farm) for (let x = 8; x < w; x += 28) {
        ctx.strokeStyle = 'rgba(238,220,147,.34)'; ctx.beginPath(); ctx.moveTo(x, horizon + 4); ctx.lineTo(x - 13, h); ctx.stroke();
      }
    }
  }

  function drawScenery(w, ground, dt) {
    props.forEach((item) => {
      const dx = player.x * w - item.x, dy = player.y * canvas.clientHeight + 40 - item.y;
      const ex = rival.x * w - item.x, ey = rival.y * canvas.clientHeight + 40 - item.y;
      const playerClose = Math.hypot(dx, dy) < 120 && player.pulling > .12;
      const rivalClose = Math.hypot(ex, ey) < 115 && rival.pulling > .12;
      if (playerClose || rivalClose) {
        const source = playerClose && (!rivalClose || Math.hypot(dx, dy) < Math.hypot(ex, ey)) ? player : rival;
        const sx = source.x * w - item.x, sy = source.y * canvas.clientHeight + 40 - item.y;
        item.vx += Math.sign(sx || 1) * .055 * dt;
        item.vy += Math.sign(sy || -1) * .04 * dt - .06 * dt;
        item.airborne = true;
      }
      item.x += item.vx * dt; item.y += item.vy * dt;
      item.vx *= .992; item.vy = item.vy * .992 + (item.airborne ? .012 : 0) * dt;
      if (item.airborne && (item.y < ground - 100 || Math.abs(item.vx) + Math.abs(item.vy) < .16)) {
        debris.push({ ...item, spin: item.phase, ttl: 170 });
        item.x = Math.random() * w; item.y = ground - Math.random() * 22; item.vx = 0; item.vy = 0; item.airborne = false;
      }
      item.phase += .035 * dt;
      drawProp(item.x, item.y, item.kind, item.phase, 1);
    });
  }

  function drawPeople(w, ground, dt) {
    people.forEach((person) => {
      const nearest = Math.abs(person.x - player.x * w) < Math.abs(person.x - rival.x * w) ? player : rival;
      if (Math.abs(person.x - nearest.x * w) < 130) person.x += Math.sign(person.x - nearest.x * w || 1) * 1.15 * dt;
      person.x = clamp(person.x, 8, w - 8); person.phase += .12 * dt;
      const y = Math.min(ground + 17, person.y || ground + 8);
      // Tiny stylized people run away from nearby funnels; they are scenery, not targets.
      ctx.strokeStyle = '#263448'; ctx.lineWidth = 3; ctx.lineCap = 'round';
      ctx.fillStyle = '#f1d6b7'; ctx.beginPath(); ctx.arc(person.x, y - 10, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(person.x, y - 7); ctx.lineTo(person.x, y + 1); ctx.moveTo(person.x, y - 4); ctx.lineTo(person.x - 5, y - 1); ctx.moveTo(person.x, y - 4); ctx.lineTo(person.x + 5, y - 6); ctx.moveTo(person.x, y + 1); ctx.lineTo(person.x - 5, y + 5 + Math.sin(person.phase) * 2); ctx.moveTo(person.x, y + 1); ctx.lineTo(person.x + 5, y + 5 - Math.sin(person.phase) * 2); ctx.stroke();
    });
  }

  function drawProp(x, y, kind, rotation, scale) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rotation); ctx.scale(scale, scale);
    if (kind === 'leaf') {
      ctx.fillStyle = '#becb6c'; ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -6, 7, 0); ctx.quadraticCurveTo(0, 6, -6, 0); ctx.fill();
      ctx.strokeStyle = '#73854a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-5, 0); ctx.lineTo(5, 0); ctx.stroke();
    } else if (kind === 'branch') {
      ctx.strokeStyle = '#70503a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(1, 0); ctx.lineTo(5, -5); ctx.stroke();
    } else if (kind === 'flower') {
      ctx.fillStyle = '#f0d47a'; ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4eee0'; for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; ctx.beginPath(); ctx.arc(Math.cos(a) * 4, Math.sin(a) * 4, 2, 0, Math.PI * 2); ctx.fill(); }
    } else {
      ctx.fillStyle = '#777974'; ctx.beginPath(); ctx.moveTo(-6, 2); ctx.lineTo(-3, -3); ctx.lineTo(3, -5); ctx.lineTo(7, 1); ctx.lineTo(3, 4); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawRope(w, ground) {
    const x = w * (.5 + tug / 250);
    ctx.strokeStyle = 'rgba(255,244,218,.88)'; ctx.lineWidth = 3; ctx.setLineDash([8, 7]);
    ctx.beginPath(); ctx.moveTo(x, ground - 6); ctx.lineTo(x, ground + 9); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#f2d394'; ctx.beginPath(); ctx.arc(x, ground + 8, 5, 0, Math.PI * 2); ctx.fill();
  }

  function drawTornado(actor, height, now, name, water, color) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const base = actor.y * h + 45;
    const top = Math.max(15, base - height);
    const size = height;
    const spin = actor.spin + now / 430;
    const lean = Math.sin(spin * .7) * size * .025;
    const topWidth = size * (name.includes('Wedge') ? .57 : name === 'Multi-Vortex Tornado' ? .43 : .33);
    const bottomWidth = size * (name.includes('Wedge') ? .82 : .19);
    ctx.save();
    // Funnel begins in the cloud above and widens down to the rotating ground/water spray.
    const fill = ctx.createLinearGradient(actor.x * w, top, actor.x * w, base);
    fill.addColorStop(0, water ? 'rgba(206,249,255,.12)' : 'rgba(238,240,229,.11)');
    fill.addColorStop(.3, water ? 'rgba(137,231,245,.56)' : 'rgba(222,213,190,.58)');
    fill.addColorStop(1, water ? 'rgba(110,208,225,.9)' : 'rgba(178,166,141,.92)');
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(actor.x * w - topWidth / 2, top);
    ctx.bezierCurveTo(actor.x * w - topWidth * .4, top + size * .32, actor.x * w + lean - bottomWidth * .3, base - size * .22, actor.x * w + lean - bottomWidth / 2, base);
    ctx.lineTo(actor.x * w + lean + bottomWidth / 2, base);
    ctx.bezierCurveTo(actor.x * w + lean + bottomWidth * .3, base - size * .22, actor.x * w + topWidth * .4, top + size * .32, actor.x * w + topWidth / 2, top);
    ctx.closePath(); ctx.fill();
    // Spiral bands travel from cloud to ground, making the upward origin unmistakable.
    for (let i = 0; i < 13; i++) {
      const t = (i / 13 + spin * .12 % 1 + 1) % 1;
      const y = top + t * (base - top);
      const bandWidth = topWidth * (1 - t) + bottomWidth * t;
      const center = actor.x * w + lean * t + Math.sin(spin + i) * bandWidth * .11;
      ctx.strokeStyle = i % 2 ? 'rgba(255,255,255,.53)' : color;
      ctx.lineWidth = Math.max(1.5, size * .012);
      ctx.beginPath(); ctx.ellipse(center, y, bandWidth * .47, size * .025, 0, .1, Math.PI * 1.9); ctx.stroke();
    }
    // Cloud cap sits at the top; multiple revolving arms differentiate multi-vortex types.
    ctx.fillStyle = 'rgba(226,241,241,.78)';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath(); ctx.ellipse(actor.x * w + i * topWidth * .16, top + 2, topWidth * .24, size * .052, 0, 0, Math.PI * 2); ctx.fill();
    }
    if (name.includes('Multi-Vortex') || name.includes('Satellite')) {
      for (let i = 0; i < 2; i++) {
        const a = spin * (i ? -1 : 1) + i * Math.PI;
        const sx = actor.x * w + Math.cos(a) * bottomWidth * .72;
        ctx.strokeStyle = water ? 'rgba(146,239,250,.8)' : 'rgba(247,237,210,.8)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(sx, base - size * .23, bottomWidth * .16, size * .12, a, 0, Math.PI * 2); ctx.stroke();
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = spin * 2 + i * 2.4, radius = bottomWidth * (.35 + i % 4 * .12);
      ctx.fillStyle = water ? 'rgba(204,250,255,.8)' : 'rgba(238,222,178,.82)';
      ctx.beginPath(); ctx.arc(actor.x * w + lean + Math.cos(a) * radius, base - Math.abs(Math.sin(a)) * size * .035, Math.max(1.5, size * .01), 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.font = '600 11px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(name, actor.x * w, base + 23);
    ctx.restore();
  }

  function liftNearby(actor, w, h, dt) {
    const cx = actor.x * w, cy = actor.y * h + 45;
    props.forEach((item) => {
      const dx = cx - item.x, dy = cy - item.y, distance = Math.hypot(dx, dy);
      if (distance < 135) {
        item.vx += (dx / Math.max(distance, 1) * .13 + Math.cos(actor.spin * 3 + distance) * .08) * dt;
        item.vy += (-.18 + dy / Math.max(distance, 1) * .06) * dt;
        item.airborne = true;
      }
    });
  }

  function burst(x, y, color) {
    for (let i = 0; i < 13; i++) debris.push({
      x, y, kind: choose(['leaf', 'branch', 'rock', 'flower']),
      vx: (Math.random() - .5) * 5, vy: -1 - Math.random() * 4,
      spin: Math.random() * 5, ttl: 130, color
    });
  }

  function updateDebris(w, h, dt) {
    debris = debris.filter((item) => item.ttl > 0 && item.y < h + 24 && item.x > -24 && item.x < w + 24);
    debris.forEach((item) => {
      item.ttl -= dt; item.x += item.vx * dt; item.y += item.vy * dt;
      item.vy += .045 * dt; item.spin += .12 * dt;
      drawProp(item.x, item.y, item.kind, item.spin, 1.15);
    });
  }

  function pull() {
    if (finished) return;
    player.pulling = 1; player.spin += Math.PI * 2.4;
    tug = clamp(tug + 12 + Math.random() * 5, -100, 100);
    burst(player.x * canvas.clientWidth, player.y * canvas.clientHeight + 42, '#c5f8ee');
    updateMeter();
    if (tug >= 100) endMatch(true);
    else setMessage('Your tornado spins forward, lifting leaves, branches, rocks, and flowers!');
  }

  function updateMeter() { meter.value = tug; }
  function setMessage(text) { if (!finished) message.textContent = text; }
  function endMatch(won) {
    finished = true; pullButton.disabled = true;
    message.textContent = won ? `${playerName} wins the tug of war!` : `${rivalName} wins this round!`;
    message.classList.add('match-over');
  }

  pullButton.addEventListener('click', pull);
  document.querySelector('#restart-match').addEventListener('click', () => window.location.reload());
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (!['w', 'a', 's', 'd'].includes(key) || event.repeat) return;
    if (event.target instanceof HTMLElement && /INPUT|TEXTAREA|BUTTON|A/.test(event.target.tagName)) return;
    event.preventDefault(); keys.add(key);
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  window.addEventListener('resize', resize);
  resize(); requestAnimationFrame(draw);
}

function choose(values) { return values[Math.floor(Math.random() * values.length)]; }
function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
