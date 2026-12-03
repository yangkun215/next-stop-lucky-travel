import { cities, regions } from "./data.js";
import { itemImage } from "./item-images.js";

const STORAGE_KEY = "lucky-city-travel-v1";
const FOOTPRINT_KEY = "lucky-city-footprints-v1";
const regionList = document.querySelector("#regionList");
const regionResult = document.querySelector("#regionResult");
const drawButton = document.querySelector("#drawButton");
const drawCard = document.querySelector("#drawCard");
const drawCityName = document.querySelector("#drawCityName");
const drawCitySub = document.querySelector("#drawCitySub");
const cityResult = document.querySelector("#cityResult");
const cityHero = document.querySelector("#cityHero");
const verdictContent = document.querySelector("#verdictContent");
const historyContent = document.querySelector("#historyContent");
const attractionList = document.querySelector("#attractionList");
const routeTabs = document.querySelector("#routeTabs");
const routeContent = document.querySelector("#routeContent");
const foodGrid = document.querySelector("#foodGrid");
const tripTip = document.querySelector("#tripTip");
const redrawButton = document.querySelector("#redrawButton");
const emptyState = document.querySelector("#emptyState");
const cityViewTabs = document.querySelector("#cityViewTabs");
const footprintButton = document.querySelector("#footprintButton");
const footprintCount = document.querySelector("#footprintCount");
const heroFootprintButton = document.querySelector("#heroFootprintButton");
const heroFootprintMeta = document.querySelector("#heroFootprintMeta");
const footprintSheet = document.querySelector("#footprintSheet");
const footprintContent = document.querySelector("#footprintContent");
const footprintClose = document.querySelector("#footprintClose");
const installButton = document.querySelector("#installButton");
const installSheet = document.querySelector("#installSheet");
const installInstructions = document.querySelector("#installInstructions");
const sheetClose = document.querySelector("#sheetClose");
const sheetDone = document.querySelector("#sheetDone");
const toast = document.querySelector("#toast");
const foodPhotoSheet = document.querySelector("#foodPhotoSheet");
const foodPhotoClose = document.querySelector("#foodPhotoClose");
const foodPhotoImage = document.querySelector("#foodPhotoImage");
const foodPhotoTitle = document.querySelector("#foodPhotoTitle");
const foodPhotoCaption = document.querySelector("#foodPhotoCaption");

const stored = readStorage();
let activeRegion = regions.includes(stored?.region) ? stored.region : "全国";
let currentCityId = cities.some((city) => city.id === stored?.cityId) ? stored.cityId : null;
let activeRouteIndex = 0;
let isDrawing = false;
let deferredInstallPrompt = null;
let toastTimer = null;
let footprintData = readFootprints();
let footprintReturnFocus = footprintButton;
let activeCityView = "overview";
let activeFootprintView = "overview";
let activeBoardRegion = "全国";
let foodPhotoReturnFocus = null;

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

function emptyFootprints() {
  return {
    version: 1,
    cities: {},
    attractions: {},
    foods: {},
  };
}

function sanitizeCategory(value) {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value).map(([cityId, indices]) => [
      cityId,
      Array.isArray(indices)
        ? [...new Set(indices.filter((index) => Number.isInteger(index) && index >= 0))]
        : [],
    ]),
  );
}

function readFootprints() {
  try {
    const storedFootprints = JSON.parse(localStorage.getItem(FOOTPRINT_KEY) || "null");
    if (!storedFootprints || typeof storedFootprints !== "object") return emptyFootprints();
    return {
      version: 1,
      cities:
        storedFootprints.cities && typeof storedFootprints.cities === "object"
          ? storedFootprints.cities
          : {},
      attractions: sanitizeCategory(storedFootprints.attractions),
      foods: sanitizeCategory(storedFootprints.foods),
    };
  } catch {
    return emptyFootprints();
  }
}

