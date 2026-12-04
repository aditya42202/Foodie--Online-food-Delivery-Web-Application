const names = [
  'The Pizza Yard', 'Burger Barn', 'Wok & Roll', 'Royal Biryani', 'Sweet Spot',
  'Punjabi Tadka', 'South Spice', 'The Chinese Wok', 'Rolls Junction', 'Momos House',
  'Kebab Express', 'Sharma Chaat Corner', 'Healthy Bites', 'Cake Studio', 'Coffee Culture',
  'The Thali House', 'Pasta Palace', 'Grill Masters', 'Dosa Point', 'Sandwich Hub',
  'Paratha Junction', 'Biryani Blues', 'Tandoori Nights', 'Ice Cream World', 'Food Factory',
  'Chai Sutta Cafe', 'Dhaba Express', 'Sweet Cravings', 'The Meal Box', 'Family Feast',
];

const cuisines = [
  'Pizza, Italian', 'Burgers, American', 'Chinese, Asian', 'Biryani, Mughlai', 'Desserts, Beverages',
  'North Indian, Punjabi', 'South Indian, Dosa', 'Chinese, Noodles', 'Rolls, Street Food', 'Momos, Chinese',
  'Kebab, Tandoori', 'Chaat, Street Food', 'Healthy, Salads', 'Bakery, Cakes', 'Cafe, Beverages',
  'North Indian, Thali', 'Pasta, Italian', 'Grill, Continental', 'South Indian, Breakfast', 'Sandwich, Fast Food',
  'Paratha, North Indian', 'Biryani, Hyderabadi', 'Tandoori, Kebab', 'Ice Cream, Desserts', 'Fast Food, Snacks',
  'Cafe, Tea', 'Dhaba, North Indian', 'Desserts, Bakery', 'Thali, Family Meals', 'Multi Cuisine, Family',
];

import { getRestaurantAssets } from './restaurantImageAssets';

const restaurants = names.map((name, index) => {
  const id = index + 1;
  const assets = getRestaurantAssets(id);
  return {
    id,
    name,
    cuisine: cuisines[index],
    rating: Number((4.3 + ((id * 7) % 7) / 10).toFixed(1)),
    reviewsCount: 120 + id * 37,
    deliveryTime: `${18 + (id % 5) * 5}-${28 + (id % 6) * 5} min`,
    deliveryTimeMinutes: 18 + (id % 5) * 5,
    minOrder: 199 + (id % 4) * 50,
    deliveryCharge: id % 5 === 0 ? 50 : id % 3 === 0 ? 30 : 40,
    featured: id === 1 || id === 2 || id === 4 || id === 6 || id === 14 || id === 19 || id === 30,
    popular: id % 3 !== 0,
    newlyAdded: id > 24,
    isOpen: id !== 10 && id !== 24,
    status: id === 10 || id === 24 ? 'Temporarily Unavailable' : 'Open',
    verified: id !== 27,
    ownerEmail: id === 1 ? 'owner@foodie.demo' : `owner${id}@foodie.demo`,
    distance: `${(0.8 + id * 0.23).toFixed(1)} km`,
    openingTime: '09:30 AM',
    closingTime: '11:30 PM',
    workingDays: 'Mon–Sun',
    hours: '09:30 AM – 11:30 PM',
    address: `${100 + id * 7}, Foodie Avenue, Central City`,
    city: 'New Delhi',
    contact: `+91 98765 ${String(10000 + id * 317).slice(-5)}`,
    ...assets,
    image: assets.banner,
    description: `${name} serves freshly prepared ${cuisines[index].split(',')[0].toLowerCase()} favourites with warm, reliable service.`,
  };
});

export default restaurants;
