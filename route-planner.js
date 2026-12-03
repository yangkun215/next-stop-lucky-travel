const stop = (time, place, note) => ({ time, place, note });

const DAY_THEMES = ["核心初见", "经典纵深", "城市补漏", "周边慢游", "从容返程"];
const PACE_LABELS = { 1: "轻松", 3: "适中", 5: "松弛" };

function normalizePlaceText(value) {
  return value
    .replace(/旅游区|风景区|景区|博物院|博物馆/g, "")
    .replace(/\s+/g, "");
}

function isPlaceMentioned(routeText, placeName) {
  const normalizedName = normalizePlaceText(placeName);
  if (routeText.includes(normalizedName)) return true;
  return normalizedName
    .split(/与|和|及|·|、/)
    .some((part) => part.length >= 2 && routeText.includes(part));
}

function buildDays(stops, duration) {
  const grouped = Array.from({ length: duration }, () => []);

  for (const item of stops) {
    const match = /^D(\d+)\s*(.*)$/i.exec(item.time);
    const day = match ? Number(match[1]) : 1;
    const normalizedStop = {
      ...item,
      time: match ? match[2] : item.time,
    };
    if (day >= 1 && day <= duration) {
      grouped[day - 1].push(normalizedStop);
    }
  }

  return grouped.map((dayStops, index) => ({
    day: index + 1,
    title: DAY_THEMES[index],
    stops: dayStops,
  }));
}

function withDayPlan(route, duration) {
  const stops = route.stops.filter((item) => item.place && item.time);
  return {
    ...route,
    stops,
    days: buildDays(stops, duration),
    pace: PACE_LABELS[duration],
  };
}

export function buildRouteOptions(city) {
  const oneDaySource =
    city.routes.find((route) => route.label.includes("1日")) || city.routes[0];
  const multiDaySource =
    city.routes.find((route) => route.label.includes("2日")) || city.routes[1];

  const mentionedText = normalizePlaceText(
    multiDaySource.stops
      .map((item) => `${item.place} ${item.note}`)
      .join(" "),
  );
  const remainingAttractions = city.attractions.filter(
    (attraction) => !isPlaceMentioned(mentionedText, attraction.name),
  );
  const remainingFoods = city.foods.filter(
    (food) => !isPlaceMentioned(mentionedText, food.name),
  );

  const nextAttraction = (fallbackPlace, fallbackNote) => {
    const attraction = remainingAttractions.shift();
    return attraction
      ? { place: attraction.name, note: attraction.why }
      : { place: fallbackPlace, note: fallbackNote };
  };

  const nextFood = (fallbackPlace, fallbackNote) => {
    const food = remainingFoods.shift();
    return food
      ? {
          place: food.name,
          note: `${food.note} 适合放在这天作为一顿有地方感的补给。`,
        }
      : { place: fallbackPlace, note: fallbackNote };
  };

  const dayThreeMorning = nextAttraction(
    `${city.name}街区补漏`,
    "留给前两天没来得及看的街区与小型目的地。",
  );
  const dayThreeLunch = nextFood(
    "本地口碑小店",
    "不用执着网红榜单，就近找一家本地人多的店。",
  );
  const dayThreeAfternoon = nextAttraction(
    `${city.name}城市慢行`,
    "按体力选择河边、老城或公园，不额外赶大景点。",
  );

  const oneDay = withDayPlan({ ...oneDaySource, label: "1天" }, 1);

  const threeDay = withDayPlan(
    {
      label: "3天",
      title: `${city.name}三日深度`,
      summary:
        "前两天看核心景观，第三天留给补漏、周边和更完整的城市体验。",
      tip: city.tip,
      stops: [
        ...multiDaySource.stops,
        stop("D3 09:00", dayThreeMorning.place, dayThreeMorning.note),
        stop("D3 13:30", dayThreeLunch.place, dayThreeLunch.note),
        stop("D3 16:30", dayThreeAfternoon.place, dayThreeAfternoon.note),
      ],
    },
    3,
  );

  const dayFourMorning = nextAttraction(
    `${city.name}周边半日`,
    "从城市核心向外走一小步，根据天气和交通选择一个近郊方向。",
  );
  const dayFourLunch = nextFood(
    "本地市场午餐",
    "逛一次菜市场或社区商圈，用一顿平价午餐认识城市日常。",
  );
  const dayFourEvening = nextAttraction(
    "城市生活街区",
    "避开主景区，慢慢逛书店、咖啡馆和居民街巷。",
  );
  const dayFiveBreakfast = nextFood(
    "住处附近早餐",
    "最后一天不跨城觅食，把早餐留给附近的老店。",
  );
  const dayFiveMorning = nextAttraction(
    "伴手礼与老城补漏",
    "只补一个最想去的小点，其余时间留给伴手礼和返程准备。",
  );

  const fiveDay = withDayPlan(
    {
      label: "5天",
      title: `${city.name}五日慢游`,
      summary:
        "三天核心之后，再加入城市漫游、周边方向和慢节奏收尾。",
      tip: `${city.tip} 长途移动尽量放在上午，最后一天至少留出两小时返程余量。`,
      stops: [
        ...threeDay.stops,
        stop("D4 09:00", dayFourMorning.place, dayFourMorning.note),
        stop("D4 13:30", dayFourLunch.place, dayFourLunch.note),
        stop("D4 17:30", dayFourEvening.place, dayFourEvening.note),
        stop("D5 08:30", dayFiveBreakfast.place, dayFiveBreakfast.note),
        stop("D5 10:30", dayFiveMorning.place, dayFiveMorning.note),
        stop("D5 14:30", "整理行装与返程", "预留交通、退房与前往车站或机场的时间。"),
      ],
    },
    5,
  );

  return [oneDay, threeDay, fiveDay];
}
