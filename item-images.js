const exactImages = {
  "beijing:a:2": "./assets/items/beijing-a-3.jpg",
  "beijing:a:3": "./assets/items/beijing-a-4.jpg",
  "beijing:a:4": "./assets/items/beijing-a-5.jpg",
  "beijing:f:2": "./assets/items/beijing-f-3.jpg",
  "beijing:f:3": "./assets/items/beijing-f-4.jpg",
  "beijing:f:4": "./assets/items/beijing-f-5.jpg",
};

export function itemImage(city, kind, index) {
  return exactImages[`${city.id}:${kind}:${index}`] || city.photo;
}
