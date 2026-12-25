const DATA_URL = "data/books.json";
const STORAGE_KEY = "readnest.books";
const STATUS_LABELS = { want: "Muốn đọc", reading: "Đang đọc", done: "Đã đọc" };
const STATUS_ORDER = ["want", "reading", "done"];
const COVER_COLORS = ["#b5562f", "#3d6bb3", "#4f7d4a", "#c98a1d", "#7a4f9a", "#2f7d78"];

let books = [];
const filters = {
  keyword: "",
  status: "all",
  category: "all",
  sort: "newest",
};

const grid = document.querySelector("#book-grid");
const stateBox = document.querySelector("#state-box");
const resultCount = document.querySelector("#result-count");
const searchInput = document.querySelector("#search-input");
const statusFilter = document.querySelector("#status-filter");
const categoryFilter = document.querySelector("#category-filter");
const sortSelect = document.querySelector("#sort-select");
const form = document.querySelector("#book-form");
const formTitle = document.querySelector("#form-title");
const submitBtn = document.querySelector("#submit-btn");
const ratingInput = document.querySelector("#rating");
const ratingOutput = document.querySelector("#rating-output");
const descInput = document.querySelector("#description");
const descCount = document.querySelector("#desc-count");
const dialog = document.querySelector("#book-dialog");
const dialogBody = document.querySelector("#dialog-body");
const toastBox = document.querySelector("#toast");

