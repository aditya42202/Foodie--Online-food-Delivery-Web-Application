import restaurantImageMap from './restaurant-image-map.json';
import { resolveFoodImage } from './foodImageAssets';

const restaurantImageFiles = import.meta.glob('../assets/images/restaurants/**/*', {
  eager: true,
  query: '?url',
  import: 'default',
});

export function resolveRestaurantImage(imagePath) {
  if (!imagePath) return '';
  const resolved = restaurantImageFiles[`../assets/images/restaurants/${imagePath}`];
  if (!resolved && import.meta.env.DEV) {
    console.error(`Restaurant image path is missing: src/assets/images/restaurants/${imagePath}`);
  }
  return resolved || '';
}

export function getRestaurantAssets(id) {
  const assets = restaurantImageMap[id];
  if (!assets && import.meta.env.DEV) console.error(`No image mapping for restaurant ${id}`);
  return assets ? {
    logo: resolveRestaurantImage(assets.logo),
    banner: resolveRestaurantImage(assets.banner),
    gallery: (assets.gallery || []).map((imagePath) => imagePath.startsWith('food/')
      ? resolveFoodImage(imagePath.slice('food/'.length))
      : resolveRestaurantImage(imagePath)).filter(Boolean),
  } : { logo: '', banner: '', gallery: [] };
}
