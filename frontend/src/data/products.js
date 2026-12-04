import restaurants from './restaurants.js';
import foodImageMap from './food-image-map.json';
import { getFoodImageFallback, resolveFoodImage } from './foodImageAssets';

const catalog = [
  ['Pizza', 'Margherita', ['Classic Margherita', 'Farmhouse', 'Cheese Burst', 'Peppy Paneer', 'Veggie Supreme']],
  ['Burger', 'Burgers', ['Veg Burger', 'Cheese Burger', 'Aloo Tikki', 'Double Patty', 'Paneer Burger']],
  ['Biryani', 'Biryani', ['Veg Biryani', 'Chicken Biryani', 'Hyderabadi Biryani', 'Paneer Biryani', 'Egg Biryani']],
  ['Chinese', 'Chinese', ['Chilli Chicken', 'Schezwan Noodles', 'Manchurian', 'Spring Rolls', 'Fried Rice']],
  ['North Indian', 'Curry', ['Paneer Butter Masala', 'Dal Makhani', 'Chole Masala', 'Veg Kadai', 'Chicken Curry']],
  ['South Indian', 'Breakfast', ['Masala Dosa', 'Idli Sambar', 'Vada', 'Uttapam', 'Onion Rava Dosa']],
  ['Momos', 'Momos', ['Steamed Veg Momos', 'Tandoori Momos', 'Chicken Momos', 'Paneer Momos', 'Kurkure Momos']],
  ['Sandwich', 'Sandwich', ['Grilled Cheese', 'Paneer Tikka Sandwich', 'Club Sandwich', 'Corn Sandwich', 'Veg Toastie']],
  ['Rolls', 'Rolls', ['Chicken Kathi Roll', 'Paneer Roll', 'Egg Roll', 'Double Roll', 'Veg Spring Roll']],
  ['Pasta', 'Pasta', ['Arrabbiata Pasta', 'White Sauce Pasta', 'Pink Sauce Pasta', 'Pesto Pasta', 'Creamy Mushroom Pasta']],
  ['Noodles', 'Noodles', ['Hakka Noodles', 'Schezwan Noodles', 'Chilli Garlic Noodles', 'Chicken Hakka Noodles', 'Veg Pan Noodles']],
  ['Fried Rice', 'Rice', ['Veg Fried Rice', 'Chicken Fried Rice', 'Schezwan Rice', 'Egg Fried Rice', 'Chilli Garlic Rice']],
  ['Thali', 'Thali', ['Mini Veg Thali', 'Punjabi Thali', 'South Indian Thali', 'Chicken Thali', 'Executive Thali']],
  ['Paratha', 'Paratha', ['Aloo Paratha', 'Paneer Paratha', 'Methi Paratha', 'Mixed Veg Paratha', 'Laccha Paratha']],
  ['Street Food', 'Snacks', ['Pav Bhaji', 'Vada Pav', 'Dabeli', 'Samosa', 'Kachori']],
  ['Chaat', 'Chaat', ['Pani Puri', 'Dahi Papdi', 'Aloo Tikki Chaat', 'Bhel Puri', 'Samosa Chaat']],
  ['Snacks', 'Snacks', ['French Fries', 'Peri Peri Fries', 'Onion Rings', 'Masala Papad', 'Cheese Nuggets']],
  ['Tandoori', 'Tandoori', ['Tandoori Chicken', 'Paneer Tikka', 'Malai Tikka', 'Tandoori Mushroom', 'Chicken Seekh']],
  ['Kebab', 'Kebab', ['Seekh Kebab', 'Galouti Kebab', 'Reshmi Kebab', 'Paneer Kebab', 'Chicken Chap']],
  ['Seafood', 'Seafood', ['Fish Fry', 'Prawn Curry', 'Crab Masala', 'Fish Tikka', 'Prawn Rice Bowl']],
  ['Bakery', 'Bakery', ['Butter Croissant', 'Garlic Bread', 'Herb Bun', 'Chocolate Muffin', 'Veg Puff']],
  ['Cakes', 'Cakes', ['Chocolate Truffle Cake', 'Black Forest Cake', 'Red Velvet Cake', 'Butterscotch Cake', 'Fruit Cake']],
  ['Ice Cream', 'Ice Cream', ['Vanilla Scoop', 'Chocolate Scoop', 'Butter Scotch Scoop', 'Mango Sorbet', 'Dry Fruit Sundae']],
  ['Desserts', 'Desserts', ['Chocolate Brownie', 'Gulab Jamun', 'Rasmalai', 'Cheesecake', 'Ice Cream Dessert']],
  ['Beverages', 'Beverages', ['Fresh Lime Soda', 'Mango Lassi', 'Cold Coffee', 'Masala Chai', 'Mint Mojito']],
];

