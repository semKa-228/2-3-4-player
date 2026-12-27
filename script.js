const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const MODES = [
    { id: 'classic',     name: '1. Классика (Сбор кристаллов)' },
    { id: 'turbo',       name: '2. Турбо (Скорость x2)' },
    { id: 'snail',       name: '3. Улитки (Замедление x0.5)' },
    { id: 'chaos',       name: '4. Хаос (Телепорт при сборе)' },
    { id: 'reverse',     name: '5. Инверсия (Управление наоборот)' },
    { id: 'runaway',     name: '6. Беглец (Кристалл убегает)' },
    { id: 'giant',       name: '7. Гиганты (Огромные персонажи)' },
    { id: 'tiny',        name: '8. Лилипуты (Крошечные персонажи)' },
    { id: 'ice',         name: '9. Гололёд (Скользкая инерция)' },
    { id: 'bombs',       name: '10. Минное поле (Красные бомбы -2 очка)' },
    { id: 'push',        name: '11. Толкачи (Игроки отталкивают друг друга)' },
    { id: 'magnet',      name: '12. Магнит (Кристалл притягивается к игрокам)' },
    { id: 'darkness',    name: '13. Тьма (Видно только вокруг игроков)' },
    { id: 'shrink',      name: '14. Сужение (Кристалл становится меньше)' },
    { id: 'growth',      name: '15. Обжора (Растёшь с каждым очком)' },
    { id: 'wind',        name: '16. Ураган (Ветер сдувает вправо)' },
    { id: 'gravity',     name: '17. Гравитация (Тянет вниз, прыжок вверх)' },
    { id: 'vampire',     name: '18. Вампир (Касание ворует 1 очко)' },
    { id: 'portal',      name: '19. Без границ (Проход сквозь стены)' },
    { id: 'frenzy',      name: '20. Безумие (Кристалл прыгает каждые 2 сек)' }
];

const CHARS = {
    fire:  { name: '🔥 Огонь',   color: '#ff4757' },
    water: { name: '💧 Вода',    color: '#1e90ff' },
    earth: { name: '🌿 Земля',   color: '#2ed573' },
    light: { name: '⚡ Молния',  color: '#ffa502' },
    void:  { name: '🔮 Тень',    color: '#a55eea' },
    ice:   { name: '❄️ Лёд',     color: '#70a1ff' }
};

const PLAYER_CONTROLS = [
    { id: 1, name: 'Игрок 1', hint: 'W A S D',         up: 'KeyW',    down: 'KeyS',      left: 'KeyA',      right: 'KeyD',       start: { x: 70,  y: 70 } },
    { id: 2, name: 'Игрок 2', hint: 'Стрелки',         up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', start: { x: 690, y: 70 } },
    { id: 3, name: 'Игрок 3', hint: 'I J K L',         up: 'KeyI',    down: 'KeyK',      left: 'KeyJ',      right: 'KeyL',       start: { x: 70,  y: 390 } },
    { id: 4, name: 'Игрок 4', hint: 'Numpad 8 4 5 6',  up: 'Numpad8', down: 'Numpad5',   left: 'Numpad4',   right: 'Numpad6',    start: { x: 690, y: 390 } }
];

let players = [];
let crystal = { x: 380, y: 230, r: 12, vx: 2, vy: 2 };
let bombs = [];
let keys = {};
let currentMode = 'classic';
let currentRound = 1;
const maxRounds = 3;
const winScore = 10;
let animationId;
let frenzyTimer = 0;
let stealCooldown = 0;

// Заполнение списка 20 режимов
const modeSelect = document.getElementById('game-mode');
MODES.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = m.name;
    modeSelect.appendChild(opt);
});

// Генерация карточек выбора игроков
function updatePlayerCards() {
    const count = parseInt(document.getElementById('player-count').value);
    const container = document.getElementById('players-container');
    container.innerHTML = '';

    const charKeys = Object.keys(CHARS);

    for (let i = 0; i < count; i++) {
        const ctrl = PLAYER_CONTROLS[i];
        const card = document.createElement('div');
        card.className = 'player-card';

        let optionsHtml = charKeys.map((key, idx) => 
            `<option value="${key}" ${idx === i ? 'selected' : ''}>${CHARS[key].name}</option>`
        ).join('');

        card.innerHTML = `
            <h3>${ctrl.name}</h3>
            <div class="controls-hint">Клавиши: ${ctrl.hint}</div>
            <select id="p-char-${i}">${optionsHtml}</select>
        `;
        container.appendChild(card);
    }
}

updatePlayerCards();

