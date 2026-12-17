const music = document.getElementById("background-music");
const musicSource = music.querySelector("source");
const musicPlayer = document.getElementById("music-player");
const musicToggle = document.getElementById("music-toggle");
const musicVolume = document.getElementById("music-volume");
const musicStatus = document.getElementById("music-status");
const letterCanvas = document.getElementById("letter-sparkles");
const letterContext = letterCanvas.getContext("2d");
const heartContainer = document.getElementById("floating-hearts");
const envelope = document.getElementById("envelope");
const openLetterButton = document.getElementById("open-letter-button");
const letterCard = document.getElementById("letter-card");
const salutation = document.getElementById("letter-salutation");
const typedLetter = document.getElementById("typed-letter");
const letterSignoff = document.getElementById("letter-signoff");
const letterHint = document.getElementById("letter-hint");
const backLink = document.getElementById("back-link");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (!letterContext) {
    throw new Error("The browser could not initialize the letter sparkle canvas.");
}

const musicStorageKey = "marikris-romantic-music";
const letterParagraphs = [
    "Some flowers make the world more beautiful just by blooming, and some people make life more beautiful just by being in it.",
    "Just like a flower surrounded by light, you deserve happiness, beautiful moments, and endless reasons to smile.",
    "May your days always be filled with love, your dreams bloom into reality, and your life shine as beautifully as the stars.",
    "This little surprise is made especially for you. ♡"
];
let musicUnavailable = false;
let letterIsOpening = false;
let navigationStarted = false;
let typingTimer;
let animationFrame = 0;
let canvasWidth = 0;
let canvasHeight = 0;
let pixelRatio = 1;
let sparkleTime = 0;
let lastFrame = 0;
let lastPersistedMusicCheckpoint = -1;
const sparkles = [];