const products = [];
let productId = 1;
catalog.forEach(([category, subcategory, names], categoryIndex) => {
  names.forEach((baseName, variantIndex) => {
    for (let copy = 0; copy < 2; copy += 1) {
      const restaurantId = ((categoryIndex * 5 + variantIndex * 2 + copy) % 30) + 1;
      const restaurant = restaurants.find((entry) => entry.id === restaurantId);
      const vegetarian = !['Biryani', 'Chinese', 'North Indian', 'Momos', 'Rolls', 'Noodles', 'Fried Rice', 'Tandoori', 'Kebab', 'Seafood'].includes(category) ||
        variantIndex % 3 !== 1;
      const suffix = copy === 1 ? ' Special' : '';
      const price = 89 + ((productId * 37) % 291);
      const discountPrice = productId % 6 === 0 ? Math.round(price * 0.88) : price;
      const foodImages = foodImageMap[`${category}:${baseName}`];
      const imagePath = copy === 1 ? foodImages?.specialImage : foodImages?.image;
      if (!foodImages?.image && import.meta.env.DEV) {
        console.error(`No food image mapping for ${category}: ${baseName}`);
      }
      const image = resolveFoodImage(imagePath) || getFoodImageFallback(category);
      const galleryPaths = copy === 1
        ? [imagePath, ...(foodImages?.gallery || []).filter((path) => path !== imagePath)]
        : foodImages?.gallery || [imagePath];
      const gallery = [...new Set(galleryPaths.map(resolveFoodImage).filter(Boolean))];
      products.push({
        id: productId,
        name: `${baseName}${suffix}`,
        restaurantId,
        category,
        subcategory,
        description: `${baseName}${suffix} prepared fresh at ${restaurant.name} with quality ingredients and balanced flavour.`,
        price,
        discountPrice,
        originalPrice: price,
        image,
        gallery: gallery.length ? gallery : [image].filter(Boolean),
        imageFallback: Boolean(foodImages?.fallback ||
          (copy === 1 && (!foodImages?.specialImage || foodImages.specialImage === foodImages.image))),
        vegetarian,
        rating: Number((4.2 + ((productId * 7) % 8) / 10).toFixed(1)),
        reviewsCount: 18 + (productId * 13) % 240,
        preparationTime: `${12 + (productId % 5) * 5}-${22 + (productId % 5) * 5} min`,
        available: productId % 19 !== 0,
        stockQuantity: productId % 19 === 0 ? 0 : 8 + (productId * 3) % 42,
        ingredients: [vegetarian ? 'Fresh vegetables' : 'Fresh protein', 'House spices', 'Herbs', 'Chef sauce'],
        calories: 180 + (productId * 23) % 460,
        protein: 6 + (productId * 2) % 24,
        allergens: vegetarian ? ['Milk', 'Gluten'] : ['Milk', 'Gluten', 'Egg'],
        popular: productId % 5 === 0,
        bestseller: productId % 7 === 0,
        chefSpecial: productId % 11 === 0,
        newArrival: productId > 238,
        searchTags: [category, subcategory, baseName, restaurant.name],
      });
      productId += 1;
    }
  });
});

export default products;
