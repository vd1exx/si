(function () {
    "use strict";

    /* ==========================================
       DEBUG
       Poné DEBUG = false cuando ya ande todo.
       Con DEBUG = true:
         - loguea los eventos del audio en la consola
         - al cargar la página corre un diagnóstico que revisa
           si existen los audios, portadas, gifs e imágenes
         - podés correrlo a mano en la consola con:
           playerDebug.runDiagnostics()
         - también podés probar cosas a mano, por ejemplo:
           playerDebug.showArtistGif("Laufey")
           playerDebug.setMiniMode(true)
    ========================================== */

    const DEBUG = true;

    const log = (...args) => {
        if (DEBUG) console.log("[player]", ...args);
    };
    const warn = (...args) => console.warn("[player]", ...args);


    /* ==========================================
       CONFIGURACIÓN DE LOS GIFS
       Un gif por artista. La clave tiene que ser IGUAL al campo
       "artist" de la playlist.

       Cómo busca el gif de cada artista (en este orden):
         1. Las rutas de "artistGifs" (podés poner una ruta o una lista)
         2. Cualquier gif/webp en la carpeta src/gifs/ cuyo nombre
            tenga el nombre del artista (ej: "laufey.gif", "Laufey madwoman.gif")
         3. Cualquier gif/webp dentro de la carpeta del artista
            (ej: src/audios/laufey/)
       Los puntos 2 y 3 funcionan con "python -m http.server".
       Si no encuentra nada, con DEBUG = true te avisa en pantalla.
    ========================================== */

    const GIF_DURATION = 4000; // cuánto tiempo se ve el gif (en milisegundos)

    const GIF_FOLDER = "src/gifs";

    const artistGifs = {
        "PH0NK1DD": ["src/gifs/ph0nk1dd.gif"],
        "Perfecto Miserable": ["src/gifs/perfecto-miserable.gif"],
        "Depresión Sonora": ["src/gifs/depresion-sonora.gif"],
        "Harry Styles": ["src/gifs/harry-styles.gif"],
        "Laufey": ["src/gifs/laufey.gif"],
        "Hatsune Miku": ["src/gifs/hatsune-miku.gif"],
        "TV Girl": ["src/gifs/tv-girl.gif"]
    };

    const artistFolders = {
        "PH0NK1DD": "src/audios/ph0nk1dd",
        "Perfecto Miserable": "src/audios/perfecto miserable",
        "Depresión Sonora": "src/audios/depresion sonora",
        "Harry Styles": "src/audios/harry styles",
        "Laufey": "src/audios/laufey",
        "Hatsune Miku": "src/audios/miku",
        "TV Girl": "src/audios/tv girl"
    };

    const GIF_EXTENSIONS = /\.(gif|webp|apng)$/i;


    /* ==========================================
       AVISOS EN PANTALLA (toast)
       Estilos inline para que funcione sin tocar el CSS.
    ========================================== */

    let statusTimer = null;

    function showStatus(message, isError = true) {
        let box = document.getElementById("player-status");

        if (!box) {
            box = document.createElement("div");
            box.id = "player-status";
            box.setAttribute("role", "status");

            Object.assign(box.style, {
                position: "fixed",
                top: "16px",
                left: "50%",
                transform: "translateX(-50%)",
                maxWidth: "90vw",
                padding: "10px 16px",
                borderRadius: "10px",
                font: "14px/1.4 system-ui, sans-serif",
                color: "#fff",
                zIndex: "99999",
                boxShadow: "0 4px 20px rgba(0,0,0,.5)",
                pointerEvents: "none"
            });

            document.body.appendChild(box);
        }

        box.style.background = isError ? "#b3261e" : "#1e7a3c";
        box.textContent = message;
        box.style.display = "block";

        clearTimeout(statusTimer);
        statusTimer = setTimeout(() => {
            box.style.display = "none";
        }, 7000);
    }


    /* ==========================================
       LOG DE ERRORES GLOBALES
       (con capture = true también agarra imágenes/audios que no cargan)
    ========================================== */

    window.addEventListener("error", (event) => {
        const target = event.target;

        if (target && target !== window && (target.src || target.href)) {
            warn("No cargó el recurso:", target.src || target.href);
        } else {
            warn("Error de JavaScript:", event.message, event.filename, event.lineno);
        }
    }, true);


    /* ==========================================
       ELEMENTOS DEL HTML
    ========================================== */

    const intro = document.getElementById("intro");
    const content = document.getElementById("content");
    const slides = document.querySelectorAll(".slide");

    const player = document.querySelector(".music-player");
    const audio = document.getElementById("audio");

    const coverImage = document.getElementById("cover-image");
    const playerArt = document.querySelector(".player-art");
    const playerArtImage = document.getElementById("player-art-image");
    const musicTitle = document.getElementById("music-title");
    const musicArtist = document.getElementById("music-artist");

    const playBtn = document.getElementById("play-btn");
    const playIcon = document.getElementById("play-icon");

    const prevBtn = document.getElementById("prev-btn");
    const nextBtn = document.getElementById("next-btn");

    const shuffleBtn = document.getElementById("shuffle-btn");
    const repeatBtn = document.getElementById("repeat-btn");

    const progressBar = document.getElementById("progress-bar");
    const currentTimeText = document.getElementById("current-time");
    const durationText = document.getElementById("duration");

    const volumeBar = document.getElementById("volume-bar");
    const muteBtn = document.getElementById("mute-btn");
    const volumeIcon = document.getElementById("volume-icon");

    // Nuevos
    const closePlayerBtn = document.getElementById("close-player-btn");
    const expandBtn = document.getElementById("expand-btn");
    const qaSection = document.getElementById("qa-section");
    const qaCloseBtn = document.getElementById("qa-close-btn");
    const artistDisc = document.getElementById("artist-disc");
    const artistDiscImage = document.getElementById("artist-disc-image");

    const playlistBtn = document.getElementById("playlist-btn");
    const playlistPanel = document.getElementById("playlist-panel");
    const playlistList = document.getElementById("playlist-list");
    const playlistCloseBtn = document.getElementById("playlist-close-btn");

    const songGif = document.getElementById("song-gif");
    const songGifImg = document.getElementById("song-gif-img");

    const prefersReducedMotion =
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;


    /* ==========================================
       INTRO ANIMADA
       Además de la clase "hide", se anulan los clicks de la intro
       por JS, así no tapa el reproductor aunque el CSS no lo haga.
       Hay un "seguro" por si el evento load tarda demasiado,
       y se puede saltar con un click.
    ========================================== */

    let introHidden = false;

    function hideIntro() {
        if (introHidden) return;
        introHidden = true;

        if (intro) {
            intro.classList.add("hide");
            intro.style.pointerEvents = "none";

            setTimeout(() => {
                intro.style.display = "none";
            }, 2000);
        }

        if (content) {
            content.style.opacity = "1";
        }

        document.body.style.overflow = "auto";

        log("Intro oculta");
    }

    window.addEventListener("load", () => {
        setTimeout(hideIntro, 5200);
    });

    // Seguro: pase lo que pase, a los 9 segundos la intro se va.
    setTimeout(hideIntro, 9000);

    if (intro) {
        intro.addEventListener("click", hideIntro);
    }


    /* ==========================================
       SLIDESHOW
    ========================================== */

    let currentSlide = 0;

    if (slides.length > 1) {
        setInterval(() => {
            slides[currentSlide].classList.remove("active");

            currentSlide++;

            if (currentSlide >= slides.length) {
                currentSlide = 0;
            }

            slides[currentSlide].classList.add("active");
        }, 8000);
    }


    /* ==========================================
       PLAYLIST
       Las rutas parten desde la carpeta donde está index.html.
    ========================================== */

    const playlist = [
        {
            name: "READY FOR RUMBLES",
            artist: "PH0NK1DD",
            src: "src/audios/AudioTranscriberAI_READY FOR RUMBLES - PH0NK1DD Chase Theme Forsaken OST.mp3",
            cover: null
        },
        {
            name: "Algo que quemar",
            artist: "Perfecto Miserable",
            src: "src/audios/depresion sonora/AudioTranscriberAI_Perfecto Miserable - Algo que quemar.mp3",
            cover: "src/audios/perfecto miserable/6d250f2b2c1968c8e264863a3dd18e49.png"
        },
        {
            name: "Como Todo el Mundo",
            artist: "Depresión Sonora",
            src: "src/audios/depresion sonora/Depresión Sonora Como Todo el Mundo Letra.mp3",
            cover: "src/audios/depresion sonora/a9bc5ef25d3bf1cf6799f3b5d011c4b5.png"
        },
        {
            name: "Late Night Talking",
            artist: "Harry Styles",
            src: "src/audios/harry styles/vidssave.com Harry Styles - Late Night Talking (Official Video) 256KBPS.mp3",
            cover: "src/audios/harry styles/6182735ffa1964674c9e2c523067dd7a.png"
        },
        {
            name: "Madwoman",
            artist: "Laufey",
            src: "src/audios/laufey/AudioTranscriberAI_Laufey - Madwoman (Official Music Video).mp3",
            cover: "src/audios/laufey/a2060062597ef0db88cf9eee917f3352.png"
        },
        {
            name: "LEMON MELON COOKIE",
            artist: "Hatsune Miku",
            src: "src/audios/miku/AudioTranscriberAI_[MV] TAK - ‘LEMON MELON COOKIE’ feat. 初音ミク.mp3",
            cover: "src/audios/miku/4d7e13a5ddb2f75a054be098579f03de.png"
        },
        {
            name: "Song About Me",
            artist: "TV Girl",
            src: "src/audios/tv girl/AudioTranscriberAI_Tv Girl - Song About Me Español.mp3",
            cover: "src/audios/tv girl/02003edb1597de8369e0209cd6721628.png"
        }
    ];


    /* ==========================================
       CHEQUEO DE ELEMENTOS
       Si falta algún id en el HTML, avisa cuál en vez de romper todo
       con un "Cannot read properties of null".
    ========================================== */

    const requiredElements = {
        player, audio, coverImage, musicTitle, musicArtist,
        playBtn, playIcon, prevBtn, nextBtn,
        shuffleBtn, repeatBtn,
        progressBar, currentTimeText, durationText,
        volumeBar, muteBtn, volumeIcon,
        closePlayerBtn, expandBtn,
        playlistBtn, playlistPanel, playlistList, playlistCloseBtn
    };

    const missingElements = Object.entries(requiredElements)
        .filter(([, element]) => !element)
        .map(([name]) => name);

    if (missingElements.length > 0) {
        console.error(
            "[player] Faltan elementos en el HTML (revisá los id):",
            missingElements.join(", ")
        );
        showStatus("Faltan elementos en el HTML: " + missingElements.join(", "));
        return;
    }

    if (!qaSection) {
        warn("No se encontró #qa-section: no se van a mostrar las preguntas y respuestas.");
    }

    if (!songGif || !songGifImg) {
        warn("No se encontró #song-gif / #song-gif-img: no se van a mostrar los gifs.");
    }


    /* ==========================================
       ESTADOS
    ========================================== */

    let currentSong = 0;

    let isShuffle = false;
    let repeatMode = 0; // 0 = desactivado, 1 = repetir playlist, 2 = repetir canción

    let isSeeking = false;
    let previousVolume = 0.7;

    let candidates = [];
    let candidateIndex = 0;
    let autoplayOnLoad = false;

    let gifTimer = null;
    let gifPending = true;
    let morphAnimation = null;


    /* ==========================================
       UTILIDADES
    ========================================== */

    function formatTime(seconds) {
        if (!Number.isFinite(seconds)) {
            return "0:00";
        }

        const minutes = Math.floor(seconds / 60);
        const remainingSeconds = Math.floor(seconds % 60);

        return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
    }

    function setRangeProgress(element, percentage) {
        const value = Math.min(100, Math.max(0, percentage));

        element.style.background =
            `linear-gradient(to right, #1ed760 ${value}%, #535353 ${value}%)`;
    }

    function toUrl(path) {
        // new URL codifica espacios, tildes, comillas curvas, kanji, etc.
        return new URL(path, document.baseURI).href;
    }

    // Una misma tilde puede estar guardada de dos formas en el nombre del archivo
    // (NFC: "ó" en un solo carácter / NFD: "o" + tilde suelta).
    // Se prueban las dos para que no falle por eso.
    function buildCandidates(path) {
        const variants = [
            path,
            path.normalize("NFC"),
            path.normalize("NFD")
        ];

        return [...new Set(variants)].map(toUrl);
    }

    async function safePlay() {
        try {
            await audio.play();
        } catch (error) {
            // AbortError pasa cuando se carga otra canción justo antes de que arranque. Es normal.
            if (error.name === "AbortError") return;

            warn("play() falló:", error.name, error.message);

            if (error.name === "NotAllowedError") {
                showStatus("El navegador bloqueó la reproducción. Tocá el botón de play.");
            }
        }
    }


    /* ==========================================
       GIF DEL ARTISTA
       Se muestra apenas EMPIEZA A SONAR una canción nueva, sea
       porque tocaste siguiente / anterior, porque elegiste una de
       la lista, porque pasó sola a la próxima, o porque es la primera
       vez que le das play. Ver el evento "playing" más abajo.
    ========================================== */

    let gifToken = 0;
    const gifUrlCache = new Map();
    const directoryCache = new Map();
    const reportedMissingGifs = new Set();

    function slugify(text) {
        return text
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "");
    }

    function fileNameOf(url) {
        const name = new URL(url).pathname.split("/").pop();

        try {
            return decodeURIComponent(name);
        } catch (error) {
            return name;
        }
    }

    // Lee el listado de una carpeta (lo da python -m http.server) y devuelve los gifs que haya.
    function listDirectory(dirPath) {
        if (!directoryCache.has(dirPath)) {
            directoryCache.set(dirPath, (async () => {
                try {
                    const dirUrl = toUrl(dirPath.replace(/\/?$/, "/"));
                    const response = await fetch(dirUrl);

                    if (!response.ok) return [];

                    const html = await response.text();

                    return [...html.matchAll(/href=["']([^"']+)["']/gi)]
                        .map((match) => match[1])
                        .filter((href) => GIF_EXTENSIONS.test(href.split(/[?#]/)[0]))
                        .map((href) => new URL(href, dirUrl).href);
                } catch (error) {
                    return [];
                }
            })());
        }

        return directoryCache.get(dirPath);
    }

    // Prueba si una imagen carga (sirve incluso abriendo con file://).
    function imageLoads(url) {
        return new Promise((resolve) => {
            const probe = new Image();

            probe.onload = () => resolve(true);
            probe.onerror = () => resolve(false);
            probe.src = url;
        });
    }

    async function findGifUrl(artist) {
        const slug = slugify(artist);

        // Si el artista tiene una ruta configurada, usarla directamente.
        // Así evitamos que HEAD/listados de carpetas produzcan un falso
        // "no encontrado"; la carga real se valida en <img>.
        const configuredGifs = [].concat(artistGifs[artist] || []);
        if (configuredGifs.length > 0) {
            return toUrl(configuredGifs[0]);
        }

        // Rutas escritas a mano + nombres "obvios" (artista.gif) en src/gifs y en la carpeta del artista.
        const guesses = [`${GIF_FOLDER}/${slug}.gif`, `${GIF_FOLDER}/${slug}.webp`];

        if (artistFolders[artist]) {
            guesses.push(`${artistFolders[artist]}/${slug}.gif`, `${artistFolders[artist]}/${slug}.webp`);
        }

        const candidateUrls = [...new Set([...[].concat(artistGifs[artist] || []), ...guesses])].map(toUrl);

        // Probe directo por <img>: funciona con file:// y evita fallos falsos
        // cuando Live Server o otro hosting no admite HEAD.
        for (const url of candidateUrls) {
            if (await imageLoads(url)) return url;
        }

        // 1) Rutas escritas a mano y nombres obvios
        for (const url of candidateUrls) {
            if (await urlExists(url)) return url;
        }

        // 2) Búsqueda automática en src/gifs/ por nombre (solo con servidor)
        const tokens = slug.split("-").filter((token) => token.length >= 3);

        const inGifFolder = await listDirectory(GIF_FOLDER);

        const byFullName = inGifFolder.find((url) => slugify(fileNameOf(url)).includes(slug));
        if (byFullName) return byFullName;

        const byToken = inGifFolder.find((url) =>
            tokens.some((token) => slugify(fileNameOf(url)).includes(token))
        );
        if (byToken) return byToken;

        // 3) Búsqueda automática en la carpeta del artista
        if (artistFolders[artist]) {
            const inArtistFolder = await listDirectory(artistFolders[artist]);
            if (inArtistFolder.length > 0) return inArtistFolder[0];
        }

        return null;
    }

    function resolveGifUrl(artist) {
        if (!gifUrlCache.has(artist)) {
            gifUrlCache.set(artist, findGifUrl(artist));
        }

        return gifUrlCache.get(artist);
    }

    function reportMissingGif(artist) {
        warn(
            `No encontré ningún gif para "${artist}". Probé estas rutas:`,
            [].concat(artistGifs[artist] || []),
            `y las carpetas "${GIF_FOLDER}" y "${artistFolders[artist] || "-"}"`
        );

        if (!DEBUG || reportedMissingGifs.has(artist)) return;

        reportedMissingGifs.add(artist);

        showStatus(
            `No encontré el gif de ${artist}. Ponelo en ${GIF_FOLDER}/ o en ` +
            `${artistFolders[artist] || "su carpeta"}/ (mirá la consola)` +
            (location.protocol === "file:" ? ". Abriendo con file:// solo prueba nombres exactos: usá el servidor." : "")
        );
    }

    function hideArtistGif() {
        clearTimeout(gifTimer);

        if (songGif) {
            songGif.classList.remove("show");
        }
    }

    async function showArtistGif(artist) {
        if (!songGif || !songGifImg) return;

        // Solo PH0NK1DD usa el GIF de artista; el resto conserva su portada.
        if (artist !== "PH0NK1DD") {
            hideArtistGif();
            if (document.body.classList.contains("player-mini")) {
                updatePlayerArt();
            }
            return;
        }

        const token = ++gifToken;

        hideArtistGif();

        const gifUrl = await resolveGifUrl(artist);

        // Si mientras buscaba cambió otra vez la canción, este gif ya no corresponde.
        if (token !== gifToken) return;

        if (!gifUrl) {
            reportMissingGif(artist);
            return;
        }

        if (document.body.classList.contains("player-mini") && playerArt && playerArtImage) {
            playerArtImage.onload = null;
            playerArtImage.onerror = null;
            playerArtImage.src = `${gifUrl}?t=${Date.now()}`;
            playerArtImage.alt = `GIF de ${artist}`;
            playerArt.hidden = false;

            clearTimeout(gifTimer);
            gifTimer = setTimeout(() => {
                updatePlayerArt();
            }, GIF_DURATION);

            log("Mostrando gif cerrado de", artist, "→", fileNameOf(gifUrl));
            return;
        }

        songGifImg.onload = () => {
            if (token !== gifToken) return;

            songGif.classList.add("show");

            clearTimeout(gifTimer);
            gifTimer = setTimeout(hideArtistGif, GIF_DURATION);
        };

        songGifImg.onerror = () => {
            if (token !== gifToken) return;

            warn("El gif existe pero no se pudo mostrar:", gifUrl);
            hideArtistGif();
        };

        // El ?t=... hace que el gif arranque de cero cada vez.
        songGifImg.src = `${gifUrl}?t=${Date.now()}`;

        log("Mostrando gif de", artist, "→", fileNameOf(gifUrl));
    }


    /* ==========================================
       LISTA DE REPRODUCCIÓN
    ========================================== */

    function renderPlaylist() {
        playlistList.innerHTML = "";

        playlist.forEach((song, index) => {
            const item = document.createElement("li");

            const button = document.createElement("button");
            button.type = "button";
            button.className = "playlist-item";
            button.dataset.index = String(index);

            let thumb;

            if (song.cover) {
                thumb = document.createElement("img");
                thumb.className = "pl-thumb";
                thumb.alt = "";
                thumb.loading = "lazy";
                thumb.src = toUrl(song.cover);

                thumb.addEventListener("error", () => {
                    thumb.style.visibility = "hidden";
                });
            } else {
                thumb = document.createElement("div");
                thumb.className = "pl-thumb";
                thumb.textContent = "♪";
            }

            const text = document.createElement("span");
            text.className = "pl-text";

            const title = document.createElement("span");
            title.className = "pl-title";
            title.textContent = song.name;

            const artist = document.createElement("span");
            artist.className = "pl-artist";
            artist.textContent = song.artist;

            text.append(title, artist);

            const eq = document.createElement("span");
            eq.className = "eq";
            eq.setAttribute("aria-hidden", "true");
            eq.innerHTML = "<i></i><i></i><i></i>";

            button.append(thumb, text, eq);

            button.addEventListener("click", () => {
                if (index === currentSong) {
                    // Si tocás la canción actual, hace play / pausa.
                    setMiniMode(true);
                    toggleMusic();
                } else {
                    loadSong(index, true);
                }
            });

            item.appendChild(button);
            playlistList.appendChild(item);
        });
    }

    function updatePlaylistUI() {
        playlistList.querySelectorAll(".playlist-item").forEach((item) => {
            const isCurrent = Number(item.dataset.index) === currentSong;

            item.classList.toggle("current", isCurrent);

            if (isCurrent) {
                item.setAttribute("aria-current", "true");
            } else {
                item.removeAttribute("aria-current");
            }
        });

        playlistPanel.classList.toggle("is-playing", !audio.paused);
    }

    function positionPlaylistPanel() {
        const playerRect = player.getBoundingClientRect();
        const buttonRect = playlistBtn.getBoundingClientRect();

        const panelWidth = playlistPanel.offsetWidth;

        // El panel aparece arriba del reproductor, alineado con el botón.
        const left = Math.min(
            Math.max(12, buttonRect.left),
            Math.max(12, window.innerWidth - panelWidth - 12)
        );

        playlistPanel.style.left = `${left}px`;
        playlistPanel.style.right = "auto";
        playlistPanel.style.bottom = `${Math.max(8, window.innerHeight - playerRect.top + 10)}px`;
        playlistPanel.style.maxHeight =
            `${Math.max(160, Math.min(window.innerHeight * 0.6, playerRect.top - 24))}px`;
    }

    function isPlaylistOpen() {
        return !playlistPanel.hidden;
    }

    function openPlaylist() {
        playlistPanel.hidden = false;
        playlistBtn.setAttribute("aria-expanded", "true");

        positionPlaylistPanel();
        updatePlaylistUI();

        // Deja a la vista la canción actual.
        const current = playlistList.querySelector(".playlist-item.current");
        if (current) current.scrollIntoView({ block: "nearest" });

        log("Lista de reproducción abierta");
    }

    function closePlaylist() {
        if (playlistPanel.hidden) return;

        playlistPanel.hidden = true;
        playlistBtn.setAttribute("aria-expanded", "false");

        log("Lista de reproducción cerrada");
    }

    playlistBtn.addEventListener("click", () => {
        if (isPlaylistOpen()) {
            closePlaylist();
        } else {
            openPlaylist();
        }
    });

    playlistCloseBtn.addEventListener("click", () => {
        closePlaylist();
        playlistBtn.focus({ preventScroll: true });
    });

    // Click afuera o Escape cierran la lista.
    document.addEventListener("click", (event) => {
        if (!isPlaylistOpen()) return;

        if (playlistPanel.contains(event.target) || playlistBtn.contains(event.target)) {
            return;
        }

        closePlaylist();
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && isPlaylistOpen()) {
            closePlaylist();
            playlistBtn.focus({ preventScroll: true });
        }
    });

    window.addEventListener("resize", () => {
        if (isPlaylistOpen()) positionPlaylistPanel();
    });


    /* ==========================================
       REPRODUCTOR ACHICADO (SALIR / EXPANDIR)
       "Salir" achica el reproductor, lo manda abajo a la izquierda
       y muestra la sección de preguntas y respuestas.
       La música sigue sonando.
    ========================================== */

    // Animación: un rectángulo "fantasma" viaja de la posición vieja a la nueva.
    function animateMorph(first, last) {
        if (morphAnimation) {
            morphAnimation.cancel();
        }

        const ghost = document.createElement("div");
        ghost.className = "player-ghost";

        Object.assign(ghost.style, {
            left: `${first.left}px`,
            top: `${first.top}px`,
            width: `${first.width}px`,
            height: `${first.height}px`
        });

        document.body.appendChild(ghost);

        // El reproductor real se esconde mientras viaja el fantasma.
        player.style.opacity = "0";

        const finish = () => {
            ghost.remove();
            player.style.opacity = "";
            player.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
            morphAnimation = null;
        };

        morphAnimation = ghost.animate(
            [
                {
                    left: `${first.left}px`,
                    top: `${first.top}px`,
                    width: `${first.width}px`,
                    height: `${first.height}px`
                },
                {
                    left: `${last.left}px`,
                    top: `${last.top}px`,
                    width: `${last.width}px`,
                    height: `${last.height}px`
                }
            ],
            {
                duration: 420,
                easing: "cubic-bezier(.2,.8,.2,1)",
                fill: "forwards"
            }
        );

        morphAnimation.onfinish = finish;
        morphAnimation.oncancel = () => {
            ghost.remove();
            player.style.opacity = "";
        };
    }

    async function updatePlayerArt() {
        if (!playerArt || !playerArtImage) return;

        const song = playlist[currentSong];
        if (song.artist === "PH0NK1DD") {
            playerArtImage.src = `${toUrl("src/gifs/ph0nk1dd.gif")}?t=${Date.now()}`;
            playerArtImage.alt = "Imagen de PH0NK1DD";
            playerArt.hidden = false;
            if (artistDiscImage) {
                artistDiscImage.src = `${toUrl("src/gifs/ph0nk1dd.gif")}?t=${Date.now()}`;
                artistDiscImage.alt = "GIF de PH0NK1DD";
            }
        } else if (song.cover) {
            playerArtImage.src = toUrl(song.cover);
            playerArtImage.alt = `Portada grande de ${song.artist}`;
            playerArt.hidden = false;
            if (artistDiscImage) {
                artistDiscImage.src = toUrl(song.cover);
                artistDiscImage.alt = `Portada de ${song.artist}`;
            }
        } else {
            playerArtImage.removeAttribute("src");
            playerArt.hidden = true;
            if (artistDiscImage) artistDiscImage.removeAttribute("src");
        }
    }

    function setMiniMode(mini) {
        const isMini = document.body.classList.contains("player-mini");

        if (isMini === mini && !document.body.classList.contains("qa-maximized")) return;

        closePlaylist();

        const first = player.getBoundingClientRect();

        document.body.classList.toggle("player-mini", mini);
        document.body.classList.remove("qa-maximized");
        if (artistDisc) artistDisc.hidden = true;
        updatePlayerArt();

        if (qaSection) {
            qaSection.setAttribute("aria-hidden", String(!mini));
        }

        const last = player.getBoundingClientRect();

        if (
            !prefersReducedMotion &&
            typeof player.animate === "function" &&
            first.width > 0 && last.width > 0
        ) {
            animateMorph(first, last);
        }

        // El botón que tocaste desaparece, así que el foco pasa al otro.
        (mini ? expandBtn : closePlayerBtn).focus({ preventScroll: true });

        log(mini ? "Reproductor achicado" : "Reproductor agrandado");
    }

    function maximizeQaMode() {
        closePlaylist();
        document.body.classList.remove("player-mini");
        document.body.classList.add("qa-maximized");
        if (qaSection) qaSection.setAttribute("aria-hidden", "false");
        if (artistDisc) {
            artistDisc.hidden = false;
            updatePlayerArt();
        }
    }

    closePlayerBtn.addEventListener("click", maximizeQaMode);
    expandBtn.addEventListener("click", () => setMiniMode(false));
    qaCloseBtn?.addEventListener("click", maximizeQaMode);
    artistDisc?.addEventListener("click", () => setMiniMode(true));


    /* ==========================================
       CARGAR CANCIÓN
    ========================================== */

    function loadSong(index, autoplay = false) {
        currentSong = (index + playlist.length) % playlist.length;

        const song = playlist[currentSong];

        if (autoplay) {
            setMiniMode(true);
        }

        autoplayOnLoad = autoplay;
        candidates = buildCandidates(song.src);
        candidateIndex = 0;

        log("Cargando:", song.name, "→", candidates[0]);

        audio.pause();
        audio.src = candidates[0];
        audio.load();

        musicTitle.textContent = song.name;
        musicArtist.textContent = song.artist;

        updatePlayerArt();

        if (song.cover) {
            coverImage.src = toUrl(song.cover);
            coverImage.style.visibility = "visible";
            coverImage.alt = `Portada de ${song.artist}`;
        } else {
            coverImage.removeAttribute("src");
            coverImage.style.visibility = "hidden";
            coverImage.alt = "Sin portada disponible";
        }

        currentTimeText.textContent = "0:00";
        durationText.textContent = "0:00";

        progressBar.value = 0;
        setRangeProgress(progressBar, 0);

        updatePlaylistUI();

        // El gif del artista se muestra apenas la canción empieza a sonar (evento "playing").
        gifPending = true;

        if (autoplay) {
            safePlay();
        }
    }

    // Si la portada no carga, se oculta en vez de mostrar el ícono de imagen rota.
    coverImage.addEventListener("error", () => {
        if (!coverImage.getAttribute("src")) return;

        warn("No se pudo cargar la portada:", coverImage.src);
        coverImage.style.visibility = "hidden";
        if (playerArt) playerArt.hidden = true;
    });

    playerArtImage?.addEventListener("error", () => {
        if (playerArt) playerArt.hidden = true;
    });


    /* ==========================================
       ERRORES DEL AUDIO
       Si la ruta falla, prueba las variantes de normalización.
       Si fallan todas, avisa qué pasó.
    ========================================== */

    const audioErrorNames = {
        1: "carga abortada",
        2: "error de red",
        3: "error al decodificar el archivo",
        4: "archivo no encontrado o formato no soportado"
    };

    audio.addEventListener("error", () => {
        // Ignora el error "fantasma" que algunos navegadores tiran cuando no hay src.
        if (!audio.getAttribute("src")) return;

        const code = audio.error ? audio.error.code : 0;
        const reason = audioErrorNames[code] || "error desconocido";

        warn(`Error de audio (código ${code}: ${reason})`, audio.src);

        if (candidateIndex < candidates.length - 1) {
            candidateIndex++;

            log("Probando variante de la ruta:", candidates[candidateIndex]);

            audio.src = candidates[candidateIndex];
            audio.load();

            if (autoplayOnLoad) {
                safePlay();
            }

            return;
        }

        showStatus(`No se pudo cargar "${playlist[currentSong].name}": ${reason}. Mirá la consola (F12).`);
        updatePlayButton();
    });


    /* ==========================================
       LOG DE EVENTOS DEL AUDIO (solo con DEBUG)
    ========================================== */

    if (DEBUG) {
        [
            "loadstart", "loadedmetadata", "canplay", "playing",
            "pause", "waiting", "stalled", "ended"
        ].forEach((eventName) => {
            audio.addEventListener(eventName, () => {
                log(`evento: ${eventName}`, `t=${audio.currentTime.toFixed(1)}s`);
            });
        });
    }


    /* ==========================================
       PLAY / PAUSE
    ========================================== */

    function updatePlayButton() {
        if (audio.paused) {
            playIcon.innerHTML = '<path d="M7 4v16l13-8z"/>';

            playBtn.setAttribute("aria-label", "Reproducir");
            playBtn.title = "Reproducir";
        } else {
            playIcon.innerHTML =
                '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>';

            playBtn.setAttribute("aria-label", "Pausar");
            playBtn.title = "Pausar";
        }

        // El ecualizador de la lista solo se mueve si está sonando.
        playlistPanel.classList.toggle("is-playing", !audio.paused);
        artistDisc?.classList.toggle("is-playing", !audio.paused);
    }

    async function toggleMusic() {
        if (audio.paused) {
            autoplayOnLoad = true;
            await safePlay();
        } else {
            autoplayOnLoad = false;
            audio.pause();
        }
    }

    audio.addEventListener("play", updatePlayButton);
    audio.addEventListener("pause", updatePlayButton);

    // Canción nueva que empezó a sonar → gif del artista.
    audio.addEventListener("playing", () => {
        if (!gifPending) return;

        gifPending = false;

        showArtistGif(playlist[currentSong].artist);
    });


    /* ==========================================
       SIGUIENTE CANCIÓN
    ========================================== */

    function nextSong() {
        let nextIndex;

        if (isShuffle && playlist.length > 1) {
            do {
                nextIndex = Math.floor(Math.random() * playlist.length);
            } while (nextIndex === currentSong);
        } else {
            nextIndex = (currentSong + 1) % playlist.length;
        }

        loadSong(nextIndex, true);
    }


    /* ==========================================
       CANCIÓN ANTERIOR
    ========================================== */

    function previousSong() {
        if (audio.currentTime > 3) {
            audio.currentTime = 0;
            return;
        }

        loadSong(currentSong - 1, true);
    }


    /* ==========================================
       ALEATORIO
    ========================================== */

    shuffleBtn.addEventListener("click", () => {
        isShuffle = !isShuffle;

        shuffleBtn.classList.toggle("active", isShuffle);
    });


    /* ==========================================
       REPETICIÓN
    ========================================== */

    repeatBtn.addEventListener("click", () => {
        repeatMode++;

        if (repeatMode > 2) {
            repeatMode = 0;
        }

        repeatBtn.classList.toggle("active", repeatMode !== 0);

        if (repeatMode === 0) {
            repeatBtn.title = "Repetición desactivada";
        } else if (repeatMode === 1) {
            repeatBtn.title = "Repetir playlist";
        } else {
            repeatBtn.title = "Repetir canción";
        }
    });


    /* ==========================================
       FIN DE CANCIÓN
    ========================================== */

    audio.addEventListener("ended", () => {
        if (repeatMode === 2) {
            audio.currentTime = 0;
            safePlay();
            return;
        }

        if (isShuffle) {
            nextSong();
            return;
        }

        if (currentSong < playlist.length - 1) {
            nextSong();
        } else if (repeatMode === 1) {
            loadSong(0, true);
        } else {
            updatePlayButton();
        }
    });


    /* ==========================================
       PROGRESO DE LA CANCIÓN
    ========================================== */

    audio.addEventListener("loadedmetadata", () => {
        durationText.textContent = formatTime(audio.duration);
    });

    audio.addEventListener("timeupdate", () => {
        if (isSeeking) return;

        if (!Number.isFinite(audio.duration) || audio.duration === 0) {
            return;
        }

        const percentage =
            (audio.currentTime / audio.duration) * 100;

        progressBar.value = percentage;

        currentTimeText.textContent = formatTime(audio.currentTime);

        setRangeProgress(progressBar, percentage);
    });


    /* ==========================================
       MOVERSE EN LA CANCIÓN
    ========================================== */

    progressBar.addEventListener("input", () => {
        isSeeking = true;

        const percentage = Number(progressBar.value);

        const newTime = (percentage / 100) * audio.duration;

        currentTimeText.textContent = formatTime(newTime);

        setRangeProgress(progressBar, percentage);
    });

    progressBar.addEventListener("change", () => {
        if (Number.isFinite(audio.duration)) {
            const percentage = Number(progressBar.value);

            audio.currentTime =
                (percentage / 100) * audio.duration;
        }

        isSeeking = false;
    });


    /* ==========================================
       VOLUMEN
    ========================================== */

    function updateVolumeIcon() {
        if (audio.muted || audio.volume === 0) {
            volumeIcon.innerHTML = `
                <path d="M11 5 6 9H2v6h4l5 4V5Z"/>
                <path d="m16 9 5 6m0-6-5 6"/>
            `;
        } else if (audio.volume < 0.5) {
            volumeIcon.innerHTML = `
                <path d="M11 5 6 9H2v6h4l5 4V5Z"/>
                <path d="M15 9a5 5 0 0 1 0 6"/>
            `;
        } else {
            volumeIcon.innerHTML = `
                <path d="M11 5 6 9H2v6h4l5 4V5Z"/>
                <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>
            `;
        }
    }

    // La barra se ve en 0 cuando está silenciado y vuelve a su valor al reactivar.
    function syncVolumeBar() {
        const visibleVolume = audio.muted ? 0 : audio.volume;

        volumeBar.value = visibleVolume;
        setRangeProgress(volumeBar, visibleVolume * 100);
    }

    audio.volume = 0.7;
    syncVolumeBar();

    volumeBar.addEventListener("input", () => {
        audio.volume = Number(volumeBar.value);
        audio.muted = false;

        if (audio.volume > 0) {
            previousVolume = audio.volume;
        }

        updateVolumeIcon();
        syncVolumeBar();
    });


    /* ==========================================
       SILENCIAR
    ========================================== */

    muteBtn.addEventListener("click", () => {
        if (audio.muted || audio.volume === 0) {
            audio.muted = false;

            if (audio.volume === 0) {
                audio.volume = previousVolume || 0.7;
            }
        } else {
            previousVolume = audio.volume;

            audio.muted = true;
        }

        updateVolumeIcon();
        syncVolumeBar();
    });


    /* ==========================================
       EVENTOS DE LOS BOTONES
    ========================================== */

    playBtn.addEventListener("click", toggleMusic);

    nextBtn.addEventListener("click", nextSong);

    prevBtn.addEventListener("click", previousSong);


    /* ==========================================
       DIAGNÓSTICO
       Revisa todo lo que suele romper el reproductor y
       muestra tablas en la consola.
    ========================================== */

    async function urlExists(url) {
        try {
            const response = await fetch(url, { method: "HEAD" });
            return response.ok;
        } catch (error) {
            return false;
        }
    }

    async function runDiagnostics() {
        console.group("[player] Diagnóstico");

        console.log("Protocolo:", location.protocol);

        if (location.protocol === "file:") {
            warn(
                "Estás abriendo la página con file://. " +
                "Levantá un servidor local con: python -m http.server 8000 " +
                "y entrá a http://localhost:8000"
            );

            showStatus(
                "Estás usando file://. Abrilo con: python -m http.server 8000 (http://localhost:8000)"
            );

            console.groupEnd();
            return [];
        }

        console.log("Soporte mp3 del navegador:", audio.canPlayType("audio/mpeg") || "NO");
        console.log("Sección de preguntas:", qaSection ? "OK" : "FALTA #qa-section");
        console.log("Overlay de gif:", songGif && songGifImg ? "OK" : "FALTA #song-gif");

        let problems = 0;

        // Audios y portadas
        const songRows = [];

        for (const song of playlist) {
            const row = {
                cancion: song.name,
                audio: "NO ENCONTRADO",
                variante: "-",
                portada: song.cover ? "NO ENCONTRADA" : "(sin portada)"
            };

            const audioCandidates = buildCandidates(song.src);

            for (let i = 0; i < audioCandidates.length; i++) {
                if (await urlExists(audioCandidates[i])) {
                    row.audio = "OK";
                    row.variante = i === 0 ? "original" : "normalizada";
                    break;
                }
            }

            if (song.cover && await urlExists(toUrl(song.cover))) {
                row.portada = "OK";
            }

            if (row.audio !== "OK" || row.portada === "NO ENCONTRADA") {
                problems++;
            }

            songRows.push(row);
        }

        console.table(songRows);

        // Gifs de los artistas (usa la misma búsqueda que usa el reproductor)
        const gifRows = [];

        for (const artist of new Set(playlist.map((song) => song.artist))) {
            const gifUrl = await resolveGifUrl(artist);

            gifRows.push({
                artista: artist,
                gif: gifUrl ? "OK" : "NO ENCONTRADO",
                archivo: gifUrl ? fileNameOf(gifUrl) : "-"
            });

            if (!gifUrl) problems++;
        }

        console.table(gifRows);

        // Imágenes del slideshow
        const brokenSlides = [...document.querySelectorAll(".slide img")]
            .filter((img) => img.complete && img.naturalWidth === 0)
            .map((img) => img.getAttribute("src"));

        if (brokenSlides.length > 0) {
            warn("Imágenes del slideshow que no cargan:", brokenSlides);
            problems += brokenSlides.length;
        } else {
            console.log("Slideshow: OK");
        }

        if (problems > 0) {
            showStatus(`Diagnóstico: ${problems} archivo(s) con problemas. Mirá la consola (F12).`);
        } else {
            console.log("Todo OK ✅");
        }

        console.groupEnd();
        return { songRows, gifRows };
    }

    if (DEBUG) {
        window.addEventListener("load", () => {
            runDiagnostics();
        });
    }

    // Para usar desde la consola del navegador.
    window.playerDebug = {
        playlist,
        audio,
        loadSong,
        setMiniMode,
        openPlaylist,
        closePlaylist,
        showArtistGif,
        resolveGifUrl,
        runDiagnostics
    };


    /* ==========================================
       INICIALIZACIÓN
    ========================================== */

    function initQaOptions() {
        if (!qaSection) return;

        const completion = document.getElementById("qa-completion");
        const completionClose = completion?.querySelector(".qa-completion-close");
        const qaItems = [...qaSection.querySelectorAll(".qa-item")];

        function showCompletion() {
            if (!completion) return;
            completion.hidden = false;
            completionClose?.focus({ preventScroll: true });
        }

        completionClose?.addEventListener("click", () => {
            completion.hidden = true;
            qaSection.querySelector(".qa-item.qa-active summary")?.focus({ preventScroll: true });
        });

        qaSection.querySelectorAll(".qa-options").forEach((group) => {
            group.querySelectorAll(".qa-option").forEach((option) => {
                option.addEventListener("click", () => {
                    group.querySelectorAll(".qa-option").forEach((item) => {
                        item.classList.remove("qa-option-selected");
                        item.setAttribute("aria-checked", "false");
                    });

                    option.classList.add("qa-option-selected");
                    option.setAttribute("aria-checked", "true");
                    const nextButton = qaSection.querySelector(".qa-next");
                    if (nextButton) nextButton.disabled = false;

                    const item = option.closest(".qa-item");
                    if (!item) return;

                    const isLastQuestion = qaItems[qaItems.length - 1] === item;
                    window.setTimeout(() => {
                        const nextButton = qaSection.querySelector(".qa-next");
                        if (isLastQuestion) {
                            showCompletion();
                        } else if (nextButton && !nextButton.disabled) {
                            nextButton.click();
                        }
                    }, 180);
                });
            });
        });
    }

    function initQaCarousel() {
        if (!qaSection) return;

        const items = [...qaSection.querySelectorAll(".qa-item")];
        const prevButton = qaSection.querySelector(".qa-prev");
        const nextButton = qaSection.querySelector(".qa-next");
        const counter = qaSection.querySelector(".qa-counter");
        if (items.length === 0 || !prevButton || !nextButton || !counter) return;

        let currentIndex = 0;

        function showQuestion(index) {
            currentIndex = Math.max(0, Math.min(items.length - 1, index));

            items.forEach((item, itemIndex) => {
                const active = itemIndex === currentIndex;
                item.classList.toggle("qa-active", active);
                item.open = active;
                item.setAttribute("aria-hidden", String(!active));
            });

            counter.textContent = `${currentIndex + 1} / ${items.length}`;
            prevButton.disabled = currentIndex === 0;
            const answered = !!items[currentIndex].querySelector('.qa-option[aria-checked="true"]');
            nextButton.disabled = currentIndex === items.length - 1 || !answered;

            items[currentIndex].querySelector("summary")?.focus({ preventScroll: true });
        }

        function currentQuestionAnswered() {
            return !!items[currentIndex].querySelector('.qa-option[aria-checked="true"]');
        }

        function goNext() {
            if (!currentQuestionAnswered()) {
                items[currentIndex].querySelector(".qa-options")?.animate(
                    [
                        { transform: "translateX(0)" },
                        { transform: "translateX(-8px)" },
                        { transform: "translateX(8px)" },
                        { transform: "translateX(0)" }
                    ],
                    { duration: 260 }
                );
                return;
            }

            showQuestion(currentIndex + 1);
        }

        prevButton.addEventListener("click", () => showQuestion(currentIndex - 1));
        nextButton.addEventListener("click", goNext);

        qaSection.addEventListener("keydown", (event) => {
            if (event.key === "ArrowLeft") showQuestion(currentIndex - 1);
            if (event.key === "ArrowRight") goNext();
        });

        showQuestion(0);
    }

    function initQaBackground() {
        if (!qaSection) return;

        const backgrounds = [
            "src/img/bg/7.png",
            "src/img/bg/8.png",
            "src/img/bg/9.png",
            "src/img/bg/10.png"
        ];

        const active = qaSection.querySelector(".qa-bg-active");
        const next = qaSection.querySelector(".qa-bg-next");
        if (!active || !next) return;

        backgrounds.forEach((path) => {
            const preload = new Image();
            preload.src = toUrl(path);
        });

        let index = 0;
        let showingActive = true;
        active.style.backgroundImage = `url("${toUrl(backgrounds[index])}")`;

        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

        setInterval(() => {
            index = (index + 1) % backgrounds.length;

            const incoming = showingActive ? next : active;
            const outgoing = showingActive ? active : next;

            incoming.style.backgroundImage = `url("${toUrl(backgrounds[index])}")`;
            incoming.classList.add("qa-bg-active");
            outgoing.classList.remove("qa-bg-active");
            showingActive = !showingActive;
        }, 7000);
    }

    initQaOptions();
    initQaCarousel();
    initQaBackground();
    renderPlaylist();

    // Busca los gifs de antemano para que aparezcan al instante.
    new Set(playlist.map((song) => song.artist)).forEach((artist) => resolveGifUrl(artist));

    loadSong(0);

    updatePlayButton();

    updateVolumeIcon();

})();
