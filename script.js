const canvas = document.getElementById("fireworks");
const context = canvas.getContext("2d", { alpha: true });
const bouquet = document.getElementById("bouquet");
const wishButton = document.getElementById("wish-button");
const wishMessage = document.getElementById("wish-message");
const petalContainer = document.getElementById("floating-petals");
const music = document.getElementById("background-music");
const musicSource = music.querySelector("source");
const musicPlayer = document.getElementById("music-player");
const musicToggle = document.getElementById("music-toggle");
const musicVolume = document.getElementById("music-volume");
const musicStatus = document.getElementById("music-status");
const pageTransition = document.getElementById("page-transition");

if (!context) {
    throw new Error("The browser could not initialize the fireworks canvas.");
}

const colors = ["#ff75b1", "#f7b3cd", "#f0aaa3", "#f7d99b", "#fff1d2", "#d9a1d2"];
const particles = [];
const maximumParticles = 2600;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let width = 0;
let height = 0;
let pixelRatio = 1;
let lastFrame = 0;
let elapsed = 0;
let nextFirework = 280;
let animationFrame = 0;
let messageTimeout;
let bloomTimeout;
let musicUnavailable = false;
let transitionStarted = false;
let lastPersistedMusicCheckpoint = -1;
const musicStorageKey = "marikris-romantic-music";

music.volume = 0.3;
music.loop = true;

function resizeCanvas() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
}

function createFloatingPetals() {
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < 19; index += 1) {
        const petal = document.createElement("span");
        petal.className = "drifting-petal";
        petal.style.setProperty("--left", `${Math.random() * 100}%`);
        petal.style.setProperty("--width", `${7 + Math.random() * 10}px`);
        petal.style.setProperty("--duration", `${18 + Math.random() * 22}s`);
        petal.style.setProperty("--delay", `${-Math.random() * 38}s`);
        petal.style.setProperty("--sway", `${Math.round(Math.random() * 150 - 75)}px`);
        petal.style.setProperty("--opacity", `${0.23 + Math.random() * 0.34}`);
        fragment.append(petal);
    }

    petalContainer.append(fragment);
}

function addParticle(x, y, velocityX, velocityY, color, options = {}) {
    if (particles.length >= maximumParticles) return;

    const life = options.life ?? (950 + Math.random() * 1100);
    particles.push({
        x,
        y,
        previousX: x,
        previousY: y,
        velocityX,
        velocityY,
        color,
        life,
        maxLife: life,
        size: options.size ?? (1 + Math.random() * 1.8),
        gravity: options.gravity ?? 25,
        drag: options.drag ?? 0.987,
        twinkle: options.twinkle ?? Math.random() * Math.PI * 2
    });
}

function burst(x, y, color, options = {}) {
    const count = options.count ?? (72 + Math.floor(Math.random() * 34));
    const speed = options.speed ?? (95 + Math.random() * 80);
    const heart = options.heart ?? false;

    for (let index = 0; index < count; index += 1) {
        let direction;

        if (heart) {
            const angle = (index / count) * Math.PI * 2;
            const heartX = 16 * Math.sin(angle) ** 3;
            const heartY = -(13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle));
            const length = Math.hypot(heartX, heartY) || 1;
            direction = { x: heartX / length, y: heartY / length };
        } else {
            const angle = Math.random() * Math.PI * 2;
            direction = { x: Math.cos(angle), y: Math.sin(angle) };
        }

        const velocity = speed * (0.57 + Math.random() * 0.68);
        addParticle(
            x,
            y,
            direction.x * velocity + (Math.random() - 0.5) * 15,
            direction.y * velocity + (Math.random() - 0.5) * 15,
            color,
            {
                life: heart ? 1500 + Math.random() * 900 : 1250 + Math.random() * 1100,
                size: Math.random() < 0.14 ? 2.8 : 1.1 + Math.random() * 1.9,
                gravity: heart ? 22 : 27
            }
        );
    }

    const glints = Math.ceil(count * 0.34);
    for (let index = 0; index < glints; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 34 + Math.random() * speed * 0.82;
        addParticle(
            x,
            y,
            Math.cos(angle) * velocity,
            Math.sin(angle) * velocity,
            Math.random() > 0.32 ? "#fff0cf" : color,
            { life: 950 + Math.random() * 1250, size: 1.6 + Math.random() * 2.2, gravity: 20 }
        );
    }

    const cascades = Math.ceil(count * 0.13);
    for (let index = 0; index < cascades; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const velocity = 25 + Math.random() * speed * 0.48;
        addParticle(
            x,
            y,
            Math.cos(angle) * velocity,
            Math.sin(angle) * velocity - 14,
            Math.random() > 0.5 ? "#ffeac1" : color,
            { life: 1900 + Math.random() * 1100, size: 1 + Math.random() * 1.4, gravity: 49, drag: 0.992 }
        );
    }
}

