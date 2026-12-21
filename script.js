
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;

let level = 1;
let gauge = 0;
let dial = 20;
let laneIndex = 0;
let marble = null;
let gameState = "menu";
let message = "";
let messageTimer = 0;
let elapsed = 0;
let lastTime = 0;
let particles = [];
let flicker = 0;
let audioContext = null;

const levels = {
    1: {
        name: "THE FIRST BRIDGE",
        description: "A single bridge. Learn the instrument.",
        targets: [62],
        tolerance: 4,
        pressureSpeed: 2.0,
        timeLimit: 0
    },
    2: {
        name: "THE SPLIT FREQUENCY",
        description: "Two bridges. One mistake could be fatal.",
        targets: [35, 76],
        tolerance: 3,
        pressureSpeed: 3.7,
        timeLimit: 65
    }
};

function currentLevel() {
    return levels[level];
}

function startAudio() {
    if (!audioContext) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) audioContext = new AudioCtx();
    }
    if (audioContext?.state === "suspended") audioContext.resume();
}

function tone(freq = 100, duration = 0.15, type = "sine") {
    if (!audioContext) return;

    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();

    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.08, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    osc.connect(gain);
    gain.connect(audioContext.destination);

    osc.start();
    osc.stop(audioContext.currentTime + duration);
}

function resetLevel() {
    gauge = 0;
    laneIndex = 0;
    dial = 20;
    marble = null;
    elapsed = 0;
    particles = [];
    message = "";
    gameState = "playing";
    startAudio();
}

function startGame(selectedLevel) {
    level = selectedLevel;
    resetLevel();
}

function restart() {
    if (gameState === "menu") {
        startGame(1);
    } else if (gameState === "won" && level === 1) {
        startGame(2);
    } else {
        resetLevel();
    }
}

function showMessage(text) {
    message = text;
    messageTimer = 2;
}

function adjustDial(amount) {
    if (gameState !== "playing" || marble) return;

    dial = Math.max(0, Math.min(100, dial + amount));
    tone(180 + dial * 2, 0.04);
}

function releaseMarble() {
    if (gameState !== "playing" || marble) return;

    marble = {
        x: 160,
        y: 315 + laneIndex * 100,
        speed: 0,
        checked: false,
        success: false
    };

    const target = currentLevel().targets[laneIndex];
    const difference = Math.abs(dial - target);

    marble.success = difference <= currentLevel().tolerance;

    if (!marble.success) {
        gauge += 18 + difference * 0.5;
        showMessage("DISSONANCE DETECTED!");
        tone(65, 0.5, "sawtooth");
    } else {
        showMessage("FREQUENCY MATCHED...");
        tone(440, 0.2);
    }

    marble.speed = marble.success ? 175 : 65;
}

function nextLane() {
    laneIndex++;
    marble = null;

    if (laneIndex >= currentLevel().targets.length) {
        gameState = "won";
        tone(600, 0.6);
        return;
    }

    dial = 20;
    showMessage("SECOND BRIDGE DETECTED");
}

function update(dt) {
    if (gameState !== "playing") return;

    elapsed += dt;

    if (level === 1) {
        gauge += 1.0 * dt;
    } else {
        gauge += currentLevel().pressureSpeed * dt;
    }

    if (level === 2 && elapsed >= currentLevel().timeLimit) {
        gauge += 20;
        elapsed = 0;
        showMessage("TIME EXPIRED!");
    }

    if (messageTimer > 0) messageTimer -= dt;

    flicker += dt;

    if (marble) {
        marble.x += marble.speed * dt;

        if (marble.success && marble.x >= 800) {
            nextLane();
        } else if (!marble.success && marble.x >= 800) {
            marble.speed = 0;
            gauge += 8 * dt;
        }
    }

    if (gauge >= 100) {
        gauge = 100;
        gameState = "lost";
        tone(45, 1, "sawtooth");
    }

    if (Math.random() < 0.025) {
        particles.push({
            x: Math.random() * W,
            y: 80 + Math.random() * 400,
            life: 1,
            size: Math.random() * 2 + 1
        });
    }

    particles.forEach(p => {
        p.life -= dt * 0.3;
        p.y -= dt * 5;
    });

    particles = particles.filter(p => p.life > 0);
}

function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
}

function text(str, x, y, size = 16, color = "#e4d7bd", align = "left") {
    ctx.fillStyle = color;
    ctx.font = `${size}px Courier New`;
    ctx.textAlign = align;
    ctx.fillText(str, x, y);
    ctx.textAlign = "left";
}