window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup', e => keys[e.code] = false);

function startGame() {
    const count = parseInt(document.getElementById('player-count').value);
    currentMode = document.getElementById('game-mode').value;
    currentRound = 1;
    frenzyTimer = 0;
    stealCooldown = 0;

    players = [];
    for (let i = 0; i < count; i++) {
        const ctrl = PLAYER_CONTROLS[i];
        const charKey = document.getElementById(`p-char-${i}`).value;
        players.push({
            ...ctrl,
            x: ctrl.start.x,
            y: ctrl.start.y,
            vx: 0,
            vy: 0,
            color: CHARS[charKey].color,
            icon: CHARS[charKey].name.split(' ')[0],
            score: 0,
            roundsWon: 0,
            r: getBaseRadius()
        });
    }

    setupModeEntities();
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');

    const modeObj = MODES.find(m => m.id === currentMode);
    document.getElementById('mode-banner').textContent = `Режим: ${modeObj.name}`;

    updateUI();
    if (animationId) cancelAnimationFrame(animationId);
    gameLoop();
}

function getBaseRadius() {
    if (currentMode === 'giant') return 32;
    if (currentMode === 'tiny') return 10;
    return 18;
}

function setupModeEntities() {
    spawnCrystal();
    bombs = [];
    if (currentMode === 'bombs') {
        for (let i = 0; i < 6; i++) {
            bombs.push({
                x: Math.random() * (canvas.width - 100) + 50,
                y: Math.random() * (canvas.height - 100) + 50,
                r: 14
            });
        }
    }
}

function spawnCrystal() {
    crystal.x = Math.random() * (canvas.width - 80) + 40;
    crystal.y = Math.random() * (canvas.height - 80) + 40;
    crystal.r = (currentMode === 'shrink') ? Math.max(5, 16 - players.reduce((s, p) => s + p.score, 0) * 0.4) : 12;
}

function updateUI() {
    document.getElementById('round-info').textContent = `Раунд ${currentRound} из ${maxRounds} | Цель: ${winScore} очков`;
    const board = document.getElementById('scoreboard');
    board.innerHTML = players.map(p =>
        `<span style="color:${p.color}">${p.icon} ${p.name}: ${p.score} (Побед: ${p.roundsWon})</span>`
    ).join('');
}