function scheduleFirework() {
    const burstCount = reduceMotion.matches ? 1 : (Math.random() > 0.64 ? 3 : 2);
    const compact = width < 600;

    for (let index = 0; index < burstCount; index += 1) {
        const side = Math.random();
        const x = side < 0.46
            ? width * (0.04 + Math.random() * 0.34)
            : side < 0.92
                ? width * (0.62 + Math.random() * 0.34)
                : width * (0.36 + Math.random() * 0.28);
        const y = height * (0.08 + Math.random() * 0.43);
        const color = colors[Math.floor(Math.random() * colors.length)];
        const count = (compact ? 43 : 65) + Math.floor(Math.random() * (compact ? 25 : 43));
        burst(x, y, color, {
            count,
            speed: (compact ? 63 : 85) + Math.random() * (compact ? 48 : 75),
            heart: Math.random() < 0.13
        });
    }

    const interval = reduceMotion.matches ? 2600 + Math.random() * 1500 : 510 + Math.random() * 520;
    nextFirework = elapsed + interval;
}

function drawParticle(particle, deltaSeconds) {
    particle.previousX = particle.x;
    particle.previousY = particle.y;
    particle.x += particle.velocityX * deltaSeconds;
    particle.y += particle.velocityY * deltaSeconds;
    particle.velocityX *= particle.drag;
    particle.velocityY = particle.velocityY * particle.drag + particle.gravity * deltaSeconds;
    particle.life -= deltaSeconds * 1000;

    const lifeRatio = Math.max(0, particle.life / particle.maxLife);
    const twinkle = 0.76 + Math.sin(elapsed / 90 + particle.twinkle) * 0.24;

    context.globalAlpha = lifeRatio * twinkle;
    context.strokeStyle = particle.color;
    context.lineWidth = Math.max(0.65, particle.size * lifeRatio);
    context.beginPath();
    context.moveTo(particle.previousX, particle.previousY);
    context.lineTo(particle.x, particle.y);
    context.stroke();

    context.fillStyle = particle.color;
    context.beginPath();
    context.arc(particle.x, particle.y, Math.max(0.4, particle.size * lifeRatio), 0, Math.PI * 2);
    context.fill();
}

function animate(timestamp = 0) {
    animationFrame = 0;
    if (document.hidden) return;

    const deltaSeconds = Math.min((timestamp - (lastFrame || timestamp)) / 1000, 0.04);
    lastFrame = timestamp;
    elapsed += deltaSeconds * 1000;

    context.globalCompositeOperation = "source-over";
    context.globalAlpha = 1;
    context.fillStyle = "rgba(18, 8, 24, 0.16)";
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "lighter";

    if (elapsed >= nextFirework) scheduleFirework();

    for (let index = particles.length - 1; index >= 0; index -= 1) {
        const particle = particles[index];
        drawParticle(particle, deltaSeconds);
        if (particle.life <= 0) particles.splice(index, 1);
    }

    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
    animationFrame = window.requestAnimationFrame(animate);
}