function drawBackground() {
    rect(0, 0, W, H, "#171a17");

    // Workshop wall
    rect(0, 0, W, 230, "#24231e");

    // Wall panels
    for (let i = 0; i < 8; i++) {
        rect(i * 135, 0, 2, 220, "#393329");
    }

    // Hanging instruments
    for (let i = 0; i < 4; i++) {
        const x = 130 + i * 235;

        ctx.strokeStyle = "#796346";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 65);
        ctx.stroke();

        ctx.fillStyle = "#553d28";
        ctx.beginPath();
        ctx.ellipse(x, 105, 30, 45, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#9c8057";
        ctx.beginPath();
        ctx.moveTo(x, 65);
        ctx.lineTo(x, 145);
        ctx.stroke();
    }

    // Workbench
    rect(0, 225, W, 22, "#775438");
    rect(0, 247, W, 330, "#29241e");

    for (let i = 0; i < 15; i++) {
        ctx.strokeStyle = "#3c3025";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, 250 + i * 22);
        ctx.lineTo(W, 250 + i * 22);
        ctx.stroke();
    }

    // Atmospheric light
    const glow = ctx.createRadialGradient(500, 200, 30, 500, 200, 500);
    glow.addColorStop(0, "rgba(170,130,65,0.13)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    particles.forEach(p => {
        ctx.fillStyle = `rgba(180,160,120,${p.life * 0.4})`;
        ctx.fillRect(p.x, p.y, p.size, p.size);
    });

    // Flickering overhead light
    if (Math.sin(flicker * 9) > 0.96) {
        rect(0, 0, W, H, "rgba(255,255,255,0.025)");
    }
}

function drawHUD() {
    rect(20, 15, 960, 65, "#111411");
    ctx.strokeStyle = "#675038";
    ctx.strokeRect(20, 15, 960, 65);

    text(`LEVEL 0${level}`, 40, 43, 17, "#d0a66b");
    text(currentLevel().name, 40, 64, 11, "#a99a7e");

    text("CENTRAL PRESSURE", 610, 37, 12, "#b9aa8d");

    rect(610, 47, 320, 14, "#3a332b");
    rect(610, 47, 320 * (gauge / 100), 14,
        gauge > 70 ? "#d32f26" : "#a77a43");

    ctx.strokeStyle = "#a48b65";
    ctx.strokeRect(610, 47, 320, 14);

    text(`${Math.floor(gauge)}%`, 945, 59, 12,
        gauge > 70 ? "#ff5549" : "#d6b98c", "right");
}

function drawLanes() {
    const targets = currentLevel().targets;

    targets.forEach((target, i) => {
        const y = 315 + i * 100;

        // Bridge platform
        rect(105, y - 15, 750, 30, "#665039");
        rect(105, y - 11, 750, 3, "#ad9164");

        // Bridge gap
        rect(450, y - 18, 100, 36, "#171a17");

        // Calibration bridge
        const offset = (dial - 50) * 0.25;
        rect(445, y - 8 + offset, 110, 16, "#b28a52");
        rect(445, y - 8 + offset, 110, 3, "#e4c38a");

        // Lane rails
        rect(105, y - 24, 750, 4, "#93734d");
        rect(105, y + 20, 750, 4, "#93734d");

        text(`LANE ${i + 1}`, 115, y - 35, 11, "#c3a578");

        if (level === 1 && gameState === "playing") {
            text("CALIBRATE THIS BRIDGE", 650, y - 35, 10, "#a79a82");
        }

        // Marble
        if (marble && laneIndex === i) {
            ctx.beginPath();
            ctx.arc(marble.x, marble.y, 10, 0, Math.PI * 2);
            ctx.fillStyle = "#d9d5c9";
            ctx.fill();
            ctx.strokeStyle = "#827f73";
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(marble.x - 3, marble.y - 3, 3, 0, Math.PI * 2);
            ctx.fillStyle = "#fff";
            ctx.fill();
        }
    });
}

function drawMicrometer() {
    const x = 500;
    const y = 495;

    // Machine base
    rect(345, 450, 310, 105, "#35312a");
    ctx.strokeStyle = "#9d8053";
    ctx.strokeRect(345, 450, 310, 105);

    text("SOUNDBOARD - FRET MICROMETER", x, 470, 12, "#d1b17c", "center");

    // Dial
    ctx.beginPath();
    ctx.arc(x, y + 35, 45, 0, Math.PI * 2);
    ctx.fillStyle = "#191c19";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#b38d5c";
    ctx.stroke();

    // Dial markings
    for (let i = 0; i < 20; i++) {
        const a = i * Math.PI * 2 / 20 - Math.PI / 2;
        const r1 = 35;
        const r2 = 42;

        ctx.strokeStyle = "#c5a77b";
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * r1, y + 35 + Math.sin(a) * r1);
        ctx.lineTo(x + Math.cos(a) * r2, y + 35 + Math.sin(a) * r2);
        ctx.stroke();
    }

    // Needle
    const angle = (dial / 100) * Math.PI * 2 - Math.PI / 2;

    ctx.beginPath();
    ctx.moveTo(x, y + 35);
    ctx.lineTo(
        x + Math.cos(angle) * 30,
        y + 35 + Math.sin(angle) * 30
    );
    ctx.strokeStyle = "#e34c3c";
    ctx.lineWidth = 3;
    ctx.stroke();

    text(`${Math.round(dial)} mm`, x, y + 41, 12, "#fff", "center");

    // Buttons
    rect(375, 520, 70, 25, "#76583b");
    rect(555, 520, 70, 25, "#76583b");

    text("[-] -", 410, 538, 12, "#fff", "center");
    text("[+] +", 590, 538, 12, "#fff", "center");

    text("A / LEFT", 410, 565, 9, "#a89a80", "center");
    text("D / RIGHT", 590, 565, 9, "#a89a80", "center");

    // Release button
    rect(790, 475, 140, 65, "#662a25");
    ctx.strokeStyle = "#d66b4f";
    ctx.strokeRect(790, 475, 140, 65);

    text("RELEASE", 860, 502, 15, "#ffdfc0", "center");
    text("MARBLE", 860, 522, 11, "#d3a88c", "center");
}