function escapeHTML(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function getInitials(title) {
  return title
    .split(" ")
    .filter((word) => word.length > 0)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

function renderStars(rating) {
  if (rating === 0) return "Chưa chấm";
  return "★".repeat(rating) + "☆".repeat(5 - rating);
}

function getProgress(book) {
  if (book.status === "done") return 100;
  if (!book.pages) return 0;
  return Math.min(100, Math.round((book.pagesRead / book.pages) * 100));
}

function createBookCard(book) {
  const progress = getProgress(book);
  return `
    <article class="book-card" data-id="${book.id}">
      <div class="cover" style="background:${book.color}">
        <span class="badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
        <span class="cover-initials">${escapeHTML(getInitials(book.title))}</span>
      </div>
      <div class="book-body">
        <h3>${escapeHTML(book.title)}</h3>
        <p class="author">${escapeHTML(book.author)} · ${book.year || "—"}</p>
        <div class="meta">
          <span>${escapeHTML(book.category)}</span>
          <span class="stars" title="${book.rating}/5">${renderStars(book.rating)}</span>
        </div>
        <div class="progress" title="Tiến độ ${progress}%"><span style="width:${progress}%"></span></div>
        ${book.status === "reading" ? createPageControls(book) : ""}
      </div>
      <div class="card-actions">
        <button type="button" data-action="detail">Chi tiết</button>
        <button type="button" data-action="status">Đổi trạng thái</button>
        <button type="button" data-action="edit">Sửa</button>
        <button type="button" data-action="delete">Xóa</button>
      </div>
    </article>`;
}

function getVisibleBooks() {
  const keyword = filters.keyword.trim().toLowerCase();

  const result = books.filter((book) => {
    const matchKeyword =
      book.title.toLowerCase().includes(keyword) ||
      book.author.toLowerCase().includes(keyword);
    const matchStatus = filters.status === "all" || book.status === filters.status;
    const matchCategory = filters.category === "all" || book.category === filters.category;
    return matchKeyword && matchStatus && matchCategory;
  });

  switch (filters.sort) {
    case "title":
      result.sort((a, b) => a.title.localeCompare(b.title, "vi"));
      break;
    case "rating":
      result.sort((a, b) => b.rating - a.rating);
      break;
    case "year":
      result.sort((a, b) => (b.year || 0) - (a.year || 0));
      break;
    default:
      result.sort((a, b) => b.id - a.id);
  }
  return result;
}

function renderBooks() {
  const visible = getVisibleBooks();
  resultCount.textContent = `${visible.length}/${books.length} cuốn`;

  if (visible.length === 0) {
    grid.innerHTML = "";
    showState("empty", "Không có cuốn sách nào khớp điều kiện lọc. Thử từ khóa khác nhé!");
    return;
  }
  hideState();
  grid.innerHTML = visible.map(createBookCard).join("");
}

function renderStats() {
  const total = books.length;
  const reading = books.filter((b) => b.status === "reading").length;
  const done = books.filter((b) => b.status === "done").length;
  const rated = books.filter((b) => b.rating > 0);
  const avg = rated.length
    ? rated.reduce((sum, b) => sum + b.rating, 0) / rated.length
    : 0;

  document.querySelector("#stat-total").textContent = total;
  document.querySelector("#stat-reading").textContent = reading;
  document.querySelector("#stat-done").textContent = done;
  document.querySelector("#stat-rating").textContent = avg.toFixed(1);
}

function renderCategoryOptions() {

  const categories = [...new Set(books.map((b) => b.category))].sort();
  categoryFilter.innerHTML =
    `<option value="all">Mọi thể loại</option>` +
    categories.map((c) => `<option value="${escapeHTML(c)}">${escapeHTML(c)}</option>`).join("");
  categoryFilter.value = categories.includes(filters.category) ? filters.category : "all";
}

function refresh() {
  saveBooks();
  renderCategoryOptions();
  renderStats();
  renderChart();
  renderBooks();
}

function showState(type, message) {
  stateBox.hidden = false;
  stateBox.className = `state ${type}`;
  if (type === "loading") {
    stateBox.innerHTML = `<div class="spinner"></div><p>${message}</p>`;
  } else if (type === "error") {
    stateBox.innerHTML = `<p>⚠ ${message}</p><button class="btn btn-primary" id="retry-btn" type="button">Thử tải lại</button>`;
    document.querySelector("#retry-btn").addEventListener("click", loadBooks);
  } else {
    stateBox.innerHTML = `<p>${message}</p>`;
  }
}

function hideState() {
  stateBox.hidden = true;
}

async function loadBooks() {
  showState("loading", "Đang tải tủ sách…");
  grid.innerHTML = "";
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) {
      throw new Error(`Máy chủ trả về mã ${res.status}`);
    }
    books = await res.json();
    refresh();
    toast(`Đã tải ${books.length} cuốn sách từ ${DATA_URL}`);
  } catch (error) {
    console.error("Lỗi tải dữ liệu:", error);
    resultCount.textContent = "0 cuốn";
    showState("error", `Không tải được dữ liệu (${error.message}). Hãy mở trang bằng Live Server và kiểm tra đường dẫn file JSON.`);
  }
}

function saveBooks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(books));
}

function loadFromStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return false;
  try {
    books = JSON.parse(saved);
    return Array.isArray(books);
  } catch {
    return false;
  }
}

searchInput.addEventListener("input", (event) => {
  filters.keyword = event.target.value;
  renderBooks();
});

statusFilter.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;

  statusFilter.querySelectorAll(".chip").forEach((c) => c.classList.remove("active"));
  chip.classList.add("active");
  filters.status = chip.dataset.status;
  renderBooks();
});

categoryFilter.addEventListener("change", () => {
  filters.category = categoryFilter.value;
  renderBooks();
});

sortSelect.addEventListener("change", () => {
  filters.sort = sortSelect.value;
  renderBooks();
});

grid.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const card = button.closest(".book-card");
  const id = Number(card.dataset.id);
  const book = books.find((b) => b.id === id);
  if (!book) return;

  const action = button.dataset.action;
  if (action === "detail") openDetail(book);
  else if (action === "status") cycleStatus(book);
  else if (action === "edit") startEdit(book);
  else if (action === "delete") deleteBook(book);
  else if (action === "plus10") updatePages(book, book.pagesRead + 10);
});

function cycleStatus(book) {
  const next = STATUS_ORDER[(STATUS_ORDER.indexOf(book.status) + 1) % STATUS_ORDER.length];
  book.status = next;
  if (next === "done") book.pagesRead = book.pages;
  if (next === "want") book.pagesRead = 0;
  refresh();
  toast(`“${book.title}” → ${STATUS_LABELS[next]}`);
}