function update() {
    let speed = 4;
    if (currentMode === 'turbo') speed = 7.5;
    if (currentMode === 'snail') speed = 2;

    if (stealCooldown > 0) stealCooldown--;

    // Логика кристалла в особых режимах
    if (currentMode === 'runaway') {
        crystal.x += crystal.vx;
        crystal.y += crystal.vy;
        if (crystal.x < 20 || crystal.x > canvas.width - 20) crystal.vx *= -1;
        if (crystal.y < 20 || crystal.y > canvas.height - 20) crystal.vy *= -1;
    }

    if (currentMode === 'frenzy') {
        frenzyTimer++;
        if (frenzyTimer > 120) {
            spawnCrystal();
            frenzyTimer = 0;
        }
    }

    players.forEach((p, idx) => {
        let dirX = 0;
        let dirY = 0;

        if (keys[p.up]) dirY -= 1;
        if (keys[p.down]) dirY += 1;
        if (keys[p.left]) dirX -= 1;
        if (keys[p.right]) dirX += 1;

        if (currentMode === 'reverse') {
            dirX *= -1;
            dirY *= -1;
        }

        // Движение с учётом физики режима
        if (currentMode === 'ice') {
            p.vx = p.vx * 0.94 + dirX * 0.45;
            p.vy = p.vy * 0.94 + dirY * 0.45;
            p.x += p.vx;
            p.y += p.vy;
        } else {
            p.x += dirX * speed;
            p.y += dirY * speed;
        }

        if (currentMode === 'wind') p.x += 1.5;
        if (currentMode === 'gravity') p.y += 1.6;

        // Магнит притягивает кристалл
        if (currentMode === 'magnet') {
            const dx = p.x - crystal.x;
            const dy = p.y - crystal.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 160 && dist > 1) {
                crystal.x += (dx / dist) * 1.3;
                crystal.y += (dy / dist) * 1.3;
            }
        }

        // Границы арены
        if (currentMode === 'portal') {
            if (p.x < 0) p.x = canvas.width;
            if (p.x > canvas.width) p.x = 0;
            if (p.y < 0) p.y = canvas.height;
            if (p.y > canvas.height) p.y = 0;
        } else {
            p.x = Math.max(p.r, Math.min(canvas.width - p.r, p.x));
            p.y = Math.max(p.r, Math.min(canvas.height - p.r, p.y));
        }

        // Взаимодействие между игроками (Толкачи и Вампир)
        for (let j = idx + 1; j < players.length; j++) {
            const other = players[j];
            const dx = other.x - p.x;
            const dy = other.y - p.y;
            const dist = Math.hypot(dx, dy);
            const minDist = p.r + other.r;

            if (dist < minDist && dist > 0) {
                if (currentMode === 'push') {
                    const overlap = (minDist - dist) / 2;
                    const nx = dx / dist;
                    const ny = dy / dist;
                    p.x -= nx * overlap * 3;
                    p.y -= ny * overlap * 3;
                    other.x += nx * overlap * 3;
                    other.y += ny * overlap * 3;
                }
                if (currentMode === 'vampire' && stealCooldown === 0) {
                    if (other.score > 0) {
                        other.score--;
                        p.score++;
                        stealCooldown = 45;
                        updateUI();
                    }
                }
            }
        }

        // Столкновение с бомбами
        if (currentMode === 'bombs') {
            bombs.forEach(b => {
                if (Math.hypot(p.x - b.x, p.y - b.y) < p.r + b.r) {
                    p.score = Math.max(0, p.score - 2);
                    p.x = p.start.x;
                    p.y = p.start.y;
                    updateUI();
                }
            });
        }

        // Сбор кристалла
if (Math.hypot(p.x - crystal.x, p.y - crystal.y) < p.r + crystal.r) {
p.score++;
if (currentMode === 'growth') p.r += 2.5;
if (currentMode === 'chaos') {
p.x = Math.random() * (canvas.width - 80) + 40;
p.y = Math.random() * (canvas.height - 80) + 40;
}
spawnCrystal();
updateUI();
checkRoundWin(p);
}
});
}
function checkRoundWin(winner) {
if (winner.score >= winScore) {
winner.roundsWon++;
if (currentRound >= maxRounds) {
const champion = [...players].sort((a, b) => b.roundsWon - a.roundsWon || b.score - a.score)[0];
alert(🏆 Матч завершён! Победитель: ${champion.icon} ${champion.name} (Побед: ${champion.roundsWon}));
resetToMenu();
} else {
alert(🎉 Раунд ${currentRound} выиграл ${winner.icon} ${winner.name}!);
currentRound++;
players.forEach(p => {
p.score = 0;
p.r = getBaseRadius();
p.x = p.start.x;
p.y = p.start.y;
});
setupModeEntities();
updateUI();
}
}
}
function draw() {
ctx.clearRect(0, 0, canvas.width, canvas.height);
// Отрисовка бомб
if (currentMode === 'bombs') {
bombs.forEach(b => {
ctx.beginPath();
ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
ctx.fillStyle = '#ff3838';
ctx.fill();
ctx.fillStyle = '#fff';
ctx.font = '14px Arial';
ctx.textAlign = 'center';
ctx.fillText('💣', b.x, b.y + 5);
});
}
// Отрисовка кристалла
ctx.beginPath();
ctx.arc(crystal.x, crystal.y, crystal.r, 0, Math.PI * 2);
ctx.fillStyle = '#00ffcc';
ctx.shadowBlur = 15;
ctx.shadowColor = '#00ffcc';
ctx.fill();
ctx.shadowBlur = 0;
// Отрисовка игроков
players.forEach(p => {
ctx.beginPath();
ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
ctx.fillStyle = p.color;
ctx.fill();
ctx.strokeStyle = '#ffffff';
ctx.lineWidth = 2;
ctx.stroke();
ctx.fillStyle = '#ffffff';
ctx.font = 'bold 12px Arial';
ctx.textAlign = 'center';
ctx.fillText(И${p.id}, p.x, p.y + 4);
});
// Режим Тьмы (затемнение арены вокруг игроков)
if (currentMode === 'darkness') {
ctx.save();
ctx.fillStyle = 'rgba(0, 0, 0, 0.94)';
ctx.beginPath();
ctx.rect(0, 0, canvas.width, canvas.height);
players.forEach(p => {
ctx.moveTo(p.x + 85, p.y);
ctx.arc(p.x, p.y, 85, 0, Math.PI * 2, true);
});
ctx.fill();
ctx.restore();
}
}
function gameLoop() {
update();
draw();
animationId = requestAnimationFrame(gameLoop);
}
function resetToMenu() {
cancelAnimationFrame(animationId);
document.getElementById('game-screen').classList.add('hidden');
document.getElementById('setup-screen').classList.remove('hidden');
}