function saveMusicState(playing = !music.paused) {
    sessionStorage.setItem(musicStorageKey, JSON.stringify({
        currentTime: Number.isFinite(music.currentTime) ? music.currentTime : 0,
        volume: music.volume,
        playing
    }));
    lastPersistedMusicCheckpoint = Math.floor(music.currentTime / 4);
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
        ? "Tap the music button to continue the song."
        : missingFile
            ? "The romantic song couldn't be loaded. Check assets/Lesson_4_Romantic.mp3."
            : "The music couldn't play. Tap to try again.";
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

function restoreMusicState() {
    const savedState = sessionStorage.getItem(musicStorageKey);
    if (!savedState) return;

    const state = JSON.parse(savedState);
    if (Number.isFinite(state.volume)) {
        music.volume = Math.min(1, Math.max(0, state.volume));
        musicVolume.value = String(music.volume);
    }

    function resume() {
        if (Number.isFinite(state.currentTime) && state.currentTime > 0) {
            music.currentTime = Math.min(state.currentTime, Number.isFinite(music.duration) ? music.duration : state.currentTime);
        }

        if (state.playing) startMusic();
    }

    if (music.readyState >= HTMLMediaElement.HAVE_METADATA) {
        resume();
    } else if (state.playing || state.currentTime > 0) {
        music.addEventListener("loadedmetadata", resume, { once: true });
        music.load();
    }
}

function toggleMusic() {
    if (music.paused) {
        if (musicUnavailable || music.error || music.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
            musicUnavailable = false;
            musicStatus.classList.remove("is-visible");
            music.load();
        }
        startMusic();
    } else {
        music.pause();
    }
}

function createFloatingHearts() {
    const fragment = document.createDocumentFragment();

    for (let index = 0; index < 14; index += 1) {
        const heart = document.createElement("span");
        heart.className = "background-heart";
        heart.setAttribute("aria-hidden", "true");
        heart.textContent = index % 3 === 0 ? "♡" : "♥";
        heart.style.setProperty("--left", `${Math.random() * 100}%`);
        heart.style.setProperty("--size", `${12 + Math.random() * 17}px`);
        heart.style.setProperty("--duration", `${17 + Math.random() * 20}s`);
        heart.style.setProperty("--delay", `${-Math.random() * 25}s`);
        heart.style.setProperty("--drift", `${Math.round(Math.random() * 110 - 55)}px`);
        fragment.append(heart);
    }

    heartContainer.append(fragment);
}

function resizeSparkles() {
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    canvasWidth = window.innerWidth;
    canvasHeight = window.innerHeight;
    letterCanvas.width = Math.round(canvasWidth * pixelRatio);
    letterCanvas.height = Math.round(canvasHeight * pixelRatio);
    letterCanvas.style.width = `${canvasWidth}px`;
    letterCanvas.style.height = `${canvasHeight}px`;
    letterContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    const count = Math.min(110, Math.max(42, Math.round(canvasWidth * canvasHeight / 11000)));
    sparkles.length = 0;
    for (let index = 0; index < count; index += 1) {
        sparkles.push({
            x: Math.random() * canvasWidth,
            y: Math.random() * canvasHeight,
            radius: .45 + Math.random() * 1.3,
            phase: Math.random() * Math.PI * 2,
            speed: .5 + Math.random() * 1.2,
            gold: Math.random() > .68
        });
    }
}

function drawSparkles(timestamp = 0) {
    animationFrame = 0;
    if (document.hidden) return;

    const delta = Math.min((timestamp - (lastFrame || timestamp)) / 1000, .05);
    lastFrame = timestamp;
    sparkleTime += delta;
    letterContext.clearRect(0, 0, canvasWidth, canvasHeight);

    for (const sparkle of sparkles) {
        const alpha = .16 + (Math.sin(sparkleTime * sparkle.speed + sparkle.phase) + 1) * .28;
        letterContext.globalAlpha = alpha;
        letterContext.fillStyle = sparkle.gold ? "#ffe1b0" : "#ffd3e4";
        letterContext.shadowColor = sparkle.gold ? "#f7d99b" : "#ff9fc5";
        letterContext.shadowBlur = sparkle.radius * 5;
        letterContext.beginPath();
        letterContext.arc(sparkle.x, sparkle.y, sparkle.radius, 0, Math.PI * 2);
        letterContext.fill();
    }

    letterContext.globalAlpha = 1;
    letterContext.shadowBlur = 0;
    if (!reduceMotion.matches) animationFrame = window.requestAnimationFrame(drawSparkles);
}

function sleep(milliseconds) {
    return new Promise(resolve => window.setTimeout(resolve, milliseconds));
}

async function typeText(target, text, delay = 19) {
    const caret = document.createElement("span");
    caret.className = "typing-caret";
    caret.setAttribute("aria-hidden", "true");
    target.append(caret);

    for (const character of Array.from(text)) {
        if (reduceMotion.matches) {
            caret.before(document.createTextNode(character));
            continue;
        }

        caret.before(document.createTextNode(character));
        if (/[,.♡]/u.test(character)) {
            await sleep(delay * 5);
        } else {
            await sleep(delay);
        }
    }

    caret.remove();
}

async function revealLetter() {
    if (letterIsOpening) return;
    letterIsOpening = true;
    openLetterButton.disabled = true;
    openLetterButton.setAttribute("aria-expanded", "true");
    openLetterButton.querySelector("span:nth-child(2)").textContent = "Your Letter Is Open";
    letterHint.textContent = "A little note, from my heart to yours";
    envelope.classList.add("is-opening");

    const hearts = document.querySelectorAll(".background-heart");
    hearts.forEach(heart => {
        heart.style.animationDuration = `${8 + Math.random() * 5}s`;
        heart.style.opacity = ".8";
    });

    await sleep(reduceMotion.matches ? 50 : 780);
    letterCard.classList.add("is-revealed");
    letterCard.setAttribute("aria-hidden", "false");
    if (window.matchMedia("(max-width: 760px), (max-height: 740px)").matches) {
        letterCard.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
    }

    await typeText(salutation, "Dear Marikris Fuentes,", 23);

    for (const paragraph of letterParagraphs) {
        const line = document.createElement("p");
        line.className = "letter-paragraph";
        typedLetter.append(line);
        await typeText(line, paragraph, 18);
        await sleep(reduceMotion.matches ? 0 : 280);
    }

    letterSignoff.textContent = "With all my love, ♡";
    letterSignoff.classList.add("is-visible");
}

function beginReturn(event) {
    event.preventDefault();
    if (navigationStarted) return;
    navigationStarted = true;
    saveMusicState(!music.paused);
    document.body.classList.add("is-leaving");
    document.querySelector(".transition-caption").textContent = "Returning to your bouquet…";
    window.setTimeout(() => window.location.assign(backLink.href), 1250);
}

music.addEventListener("play", () => {
    musicPlayer.classList.add("is-playing");
    musicToggle.setAttribute("aria-pressed", "true");
    musicToggle.setAttribute("aria-label", "Pause romantic background music");
    saveMusicState(true);
});
music.addEventListener("pause", () => {
    musicPlayer.classList.remove("is-playing");
    musicToggle.setAttribute("aria-pressed", "false");
    musicToggle.setAttribute("aria-label", "Play romantic background music");
    saveMusicState(false);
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
openLetterButton.addEventListener("click", revealLetter);
backLink.addEventListener("click", beginReturn);
window.addEventListener("pagehide", () => saveMusicState(!music.paused));
window.addEventListener("pagehide", () => {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastFrame = 0;
});
window.addEventListener("pageshow", event => {
    if (!event.persisted || reduceMotion.matches || animationFrame) return;
    lastFrame = 0;
    animationFrame = window.requestAnimationFrame(drawSparkles);
});
window.addEventListener("resize", resizeSparkles, { passive: true });
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        if (animationFrame) window.cancelAnimationFrame(animationFrame);
        animationFrame = 0;
        lastFrame = 0;
        return;
    }

    lastFrame = 0;
    if (!reduceMotion.matches && !animationFrame) animationFrame = window.requestAnimationFrame(drawSparkles);
});

createFloatingHearts();
resizeSparkles();
restoreMusicState();
if (!reduceMotion.matches) animationFrame = window.requestAnimationFrame(drawSparkles);