function saveFootprints() {
  try {
    localStorage.setItem(FOOTPRINT_KEY, JSON.stringify(footprintData));
  } catch {
    showToast("浏览器阻止了本地保存");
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

function isVisited(cityId) {
  return Boolean(footprintData.cities[cityId]);
}

function isCollected(category, cityId, index) {
  return footprintData[category][cityId]?.includes(index) || false;
}

function toggleCityVisit(city) {
  if (isVisited(city.id)) {
    delete footprintData.cities[city.id];
    showToast(`已取消 ${city.name} 目的地打卡`);
  } else {
    footprintData.cities[city.id] = { visitedAt: Date.now() };
    showToast(`点亮目的地：${city.name}`);
  }
  commitFootprintChange();
}

function toggleCollection(city, category, index) {
  const item = category === "attractions" ? city.attractions[index] : city.foods[index];
  if (!item) return;

  const current = new Set(footprintData[category][city.id] || []);
  const wasCollected = current.has(index);
  if (wasCollected) {
    current.delete(index);
  } else {
    current.add(index);
  }
  footprintData[category][city.id] = [...current].sort((a, b) => a - b);
  showToast(
    wasCollected
      ? `已取消：${item.name}`
      : `${category === "attractions" ? "景点" : "美食"}打卡：${item.name}`,
  );
  commitFootprintChange();
}

function commitFootprintChange() {
  saveFootprints();
  updateFootprintControls();
  if (!footprintSheet.hidden) renderFootprintPanel();
}

function getFootprintStats() {
  const cityList = cities.filter((city) => isVisited(city.id));
  const attractionCount = cities.reduce(
    (total, city) =>
      total +
      (footprintData.attractions[city.id] || []).filter(
        (index) => index < city.attractions.length,
      ).length,
    0,
  );
  const foodCount = cities.reduce(
    (total, city) =>
      total +
      (footprintData.foods[city.id] || []).filter((index) => index < city.foods.length)
        .length,
    0,
  );
  const totalAttractions = cities.reduce((total, city) => total + city.attractions.length, 0);
  const totalFoods = cities.reduce((total, city) => total + city.foods.length, 0);
  const regionsVisited = new Set(cityList.map((city) => city.region));
  const completedCities = cityList.filter((city) => {
    const attractionsDone = (footprintData.attractions[city.id] || []).filter(
      (index) => index < city.attractions.length,
    ).length;
    const foodsDone = (footprintData.foods[city.id] || []).filter(
      (index) => index < city.foods.length,
    ).length;
    return (
      attractionsDone === city.attractions.length &&
      foodsDone === city.foods.length
    );
  });
  const totalPossible = cities.length + totalAttractions + totalFoods;
  const totalCollected = cityList.length + attractionCount + foodCount;

  return {
    cityCount: cityList.length,
    attractionCount,
    foodCount,
    regionCount: regionsVisited.size,
    completedCityCount: completedCities.length,
    overall: Math.round((totalCollected / totalPossible) * 100),
    totalCities: cities.length,
    totalAttractions,
    totalFoods,
  };
}

function getRegionStats(region) {
  const scope = cities.filter((city) => city.region === region);
  const totalAttractions = scope.reduce(
    (total, city) => total + city.attractions.length,
    0,
  );
  const totalFoods = scope.reduce((total, city) => total + city.foods.length, 0);
  const collectedAttractions = scope.reduce(
    (total, city) =>
      total +
      (footprintData.attractions[city.id] || []).filter(
        (index) => index < city.attractions.length,
      ).length,
    0,
  );
  const collectedFoods = scope.reduce(
    (total, city) =>
      total +
      (footprintData.foods[city.id] || []).filter((index) => index < city.foods.length)
        .length,
    0,
  );
  const visited = scope.filter((city) => isVisited(city.id)).length;
  const possible = scope.length + totalAttractions + totalFoods;
  const collected = visited + collectedAttractions + collectedFoods;
  return {
    region,
    cityCount: scope.length,
    visited,
    attractionCount: collectedAttractions,
    totalAttractions,
    foodCount: collectedFoods,
    totalFoods,
    percent: possible ? Math.round((collected / possible) * 100) : 0,
  };
}

function updateFootprintControls() {
  const stats = getFootprintStats();
  footprintCount.textContent = String(stats.cityCount);
  heroFootprintMeta.textContent = `${stats.cityCount} 个目的地 · 全景旅行图鉴`;
  footprintButton.setAttribute(
    "aria-label",
    `我的旅行图鉴，已打卡 ${stats.cityCount} 个目的地`,
  );

  document.querySelectorAll("[data-visit-city]").forEach((button) => {
    const visited = isVisited(button.dataset.visitCity);
    button.classList.toggle("is-checked", visited);
    button.setAttribute("aria-pressed", String(visited));
    const label = button.querySelector(".visit-button-label");
    if (label) label.textContent = visited ? "已去过这里" : "标记去过这里";
    const icon = button.querySelector(".visit-button-icon");
    if (icon) icon.textContent = visited ? "✓" : "+";
  });

  document.querySelectorAll("[data-track-category]").forEach((button) => {
    const checked = isCollected(
      button.dataset.trackCategory,
      button.dataset.cityId,
      Number(button.dataset.trackIndex),
    );
    button.classList.toggle("is-checked", checked);
    button.closest(".food-card")?.classList.toggle("is-checked", checked);
    button.setAttribute("aria-pressed", String(checked));
    const label = button.querySelector(".check-label");
    if (label) {
      label.textContent = checked
        ? button.dataset.trackCategory === "attractions"
          ? "去过了"
          : "吃过了"
        : button.dataset.trackCategory === "attractions"
          ? "打卡"
          : "吃过";
    }
  });
}

function formatVisitDate(timestamp) {
  if (!timestamp) return "已点亮";
  try {
    return new Intl.DateTimeFormat("zh-CN", {
      month: "short",
      day: "numeric",
    }).format(new Date(timestamp));
  } catch {
    return "已点亮";
  }
}

function renderFootprintPanel() {
  const stats = getFootprintStats();
  const visitedCities = Object.entries(footprintData.cities)
    .map(([id, details]) => ({
      city: cities.find((item) => item.id === id),
      details,
    }))
    .filter((entry) => entry.city)
    .sort((a, b) => (b.details.visitedAt || 0) - (a.details.visitedAt || 0));
  const regionSummaries = regions
    .filter((region) => region !== "全国")
    .map(getRegionStats);
  const filteredCities =
    activeBoardRegion === "全国"
      ? cities
      : cities.filter((city) => city.region === activeBoardRegion);
  const visibleSights = filteredCities.flatMap((city) =>
    city.attractions.map((attraction, index) => ({
      city,
      attraction,
      index,
    })),
  );
  const visibleFoods = filteredCities.flatMap((city) =>
    city.foods.map((food, index) => ({ city, food, index })),
  );

  footprintContent.innerHTML = `
    <nav class="atlas-tabs" role="tablist" aria-label="旅行图鉴模块">
      ${[
        ["overview", "总览"],
        ["regions", "地区图鉴"],
        ["sights", "景点图鉴"],
        ["foods", "美食图鉴"],
      ]
        .map(
          ([view, label]) => `
            <button
              class="atlas-tab${activeFootprintView === view ? " is-active" : ""}"
              type="button"
              role="tab"
              aria-selected="${activeFootprintView === view}"
              data-atlas-view="${view}"
            >${label}</button>
          `,
        )
        .join("")}
    </nav>

    <div class="atlas-region-filter" role="group" aria-label="按地区筛选图鉴">
      ${regions
        .map(
          (region) => `
            <button
              class="atlas-region-pill${activeBoardRegion === region ? " is-active" : ""}"
              type="button"
              aria-pressed="${activeBoardRegion === region}"
              data-atlas-region="${region}"
            >${region}</button>
          `,
        )
        .join("")}
    </div>

    <section class="atlas-view" data-atlas-content>
      ${
        activeFootprintView === "overview"
          ? `
            <section class="pass-overview" aria-label="旅行完成度">
              <div class="pass-ring" style="--pass-progress:${stats.overall * 3.6}deg">
                <div>
                  <strong>${stats.overall}%</strong>
                  <span>总完成度</span>
                </div>
              </div>
              <div class="pass-copy">
                <p>YOUR TRAVEL ATLAS</p>
                <h3>${stats.cityCount ? `已经点亮 ${stats.cityCount} 个目的地` : "第一枚邮戳，等你出发"}</h3>
                <span>目的地、景点与美食分别记录，进度只保存在当前浏览器。</span>
              </div>
            </section>
            <div class="pass-stats">
              <div><strong>${stats.cityCount}<small>/${stats.totalCities}</small></strong><span>目的地</span></div>
              <div><strong>${stats.attractionCount}<small>/${stats.totalAttractions}</small></strong><span>景点</span></div>
              <div><strong>${stats.foodCount}<small>/${stats.totalFoods}</small></strong><span>美食</span></div>
              <div><strong>${stats.regionCount}<small>/7</small></strong><span>地区</span></div>
            </div>
            <section class="atlas-section">
              <div class="atlas-section-heading">
                <div><p class="section-kicker">REGIONAL PROGRESS</p><h3>七大地区进度</h3></div>
              </div>
              <div class="region-progress-grid">
                ${regionSummaries
                  .map(
                    (item) => `
                      <button class="region-progress-card${item.percent === 100 ? " is-complete" : ""}" type="button" data-atlas-region-shortcut="${item.region}">
                        <span>${item.region}</span>
                        <strong>${item.percent}%</strong>
                        <div><i style="width:${item.percent}%"></i></div>
                        <small>${item.visited}/${item.cityCount} 目的地 · ${item.attractionCount}/${item.totalAttractions} 景点 · ${item.foodCount}/${item.totalFoods} 美食</small>
                      </button>
                    `,
                  )
                  .join("")}
              </div>
            </section>
            <section class="atlas-section">
              <div class="atlas-section-heading">
                <div><p class="section-kicker">RECENT STAMPS</p><h3>最近点亮</h3></div>
                <span>${visitedCities.length} 个目的地</span>
              </div>
              ${
                visitedCities.length
                  ? `<div class="visited-list">
                      ${visitedCities
                        .slice(0, 8)
                        .map(({ city, details }) => {
                          const attractionDone = (footprintData.attractions[city.id] || []).filter(
                            (index) => index < city.attractions.length,
                          ).length;
                          const foodDone = (footprintData.foods[city.id] || []).filter(
                            (index) => index < city.foods.length,
                          ).length;
                          return `
                            <button class="visited-city" type="button" data-open-city="${city.id}">
                              <span class="visited-city-name">${escapeHtml(city.name)}</span>
                              <span class="visited-city-meta">${escapeHtml(city.region)} · ${formatVisitDate(details.visitedAt)}</span>
                              <span class="visited-city-progress">${attractionDone}/${city.attractions.length} 景 · ${foodDone}/${city.foods.length} 食</span>
                              <span aria-hidden="true">↗</span>
                            </button>
                          `;
                        })
                        .join("")}
                    </div>`
                  : `<div class="visited-empty"><strong>还没有目的地邮戳</strong><p>抽到一个目的地后，在封面里点击“标记去过这里”。</p></div>`
              }
            </section>
          `
          : activeFootprintView === "regions"
            ? `
              <div class="atlas-toolbar">
                <p>点击目的地卡片即可点亮或取消，右上角可以继续查看攻略。</p>
                <span>${filteredCities.filter((city) => isVisited(city.id)).length}/${filteredCities.length} 已点亮</span>
              </div>
              <div class="atlas-city-grid">
                ${filteredCities
                  .map((city) => {
                    const visited = isVisited(city.id);
                    const attractionDone = (footprintData.attractions[city.id] || []).filter(
                      (index) => index < city.attractions.length,
                    ).length;
                    const foodDone = (footprintData.foods[city.id] || []).filter(
                      (index) => index < city.foods.length,
                    ).length;
                    return `
                      <article class="atlas-city-card${visited ? " is-lit" : ""}">
                        <button class="atlas-city-toggle" type="button" data-board-city="${city.id}" aria-pressed="${visited}" aria-label="${visited ? "取消" : "点亮"}${escapeHtml(city.name)}">
                          <span class="atlas-city-photo" style="background-image:url('${city.photo}')"></span>
                          <span class="atlas-city-body">
                            <small>${escapeHtml(city.region)} · ${escapeHtml(city.province)}</small>
                            <strong>${escapeHtml(city.name)}</strong>
                            <span>${attractionDone}/${city.attractions.length} 景 · ${foodDone}/${city.foods.length} 食</span>
                          </span>
                          <span class="atlas-pin">${visited ? "✓" : "+"}</span>
                        </button>
                        <button class="atlas-open-city" type="button" data-open-city="${city.id}">查看攻略 ↗</button>
                      </article>
                    `;
                  })
                  .join("")}
              </div>
            `
            : activeFootprintView === "sights"
              ? `
                <div class="atlas-toolbar">
                  <p>全部景点的旅行图鉴，点亮条件是你已经去过。</p>
                  <span>${visibleSights.filter(({ city, index }) => isCollected("attractions", city.id, index)).length}/${visibleSights.length} 已点亮</span>
                </div>
                <div class="atlas-item-grid">
                  ${visibleSights
                    .map(({ city, attraction, index }) => {
                      const lit = isCollected("attractions", city.id, index);
                      return `
                        <article class="atlas-item-card${lit ? " is-lit" : ""}">
                          <div class="atlas-item-photo">
                            <img class="atlas-item-image" src="${itemImage(city, "a", index)}" loading="lazy" alt="${escapeHtml(city.name)} ${escapeHtml(attraction.name)}">
                            <span>${escapeHtml(city.name)}</span>
                            <button class="atlas-state-button" type="button" data-board-track="attractions" data-board-city-id="${city.id}" data-board-index="${index}" aria-pressed="${lit}">${lit ? "✓ 去过" : "+ 打卡"}</button>
                          </div>
                          <div class="atlas-item-copy">
                            <small>${escapeHtml(attraction.type)} · ${escapeHtml(attraction.duration)}</small>
                            <h4>${escapeHtml(attraction.name)}</h4>
                            <span class="item-history-label">历史与看点</span>
                            <p>${escapeHtml(attraction.why)}</p>
                          </div>
                        </article>
                      `;
                    })
                    .join("")}
                </div>
              `
              : `
                <div class="atlas-toolbar">
                  <p>全部美食的味觉图鉴，吃过之后点亮卡片。</p>
                  <span>${visibleFoods.filter(({ city, index }) => isCollected("foods", city.id, index)).length}/${visibleFoods.length} 已点亮</span>
                </div>
                <div class="atlas-item-grid food-atlas-grid">
                  ${visibleFoods
                    .map(({ city, food, index }) => {
                      const lit = isCollected("foods", city.id, index);
                      return `
                        <article class="atlas-item-card food-atlas-card${lit ? " is-lit" : ""}">
                          <div class="atlas-item-photo">
                            <img class="atlas-item-image" src="${itemImage(city, "f", index)}" loading="lazy" alt="${escapeHtml(city.name)} ${escapeHtml(food.name)}">
                            <span>${escapeHtml(city.name)}</span>
                            <button class="atlas-state-button" type="button" data-board-track="foods" data-board-city-id="${city.id}" data-board-index="${index}" aria-pressed="${lit}">${lit ? "✓ 吃过" : "+ 吃过"}</button>
                          </div>
                          <div class="atlas-item-copy">
                            <small>${escapeHtml(food.type)}</small>
                            <h4>${escapeHtml(food.name)}</h4>
                            <span class="item-history-label">风味与由来</span>
                            <p>${escapeHtml(food.note)}</p>
                          </div>
                        </article>
                      `;
                    })
                    .join("")}
                </div>
              `
      }
    </section>
  `;
}

function openFootprintPanel(trigger = footprintButton) {
  footprintReturnFocus = trigger;
  renderFootprintPanel();
  footprintSheet.hidden = false;
  document.body.classList.add("is-sheet-open");
  footprintClose.focus();
}

function closeFootprintPanel(restoreFocus = true) {
  footprintSheet.hidden = true;
  document.body.classList.remove("is-sheet-open");
  if (restoreFocus) footprintReturnFocus.focus();
}

function openFoodPhoto(city, index, trigger) {
  const food = city.foods[index];
  if (!food) return;

  foodPhotoReturnFocus = trigger;
  foodPhotoImage.classList.remove("is-missing");
  foodPhotoImage.src = itemImage(city, "f", index);
  foodPhotoImage.alt = `${city.name}${food.name}美食照片`;
  foodPhotoTitle.textContent = food.name;
  foodPhotoCaption.textContent = `${city.name} · ${food.type}。${food.note}`;
  foodPhotoSheet.hidden = false;
  document.body.classList.add("is-sheet-open");
  foodPhotoClose.focus();
}

function closeFoodPhoto(restoreFocus = true) {
  if (foodPhotoSheet.hidden) return;
  foodPhotoSheet.hidden = true;
  foodPhotoImage.removeAttribute("src");
  foodPhotoImage.alt = "";
  document.body.classList.remove("is-sheet-open");
  if (restoreFocus) foodPhotoReturnFocus?.focus();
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
  regionResult.textContent = `${activeRegion === "全国" ? "全国" : activeRegion} ${count} 个目的地`;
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
    : `${cities.length} 个目的地，等你翻牌`;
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
    showToast("这个区域暂时没有目的地，换一个试试");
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
  activeCityView = "overview";
  saveState();

  isDrawing = false;
  drawButton.disabled = false;
  drawButton.querySelector(".button-label").textContent = "再抽一个目的地";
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
        <button
          class="visit-button${isVisited(city.id) ? " is-checked" : ""}"
          type="button"
          data-visit-city="${city.id}"
          aria-pressed="${isVisited(city.id)}"
        >
          <span class="visit-button-icon" aria-hidden="true">${isVisited(city.id) ? "✓" : "+"}</span>
          <span class="visit-button-label">${isVisited(city.id) ? "已去过这里" : "标记去过这里"}</span>
        </button>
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

  historyContent.innerHTML = `
    <section class="place-history-card">
      <span class="place-history-icon">史</span>
      <div>
        <p class="section-kicker">CITY HISTORY / 城市历史</p>
        <h3>${escapeHtml(city.name)}从哪里来</h3>
        <p>${escapeHtml(city.history)}</p>
      </div>
    </section>
    <div class="history-columns">
      <section class="history-list-card">
        <div class="history-list-heading">
          <span>景</span>
          <div><p class="section-kicker">SIGHTS & HISTORY</p><h3>景点背景</h3></div>
        </div>
        <div class="history-list">
          ${city.attractions
            .map(
              (attraction, index) => `
                <article class="history-entry">
                  <span>${String(index + 1).padStart(2, "0")}</span>
                  <div><strong>${escapeHtml(attraction.name)}</strong><p>${escapeHtml(attraction.why)}</p></div>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>
      <section class="history-list-card food-history-list">
        <div class="history-list-heading">
          <span>食</span>
          <div><p class="section-kicker">FOOD ORIGIN</p><h3>美食源流</h3></div>
        </div>
        <div class="history-list">
          ${city.foods
            .map(
              (food, index) => `
                <article class="history-entry">
                  <span>${String(index + 1).padStart(2, "0")}</span>
                  <div><strong>${escapeHtml(food.name)}</strong><p>${escapeHtml(food.note)}</p></div>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>
    </div>
    <p class="history-disclaimer">历史信息为旅行编辑整理，具体年代与史实以当地博物馆、文保单位及官方资料为准。</p>
  `;

  attractionList.innerHTML = city.attractions
    .map(
      (attraction, index) => `
        <article class="attraction-item">
          <div class="rank-number">${String(index + 1).padStart(2, "0")}</div>
          <div class="attraction-main">
            <span class="attraction-thumb" style="background-image:url('${itemImage(city, "a", index)}');background-position:${20 + index * 15}% center" aria-hidden="true"></span>
            <div class="attraction-content">
              <div class="attraction-label">
                <span>${escapeHtml(attraction.type)}</span>
                <span>建议 ${escapeHtml(attraction.duration)}</span>
              </div>
              <h3>${escapeHtml(attraction.name)}</h3>
              <div class="attraction-context">
                <span>历史与看点</span>
                <p>${escapeHtml(attraction.why)}</p>
              </div>
            </div>
          </div>
          <div class="attraction-action-stack">
            <div class="attraction-score">
              <strong>${attraction.score.toFixed(1)}</strong>
              <span>/ 10</span>
            </div>
            <button
              class="collection-check${isCollected("attractions", city.id, index) ? " is-checked" : ""}"
              type="button"
              data-track-category="attractions"
              data-city-id="${city.id}"
              data-track-index="${index}"
              aria-pressed="${isCollected("attractions", city.id, index)}"
              aria-label="标记景点 ${escapeHtml(attraction.name)}"
            >
              <span class="tick-box" aria-hidden="true">✓</span>
              <span class="check-label">${isCollected("attractions", city.id, index) ? "去过了" : "打卡"}</span>
            </button>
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
        <article class="food-card${isCollected("foods", city.id, index) ? " is-checked" : ""}" data-number="${String(index + 1).padStart(2, "0")}">
          <button
            class="food-photo"
            type="button"
            data-food-photo-index="${index}"
            aria-label="查看 ${escapeHtml(food.name)} 大图"
            aria-haspopup="dialog"
          >
            <img
              src="${itemImage(city, "f", index)}"
              alt=""
              loading="lazy"
              decoding="async"
            />
            <span class="food-photo-placeholder" aria-hidden="true">正在加载</span>
            <span class="food-photo-hint">查看大图 <b aria-hidden="true">↗</b></span>
          </button>
          <span class="food-type">${escapeHtml(food.type)}</span>
          <h3>${escapeHtml(food.name)}</h3>
          <div class="food-context">
            <span>风味与由来</span>
            <p>${escapeHtml(food.note)}</p>
          </div>
          <button
            class="collection-check food-check${isCollected("foods", city.id, index) ? " is-checked" : ""}"
            type="button"
            data-track-category="foods"
            data-city-id="${city.id}"
            data-track-index="${index}"
            aria-pressed="${isCollected("foods", city.id, index)}"
            aria-label="标记美食 ${escapeHtml(food.name)}"
          >
            <span class="tick-box" aria-hidden="true">✓</span>
            <span class="check-label">${isCollected("foods", city.id, index) ? "吃过了" : "吃过"}</span>
          </button>
        </article>
      `,
    )
    .join("");

  tripTip.textContent = city.tip;
  document.title = `${city.name}旅行攻略｜下一站 · 上上签`;
  setCityView(activeCityView);
  updateFootprintControls();
}

function setCityView(view) {
  activeCityView = view;
  cityViewTabs.querySelectorAll("[data-city-view]").forEach((button) => {
    const isActive = button.dataset.cityView === view;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-selected", String(isActive));
    button.tabIndex = isActive ? 0 : -1;
  });
  cityResult.querySelectorAll("[data-city-panel]").forEach((panel) => {
    panel.hidden = panel.dataset.cityPanel !== view;
  });
}

function renderRouteTabs(city) {
  routeTabs.innerHTML = city.routes
    .map(
      (route, index) => `
        <button
          id="routeTab${index}"
          class="route-tab${index === activeRouteIndex ? " is-active" : ""}"
          type="button"
          role="tab"
          aria-selected="${index === activeRouteIndex}"
          aria-controls="routeContent"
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

  routeContent.setAttribute("role", "tabpanel");
  routeContent.setAttribute("aria-labelledby", `routeTab${index}`);
  routeContent.innerHTML = `
    <article class="route-card">
      <div class="route-summary">
        <div class="route-summary-main">
          <span class="route-summary-label">${escapeHtml(route.label)} / DAY-BY-DAY</span>
          <h3>${escapeHtml(route.title)}</h3>
          <p>${escapeHtml(route.summary)}</p>
          <div class="route-facts" aria-label="行程强度">
            <span><strong>${route.days.length}</strong> 天</span>
            <span><strong>${route.stops.length}</strong> 个停靠点</span>
            <span>${escapeHtml(route.pace)}节奏</span>
          </div>
        </div>
        <span class="route-summary-watermark" aria-hidden="true">
          <strong>${String(route.days.length).padStart(2, "0")}</strong>
          <small>DAYS</small>
        </span>
        <div class="route-summary-bottom">
          <div class="route-tip">
            <strong>行前提醒</strong><br />
            ${escapeHtml(route.tip)}
          </div>
          <button class="route-copy-button" type="button" data-copy-route>
            复制这份行程
          </button>
        </div>
      </div>
      <div class="route-itinerary">
        ${route.days
          .map(
            (day) => `
              <section class="route-day" aria-label="第 ${day.day} 天">
                <header class="route-day-heading">
                  <span class="route-day-number">${String(day.day).padStart(2, "0")}</span>
                  <div>
                    <span class="route-day-kicker">DAY ${String(day.day).padStart(2, "0")}</span>
                    <h4>第 ${day.day} 天 · ${escapeHtml(day.title)}</h4>
                  </div>
                </header>
                <div class="route-timeline">
                  ${day.stops
                    .map(
                      (stop) => `
                        <div class="timeline-item">
                          <div class="timeline-time">${escapeHtml(stop.time)}</div>
                          <div class="timeline-main">
                            <h5>${escapeHtml(stop.place)}</h5>
                            <p>${escapeHtml(stop.note)}</p>
                          </div>
                        </div>
                      `,
                    )
                    .join("")}
                </div>
              </section>
            `,
          )
          .join("")}
      </div>
    </article>
  `;
}

function formatRouteAsText(city, route) {
  const days = route.days
    .map(
      (day) => `第 ${day.day} 天 · ${day.title}
${day.stops.map((item) => `${item.time}  ${item.place}\n${item.note}`).join("\n")}`,
    )
    .join("\n\n");

  return `【${city.name} · ${route.title}】
${route.label}｜${route.pace}节奏｜${route.stops.length} 个停靠点

${route.summary}

${days}

行前提醒：${route.tip}
来源：下一站 · 上上签`;
}

async function copyRoute(city, route) {
  const text = formatRouteAsText(city, route);
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (!copied) throw new Error("Copy was rejected");
    }
    return true;
  } catch {
    return false;
  }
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

cityHero.addEventListener("click", (event) => {
  const button = event.target.closest("[data-visit-city]");
  if (!button) return;
  const city = getCurrentCity();
  if (city && city.id === button.dataset.visitCity) toggleCityVisit(city);
});

attractionList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-track-category='attractions']");
  const city = getCurrentCity();
  if (!button || !city) return;
  toggleCollection(city, "attractions", Number(button.dataset.trackIndex));
});

foodGrid.addEventListener("click", (event) => {
  const photo = event.target.closest("[data-food-photo-index]");
  if (photo) {
    const city = getCurrentCity();
    if (city) {
      openFoodPhoto(city, Number(photo.dataset.foodPhotoIndex), photo);
    }
    return;
  }

  const button = event.target.closest("[data-track-category='foods']");
  const city = getCurrentCity();
  if (!button || !city) return;
  toggleCollection(city, "foods", Number(button.dataset.trackIndex));
});

foodGrid.addEventListener(
  "error",
  (event) => {
    if (event.target instanceof HTMLImageElement) {
      event.target.closest(".food-photo")?.classList.add("is-missing");
    }
  },
  true,
);

foodPhotoClose.addEventListener("click", () => closeFoodPhoto());
foodPhotoSheet.addEventListener("click", (event) => {
  if (event.target === foodPhotoSheet) closeFoodPhoto();
});
foodPhotoImage.addEventListener("error", () => {
  foodPhotoImage.classList.add("is-missing");
});
foodPhotoImage.addEventListener("load", () => {
  foodPhotoImage.classList.remove("is-missing");
});

cityViewTabs.addEventListener("click", (event) => {
  const button = event.target.closest("[data-city-view]");
  if (!button) return;
  setCityView(button.dataset.cityView);
  cityViewTabs.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "auto"
      : "smooth",
    block: "start",
  });
});

cityViewTabs.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  const views = ["overview", "history", "sights", "routes", "foods"];
  const direction = event.key === "ArrowRight" ? 1 : -1;
  const currentIndex = views.indexOf(activeCityView);
  const nextView = views[(currentIndex + direction + views.length) % views.length];
  setCityView(nextView);
  cityViewTabs.querySelector(`[data-city-view="${nextView}"]`)?.focus();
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

routeContent.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-copy-route]");
  const city = getCurrentCity();
  if (!button || !city) return;

  const route = city.routes[activeRouteIndex];
  if (!route) return;

  const originalLabel = button.textContent;
  button.disabled = true;
  button.textContent = "正在复制";
  const copied = await copyRoute(city, route);
  button.textContent = copied ? "已复制" : "复制失败";
  showToast(copied ? "行程已复制，可以直接发给同行人" : "复制失败，请长按页面内容手动复制");
  window.setTimeout(() => {
    button.disabled = false;
    button.textContent = originalLabel;
  }, 1800);
});

installButton.addEventListener("click", openInstallHelp);
footprintButton.addEventListener("click", () => openFootprintPanel(footprintButton));
heroFootprintButton.addEventListener("click", () => openFootprintPanel(heroFootprintButton));
footprintClose.addEventListener("click", () => closeFootprintPanel());
footprintSheet.addEventListener("click", (event) => {
  if (event.target === footprintSheet) closeFootprintPanel();
});
footprintContent.addEventListener("click", (event) => {
  const viewButton = event.target.closest("[data-atlas-view]");
  if (viewButton) {
    activeFootprintView = viewButton.dataset.atlasView;
    renderFootprintPanel();
    return;
  }

  const regionButton = event.target.closest("[data-atlas-region]");
  if (regionButton) {
    activeBoardRegion = regionButton.dataset.atlasRegion;
    if (activeFootprintView === "overview") activeFootprintView = "regions";
    renderFootprintPanel();
    return;
  }

  const regionShortcut = event.target.closest("[data-atlas-region-shortcut]");
  if (regionShortcut) {
    activeBoardRegion = regionShortcut.dataset.atlasRegionShortcut;
    activeFootprintView = "regions";
    renderFootprintPanel();
    return;
  }

  const boardCityButton = event.target.closest("[data-board-city]");
  if (boardCityButton) {
    const city = cities.find((item) => item.id === boardCityButton.dataset.boardCity);
    if (city) toggleCityVisit(city);
    return;
  }

  const boardTrackButton = event.target.closest("[data-board-track]");
  if (boardTrackButton) {
    const city = cities.find(
      (item) => item.id === boardTrackButton.dataset.boardCityId,
    );
    if (city) {
      toggleCollection(
        city,
        boardTrackButton.dataset.boardTrack,
        Number(boardTrackButton.dataset.boardIndex),
      );
    }
    return;
  }

  const openButton = event.target.closest("[data-open-city]");
  if (!openButton) return;
  const city = cities.find((item) => item.id === openButton.dataset.openCity);
  if (!city) return;

  currentCityId = city.id;
  activeRouteIndex = 0;
  activeCityView = "overview";
  saveState();
  closeFootprintPanel(false);
  updateDrawScreen(city, " · 已点亮目的地");
  drawButton.querySelector(".button-label").textContent = "再抽一个目的地";
  renderCity(city);
  requestAnimationFrame(() => {
    cityResult.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  });
});

sheetClose.addEventListener("click", closeInstallHelp);
sheetDone.addEventListener("click", closeInstallHelp);
installSheet.addEventListener("click", (event) => {
  if (event.target === installSheet) closeInstallHelp();
});

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  if (!foodPhotoSheet.hidden) {
    closeFoodPhoto();
    return;
  }
  if (!footprintSheet.hidden) {
    closeFootprintPanel();
    return;
  }
  if (!installSheet.hidden) closeInstallHelp();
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
  let isRefreshingForUpdate = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (isRefreshingForUpdate) return;
    isRefreshingForUpdate = true;
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js", { scope: "./" })
      .then((registration) => registration.update())
      .catch(() => {
        // Offline support is progressive and not required for the core experience.
      });
  });
}

renderRegions();
updateInstallButton();
updateFootprintControls();
document.querySelector("#totalDestinationCount").textContent = String(cities.length);

if (currentCityId) {
  const savedCity = getCurrentCity();
  if (savedCity) {
    updateDrawScreen(savedCity, " · 上次抽中");
    drawButton.querySelector(".button-label").textContent = "再抽一个目的地";
    renderCity(savedCity);
  }
}

if (navigator.userAgent.includes("jsdom")) {
  document.documentElement.dataset.testReady = "true";
}
