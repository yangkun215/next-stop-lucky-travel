import { cities, regions } from "./data.js";

const STORAGE_KEY = "lucky-city-travel-v1";
const regionList = document.querySelector("#regionList");
const regionResult = document.querySelector("#regionResult");
const drawButton = document.querySelector("#drawButton");
const drawCard = document.querySelector("#drawCard");
const drawCityName = document.querySelector("#drawCityName");
const drawCitySub = document.querySelector("#drawCitySub");
const cityResult = document.querySelector("#cityResult");
const cityHero = document.querySelector("#cityHero");
const verdictContent = document.querySelector("#verdictContent");
const attractionList = document.querySelector("#attractionList");
const routeTabs = document.querySelector("#routeTabs");
const routeContent = document.querySelector("#routeContent");
const foodGrid = document.querySelector("#foodGrid");
const tripTip = document.querySelector("#tripTip");
const redrawButton = document.querySelector("#redrawButton");
const emptyState = document.querySelector("#emptyState");
const installButton = document.querySelector("#installButton");
const installSheet = document.querySelector("#installSheet");
const installInstructions = document.querySelector("#installInstructions");
const sheetClose = document.querySelector("#sheetClose");
const sheetDone = document.querySelector("#sheetDone");
const toast = document.querySelector("#toast");

const stored = readStorage();
let activeRegion = regions.includes(stored?.region) ? stored.region : "全国";
let currentCityId = cities.some((city) => city.id === stored?.cityId) ? stored.cityId : null;
let activeRouteIndex = 0;
let isDrawing = false;
let deferredInstallPrompt = null;
let toastTimer = null;

function readStorage() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    return null;
  }
}