function deleteBook(book) {
  const ok = confirm(`Xóa “${book.title}” khỏi tủ sách?`);
  if (!ok) return;

  const index = books.findIndex((b) => b.id === book.id);
  books.splice(index, 1);
  refresh();
  showUndo(book, index);
}

function openDetail(book) {
  dialogBody.innerHTML = `
    <div class="cover" style="background:${book.color}">
      <span class="badge status-${book.status}">${STATUS_LABELS[book.status]}</span>
      <span class="cover-initials">${escapeHTML(getInitials(book.title))}</span>
    </div>
    <div class="modal-content">
      <h2>${escapeHTML(book.title)}</h2>
      <dl>
        <dt>Tác giả</dt><dd>${escapeHTML(book.author)}</dd>
        <dt>Thể loại</dt><dd>${escapeHTML(book.category)}</dd>
        <dt>Năm xuất bản</dt><dd>${book.year || "—"}</dd>
        <dt>Tiến độ</dt><dd>${book.pagesRead}/${book.pages} trang (${getProgress(book)}%)</dd>
        <dt>Đánh giá</dt><dd class="stars">${renderStars(book.rating)}</dd>
      </dl>
      <p>${escapeHTML(book.description || "Chưa có ghi chú.")}</p>
    </div>`;
  dialog.showModal();
}

dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dialog.close();
});

ratingInput.addEventListener("input", () => {
  ratingOutput.textContent = ratingInput.value;
});

descInput.addEventListener("input", () => {
  descCount.textContent = descInput.value.length;
});

function validate(data) {
  const errors = {};
  const currentYear = new Date().getFullYear();

  if (data.title.length < 2) errors.title = "Tên sách cần ít nhất 2 ký tự.";
  if (data.author === "") errors.author = "Vui lòng nhập tác giả.";
  if (data.category === "") errors.category = "Hãy chọn một thể loại.";
  if (data.year !== null && (data.year < 1000 || data.year > currentYear)) {
    errors.year = `Năm phải từ 1000 đến ${currentYear}.`;
  }
  if (!Number.isInteger(data.pages) || data.pages <= 0) {
    errors.pages = "Số trang phải là số nguyên dương.";
  }
  return errors;
}

function showErrors(errors) {
  form.querySelectorAll(".error").forEach((el) => {
    const field = el.dataset.errorFor;
    el.textContent = errors[field] || "";
    form.elements[field].classList.toggle("invalid", Boolean(errors[field]));
  });
}

