/**
 * =========================
 * FILE: script.js
 * =========================
 *
 * JavaScript dùng để làm gì?
 * - JavaScript (JS) là phần “hành vi” của website.
 * - Nó giúp trang web tương tác: click để copy, hiện thông báo, xử lý nút bấm,...
 *
 * Trong file này, chúng ta làm các việc sau (đều là “tính năng nhỏ”):
 * 1) Click vào phần tử có class `.copyable` => copy nội dung vào clipboard
 * 2) Hiện toast (thông báo nhỏ) ở dưới màn hình
 * 3) Nút “In / Save PDF” => gọi window.print()
 * 4) Thêm hiệu ứng “nhấn xuống” (pressed) cho các nút để cảm giác tương tác tốt hơn
 */

// Chạy sau khi trang đã load xong (để chắc chắn DOM đã có đủ element)
document.addEventListener("DOMContentLoaded", () => {
  document.documentElement.classList.add("js");

  // =========================
  // Theme toggle (dark/light)
  // =========================
  const THEME_STORAGE_KEY = "portfolio_theme";
  const themeToggleBtn = document.getElementById("themeToggleBtn");
  const prefersDarkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

  function getPreferredTheme() {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (stored === "dark" || stored === "light") return stored;
    return prefersDarkQuery?.matches ? "dark" : "light";
  }

  function applyTheme(theme, { persist = false } = {}) {
    document.documentElement.dataset.theme = theme;
    if (persist) localStorage.setItem(THEME_STORAGE_KEY, theme);

    if (themeToggleBtn) {
      const isDark = theme === "dark";
      themeToggleBtn.setAttribute("aria-pressed", isDark ? "true" : "false");
      themeToggleBtn.textContent = isDark ? "Light" : "Dark";
      themeToggleBtn.title = isDark ? "Chuyển sang Light mode" : "Chuyển sang Dark mode";
    }
  }

  applyTheme(getPreferredTheme());

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener("click", () => {
      const current = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
      applyTheme(current === "dark" ? "light" : "dark", { persist: true });
    });
  }

  if (prefersDarkQuery) {
    prefersDarkQuery.addEventListener("change", () => {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);
      if (stored === "dark" || stored === "light") return;
      applyTheme(getPreferredTheme());
    });
  }

  // =========================
  // Login gate + edit toggle
  // =========================
  // Yêu cầu:
  // - Username: admin
  // - Password: admin
  // - Chưa login => CV bị mờ
  // - Nút Edit chỉ dùng khi đã login
  const CV_AUTH_SESSION_KEY = "cv_auth_admin";
  const LOCKED_CLASS = "cv-locked";
  const EDITING_CLASS = "cv-editing";

  const resumeContentEl = document.getElementById("resumeContent");
  const loginFormEl = document.getElementById("cvLoginForm");
  const usernameEl = document.getElementById("cvUsername");
  const passwordEl = document.getElementById("cvPassword");
  const loginBtnEl = document.getElementById("cvLoginBtn");
  const editBtnEl = document.getElementById("cvEditBtn");
  const logoutBtnEl = document.getElementById("cvLogoutBtn");
  const hintEl = document.getElementById("cvToolbarHint");

  const welcomeSectionEl = document.getElementById("welcome");
  const protectedContentEl = document.getElementById("protectedContent");

  // DOM = “cây” HTML mà JavaScript có thể đọc/chỉnh sửa.
  // Đợi DOMContentLoaded để chắc chắn các thẻ HTML đã được tạo xong.

  // Toast là hộp thông báo nhỏ (ẩn/hiện bằng class CSS)
  const toastEl = document.getElementById("toast");

  // Nút in (in hoặc save pdf)
  const printBtn = document.getElementById("printBtn");

  // Nút cuộn lên đầu trang (hiện khi cuộn xuống)
  const scrollTopBtn = document.getElementById("scrollTopBtn");

  // Cố định topbar: đo chiều cao để chừa chỗ, tránh đè lên nội dung CV
  const topbarEl = document.querySelector(".cv-topbar");
  function updateTopbarHeight() {
    if (!topbarEl) return;
    document.documentElement.style.setProperty("--cv-topbar-h", `${topbarEl.offsetHeight}px`);
  }
  updateTopbarHeight();
  window.addEventListener("load", updateTopbarHeight);
  window.addEventListener("resize", updateTopbarHeight);

  // Tất cả phần tử có thể copy (email/phone)
  // querySelectorAll trả về NodeList (giống mảng) các element khớp selector
  const copyables = document.querySelectorAll(".copyable");

  // Các nút/link mà ta muốn có hiệu ứng “pressed”
  // (Trong layout cuộn dọc, menu dùng class `.nav-link`)
  const pressables = document.querySelectorAll(".btn, .nav-link, .copyable");
  // Lưu ý: class `.is-pressed` chỉ là “cờ” (flag) để CSS đổi style trong lúc bấm.

  /**
   * Hiện toast trong thời gian ngắn.
   * - message: nội dung muốn hiện (vd: “Email copied”)
   */
  let toastTimerId = null;
  function showToast(message) {
    if (!toastEl) return;
    // textContent = thay chữ bên trong toast (an toàn hơn innerHTML vì không parse HTML)
    toastEl.textContent = message;

    // Nếu đang có timer cũ thì xóa đi (tránh toast bị “giật”)
    if (toastTimerId) window.clearTimeout(toastTimerId);

    // Thêm class để CSS hiện toast (opacity/transform)
    toastEl.classList.add("toast--show");

    // setTimeout: hẹn giờ chạy sau 1200ms để tự ẩn toast
    toastTimerId = window.setTimeout(() => {
      toastEl.classList.remove("toast--show");
      toastTimerId = null;
    }, 1200);
  }

  /**
   * Copy text vào clipboard
   * - Có 2 cách:
   *   (A) navigator.clipboard.writeText: hiện đại (thường cần HTTPS)
   *   (B) document.execCommand("copy"): cách dự phòng (hữu ích khi mở bằng file://)
   */
  async function copyToClipboard(text) {
    // (A) Cách hiện đại
    if (navigator.clipboard && window.isSecureContext) {
      // await = đợi promise hoàn thành (việc copy xong) rồi mới chạy tiếp
      await navigator.clipboard.writeText(text);
      return;
    }

    // (B) Cách dự phòng
    // Ý tưởng: tạo 1 textarea tạm, select nó, rồi gọi lệnh copy
    const tempTextArea = document.createElement("textarea");
    tempTextArea.value = text;
    tempTextArea.style.position = "fixed";
    tempTextArea.style.left = "-9999px";
    tempTextArea.style.top = "-9999px";

    document.body.appendChild(tempTextArea);
    tempTextArea.focus();
    tempTextArea.select();

    const ok = document.execCommand("copy");
    document.body.removeChild(tempTextArea);

    // Nếu copy thất bại thì báo lỗi để bên ngoài catch và hiện “Copy failed”
    if (!ok) throw new Error("Copy failed");
  }

  /**
   * Xử lý copy khi người dùng click vào `.copyable`.
   * Quy ước HTML:
   * - data-copy: nội dung sẽ được copy
   * - data-toast: thông báo hiển thị (nếu không có thì dùng “Copied”)
   */
  async function handleCopy(element) {
    if (document.body.classList.contains(EDITING_CLASS)) return;
    // dataset là cách JS đọc các thuộc tính data-* trong HTML:
    // - data-copy => element.dataset.copy
    // - data-toast => element.dataset.toast
    const textToCopy = element.dataset.copy || element.textContent || "";
    const toastMessage = element.dataset.toast || "Copied";

    try {
      // trim() bỏ khoảng trắng thừa đầu/cuối
      await copyToClipboard(textToCopy.trim());
      showToast(toastMessage);
    } catch {
      showToast("Copy failed");
    }
  }

  // =========================
  // Scroll to top button
  // =========================
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let hasShownScrollTopBtn = true;
  let ignoreScrollTopShowUntilAtTop = false;
  let lastScrollY = window.scrollY;

  function updateScrollTopBtn() {
    if (!scrollTopBtn) return;
    const currentScrollY = window.scrollY;

    if (ignoreScrollTopShowUntilAtTop) {
      if (currentScrollY <= 0) {
        ignoreScrollTopShowUntilAtTop = false;
      } else if (currentScrollY <= lastScrollY) {
        lastScrollY = currentScrollY;
        return;
      } else {
        // User scrolls down again while auto-scrolling up -> allow showing again
        ignoreScrollTopShowUntilAtTop = false;
      }
    }

    if (!hasShownScrollTopBtn && currentScrollY > 0) hasShownScrollTopBtn = true;

    scrollTopBtn.classList.toggle("is-visible", hasShownScrollTopBtn);
    lastScrollY = currentScrollY;
  }

  if (scrollTopBtn) {
    updateScrollTopBtn();

    window.addEventListener("scroll", updateScrollTopBtn, { passive: true });
    window.addEventListener("resize", updateScrollTopBtn);

    scrollTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion ? "auto" : "smooth" });
    });
  }

  // =========================
  // Page reveal on scroll
  // =========================
  let pageRevealObserver = null;
  function startPageReveal() {
    if (prefersReducedMotion) {
      document.querySelectorAll(".page-section").forEach((section) => section.classList.add("is-visible"));
      return;
    }

    if (pageRevealObserver) pageRevealObserver.disconnect();

    pageRevealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-visible");
        });
      },
      { root: null, threshold: 0.18 }
    );

    document.querySelectorAll(".page-section").forEach((section) => pageRevealObserver.observe(section));
  }

  startPageReveal();
  if (welcomeSectionEl) welcomeSectionEl.classList.add("is-visible");

  // Gắn sự kiện click + bàn phím cho các `.copyable`
  copyables.forEach((el) => {
    // Click chuột / chạm màn hình
    el.addEventListener("click", () => handleCopy(el));

    // Accessibility: nhấn Enter / Space cũng copy (vì element có role="button")
    el.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        // preventDefault: tránh hành vi mặc định (vd: Space cuộn trang)
        event.preventDefault();
        handleCopy(el);
      }
    });
  });

  // Nút “In / Save PDF”
  if (printBtn) {
    printBtn.addEventListener("click", () => {
      // Trình duyệt sẽ mở hộp thoại in; bạn có thể chọn “Save as PDF”.
      window.print();
    });
  }

  /**
   * Hiệu ứng pressed:
   * - Khi bấm xuống: thêm class `.is-pressed`
   * - Khi thả ra: xóa class
   * - CSS sẽ dùng class này để scale/translate nhẹ
   */
  function addPressedEffect(element) {
    // pointer* hỗ trợ cả chuột, cảm ứng và bút (pen)
    // Khi bấm xuống: thêm class; khi nhả ra/di ra ngoài: gỡ class.
    // => tránh trường hợp bị “kẹt” trạng thái pressed.
    element.addEventListener("pointerdown", () => element.classList.add("is-pressed"));
    element.addEventListener("pointerup", () => element.classList.remove("is-pressed"));
    element.addEventListener("pointercancel", () => element.classList.remove("is-pressed"));
    element.addEventListener("pointerleave", () => element.classList.remove("is-pressed"));
  }

  pressables.forEach(addPressedEffect);

  function setEditing(isEditing) {
    if (!resumeContentEl) return;

    if (isEditing) {
      document.body.classList.add(EDITING_CLASS);
      resumeContentEl.setAttribute("contenteditable", "true");
      if (editBtnEl) editBtnEl.textContent = "Done";
      if (hintEl) hintEl.textContent = "Editing: ON";
      return;
    }

    document.body.classList.remove(EDITING_CLASS);
    resumeContentEl.setAttribute("contenteditable", "false");
    if (editBtnEl) editBtnEl.textContent = "Edit";
    if (hintEl) hintEl.textContent = "admin/admin";
  }

  function setAuthed(isAuthed) {
    if (!isAuthed) {
      sessionStorage.removeItem(CV_AUTH_SESSION_KEY);
      document.body.classList.add(LOCKED_CLASS);
      if (protectedContentEl) protectedContentEl.hidden = true;
      if (logoutBtnEl) logoutBtnEl.hidden = true;
      if (editBtnEl) editBtnEl.disabled = true;
      if (loginFormEl) loginFormEl.hidden = false;
      if (usernameEl) usernameEl.disabled = false;
      if (passwordEl) passwordEl.disabled = false;
      if (loginBtnEl) loginBtnEl.disabled = false;
      if (loginBtnEl) loginBtnEl.textContent = "Login";
      setEditing(false);
      updateTopbarHeight();
      return;
    }

    sessionStorage.setItem(CV_AUTH_SESSION_KEY, "1");
    document.body.classList.remove(LOCKED_CLASS);
    if (protectedContentEl) protectedContentEl.hidden = false;
    if (logoutBtnEl) logoutBtnEl.hidden = false;
    if (editBtnEl) editBtnEl.disabled = false;
    if (loginFormEl) loginFormEl.hidden = false;
    if (usernameEl) usernameEl.disabled = true;
    if (passwordEl) passwordEl.disabled = true;
    if (loginBtnEl) loginBtnEl.disabled = true;
    if (loginBtnEl) loginBtnEl.textContent = "Logged";
    if (hintEl) hintEl.textContent = "admin/admin";
    updateTopbarHeight();
    startPageReveal();
  }

  // Init auth state
  const isCvAuthed = sessionStorage.getItem(CV_AUTH_SESSION_KEY) === "1";
  setAuthed(isCvAuthed);

  // Khi đang Edit, chặn click điều hướng/in để tránh rời trang hoặc mở link ngoài.
  if (resumeContentEl) {
    resumeContentEl.addEventListener(
      "click",
      (event) => {
        if (!document.body.classList.contains(EDITING_CLASS)) return;
        const target = event.target;
        if (!(target instanceof Element)) return;
        if (target.closest("a") || target.closest("button")) event.preventDefault();
      },
      true
    );
  }

  if (loginFormEl) {
    loginFormEl.addEventListener("submit", (event) => {
      event.preventDefault();

      const username = (usernameEl?.value || "").trim();
      const password = (passwordEl?.value || "").trim();

      if (username === "admin" && password === "admin") {
        setAuthed(true);
        showToast("Login success");
        const aboutEl = document.getElementById("about");
        if (aboutEl) aboutEl.scrollIntoView({ behavior: prefersReducedMotion ? "auto" : "smooth", block: "start" });
        return;
      }

      showToast("Login failed");
      if (passwordEl) passwordEl.value = "";
      passwordEl?.focus();
    });
  }

  if (logoutBtnEl) {
    logoutBtnEl.addEventListener("click", () => {
      setAuthed(false);
      showToast("Logged out");
      usernameEl?.focus();
    });
  }

  if (editBtnEl) {
    editBtnEl.addEventListener("click", () => {
      const authed = sessionStorage.getItem(CV_AUTH_SESSION_KEY) === "1";
      if (!authed) return;
      const next = !document.body.classList.contains(EDITING_CLASS);
      setEditing(next);
      showToast(next ? "Edit enabled" : "Edit disabled");
    });
  }
});