function saveState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ region: activeRegion, cityId: currentCityId }),
    );
  } catch {
    // The app still works when storage is blocked.
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function randomIndex(length) {
  if (!length) return -1;
  if (globalThis.crypto?.getRandomValues) {
    const values = new Uint32Array(1);
    crypto.getRandomValues(values);
    return values[0] % length;
  }
  return Math.floor(Math.random() * length);
}

function cityPool() {
  return activeRegion === "全国"
    ? cities
    : cities.filter((city) => city.region === activeRegion);
}

function getCurrentCity() {
  return cities.find((city) => city.id === currentCityId) || null;
}

function renderRegions() {
  regionList.innerHTML = regions
    .map((region) => {
      const isActive = region === activeRegion;
      return `
        <button
          class="region-pill${isActive ? " is-active" : ""}"
          type="button"
          data-region="${escapeHtml(region)}"
          aria-pressed="${isActive}"
        >${escapeHtml(region)}</button>
      `;
    })
    .join("");

  const count = cityPool().length;
  regionResult.textContent = `${activeRegion === "全国" ? "全国" : activeRegion} ${count} 城`;
  drawCard.dataset.pool = String(count);
}

function setRegion(region) {
  if (isDrawing || region === activeRegion) return;
  activeRegion = region;
  saveState();
  renderRegions();
  showToast(
    region === "全国"
      ? `签筒已切回全国 ${cities.length} 城`
      : `现在只会抽到${region}的 ${cityPool().length} 座城`,
  );
}

function updateDrawScreen(city, suffix = "") {
  drawCityName.textContent = city ? city.name : "未知目的地";
  drawCitySub.textContent = city
    ? `${city.region} · ${city.province}${suffix}`
    : "36 座好城，等你翻牌";
}

function chooseCity() {
  const pool = cityPool();
  const candidates =
    pool.length > 1 ? pool.filter((city) => city.id !== currentCityId) : pool;
  return candidates[randomIndex(candidates.length)] || pool[0];
}

function drawCity() {
  if (isDrawing) return;

  const pool = cityPool();
  if (!pool.length) {
    showToast("这个区域暂时没有城市，换一个试试");
    return;
  }

  isDrawing = true;
  drawButton.disabled = true;
  drawButton.querySelector(".button-label").textContent = "正在翻签…";
  drawCard.setAttribute("aria-busy", "true");
  drawCityName.classList.add("is-rolling");
  document.body.classList.add("is-drawing");

  const finalCity = chooseCity();
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const totalDuration = reducedMotion ? 80 : 1550;
  let interval = null;

  if (!reducedMotion) {
    interval = window.setInterval(() => {
      const rollingCity = pool[randomIndex(pool.length)];
      updateDrawScreen(rollingCity, " · 正在摇签");
    }, 82);
  }

  window.setTimeout(() => {
    if (interval) window.clearInterval(interval);
    finishDraw(finalCity);
  }, totalDuration);
}

function finishDraw(city) {
  currentCityId = city.id;
  activeRouteIndex = 0;
  saveState();

  isDrawing = false;
  drawButton.disabled = false;
  drawButton.querySelector(".button-label").textContent = "再抽一座城市";
  drawCard.removeAttribute("aria-busy");
  drawCityName.classList.remove("is-rolling");
  document.body.classList.remove("is-drawing");
  updateDrawScreen(city, " · 本次签面");
  renderCity(city);

  requestAnimationFrame(() => {
    cityResult.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  });
}

function renderCity(city) {
  cityResult.hidden = false;
  emptyState.hidden = true;
  cityResult.style.setProperty("--city-accent", city.accent);
  cityResult.style.setProperty("--city-soft", city.soft);

  cityHero.style.setProperty("--city-photo", `url("${city.photo}")`);
  cityHero.style.setProperty("--city-accent", city.accent);
  cityHero.style.setProperty("--city-soft", city.soft);

  cityHero.innerHTML = `
    <div class="city-hero-main">
      <div>
        <div class="city-meta">
          <span>${escapeHtml(city.region)}</span>
          <span>${escapeHtml(city.province)}</span>
          <span>建议停留 ${escapeHtml(city.stay)}</span>
        </div>
        <div class="city-title-row">
          <h2>${escapeHtml(city.name)}</h2>
          <span class="city-en">${escapeHtml(city.en)}</span>
        </div>
        <p class="city-one-liner">${escapeHtml(city.oneLiner)}</p>
        <div class="city-tags">
          ${city.tags.map((tag) => `<span># ${escapeHtml(tag)}</span>`).join("")}
        </div>
      </div>
      <div class="score-stamp" aria-label="编辑推荐指数 ${city.verdict.score} 分，满分 5 分">
        <small>WORTH IT</small>
        <strong>${city.verdict.score.toFixed(1)}</strong>
        <span>值得指数 / 5</span>
      </div>
    </div>
  `;

  const imageProbe = new Image();
  imageProbe.addEventListener("load", () => cityHero.classList.remove("is-photo-missing"));
  imageProbe.addEventListener("error", () => cityHero.classList.add("is-photo-missing"));
  imageProbe.src = city.photo;

  verdictContent.innerHTML = `
    <div class="verdict-panel">
      <div class="verdict-lead">
        <div>
          <p class="verdict-number">${city.verdict.score.toFixed(1)}</p>
          <small>EDITOR'S SCORE</small>
        </div>
        <h3>${escapeHtml(city.verdict.title)}</h3>
      </div>
      <div class="verdict-body">
        <p>${escapeHtml(city.intro)}</p>
        <p>${escapeHtml(city.verdict.summary)}</p>
        <div class="verdict-columns">
          <div class="verdict-mini">
            <strong>适合你，如果……</strong>
            <p>${escapeHtml(city.verdict.bestFor)}</p>
          </div>
          <div class="verdict-mini is-skip">
            <strong>可以再想想，如果……</strong>
            <p>${escapeHtml(city.verdict.skipIf)}</p>
          </div>
        </div>
      </div>
    </div>
  `;

  attractionList.innerHTML = city.attractions
    .map(
      (attraction, index) => `
        <article class="attraction-item">
          <div class="rank-number">${String(index + 1).padStart(2, "0")}</div>
          <div class="attraction-main">
            <div class="attraction-label">
              <span>${escapeHtml(attraction.type)}</span>
              <span>建议 ${escapeHtml(attraction.duration)}</span>
            </div>
            <h3>${escapeHtml(attraction.name)}</h3>
            <p>${escapeHtml(attraction.why)}</p>
          </div>
          <div class="attraction-score">
            <strong>${attraction.score.toFixed(1)}</strong>
            <span>/ 10</span>
          </div>
        </article>
      `,
    )
    .join("");

  renderRouteTabs(city);
  renderRoute(city, activeRouteIndex);

  foodGrid.innerHTML = city.foods
    .map(
      (food, index) => `
        <article class="food-card" data-number="${String(index + 1).padStart(2, "0")}">
          <span class="food-type">${escapeHtml(food.type)}</span>
          <h3>${escapeHtml(food.name)}</h3>
          <p>${escapeHtml(food.note)}</p>
        </article>
      `,
    )
    .join("");

  tripTip.textContent = city.tip;
  document.title = `${city.name}旅行攻略｜下一站 · 上上签`;
}

function renderRouteTabs(city) {
  routeTabs.innerHTML = city.routes
    .map(
      (route, index) => `
        <button
          class="route-tab${index === activeRouteIndex ? " is-active" : ""}"
          type="button"
          role="tab"
          aria-selected="${index === activeRouteIndex}"
          tabindex="${index === activeRouteIndex ? "0" : "-1"}"
          data-route-index="${index}"
        >${escapeHtml(route.label)}</button>
      `,
    )
    .join("");
}

function renderRoute(city, index) {
  const route = city.routes[index];
  if (!route) return;

  routeContent.innerHTML = `
    <article class="route-card">
      <div class="route-summary">
        <div>
          <span class="route-summary-label">${escapeHtml(route.label)} / CITY ROUTE</span>
          <h3>${escapeHtml(route.title)}</h3>
          <p>${escapeHtml(route.summary)}</p>
        </div>
        <div class="route-tip">
          <strong>行前提醒</strong><br />
          ${escapeHtml(route.tip)}
        </div>
      </div>
      <div class="route-timeline">
        ${route.stops
          .map(
            (stop) => `
              <div class="timeline-item">
                <div class="timeline-time">${escapeHtml(stop.time)}</div>
                <div class="timeline-main">
                  <h4>${escapeHtml(stop.place)}</h4>
                  <p>${escapeHtml(stop.note)}</p>
                </div>
              </div>
            `,
          )
          .join("")}
      </div>
    </article>
  `;
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2600);
}

function canShowInstallHelp() {
  return window.matchMedia("(display-mode: standalone)").matches === false && !navigator.standalone;
}

function updateInstallButton() {
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  installButton.hidden = !(deferredInstallPrompt || isIos) || !canShowInstallHelp();
}

function openInstallHelp() {
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.finally(() => {
      deferredInstallPrompt = null;
      updateInstallButton();
    });
    return;
  }

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  installInstructions.textContent = isIos
    ? "在 Safari 中点击底部的「分享」按钮，再选择「添加到主屏幕」。安装后可以像 App 一样全屏打开。"
    : "打开浏览器菜单，选择「安装应用」或「添加到主屏幕」。使用 HTTPS 地址访问时才能启用完整安装能力。";
  installSheet.hidden = false;
  sheetClose.focus();
}

function closeInstallHelp() {
  installSheet.hidden = true;
  installButton.focus();
}

regionList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-region]");
  if (button) setRegion(button.dataset.region);
});

drawButton.addEventListener("click", drawCity);
redrawButton.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
  window.setTimeout(drawCity, 360);
});

routeTabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-route-index]");
  if (!button) return;
  const city = getCurrentCity();
  if (!city) return;
  activeRouteIndex = Number(button.dataset.routeIndex);
  renderRouteTabs(city);
  renderRoute(city, activeRouteIndex);
});

routeTabs.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  const city = getCurrentCity();
  if (!city) return;

  const direction = event.key === "ArrowRight" ? 1 : -1;
  activeRouteIndex =
    (activeRouteIndex + direction + city.routes.length) % city.routes.length;
  renderRouteTabs(city);
  renderRoute(city, activeRouteIndex);
  routeTabs.querySelector('[aria-selected="true"]')?.focus();
});

installButton.addEventListener("click", openInstallHelp);
sheetClose.addEventListener("click", closeInstallHelp);
sheetDone.addEventListener("click", closeInstallHelp);
installSheet.addEventListener("click", (event) => {
  if (event.target === installSheet) closeInstallHelp();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !installSheet.hidden) closeInstallHelp();
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  updateInstallButton();
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  updateInstallButton();
  showToast("已安装到桌面，下一次就是下一站");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {
      // Offline support is progressive and not required for the core experience.
    });
  });
}

renderRegions();
updateInstallButton();

if (currentCityId) {
  const savedCity = getCurrentCity();
  if (savedCity) {
    updateDrawScreen(savedCity, " · 上次抽中");
    drawButton.querySelector(".button-label").textContent = "再抽一座城市";
    renderCity(savedCity);
  }
}

if (navigator.userAgent.includes("jsdom")) {
  document.documentElement.dataset.testReady = "true";
}