form.addEventListener("input", (event) => {
  const field = event.target.name;
  const errorEl = form.querySelector(`[data-error-for="${field}"]`);
  if (errorEl) {
    errorEl.textContent = "";
    event.target.classList.remove("invalid");
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const fd = new FormData(form);
  const data = {
    title: fd.get("title").trim(),
    author: fd.get("author").trim(),
    category: fd.get("category"),
    year: fd.get("year") === "" ? null : Number(fd.get("year")),
    pages: Number(fd.get("pages")),
    rating: Number(fd.get("rating")),
    status: fd.get("status"),
    description: fd.get("description").trim(),
  };

  const errors = validate(data);
  showErrors(errors);
  if (Object.keys(errors).length > 0) {
    form.querySelector(".invalid").focus();
    return;
  }

  const editingId = Number(fd.get("id"));
  if (editingId) {
    const book = books.find((b) => b.id === editingId);
    Object.assign(book, data);
    if (book.status === "done") book.pagesRead = book.pages;
    toast(`Đã cập nhật “${book.title}”`);
  } else {
    const newBook = {
      id: Date.now(),
      ...data,
      pagesRead: data.status === "done" ? data.pages : 0,
      color: COVER_COLORS[books.length % COVER_COLORS.length],
    };
    books.push(newBook);
    toast(`Đã thêm “${newBook.title}” vào tủ sách`);
  }

  form.reset();
  refresh();
  document.querySelector("#shelf").scrollIntoView();
});

function startEdit(book) {
  form.elements.id.value = book.id;
  form.elements.title.value = book.title;
  form.elements.author.value = book.author;
  form.elements.category.value = book.category;
  form.elements.year.value = book.year ?? "";
  form.elements.pages.value = book.pages;
  form.elements.rating.value = book.rating;
  form.elements.status.value = book.status;
  form.elements.description.value = book.description || "";
  ratingOutput.textContent = book.rating;
  descCount.textContent = descInput.value.length;

  formTitle.textContent = `Sửa sách: ${book.title}`;
  submitBtn.textContent = "✓ Lưu thay đổi";
  showErrors({});
  document.querySelector("#book-form-section").scrollIntoView();
  form.elements.title.focus();
}

form.addEventListener("reset", () => {

  setTimeout(() => {
    form.elements.id.value = "";
    formTitle.textContent = "Thêm sách mới";
    submitBtn.textContent = "＋ Thêm vào tủ sách";
    ratingOutput.textContent = ratingInput.value;
    descCount.textContent = descInput.value.length;
    showErrors({});
  });
});

let toastTimer;
function toast(message) {
  toastBox.textContent = message;
  toastBox.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastBox.hidden = true), 2500);
}

const exploreForm = document.querySelector("#explore-form");
const exploreInput = document.querySelector("#explore-input");
const exploreState = document.querySelector("#explore-state");
const exploreList = document.querySelector("#explore-list");
let exploreResults = [];

exploreForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const keyword = exploreInput.value.trim();
  if (!keyword) return;

  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(keyword)}&limit=8&fields=key,title,author_name,first_publish_year,number_of_pages_median,cover_i`;
  exploreList.innerHTML = "";
  exploreState.hidden = false;
  exploreState.className = "state loading";
  exploreState.innerHTML = `<div class="spinner"></div><p>Đang gọi Open Library…</p>`;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();

    exploreResults = json.docs.map((doc) => ({
      title: doc.title,
      author: doc.author_name ? doc.author_name[0] : "Không rõ",
      year: doc.first_publish_year ?? null,
      pages: doc.number_of_pages_median ?? 200,
      coverId: doc.cover_i,
    }));

    if (exploreResults.length === 0) {
      exploreState.className = "state";
      exploreState.innerHTML = `<p>Không tìm thấy sách nào cho “${escapeHTML(keyword)}”.</p>`;
      return;
    }
    exploreState.hidden = true;
    exploreList.innerHTML = exploreResults.map((item, index) => `
      <li>
        ${item.coverId
          ? `<img src="https://covers.openlibrary.org/b/id/${item.coverId}-S.jpg" alt="Bìa ${escapeHTML(item.title)}" loading="lazy">`
          : `<span class="no-cover">📖</span>`}
        <div class="info">
          <strong>${escapeHTML(item.title)}</strong>
          <span>${escapeHTML(item.author)} · ${item.year ?? "—"}</span>
        </div>
        <button class="btn btn-ghost btn-small" type="button" data-index="${index}">＋ Thêm</button>
      </li>`).join("");
  } catch (error) {
    exploreState.className = "state error";
    exploreState.innerHTML = `<p>⚠ Không gọi được API (${error.message}). Kiểm tra kết nối Internet rồi thử lại.</p>`;
  }
});

exploreList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-index]");
  if (!button) return;
  const item = exploreResults[Number(button.dataset.index)];

  books.push({
    id: Date.now(),
    title: item.title,
    author: item.author,
    category: "Công nghệ",
    year: item.year,
    pages: item.pages,
    pagesRead: 0,
    status: "want",
    rating: 0,
    color: COVER_COLORS[books.length % COVER_COLORS.length],
    description: "Thêm từ Open Library.",
  });
  button.disabled = true;
  button.textContent = "✓ Đã thêm";
  refresh();
  toast(`Đã thêm “${item.title}” vào tủ sách`);
});

document.querySelector("#reset-data").addEventListener("click", () => {
  if (!confirm("Xóa mọi thay đổi và tải lại dữ liệu gốc từ books.json?")) return;
  localStorage.removeItem(STORAGE_KEY);
  loadBooks();
});

const THEME_KEY = "readnest.theme";
const themeBtn = document.querySelector("#theme-btn");

function applyTheme(theme) {
  const isDark = theme === "dark";
  document.body.classList.toggle("dark", isDark);
  themeBtn.textContent = isDark ? "☀️ Chế độ sáng" : "🌙 Chế độ tối";
}

themeBtn.addEventListener("click", () => {
  const theme = document.body.classList.contains("dark") ? "light" : "dark";
  localStorage.setItem(THEME_KEY, theme);
  applyTheme(theme);
});

applyTheme(localStorage.getItem(THEME_KEY));

function createPageControls(book) {
  return `
    <div class="page-controls">
      <span>Trang</span>
      <input type="number" class="page-input" min="0" max="${book.pages}" value="${book.pagesRead}" aria-label="Số trang đã đọc">
      <span>/ ${book.pages}</span>
      <button type="button" data-action="plus10">+10 trang</button>
    </div>`;
}

function updatePages(book, value) {

  book.pagesRead = Math.max(0, Math.min(book.pages, Math.round(value)));
  if (book.pagesRead === book.pages) {
    book.status = "done";
    toast(`Bạn đã đọc xong “${book.title}”`);
  } else {
    toast(`Đã đọc ${book.pagesRead}/${book.pages} trang`);
  }
  refresh();
}

grid.addEventListener("change", (event) => {
  const input = event.target.closest(".page-input");
  if (!input) return;

  const id = Number(input.closest(".book-card").dataset.id);
  const book = books.find((b) => b.id === id);
  if (!book) return;

  if (input.value === "") {
    input.value = book.pagesRead;
    return;
  }
  updatePages(book, Number(input.value));
});

document.addEventListener("keydown", (event) => {
  if (dialog.open) return;

  const isTyping = event.target.matches("input, textarea, select");

  if (event.key === "/" && !isTyping) {
    event.preventDefault();
    searchInput.focus();
  } else if (event.key === "Escape") {
    searchInput.value = "";
    filters.keyword = "";
    searchInput.blur();
    renderBooks();
  }
});

const undoBox = document.querySelector("#undo-toast");
const undoMessage = document.querySelector("#undo-message");
let deletedItem = null;
let undoTimer;

function showUndo(book, index) {
  deletedItem = { book, index };
  undoMessage.textContent = `Đã xóa “${book.title}”`;
  undoBox.hidden = false;
  clearTimeout(undoTimer);
  undoTimer = setTimeout(hideUndo, 5000);
}

function hideUndo() {
  undoBox.hidden = true;
  deletedItem = null;
}

document.querySelector("#undo-btn").addEventListener("click", () => {
  if (!deletedItem) return;
  books.splice(deletedItem.index, 0, deletedItem.book);
  toast(`Đã khôi phục “${deletedItem.book.title}”`);
  hideUndo();
  refresh();
});

document.querySelector("#reset-data").addEventListener("click", hideUndo);

function renderChart() {
  const chart = document.querySelector("#category-chart");

  const counts = books.reduce((result, book) => {
    result[book.category] = (result[book.category] || 0) + 1;
    return result;
  }, {});

  const entries = Object.entries(counts).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) {
    chart.innerHTML = `<p class="hint">Chưa có sách nào.</p>`;
    return;
  }
  const max = entries[0][1];

  chart.innerHTML = entries.map(([category, count]) => `
    <div class="chart-row">
      <span>${escapeHTML(category)}</span>
      <div class="chart-track"><div class="chart-bar" style="width:${(count / max) * 100}%"></div></div>
      <strong>${count}</strong>
    </div>`).join("");
}

if (loadFromStorage()) {
  refresh();
} else {
  loadBooks();
}
