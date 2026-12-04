import foodImageMap from './food-image-map.json';

const foodImageFiles = import.meta.glob('../assets/images/food/**/*', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function resolveFoodImage(imagePath) {
  if (!imagePath) return '';
  const resolved = foodImageFiles[`../assets/images/food/${imagePath}`];
  if (!resolved && import.meta.env.DEV) {
    console.error(`Food image path is missing: src/assets/images/food/${imagePath}`);
  }
  return resolved || '';
}

export function getFoodImageFallback(category) {
  const entry = Object.entries(foodImageMap).find(([key, image]) =>
    key.startsWith(`${category}:`) && image.image);
  return entry ? resolveFoodImage(entry[1].image) : '';
}
