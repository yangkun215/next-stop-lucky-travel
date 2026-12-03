import { cities, regions } from "./data.js";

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
const attractionList = document.querySelector("#attractionList");
const routeTabs = document.querySelector("#routeTabs");
const routeContent = document.querySelector("#routeContent");
const foodGrid = document.querySelector("#foodGrid");
const tripTip = document.querySelector("#tripTip");
const redrawButton = document.querySelector("#redrawButton");
const emptyState = document.querySelector("#emptyState");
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

const stored = readStorage();
let activeRegion = regions.includes(stored?.region) ? stored.region : "全国";
let currentCityId = cities.some((city) => city.id === stored?.cityId) ? stored.cityId : null;
let activeRouteIndex = 0;
let isDrawing = false;
let deferredInstallPrompt = null;
let toastTimer = null;
let previousUnlocked = null;
let footprintData = readFootprints();
let footprintReturnFocus = footprintButton;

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
    showToast(`已取消 ${city.name} 城市打卡`);
  } else {
    footprintData.cities[city.id] = { visitedAt: Date.now() };
    showToast(`点亮一座城：${city.name} +1`);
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
  previousUnlocked = announceNewAchievements(previousUnlocked);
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

function getAchievements(stats) {
  const wuhu = cities.find((city) => city.id === "wuhu");
  const wuhuAttractions = wuhu
    ? (footprintData.attractions.wuhu || []).filter(
        (index) => index < wuhu.attractions.length,
      ).length
    : 0;
  const wuhuFoods = wuhu
    ? (footprintData.foods.wuhu || []).filter((index) => index < wuhu.foods.length).length
    : 0;
  const wuhuComplete =
    wuhu &&
    isVisited("wuhu") &&
    wuhuAttractions === wuhu.attractions.length &&
    wuhuFoods === wuhu.foods.length;

  return [
    {
      id: "first-city",
      title: "第一枚邮戳",
      description: "打卡第一座城市",
      icon: "启",
      current: stats.cityCount,
      goal: 1,
    },
    {
      id: "three-cities",
      title: "三城故事",
      description: "累计打卡 3 座城市",
      icon: "三",
      current: stats.cityCount,
      goal: 3,
    },
    {
      id: "city-collector",
      title: "城市收藏家",
      description: "累计打卡 8 座城市",
      icon: "城",
      current: stats.cityCount,
      goal: 8,
    },
    {
      id: "region-explorer",
      title: "区域探索者",
      description: "城市足迹覆盖 3 个区域",
      icon: "界",
      current: stats.regionCount,
      goal: 3,
    },
    {
      id: "all-regions",
      title: "走遍七大区",
      description: "每个区域至少打卡一座城市",
      icon: "七",
      current: stats.regionCount,
      goal: 7,
    },
    {
      id: "site-hunter",
      title: "景点猎人",
      description: "累计打卡 10 个景点",
      icon: "景",
      current: stats.attractionCount,
      goal: 10,
    },
    {
      id: "deep-traveler",
      title: "深度游客",
      description: "累计打卡 30 个景点",
      icon: "游",
      current: stats.attractionCount,
      goal: 30,
    },
    {
      id: "food-radar",
      title: "美食雷达",
      description: "累计品尝 10 种推荐美食",
      icon: "食",
      current: stats.foodCount,
      goal: 10,
    },
    {
      id: "food-city",
      title: "吃遍一城",
      description: "吃完全部美食推荐，哪怕只有一座城",
      icon: "吃",
      current: cities.filter(
        (city) =>
          (footprintData.foods[city.id] || []).filter(
            (index) => index < city.foods.length,
          ).length === city.foods.length,
      ).length,
      goal: 1,
    },
    {
      id: "city-master",
      title: "一城通关",
      description: "完成一座城市的全部景点与美食",
      icon: "满",
      current: stats.completedCityCount,
      goal: 1,
    },
    {
      id: "wuhu-master",
      title: "芜湖通关",
      description: "点亮芜湖并完成全部景点与美食",
      icon: "芜",
      current: wuhuComplete ? 1 : 0,
      goal: 1,
    },
    {
      id: "china-traveler",
      title: "全国旅人",
      description: "点亮全部 36 座城市",
      icon: "国",
      current: stats.cityCount,
      goal: stats.totalCities,
    },
  ].map((achievement) => ({
    ...achievement,
    unlocked: achievement.current >= achievement.goal,
    progress: Math.min(achievement.current / achievement.goal, 1),
  }));
}

function announceNewAchievements(previous) {
  const achievements = getAchievements(getFootprintStats());
  const unlocked = new Set(
    achievements.filter((achievement) => achievement.unlocked).map((achievement) => achievement.id),
  );

  if (previous) {
    const newlyUnlocked = achievements.filter(
      (achievement) => achievement.unlocked && !previous.has(achievement.id),
    );
    if (newlyUnlocked.length === 1) {
      showToast(`成就解锁：${newlyUnlocked[0].title}`);
    } else if (newlyUnlocked.length > 1) {
      showToast(`一次解锁 ${newlyUnlocked.length} 个旅行成就`);
    }
  }

  return unlocked;
}

function updateFootprintControls() {
  const stats = getFootprintStats();
  footprintCount.textContent = String(stats.cityCount);
  heroFootprintMeta.textContent = `${stats.cityCount} 座城市 · 12 枚徽章`;
  footprintButton.setAttribute(
    "aria-label",
    `我的旅行成就，已打卡 ${stats.cityCount} 座城市`,
  );

  document.querySelectorAll("[data-visit-city]").forEach((button) => {
    const visited = isVisited(button.dataset.visitCity);
    button.classList.toggle("is-checked", visited);
    button.setAttribute("aria-pressed", String(visited));
    const label = button.querySelector(".visit-button-label");
    if (label) label.textContent = visited ? "已去过这座城市" : "标记去过这座城市";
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
  const achievements = getAchievements(stats);
  const unlockedCount = achievements.filter((achievement) => achievement.unlocked).length;
  const visitedCities = Object.entries(footprintData.cities)
    .map(([id, details]) => ({
      city: cities.find((item) => item.id === id),
      details,
    }))
    .filter((entry) => entry.city)
    .sort((a, b) => (b.details.visitedAt || 0) - (a.details.visitedAt || 0));

  footprintContent.innerHTML = `
    <section class="pass-overview" aria-label="旅行完成度">
      <div class="pass-ring" style="--pass-progress:${stats.overall * 3.6}deg">
        <div>
          <strong>${stats.overall}%</strong>
          <span>总完成度</span>
        </div>
      </div>
      <div class="pass-copy">
        <p>YOUR TRAVEL SCORE</p>
        <h3>${stats.cityCount ? `已经点亮 ${stats.cityCount} 座城市` : "下一站，从第一枚邮戳开始"}</h3>
        <span>城市、景点和美食都会计入旅行成就。</span>
      </div>
    </section>

    <div class="pass-stats">
      <div><strong>${stats.cityCount}<small>/${stats.totalCities}</small></strong><span>城市</span></div>
      <div><strong>${stats.attractionCount}<small>/${stats.totalAttractions}</small></strong><span>景点</span></div>
      <div><strong>${stats.foodCount}<small>/${stats.totalFoods}</small></strong><span>美食</span></div>
      <div><strong>${stats.regionCount}<small>/7</small></strong><span>区域</span></div>
    </div>

    <section class="badge-section" aria-labelledby="badgeTitle">
      <div class="badge-heading">
        <div>
          <p class="section-kicker">ACHIEVEMENT WALL</p>
          <h3 id="badgeTitle">成就徽章</h3>
        </div>
        <span>${unlockedCount}/${achievements.length} 已解锁</span>
      </div>
      <div class="badge-grid">
        ${achievements
          .map(
            (achievement) => `
              <article class="badge-card${achievement.unlocked ? " is-unlocked" : ""}">
                <div class="badge-icon">${escapeHtml(achievement.icon)}</div>
                <div class="badge-copy">
                  <strong>${escapeHtml(achievement.title)}</strong>
                  <p>${escapeHtml(achievement.description)}</p>
                  <div class="badge-progress" aria-hidden="true">
                    <span style="width:${Math.round(achievement.progress * 100)}%"></span>
                  </div>
                  <small>${achievement.unlocked ? "UNLOCKED" : `${Math.min(achievement.current, achievement.goal)} / ${achievement.goal}`}</small>
                </div>
              </article>
            `,
          )
          .join("")}
      </div>
    </section>

    <section class="visited-section" aria-labelledby="visitedTitle">
      <div class="badge-heading">
        <div>
          <p class="section-kicker">RECENT STAMPS</p>
          <h3 id="visitedTitle">最近打卡</h3>
        </div>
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
          : `<div class="visited-empty">
              <strong>还没有城市邮戳</strong>
              <p>抽到一座城市后，在封面里点击“标记去过这座城市”。</p>
            </div>`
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
        <button
          class="visit-button${isVisited(city.id) ? " is-checked" : ""}"
          type="button"
          data-visit-city="${city.id}"
          aria-pressed="${isVisited(city.id)}"
        >
          <span class="visit-button-icon" aria-hidden="true">${isVisited(city.id) ? "✓" : "+"}</span>
          <span class="visit-button-label">${isVisited(city.id) ? "已去过这座城市" : "标记去过这座城市"}</span>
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
          <span class="food-type">${escapeHtml(food.type)}</span>
          <h3>${escapeHtml(food.name)}</h3>
          <p>${escapeHtml(food.note)}</p>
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
  updateFootprintControls();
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
  const button = event.target.closest("[data-track-category='foods']");
  const city = getCurrentCity();
  if (!button || !city) return;
  toggleCollection(city, "foods", Number(button.dataset.trackIndex));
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
footprintButton.addEventListener("click", () => openFootprintPanel(footprintButton));
heroFootprintButton.addEventListener("click", () => openFootprintPanel(heroFootprintButton));
footprintClose.addEventListener("click", () => closeFootprintPanel());
footprintSheet.addEventListener("click", (event) => {
  if (event.target === footprintSheet) closeFootprintPanel();
});
footprintContent.addEventListener("click", (event) => {
  const button = event.target.closest("[data-open-city]");
  if (!button) return;
  const city = cities.find((item) => item.id === button.dataset.openCity);
  if (!city) return;

  currentCityId = city.id;
  activeRouteIndex = 0;
  saveState();
  closeFootprintPanel(false);
  updateDrawScreen(city, " · 已打卡城市");
  drawButton.querySelector(".button-label").textContent = "再抽一座城市";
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
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(() => {
      // Offline support is progressive and not required for the core experience.
    });
  });
}

renderRegions();
updateInstallButton();
updateFootprintControls();
previousUnlocked = announceNewAchievements(null);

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