function showMusicError(error) {
    const autoplayBlocked = error?.name === "NotAllowedError";
    const missingFile = !autoplayBlocked && (
        !music.error ||
        music.error.code === 4 ||
        error?.name === "NotSupportedError" ||
        music.networkState === HTMLMediaElement.NETWORK_NO_SOURCE
    );
    musicStatus.textContent = autoplayBlocked
        ? "Tap the music button to allow playback."
        : missingFile
            ? "Check that assets/Lesson_4_Romantic.mp3 is available."
            : "Music couldn't play. Check the romantic MP3 and try again.";
    musicStatus.classList.add("is-visible");
    musicPlayer.classList.remove("is-playing");
    musicToggle.setAttribute("aria-pressed", "false");
    musicToggle.setAttribute("aria-label", "Play romantic background music");
    if (missingFile) {
        musicUnavailable = true;
        if (!music.paused) music.pause();
    }
    if (error) console.warn("Background music could not be played:", error.message);
}

function startMusic() {
    if (!music.paused || musicUnavailable) return;
    musicPlayer.classList.add("is-expanded");
    music.play().then(() => {
        if (music.error || music.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
            music.pause();
            showMusicError(new DOMException("No playable audio source was found.", "NotSupportedError"));
            return;
        }
        musicStatus.textContent = "";
        musicStatus.classList.remove("is-visible");
        musicPlayer.classList.add("is-playing");
        musicToggle.setAttribute("aria-pressed", "true");
        musicToggle.setAttribute("aria-label", "Pause romantic background music");
    }).catch(error => {
        if (error.name === "AbortError" && musicUnavailable) return;
        showMusicError(error);
    });
}

function toggleMusic() {
    if (music.paused) {
        if (musicUnavailable || music.error || music.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
            musicUnavailable = false;
            musicStatus.classList.remove("is-visible");
            music.load();
        }
        startMusic();
        return;
    }

    music.pause();
}

function saveMusicState(playing = !music.paused) {
    sessionStorage.setItem(musicStorageKey, JSON.stringify({
        currentTime: Number.isFinite(music.currentTime) ? music.currentTime : 0,
        volume: music.volume,
        playing
    }));
    lastPersistedMusicCheckpoint = Math.floor(music.currentTime / 4);
}

function restoreMusicState() {
    const savedState = sessionStorage.getItem(musicStorageKey);
    if (!savedState) return;

    const state = JSON.parse(savedState);
    if (Number.isFinite(state.volume)) {
        music.volume = Math.min(1, Math.max(0, state.volume));
        musicVolume.value = String(music.volume);
    }

    const resumePlayback = () => {
        if (Number.isFinite(state.currentTime) && state.currentTime > 0) {
            music.currentTime = Math.min(state.currentTime, Number.isFinite(music.duration) ? music.duration : state.currentTime);
        }
        if (state.playing) startMusic();
    };

    if (music.readyState >= HTMLMediaElement.HAVE_METADATA) {
        resumePlayback();
    } else {
        music.addEventListener("loadedmetadata", resumePlayback, { once: true });
        if (state.playing || state.currentTime > 0) music.load();
    }
}

