/* ========== 1. Hằng số và trạng thái ========== */
const DATA_URL = "data/movies.json";
const STORAGE_KEY = "cineshelf.movies";
const API_URL = "https://api.tvmaze.com";

let movies = [];          // nguồn dữ liệu duy nhất
let apiResults = [];
let toastTimer;
const filters = { keyword: "", category: "all", age: "all", favoriteOnly: false, sort: "newest" };

/* ========== 2. Chọn phần tử DOM ========== */
const $ = (selector) => document.querySelector(selector);
const grid = $("#movie-grid");
const stateBox = $("#state-box");
const searchInput = $("#search-input");
const categoryFilter = $("#category-filter");
const form = $("#movie-form");
const dialog = $("#movie-dialog");
const exploreState = $("#explore-state");
const exploreList = $("#explore-list");

/* ========== 3. Hàm tiện ích ========== */
// Chống chèn HTML: dữ liệu người dùng / API phải qua hàm này trước khi vào innerHTML
function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// 90 -> "1 giờ 30 phút"
function formatTime(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} phút`;
  if (rest === 0) return `${hours} giờ`;
  return `${hours} giờ ${rest} phút`;
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.hidden = true), 2500);
}

// Trạng thái: loading / error / empty
function showState(box, type, message) {
  box.hidden = false;
  box.className = `state ${type}`;
  box.textContent = message;
}

/* ========== 4. Lọc và sắp xếp ========== */
function getVisibleMovies() {
  const keyword = filters.keyword.trim().toLowerCase();
  const result = movies.filter((movie) => {
    const text = `${movie.name} ${movie.cast.join(" ")}`.toLowerCase();
    const matchKeyword = text.includes(keyword);
    const matchCategory = filters.category === "all" || movie.category === filters.category;
    const matchAge = filters.age === "all" || movie.age === filters.age;
    const matchFavorite = !filters.favoriteOnly || movie.favorite;
    return matchKeyword && matchCategory && matchAge && matchFavorite;
  });

  switch (filters.sort) {
    case "name":
      return result.sort((a, b) => a.name.localeCompare(b.name, "vi"));
    case "shortest":
      return result.sort((a, b) => a.duration - b.duration);
    default: // mới thêm: id lớn hơn đứng trước
      return result.sort((a, b) => b.id - a.id);
  }
}

/* ========== 5. Render ========== */
function createPoster(movie) {
  const image = movie.poster
    ? `<img src="${escapeHTML(movie.poster)}" alt="Poster phim ${escapeHTML(movie.name)}">`
    : "";
  return `${image}<span class="poster-fallback">POSTER</span>`;
}

function createCard(movie) {
  return `
    <article class="movie-card" data-id="${movie.id}">
      <div class="poster-wrap">
        <button type="button" class="poster-link" data-action="detail" aria-label="Xem chi tiết ${escapeHTML(movie.name)}">
          ${createPoster(movie)}
        </button>
        <button type="button" class="favorite-button ${movie.favorite ? "active" : ""}" data-action="favorite"
          aria-label="Yêu thích" aria-pressed="${movie.favorite}">♥</button>
      </div>
      <div class="movie-info">
        <div class="movie-meta"><span>${escapeHTML(movie.category)}</span><span>${movie.year}</span></div>
        <h3>${escapeHTML(movie.name)}</h3>
        <p>${escapeHTML(movie.country)} · ${formatTime(movie.duration)}<br>${movie.age} · ${movie.cast.length} diễn viên</p>
        <div class="card-actions">
          <button type="button" class="small-button" data-action="detail">Chi tiết</button>
          <button type="button" class="small-button" data-action="edit">Sửa</button>
          <button type="button" class="small-button" data-action="delete">Xóa</button>
        </div>
      </div>
    </article>`;
}

function renderList() {
  const visible = getVisibleMovies();
  $("#result-count").textContent = `${visible.length} / ${movies.length} MOVIES`;
  grid.innerHTML = visible.map(createCard).join("");
  if (visible.length === 0) {
    showState(stateBox, "empty", "Không có phim nào khớp điều kiện lọc.");
  } else {
    stateBox.hidden = true;
  }
}

function renderStats() {
  const total = movies.length;
  const sum = movies.reduce((acc, movie) => acc + movie.duration, 0);
  $("#stat-total").textContent = total;
  $("#stat-favorite").textContent = movies.filter((movie) => movie.favorite).length;
  $("#stat-short").textContent = movies.filter((movie) => movie.duration <= 120).length;
  $("#stat-average").textContent = total ? `${Math.round(sum / total)}′` : "0′";
}

// Gọi sau mỗi lần dữ liệu thay đổi
function refresh() {
  saveMovies();
  renderStats();
  renderList();
}

/* ========== 6. Fetch và localStorage ========== */
async function loadMovies() {
  showState(stateBox, "loading", "Đang tải thư viện phim…");
  grid.innerHTML = "";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    movies = await res.json();
    refresh();
  } catch (error) {
    console.warn("Lỗi tải dữ liệu:", error);
    showState(stateBox, "error", `Không tải được dữ liệu (${error.message}). `);
    stateBox.insertAdjacentHTML("beforeend", `<button type="button" class="small-button" id="retry-button">Thử lại</button>`);
    $("#retry-button").addEventListener("click", loadMovies);
  }
}

function saveMovies() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(movies));
}

function loadFromStorage() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return false;
    movies = saved;
    return true;
  } catch {
    return false; // dữ liệu hỏng thì tải lại từ JSON
  }
}

/* ========== 7. Thao tác trên phim ========== */
function toggleFavorite(movie) {
  movie.favorite = !movie.favorite;
  refresh();
}

function openDetail(movie) {
  $("#dialog-body").innerHTML = `
    <p class="section-kicker">MOVIE DETAILS</p>
    <h2>${escapeHTML(movie.name)}</h2>
    <p class="modal-meta">${movie.year} · ${escapeHTML(movie.category)} · ${formatTime(movie.duration)} · ${movie.age}</p>
    <p>${escapeHTML(movie.description || "Chưa có mô tả.")}</p>
    <p><b>Đạo diễn:</b> ${escapeHTML(movie.director)}<br><b>Quốc gia:</b> ${escapeHTML(movie.country)}<br><b>Điểm:</b> ${movie.score}/10</p>
    <p><b>Diễn viên:</b></p>
    <ul>${movie.cast.map((actor) => `<li>${escapeHTML(actor)}</li>`).join("")}</ul>`;
  dialog.showModal();
}

function deleteMovie(movie) {
  if (!confirm(`Xóa “${movie.name}” khỏi thư viện?`)) return;
  movies = movies.filter((item) => item.id !== movie.id);
  if (Number(form.elements.namedItem("id").value) === movie.id) form.reset();
  refresh();
  showToast("Đã xóa phim");
}

function startEdit(movie) {
  showErrors({});
  const fields = ["id", "name", "year", "duration", "category", "country", "age", "director", "score", "poster", "description"];
  // dùng namedItem vì form.id / form.name là thuộc tính có sẵn của form
  fields.forEach((key) => (form.elements.namedItem(key).value = movie[key] ?? ""));
  form.elements.namedItem("cast").value = movie.cast.join("\n");
  form.elements.namedItem("favorite").checked = movie.favorite;
  $("#form-title").textContent = "SỬA THÔNG TIN PHIM";
  $("#submit-button").textContent = "Lưu thay đổi";
  $("#score-output").textContent = movie.score;
  $("#add-movie").scrollIntoView();
}

/* ========== 8. Form: đọc, kiểm tra, lưu ========== */
function readForm() {
  const data = new FormData(form);
  const text = (key) => data.get(key).trim();
  return {
    name: text("name"),
    year: Number(data.get("year")),
    duration: Number(data.get("duration")),
    category: data.get("category"),
    country: data.get("country"),
    age: data.get("age"),
    director: text("director"),
    score: Number(data.get("score")),
    cast: data.get("cast").split("\n").map((line) => line.trim()).filter(Boolean),
    poster: text("poster"),
    description: text("description"),
    favorite: data.get("favorite") === "on",
  };
}

function validate(movie) {
  const errors = {};
  if (movie.name.length < 2) errors.name = "Tên phim cần ít nhất 2 ký tự.";
  if (!Number.isInteger(movie.year) || movie.year < 1888 || movie.year > 2100) errors.year = "Năm từ 1888 đến 2100.";
  if (!Number.isInteger(movie.duration) || movie.duration < 1 || movie.duration > 1440) errors.duration = "Thời lượng từ 1 đến 1440 phút.";
  if (movie.category === "") errors.category = "Hãy chọn thể loại.";
  if (movie.country === "") errors.country = "Hãy chọn quốc gia.";
  if (movie.age === "") errors.age = "Hãy chọn độ tuổi.";
  if (movie.director === "") errors.director = "Vui lòng nhập đạo diễn.";
  if (movie.cast.length === 0) errors.cast = "Nhập ít nhất 1 diễn viên.";
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((element) => {
    const key = element.dataset.errorFor;
    element.textContent = errors[key] ?? "";
    form.elements.namedItem(key).classList.toggle("invalid", Boolean(errors[key]));
  });
}

function handleSubmit(event) {
  event.preventDefault();
  const data = readForm();
  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();
    return;
  }

  const editingId = Number(new FormData(form).get("id"));
  const movie = movies.find((item) => item.id === editingId);
  if (movie) {
    Object.assign(movie, data);
    showToast(`Đã cập nhật “${data.name}”`);
  } else {
    movies.push({ id: Date.now(), ...data });
    showToast(`Đã thêm “${data.name}”`);
  }
  form.reset();
  refresh();
  $("#library").scrollIntoView();
}

/* ========== 9. Public API: TVMaze ========== */
// Chuyển dữ liệu API về đúng cấu trúc phim của ứng dụng
function toMovie(show, cast) {
  const genreMap = { Action: "Hành động", "Science-Fiction": "Khoa học viễn tưởng", Drama: "Tâm lý" };
  const countryMap = { "United States": "Mỹ", Japan: "Nhật Bản", "Korea, Republic of": "Hàn Quốc", "Viet Nam": "Việt Nam" };
  const genre = show.genres.find((item) => genreMap[item]);
  const country = show.network?.country?.name ?? show.webChannel?.country?.name;
  const names = [...new Set(cast.map((item) => item.person.name))];
  return {
    name: show.name,
    year: Number(show.premiered?.slice(0, 4)) || new Date().getFullYear(),
    duration: show.runtime || show.averageRuntime || 45,
    category: show.type === "Animation" ? "Hoạt hình" : genreMap[genre] ?? "Khác",
    country: countryMap[country] ?? "Khác",
    age: "T13",
    director: "Chưa cập nhật",
    score: Math.max(1, Math.round(show.rating.average ?? 5)),
    cast: names.length ? names : ["Chưa cập nhật"],
    poster: show.image?.medium ?? "",
    description: (show.summary ?? "").replace(/<[^>]*>/g, ""),
    favorite: false,
  };
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function createResult(movie, index) {
  const image = movie.poster
    ? `<img src="${escapeHTML(movie.poster)}" alt="">`
    : `<span class="no-image">🎬</span>`;
  return `
    <li>
      ${image}
      <div class="info">
        <strong>${escapeHTML(movie.name)}</strong>
        <span>${escapeHTML(movie.country)} · ${movie.cast.length} diễn viên</span>
      </div>
      <button type="button" class="small-button" data-index="${index}">＋ Thêm</button>
    </li>`;
}

async function searchApi(event) {
  event.preventDefault();
  const keyword = $("#explore-input").value.trim();
  if (!keyword) return;
  const button = event.target.querySelector("button");
  button.disabled = true;
  exploreList.innerHTML = "";
  showState(exploreState, "loading", "Đang tìm trên TVMaze…");
  try {
    const found = await fetchJSON(`${API_URL}/search/shows?q=${encodeURIComponent(keyword)}`);
    apiResults = await Promise.all(
      found.slice(0, 8).map(async ({ show }) => toMovie(show, await fetchJSON(`${API_URL}/shows/${show.id}/cast`)))
    );
    if (apiResults.length === 0) {
      showState(exploreState, "empty", `Không tìm thấy kết quả cho “${keyword}”.`);
    } else {
      exploreState.hidden = true;
      exploreList.innerHTML = apiResults.map(createResult).join("");
    }
  } catch (error) {
    console.warn("Lỗi API:", error);
    showState(exploreState, "error", `Không gọi được API (${error.message}). Kiểm tra mạng rồi thử lại.`);
  } finally {
    button.disabled = false;
  }
}

/* ========== 10. Sự kiện ========== */
searchInput.addEventListener("input", () => {
  filters.keyword = searchInput.value;
  renderList();
});

// Event delegation cho nhóm nút thể loại
categoryFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  categoryFilter.querySelectorAll(".chip").forEach((item) => item.classList.toggle("active", item === chip));
  filters.category = chip.dataset.category;
  renderList();
});

$("#age-filter").addEventListener("change", (event) => {
  filters.age = event.target.value;
  renderList();
});
$("#sort-select").addEventListener("change", (event) => {
  filters.sort = event.target.value;
  renderList();
});
$("#favorite-only").addEventListener("change", (event) => {
  filters.favoriteOnly = event.target.checked;
  renderList();
});

// Event delegation cho mọi nút trên card (kể cả card thêm sau)
grid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const id = Number(button.closest(".movie-card").dataset.id);
  const movie = movies.find((item) => item.id === id);
  if (!movie) return;
  const { action } = button.dataset;
  if (action === "detail") openDetail(movie);
  else if (action === "favorite") toggleFavorite(movie);
  else if (action === "edit") startEdit(movie);
  else if (action === "delete") deleteMovie(movie);
});

// Ảnh lỗi thì bỏ thẻ img để hiện khung POSTER (error không nổi bọt nên dùng capture)
grid.addEventListener("error", (event) => event.target.remove(), true);

form.addEventListener("submit", handleSubmit);
form.addEventListener("input", (event) => {
  if (event.target.name === "score") $("#score-output").textContent = event.target.value;
  const error = form.querySelector(`[data-error-for="${event.target.name}"]`);
  if (error) {
    error.textContent = "";
    event.target.classList.remove("invalid");
  }
});
form.addEventListener("reset", () => {
  setTimeout(() => {
    form.elements.namedItem("id").value = "";
    $("#form-title").textContent = "THÊM PHIM MỚI";
    $("#submit-button").textContent = "Thêm phim ↗";
    $("#score-output").textContent = form.elements.namedItem("score").value;
    showErrors({});
  });
});

$("#explore-form").addEventListener("submit", searchApi);
exploreList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  const movie = apiResults[Number(button.dataset.index)];
  movies.push({ id: Date.now(), ...movie });
  button.disabled = true;
  button.textContent = "✓ Đã thêm";
  refresh();
  showToast(`Đã thêm “${movie.name}”`);
});

$("#reset-data").addEventListener("click", () => {
  if (!confirm("Khôi phục dữ liệu gốc? Mọi thay đổi sẽ mất.")) return;
  localStorage.removeItem(STORAGE_KEY);
  form.reset();
  loadMovies();
});

// Phím / để tìm kiếm, Esc để xóa từ khóa
document.addEventListener("keydown", (event) => {
  const typing = event.target.matches("input, textarea, select");
  if (event.key === "/" && !typing && !dialog.open) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape" && event.target === searchInput) {
    searchInput.value = "";
    filters.keyword = "";
    renderList();
  }
});

/* ========== 11. Khởi động ========== */
if (loadFromStorage()) {
  refresh();
} else {
  loadMovies();
}
