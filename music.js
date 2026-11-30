const STORAGE_KEY = "tamilMusicShelfSongs";
const eras = {
  "80s": "80s",
  "90s": "90s",
  "2k": "2K",
  "00s": "00s",
};
const genres = ["Love", "Melody", "Gym"];

const songGrid = document.getElementById("song-grid");
const emptyState = document.getElementById("empty-state");
const songCount = document.getElementById("song-count");
const searchInput = document.getElementById("song-search");
const genreFilter = document.getElementById("genre-filter");
const form = document.getElementById("song-form");
const formStatus = document.getElementById("form-status");
const songDialog = document.getElementById("add-song-dialog");
const songNotice = document.getElementById("song-notice");

let songs = loadSongs();
let activeEra = "all";

function loadSongs() {
  try {
    const savedSongs = localStorage.getItem(STORAGE_KEY);
    if (!savedSongs) return [];

    const parsedSongs = JSON.parse(savedSongs);
    if (!Array.isArray(parsedSongs)) {
      throw new Error("Saved music collection is not a list.");
    }

    return parsedSongs.filter(
      (song) =>
        song &&
        typeof song.id === "string" &&
        typeof song.title === "string" &&
        Object.hasOwn(eras, song.era) &&
        genres.includes(song.genre) &&
        isValidVideoId(song.videoId)
    );
  } catch (error) {
    console.error("Could not load the saved music collection.", error);
    showStatus("The saved collection could not be loaded. Please check this browser's storage.", true);
    return [];
  }
}

function isValidVideoId(videoId) {
  return typeof videoId === "string" && /^[A-Za-z0-9_-]{11}$/.test(videoId);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function extractVideoId(value) {
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  const pathParts = url.pathname.split("/").filter(Boolean);
  let videoId = null;

  if (hostname === "youtu.be") {
    videoId = pathParts[0];
  } else if (
    ["youtube.com", "m.youtube.com", "music.youtube.com", "youtube-nocookie.com"].includes(hostname)
  ) {
    if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else if (["embed", "shorts", "live"].includes(pathParts[0])) {
      videoId = pathParts[1];
    }
  }

  return isValidVideoId(videoId) ? videoId : null;
}

function saveSongs() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(songs));
    return true;
  } catch (error) {
    console.error("Could not save the music collection.", error);
    showStatus("Could not save this song. Check that browser storage is available.", true);
    return false;
  }
}

function showStatus(message, isError = false) {
  formStatus.textContent = message;
  formStatus.classList.toggle("error", isError);
}

function renderSongs() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  const selectedGenre = genreFilter.value;

  const visibleSongs = songs.filter((song) => {
    const matchesEra = activeEra === "all" || song.era === activeEra;
    const matchesGenre = selectedGenre === "all" || song.genre === selectedGenre;
    const matchesSearch = `${song.title} ${eras[song.era]} ${song.genre}`
      .toLocaleLowerCase()
      .includes(query);
    return matchesEra && matchesGenre && matchesSearch;
  });

  songGrid.innerHTML = visibleSongs
    .map(
      (song) => `
        <article class="song-card">
          <div class="video-frame">
            <iframe
              src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(song.videoId)}"
              title="${escapeHTML(song.title)} — Tamil song"
              loading="lazy"
              referrerpolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowfullscreen>
            </iframe>
          </div>
          <div class="song-info">
            <div>
              <h3>${escapeHTML(song.title)}</h3>
              <div class="song-tags">
                <span class="song-tag">${escapeHTML(eras[song.era])}</span>
                <span class="song-tag genre">${escapeHTML(song.genre)}</span>
              </div>
            </div>
            <button class="delete-song" type="button" data-delete-song="${escapeHTML(song.id)}" aria-label="Remove ${escapeHTML(song.title)}">Remove</button>
          </div>
        </article>`
    )
    .join("");

  emptyState.hidden = visibleSongs.length > 0;
  songCount.textContent = `${visibleSongs.length} ${visibleSongs.length === 1 ? "song" : "songs"}`;
  document.getElementById("all-count").textContent = songs.length;
  document.getElementById("total-count").textContent = songs.length;
  document.getElementById("mood-count").textContent = new Set(songs.map((song) => song.genre)).size;
  document.getElementById("era-count").textContent = new Set(songs.map((song) => song.era)).size;
}

document.querySelectorAll(".sidebar-link[data-era]").forEach((button) => {
  button.addEventListener("click", () => {
    activeEra = button.dataset.era;
    const activeEraLabel = activeEra === "all" ? "All songs" : eras[activeEra];
    document.getElementById("active-era-name").textContent = activeEraLabel;
    document.getElementById("library-title").textContent = activeEraLabel;
    document.querySelectorAll(".sidebar-link[data-era]").forEach((eraButton) => {
      const isSelected = eraButton === button;
      eraButton.classList.toggle("active", isSelected);
      eraButton.setAttribute("aria-pressed", String(isSelected));
    });
    renderSongs();
  });
});

searchInput.addEventListener("input", renderSongs);
genreFilter.addEventListener("change", renderSongs);

document.querySelectorAll("[data-open-form]").forEach((button) => {
  button.addEventListener("click", () => {
    formStatus.textContent = "";
    formStatus.classList.remove("error");
    songDialog.showModal();
    document.getElementById("song-title").focus();
  });
});

document.querySelectorAll("[data-close-form]").forEach((button) => {
  button.addEventListener("click", () => songDialog.close());
});

songDialog.addEventListener("click", (event) => {
  if (event.target === songDialog) songDialog.close();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const formData = new FormData(form);
  const title = String(formData.get("title")).trim();
  const era = String(formData.get("era"));
  const genre = String(formData.get("genre"));
  const videoId = extractVideoId(String(formData.get("youtubeUrl")).trim());

  if (!title || !Object.hasOwn(eras, era) || !genres.includes(genre)) {
    showStatus("Enter a title and choose one of the listed eras and moods.", true);
    return;
  }

  if (!videoId) {
    showStatus("Enter a valid YouTube video URL, not a playlist or another website.", true);
    return;
  }

  const song = {
    id: crypto.randomUUID(),
    title,
    era,
    genre,
    videoId,
  };
  songs.unshift(song);

  if (!saveSongs()) {
    songs.shift();
    return;
  }

  form.reset();
  const message = `Added "${title}" to your collection.`;
  showStatus(message);
  songNotice.textContent = message;
  renderSongs();
  songDialog.close();
});

songGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-delete-song]");
  if (!button) return;

  songs = songs.filter((song) => song.id !== button.dataset.deleteSong);
  if (saveSongs()) renderSongs();
});

renderSongs();
