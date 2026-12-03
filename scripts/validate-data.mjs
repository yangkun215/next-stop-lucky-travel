import { access, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { cities, regions } from "../data.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];

if (cities.length !== 83) errors.push(`Expected 83 destinations, received ${cities.length}.`);

const ids = new Set();
const names = new Set();
const expectedRegions = regions.filter((region) => region !== "全国");
const actualRegions = new Set(cities.map((city) => city.region));

for (const region of expectedRegions) {
  if (!actualRegions.has(region)) errors.push(`Missing region: ${region}.`);
}

for (const city of cities) {
  if (ids.has(city.id)) errors.push(`Duplicate city id: ${city.id}.`);
  if (names.has(city.name)) errors.push(`Duplicate city name: ${city.name}.`);
  ids.add(city.id);
  names.add(city.name);

  const requiredStrings = [
    "name",
    "en",
    "province",
    "region",
    "accent",
    "soft",
    "photo",
    "oneLiner",
    "intro",
    "stay",
    "tip",
  ];

  for (const key of requiredStrings) {
    if (typeof city[key] !== "string" || city[key].trim() === "") {
      errors.push(`${city.id}: missing ${key}.`);
    }
  }

  if (!expectedRegions.includes(city.region)) {
    errors.push(`${city.id}: invalid region ${city.region}.`);
  }

  if (!city.verdict || city.verdict.score < 1 || city.verdict.score > 5) {
    errors.push(`${city.id}: verdict score must be between 1 and 5.`);
  }

  if (typeof city.history !== "string" || city.history.length < 20) {
    errors.push(`${city.id}: destination history is missing or too short.`);
  }

  if (!Array.isArray(city.tags) || city.tags.length < 3) {
    errors.push(`${city.id}: expected at least 3 tags.`);
  }

  if (!Array.isArray(city.attractions) || city.attractions.length < 3) {
    errors.push(`${city.id}: expected at least 3 ranked attractions.`);
  } else {
    for (const attraction of city.attractions) {
      if (
        !attraction.name ||
        !attraction.type ||
        !attraction.duration ||
        !attraction.why ||
        attraction.score < 0 ||
        attraction.score > 10
      ) {
        errors.push(`${city.id}: invalid attraction ${attraction.name || "(unnamed)"}.`);
      }
    }
  }

  if (!Array.isArray(city.foods) || city.foods.length < 3) {
    errors.push(`${city.id}: expected at least 3 foods.`);
  }

  if (!Array.isArray(city.routes) || city.routes.length !== 3) {
    errors.push(`${city.id}: expected 1-day, 3-day and 5-day routes.`);
  } else {
    const expectedLabels = ["1天", "3天", "5天"];
    if (city.routes.some((route, index) => route.label !== expectedLabels[index])) {
      errors.push(`${city.id}: route labels must be 1天 / 3天 / 5天.`);
    }
    for (const [routeIndex, route] of city.routes.entries()) {
      if (!route.label || !route.title || !route.summary || !route.tip) {
        errors.push(`${city.id}: route is missing summary fields.`);
      }
      if (!Array.isArray(route.stops) || route.stops.length < 4) {
        errors.push(`${city.id}: ${route.label || "route"} needs at least 4 stops.`);
      }
      const expectedDays = [1, 3, 5][routeIndex];
      if (!Array.isArray(route.days) || route.days.length !== expectedDays) {
        errors.push(`${city.id}: ${route.label || "route"} needs ${expectedDays} day plans.`);
        continue;
      }
      for (const [dayIndex, day] of route.days.entries()) {
        if (day.day !== dayIndex + 1 || !day.title) {
          errors.push(`${city.id}: ${route.label} has an invalid day ${dayIndex + 1}.`);
        }
        if (!Array.isArray(day.stops) || day.stops.length < 1) {
          errors.push(`${city.id}: ${route.label} day ${dayIndex + 1} has no stops.`);
          continue;
        }
        for (const stop of day.stops) {
          if (!stop.time || !stop.place || !stop.note) {
            errors.push(
              `${city.id}: ${route.label} day ${dayIndex + 1} has an incomplete stop.`,
            );
          }
        }
      }
    }
  }

  try {
    await access(path.resolve(root, city.photo.replace(/^\.\//, "")));
  } catch {
    errors.push(`${city.id}: photo not found at ${city.photo}.`);
  }

  for (let index = 0; index < city.attractions.length; index += 1) {
    const imagePath = path.resolve(
      root,
      "assets",
      "items",
      `${city.id}-a-${index + 1}.jpg`,
    );
    try {
      const image = await stat(imagePath);
      if (image.size < 2_000) {
        errors.push(`${city.id}: attraction image ${index + 1} is suspiciously small.`);
      }
    } catch {
      errors.push(`${city.id}: attraction image missing for index ${index}.`);
    }
  }

  for (let index = 0; index < city.foods.length; index += 1) {
    const imagePath = path.resolve(
      root,
      "assets",
      "items",
      `${city.id}-f-${index + 1}.jpg`,
    );
    try {
      const image = await stat(imagePath);
      if (image.size < 2_000) {
        errors.push(`${city.id}: food image ${index + 1} is suspiciously small.`);
      }
    } catch {
      errors.push(`${city.id}: food image missing for index ${index}.`);
    }
  }
}

const wuhu = cities.find((city) => city.id === "wuhu");
if (!wuhu) {
  errors.push("Wuhu sample is required.");
} else {
  const wuhuAttractions = wuhu.attractions.map((item) => item.name).join(" ");
  const wuhuFoods = wuhu.foods.map((item) => item.name).join(" ");
  for (const keyword of ["方特", "古镇", "滨江公园"]) {
    if (!wuhuAttractions.includes(keyword)) errors.push(`Wuhu attractions missing ${keyword}.`);
  }
  for (const keyword of ["麻辣烫", "渣肉饭", "赤豆酒酿", "红皮鸭子"]) {
    if (!wuhuFoods.includes(keyword)) errors.push(`Wuhu foods missing ${keyword}.`);
  }
}

const manifest = JSON.parse(
  await readFile(path.resolve(root, "manifest.webmanifest"), "utf8"),
);
if (manifest.display !== "standalone") errors.push("Manifest must use standalone display mode.");
if (manifest.start_url !== "./") errors.push("Manifest start_url must be relative.");
if (!Array.isArray(manifest.icons) || manifest.icons.length < 2) {
  errors.push("Manifest must include install icons.");
}

if (errors.length) {
  console.error(errors.map((error) => `- ${error}`).join("\n"));
  process.exit(1);
}

console.log(
  `Validated ${cities.length} cities across ${expectedRegions.length} regions; all required content and assets are present.`,
);