function launchWish() {
    if (transitionStarted) return;
    const centerX = width * 0.5;
    const centerY = height * (height < 560 ? 0.43 : 0.48);
    const spread = Math.min(width * 0.2, 190);
    burst(centerX - spread, centerY - 30, "#ff78b5", { count: 176, speed: 144 });
    burst(centerX + spread, centerY - 65, "#f7d99b", { count: 160, speed: 140, heart: true });
    burst(centerX, centerY - 145, "#fff0d2", { count: 126, speed: 122, heart: true });
    burst(width * 0.16, height * 0.28, "#f1a4c6", { count: 88, speed: 115 });
    burst(width * 0.84, height * 0.24, "#eeb788", { count: 88, speed: 118 });

    for (let index = 0; index < 26; index += 1) {
        const heart = document.createElement("span");
        heart.className = "heart-particle";
        heart.setAttribute("aria-hidden", "true");
        heart.textContent = Math.random() > 0.48 ? "♡" : "♥";
        heart.style.setProperty("--x", `${33 + Math.random() * 34}vw`);
        heart.style.setProperty("--y", `${49 + Math.random() * 22}vh`);
        heart.style.setProperty("--drift", `${Math.round(Math.random() * 150 - 75)}px`);
        heart.style.setProperty("--heart-size", `${14 + Math.random() * 17}px`);
        heart.style.setProperty("--heart-duration", `${1.7 + Math.random() * 1.5}s`);
        heart.style.setProperty("--heart-color", Math.random() > 0.25 ? "#ffc5dc" : "#f7d99b");
        document.body.append(heart);
        heart.addEventListener("animationend", () => heart.remove(), { once: true });
    }

    bouquet.classList.remove("is-wishing");
    void bouquet.offsetWidth;
    bouquet.classList.add("is-wishing");
    window.clearTimeout(bloomTimeout);
    bloomTimeout = window.setTimeout(() => bouquet.classList.remove("is-wishing"), 3200);

    wishMessage.textContent = "Your wish is on its way, Marikris. ♡";
    wishMessage.classList.add("is-visible");
    window.clearTimeout(messageTimeout);
    messageTimeout = window.setTimeout(() => {
        wishMessage.classList.remove("is-visible");
        wishMessage.textContent = "";
    }, 4700);

    startMusic();
    saveMusicState(true);
    transitionStarted = true;
    wishButton.disabled = true;
    document.body.classList.add("is-transitioning");
    window.setTimeout(() => window.location.assign("surprise.html"), 1450);
}

function handleVisibilityChange() {
    if (document.hidden) {
        if (animationFrame) window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        lastFrame = 0;
        return;
    }

    lastFrame = 0;
    if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
}

music.addEventListener("play", () => {
    musicPlayer.classList.add("is-playing");
    musicToggle.setAttribute("aria-pressed", "true");
    musicToggle.setAttribute("aria-label", "Pause romantic background music");
});
music.addEventListener("pause", () => {
    musicPlayer.classList.remove("is-playing");
    musicToggle.setAttribute("aria-pressed", "false");
    musicToggle.setAttribute("aria-label", "Play romantic background music");
});
music.addEventListener("error", () => showMusicError(new DOMException("The audio source could not be loaded.", "NotSupportedError")));
musicSource.addEventListener("error", () => showMusicError(new DOMException("The audio source could not be loaded.", "NotSupportedError")));
musicToggle.addEventListener("click", toggleMusic);
musicVolume.addEventListener("input", () => {
    music.volume = Number(musicVolume.value);
    saveMusicState();
});
music.addEventListener("timeupdate", () => {
    const checkpoint = Math.floor(music.currentTime / 4);
    if (!music.paused && checkpoint !== lastPersistedMusicCheckpoint) saveMusicState(true);
});
music.addEventListener("pause", () => saveMusicState(false));
music.addEventListener("play", () => saveMusicState(true));
wishButton.addEventListener("click", launchWish);
window.addEventListener("resize", resizeCanvas, { passive: true });
document.addEventListener("visibilitychange", handleVisibilityChange);
window.addEventListener("pagehide", () => {
    saveMusicState(transitionStarted || !music.paused);
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = 0;
});
window.addEventListener("pageshow", event => {
    if (!event.persisted) return;
    transitionStarted = false;
    document.body.classList.remove("is-transitioning");
    wishButton.disabled = false;
    bouquet.classList.remove("is-wishing");
    wishMessage.classList.remove("is-visible");
    wishMessage.textContent = "";
    window.clearTimeout(messageTimeout);
    window.clearTimeout(bloomTimeout);
    restoreMusicState();
    if (!animationFrame) animationFrame = window.requestAnimationFrame(animate);
});

resizeCanvas();
createFloatingPetals();
restoreMusicState();
animationFrame = window.requestAnimationFrame(animate);