function drawInstructions() {
    text(
        `TARGET: ${currentLevel().targets[laneIndex] ?? "--"} mm`,
        50, 510, 13, "#d7bd8e"
    );

    text(
        `LANE: ${Math.min(laneIndex + 1, currentLevel().targets.length)} / ${currentLevel().targets.length}`,
        50, 535, 12, "#b2a28b"
    );

    if (level === 2) {
        const remaining = Math.max(0, currentLevel().timeLimit - elapsed);
        text(`TIME: ${Math.ceil(remaining)}s`, 50, 560, 12, "#e0a27b");
    }

    if (messageTimer > 0) {
        text(message, 500, 115, 17, "#e6b87d", "center");
    }
}

function drawOverlay(title, subtitle, buttons) {
    rect(0, 0, W, H, "rgba(0,0,0,0.84)");

    text(title, W / 2, 245, 35, "#d5a66a", "center");
    text(subtitle, W / 2, 290, 15, "#c0b19a", "center");

    buttons.forEach((b, i) => {
        rect(b.x, b.y, b.w, b.h, "#563d2c");
        ctx.strokeStyle = "#bd9867";
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        text(b.label, b.x + b.w / 2, b.y + 29, 14, "#fff0d2", "center");
    });
}

function draw() {
    drawBackground();
    drawHUD();
    drawLanes();
    drawMicrometer();
    drawInstructions();

    if (gameState === "menu") {
        drawOverlay(
            "LUTHIER MICROMETER",
            "THE WORKSHOP HAS BEEN WAITING FOR YOU.",
            [{ x: 380, y: 345, w: 240, h: 45, label: "START GAME" }]
        );
    }

    if (gameState === "won") {
        if (level === 1) {
            drawOverlay(
                "BRIDGE CALIBRATED",
                "THE FIRST FREQUENCY IS STABLE. THE SECOND IS NOT.",
                [{ x: 380, y: 345, w: 240, h: 45, label: "NEXT LEVEL" }]
            );
        } else {
            drawOverlay(
                "EXPERIMENT COMPLETE",
                "YOU HAVE SILENCED THE WORKSHOP... FOR NOW.",
                [{ x: 380, y: 345, w: 240, h: 45, label: "PLAY AGAIN" }]
            );
        }
    }

    if (gameState === "lost") {
        drawOverlay(
            "PRESSURE CRITICAL",
            "THE STRINGS HAVE BROKEN. YOU WERE TOO LATE.",
            [{ x: 380, y: 345, w: 240, h: 45, label: "RESTART" }]
        );
    }
}

function gameLoop(timestamp) {
    const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.05);
    lastTime = timestamp;

    update(dt);
    draw();

    requestAnimationFrame(gameLoop);
}

document.addEventListener("keydown", e => {
    if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) {
        e.preventDefault();
    }

    if (e.key.toLowerCase() === "r") {
        restart();
    }

    if (gameState !== "playing") {
        if (e.key === "Enter") {
            if (gameState === "menu") startGame(1);
            else if (gameState === "won" && level === 1) startGame(2);
            else restart();
        }
        return;
    }

    if (e.key.toLowerCase() === "a" || e.key === "ArrowLeft") {
        adjustDial(-2);
    }

    if (e.key.toLowerCase() === "d" || e.key === "ArrowRight") {
        adjustDial(2);
    }

    if (e.code === "Space") {
        releaseMarble();
    }
});

canvas.addEventListener("click", e => {
    const bounds = canvas.getBoundingClientRect();
    const scaleX = W / bounds.width;
    const scaleY = H / bounds.height;

    const x = (e.clientX - bounds.left) * scaleX;
    const y = (e.clientY - bounds.top) * scaleY;

    if (gameState !== "playing") {
        if (x >= 350 && x <= 650 && y >= 330 && y <= 410) {
            if (gameState === "menu") startGame(1);
            else if (gameState === "won" && level === 1) startGame(2);
            else if (gameState === "won") startGame(1);
            else restart();
        }
        return;
    }

    // Micrometer buttons
    if (y >= 515 && y <= 550 && x >= 370 && x <= 450) {
        adjustDial(-2);
    }

    if (y >= 515 && y <= 550 && x >= 550 && x <= 630) {
        adjustDial(2);
    }

    // Release button
    if (x >= 780 && x <= 940 && y >= 465 && y <= 550) {
        releaseMarble();
    }
});

requestAnimationFrame(gameLoop);
