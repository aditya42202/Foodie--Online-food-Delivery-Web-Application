const STORAGE_KEYS = {
    cart: 'foodie-cart',
    wishlist: 'foodie-wishlist',
    coupon: 'foodie-coupon',
    theme: 'foodie-theme'
};
const DEMO_SESSION_KEY = 'foodie-demo-session';
const DEMO_NOTICE_KEY = 'foodie-demo-notice';
const DELIVERY_CHARGE = 40;
const COUPONS = {
    WELCOME10: { type: 'percent', value: 10 },
    FOOD20: { type: 'percent', value: 20 },
    SAVE50: { type: 'amount', value: 50 }
};

let productList = [];
let cartProduct = [];
let wishlistIds = [];
let appliedCoupon = '';
let productRequest;
let selectedCategory = 'All';
let selectedDiet = 'all';
let searchTerm = '';
let selectedSort = 'popular';
let wishlistMode = false;

const readStoredValue = (key, fallback) => {
    try {
        const value = localStorage.getItem(key);
        return value === null ? fallback : JSON.parse(value);
    } catch (error) {
        console.warn(`Could not read ${key} from local storage.`, error);
        return fallback;
    }
};

const saveStoredValue = (key, value) => {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
        console.error(`Could not save ${key} to local storage.`, error);
        showToast('Your browser could not save this change.', true);
    }
};

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
})[character]);

const showToast = (message, isError = false) => {
    const region = document.querySelector('.toast-region');
    if (!region) return;

    const toast = document.createElement('div');
    toast.className = `toast${isError ? ' error' : ''}`;
    toast.innerHTML = `<i class="fa-solid ${isError ? 'fa-circle-exclamation' : 'fa-circle-check'}" aria-hidden="true"></i><span>${escapeHTML(message)}</span>`;
    region.appendChild(toast);
    window.setTimeout(() => toast.remove(), 3200);
};

const getCartFromStorage = () => {
    const savedCart = readStoredValue(STORAGE_KEYS.cart, []);
    if (!Array.isArray(savedCart)) return [];

    return savedCart
        .filter((item) => item && Number.isInteger(Number(item.id)) && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0)
        .map((item) => ({ id: Number(item.id), quantity: Number(item.quantity) }));
};

const getWishlistFromStorage = () => {
    const savedWishlist = readStoredValue(STORAGE_KEYS.wishlist, []);
    return Array.isArray(savedWishlist)
        ? [...new Set(savedWishlist.map(Number).filter(Number.isInteger))]
        : [];
};

const getSubtotal = (items = cartProduct) => items.reduce((total, item) => {
    const product = productList.find((entry) => entry.id === item.id);
    return total + (product ? product.price * item.quantity : 0);
}, 0);

const getDiscount = (subtotal, couponCode = appliedCoupon) => {
    const coupon = COUPONS[couponCode];
    if (!coupon) return 0;
    const discount = coupon.type === 'percent'
        ? Math.round(subtotal * coupon.value / 100)
        : coupon.value;
    return Math.min(subtotal, discount);
};

const formatPrice = (amount) => `₹${Number(amount).toLocaleString('en-IN')}`;

const loadProducts = () => {
    if (!productRequest) {
        productRequest = fetch('product.json')
            .then((response) => {
                if (!response.ok) throw new Error(`Product list request failed (${response.status}).`);
                return response.json();
            })
            .then((data) => {
                if (!Array.isArray(data)) throw new Error('The product list has an invalid format.');
                productList = data.filter((product) =>
                    Number.isInteger(product.id) &&
                    typeof product.name === 'string' &&
                    typeof product.category === 'string' &&
                    Number.isFinite(product.price) &&
                    typeof product.image === 'string'
                );
                return productList;
            });
    }
    return productRequest;
};

const setTheme = (theme) => {
    document.body.dataset.theme = theme;
    document.querySelectorAll('.theme-toggle').forEach((button) => {
        const dark = theme === 'dark';
        button.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
        button.innerHTML = `<i class="fa-regular ${dark ? 'fa-sun' : 'fa-moon'}" aria-hidden="true"></i>`;
    });
};

const initializeTheme = () => {
    const storedTheme = readStoredValue(STORAGE_KEYS.theme, 'light');
    setTheme(storedTheme === 'dark' ? 'dark' : 'light');
    document.querySelectorAll('.theme-toggle').forEach((button) => {
        button.addEventListener('click', () => {
            const nextTheme = document.body.dataset.theme === 'dark' ? 'light' : 'dark';
            setTheme(nextTheme);
            saveStoredValue(STORAGE_KEYS.theme, nextTheme);
        });
    });
};

const initializeMobileMenu = () => {
    const menuButton = document.querySelector('.hamburger');
    const menu = document.querySelector('.mobile-menu');
    if (!menuButton || !menu) return;

    menuButton.addEventListener('click', () => {
        const isOpen = menu.classList.toggle('active');
        menuButton.setAttribute('aria-expanded', String(isOpen));
        menuButton.innerHTML = `<i class="fa-solid ${isOpen ? 'fa-xmark' : 'fa-bars'}" aria-hidden="true"></i>`;
    });
    menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
        menu.classList.remove('active');
        menuButton.setAttribute('aria-expanded', 'false');
        menuButton.innerHTML = '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
    }));
};

const readDemoSession = () => {
    try {
        const savedSession = sessionStorage.getItem(DEMO_SESSION_KEY);
        if (!savedSession) return null;
        const user = JSON.parse(savedSession);
        return user && typeof user.name === 'string' && typeof user.email === 'string' ? user : null;
    } catch (error) {
        console.warn('Could not read the demo account session.', error);
        return null;
    }
};

const initializeDemoSession = () => {
    const authLinks = document.querySelectorAll('.sign-in-link, .mobile-menu a[href="/login"]');
    const updateAuthLinks = () => {
        const user = readDemoSession();
        authLinks.forEach((link) => {
            if (user) {
                link.href = '#sign-out';
                link.textContent = 'Sign out';
                link.title = `Signed in for demo as ${user.name}`;
            } else {
                link.href = '/login';
                link.removeAttribute('title');
                link.innerHTML = link.classList.contains('sign-in-link')
                    ? 'Sign in <i class="fa-regular fa-user" aria-hidden="true"></i>'
                    : 'Sign in / Create account';
            }
        });
    };

    authLinks.forEach((link) => link.addEventListener('click', (event) => {
        if (!readDemoSession()) return;
        event.preventDefault();
        try {
            sessionStorage.removeItem(DEMO_SESSION_KEY);
            updateAuthLinks();
            showToast('You have signed out of the demo session.');
        } catch (error) {
            console.error('Could not end the demo account session.', error);
            showToast('Could not sign out. Please check your browser storage settings.', true);
        }
    }));
    updateAuthLinks();

    try {
        const notice = sessionStorage.getItem(DEMO_NOTICE_KEY);
        if (notice) {
            sessionStorage.removeItem(DEMO_NOTICE_KEY);
            showToast(notice);
        }
    } catch (error) {
        console.warn('Could not read the demo account message.', error);
    }
};

const initializeBackToTop = () => {
    const buttons = document.querySelectorAll('.back-to-top');
    const floatingButton = document.querySelector('.floating-top');
    buttons.forEach((button) => button.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' })));
    if (!floatingButton) return;

    window.addEventListener('scroll', () => floatingButton.classList.toggle('visible', window.scrollY > 500), { passive: true });
};

const openCart = () => {
    const cart = document.querySelector('.cart-tab');
    const backdrop = document.querySelector('.drawer-backdrop');
    if (!cart || !backdrop) return;
    cart.classList.add('cart-tab-active');
    backdrop.classList.add('active');
    cart.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    document.querySelector('.close-btn')?.focus();
};

const closeCart = () => {
    const cart = document.querySelector('.cart-tab');
    const backdrop = document.querySelector('.drawer-backdrop');
    if (!cart || !backdrop) return;
    cart.classList.remove('cart-tab-active');
    backdrop.classList.remove('active');
    cart.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
};

const renderMenu = () => {
    const cardList = document.querySelector('.card-list');
    if (!cardList) return;

    let visibleProducts = productList.filter((product) => {
        const matchesCategory = selectedCategory === 'All' || product.category === selectedCategory;
        const matchesDiet = selectedDiet === 'all' ||
            (selectedDiet === 'veg' && product.vegetarian) ||
            (selectedDiet === 'non-veg' && !product.vegetarian);
        const matchesSearch = product.name.toLowerCase().includes(searchTerm);
        const matchesWishlist = !wishlistMode || wishlistIds.includes(product.id);
        return matchesCategory && matchesDiet && matchesSearch && matchesWishlist;
    });

    if (selectedSort === 'price-low') visibleProducts.sort((a, b) => a.price - b.price);
    if (selectedSort === 'price-high') visibleProducts.sort((a, b) => b.price - a.price);
    if (selectedSort === 'name') visibleProducts.sort((a, b) => a.name.localeCompare(b.name));
    if (selectedSort === 'popular') visibleProducts.sort((a, b) => Number(b.popular) - Number(a.popular) || b.rating - a.rating);

    cardList.innerHTML = visibleProducts.map((product) => {
        const isFavorite = wishlistIds.includes(product.id);
        const dietType = product.vegetarian ? 'veg' : 'non-veg';
        return `
            <article class="order-card type-${dietType}">
                <div class="card-image">
                    <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy">
                    ${product.popular ? '<span class="card-badge">Bestseller</span>' : ''}
                    <button class="wishlist-button${isFavorite ? ' is-favorite' : ''}" type="button" data-action="wishlist" data-id="${product.id}" aria-label="${isFavorite ? 'Remove from' : 'Add to'} wishlist" aria-pressed="${isFavorite}">
                        <i class="${isFavorite ? 'fa-solid' : 'fa-regular'} fa-heart" aria-hidden="true"></i>
                    </button>
                </div>
                <div class="card-meta"><h3>${escapeHTML(product.name)}</h3><span class="card-rating">★ ${Number(product.rating || 0).toFixed(1)}</span></div>
                <p class="card-description">${escapeHTML(product.description || '')}</p>
                <div class="card-footer">
                    <span class="card-price">${formatPrice(product.price)} <small>each</small></span>
                    <span class="type-label"><span class="type-indicator" aria-hidden="true"></span>${product.vegetarian ? 'Veg' : 'Non-veg'}</span>
                    <button class="add-to-cart" type="button" data-action="add" data-id="${product.id}" aria-label="Add ${escapeHTML(product.name)} to cart"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>
                </div>
            </article>
        `;
    }).join('');

    const emptyState = document.querySelector('.products-empty');
    const status = document.querySelector('.menu-status');
    const emptyTitle = emptyState?.querySelector('h3');
    const emptyDescription = emptyState?.querySelector('p');
    if (emptyState) {
        emptyState.hidden = visibleProducts.length > 0;
        if (emptyTitle) emptyTitle.textContent = wishlistMode ? 'Your wishlist is empty' : 'No dishes found';
        if (emptyDescription) emptyDescription.textContent = wishlistMode
            ? 'Tap the heart on a dish to save it here.'
            : 'Try a different search or category.';
    }
    if (status) {
        status.textContent = wishlistMode
            ? `Showing ${visibleProducts.length} saved ${visibleProducts.length === 1 ? 'favourite' : 'favourites'}.`
            : `Showing ${visibleProducts.length} of ${productList.length} delicious dishes.`;
    }
    const clearSearch = document.querySelector('#clear-search');
    if (clearSearch) clearSearch.hidden = searchTerm.length === 0;
};

const persistCart = () => saveStoredValue(STORAGE_KEYS.cart, cartProduct);

const renderCart = () => {
    const cartList = document.querySelector('.cart-list');
    if (!cartList) return;

    const itemCount = cartProduct.reduce((count, item) => count + item.quantity, 0);
    const subtotal = getSubtotal();
    const discount = getDiscount(subtotal);
    const delivery = subtotal > 0 ? DELIVERY_CHARGE : 0;
    const total = Math.max(0, subtotal + delivery - discount);
    const cartValue = document.querySelector('.cart-value');
    const cartCount = document.querySelector('.cart-heading-count');
    const cartEmpty = document.querySelector('.cart-empty');
    const cartSummary = document.querySelector('.cart-summary');
    const checkoutLink = document.querySelector('.checkout-btn');

    cartValue.textContent = itemCount;
    if (cartCount) cartCount.textContent = `(${itemCount})`;
    cartEmpty?.classList.toggle('is-visible', cartProduct.length === 0);
    cartSummary.hidden = cartProduct.length === 0;
    if (checkoutLink) {
        checkoutLink.setAttribute('aria-disabled', String(cartProduct.length === 0));
        checkoutLink.classList.toggle('is-disabled', cartProduct.length === 0);
    }
    cartList.innerHTML = cartProduct.map((item) => {
        const product = productList.find((entry) => entry.id === item.id);
        if (!product) return '';
        return `
            <article class="cart-item">
                <img src="${escapeHTML(product.image)}" alt="">
                <div>
                    <h3>${escapeHTML(product.name)}</h3>
                    <span class="cart-item-price">${formatPrice(product.price * item.quantity)}</span>
                    <div class="quantity-control" aria-label="Quantity for ${escapeHTML(product.name)}">
                        <button type="button" data-action="decrease" data-id="${product.id}" aria-label="Decrease quantity">−</button>
                        <span>${item.quantity}</span>
                        <button type="button" data-action="increase" data-id="${product.id}" aria-label="Increase quantity">+</button>
                    </div>
                </div>
                <button class="remove-item" type="button" data-action="remove" data-id="${product.id}" aria-label="Remove ${escapeHTML(product.name)} from cart"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button>
            </article>
        `;
    }).join('');

    document.querySelector('.cart-subtotal').textContent = formatPrice(subtotal);
    document.querySelector('.delivery-charge').textContent = formatPrice(delivery);
    document.querySelector('.cart-discount').textContent = `−${formatPrice(discount)}`;
    document.querySelector('.discount-row').hidden = discount === 0;
    document.querySelector('.cart-total').textContent = formatPrice(total);
};

const addToCart = (productId) => {
    const item = cartProduct.find((entry) => entry.id === productId);
    if (item) item.quantity += 1;
    else cartProduct.push({ id: productId, quantity: 1 });
    persistCart();
    renderCart();
    const product = productList.find((entry) => entry.id === productId);
    showToast(`${product.name} added to your cart.`);
};

const toggleWishlist = (productId) => {
    if (wishlistIds.includes(productId)) {
        wishlistIds = wishlistIds.filter((id) => id !== productId);
        showToast('Removed from your wishlist.');
    } else {
        wishlistIds.push(productId);
        showToast('Added to your wishlist.');
    }
    saveStoredValue(STORAGE_KEYS.wishlist, wishlistIds);
    renderMenu();
};

const applyCoupon = () => {
    const input = document.querySelector('#coupon-code');
    const message = document.querySelector('.coupon-message');
    const code = input.value.trim().toUpperCase();
    message.classList.remove('success', 'error');

    if (!code || !COUPONS[code]) {
        message.textContent = 'That code is not valid. Try WELCOME10, FOOD20, or SAVE50.';
        message.classList.add('error');
        return;
    }
    if (getSubtotal() === 0) {
        message.textContent = 'Add a dish to your cart before using a coupon.';
        message.classList.add('error');
        return;
    }

    appliedCoupon = code;
    saveStoredValue(STORAGE_KEYS.coupon, appliedCoupon);
    message.textContent = `${code} applied — ${COUPONS[code].type === 'percent' ? `${COUPONS[code].value}% off` : `${formatPrice(COUPONS[code].value)} off`}.`;
    message.classList.add('success');
    renderCart();
};

const initializeStorefront = async () => {
    const cardList = document.querySelector('.card-list');
    if (!cardList) return;

    cartProduct = getCartFromStorage();
    wishlistIds = getWishlistFromStorage();
    const savedCoupon = readStoredValue(STORAGE_KEYS.coupon, '');
    appliedCoupon = typeof savedCoupon === 'string' && COUPONS[savedCoupon] ? savedCoupon : '';

    cardList.innerHTML = '<div class="loading-placeholder">Finding something delicious</div>';
    document.querySelector('.cart-icon').addEventListener('click', openCart);
    document.querySelector('.close-btn').addEventListener('click', closeCart);
    document.querySelector('.drawer-backdrop').addEventListener('click', closeCart);
    document.querySelectorAll('.continue-shopping').forEach((button) => button.addEventListener('click', closeCart));
    document.querySelector('.checkout-btn').addEventListener('click', (event) => {
        if (!cartProduct.length) event.preventDefault();
    });
    document.querySelector('#apply-coupon').addEventListener('click', applyCoupon);
    document.querySelector('#coupon-code').addEventListener('keydown', (event) => {
        if (event.key === 'Enter') {
            event.preventDefault();
            applyCoupon();
        }
    });
    document.querySelector('.cart-list').addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const productId = Number(button.dataset.id);
        const item = cartProduct.find((entry) => entry.id === productId);
        if (!item) return;
        if (button.dataset.action === 'increase') item.quantity += 1;
        if (button.dataset.action === 'decrease') {
            item.quantity -= 1;
            if (item.quantity <= 0) cartProduct = cartProduct.filter((entry) => entry.id !== productId);
        }
        if (button.dataset.action === 'remove') cartProduct = cartProduct.filter((entry) => entry.id !== productId);
        persistCart();
        renderCart();
    });
    cardList.addEventListener('click', (event) => {
        const button = event.target.closest('button[data-action]');
        if (!button) return;
        const productId = Number(button.dataset.id);
        if (button.dataset.action === 'add') addToCart(productId);
        if (button.dataset.action === 'wishlist') toggleWishlist(productId);
    });
    document.querySelectorAll('.category-chip').forEach((button) => {
        button.addEventListener('click', () => {
            wishlistMode = false;
            selectedCategory = button.dataset.category;
            document.querySelectorAll('.category-chip').forEach((chip) => {
                const active = chip === button;
                chip.classList.toggle('active', active);
                chip.setAttribute('aria-pressed', String(active));
            });
            renderMenu();
        });
    });
    document.querySelectorAll('.diet-chip').forEach((button) => {
        button.addEventListener('click', () => {
            selectedDiet = button.dataset.diet;
            document.querySelectorAll('.diet-chip').forEach((chip) => {
                const active = chip === button;
                chip.classList.toggle('active', active);
                chip.setAttribute('aria-pressed', String(active));
            });
            renderMenu();
        });
    });
    document.querySelector('#food-search').addEventListener('input', (event) => {
        searchTerm = event.target.value.trim().toLowerCase();
        renderMenu();
    });
    document.querySelector('#clear-search').addEventListener('click', () => {
        document.querySelector('#food-search').value = '';
        searchTerm = '';
        renderMenu();
    });
    document.querySelector('#sort-select').addEventListener('change', (event) => {
        selectedSort = event.target.value;
        renderMenu();
    });
    document.querySelector('.reset-filters').addEventListener('click', () => {
        wishlistMode = false;
        selectedCategory = 'All';
        selectedDiet = 'all';
        searchTerm = '';
        document.querySelector('#food-search').value = '';
        document.querySelectorAll('.category-chip, .diet-chip').forEach((chip) => {
            const active = chip.dataset.category === 'All' || chip.dataset.diet === 'all';
            chip.classList.toggle('active', active);
            chip.setAttribute('aria-pressed', String(active));
        });
        renderMenu();
    });
    document.querySelectorAll('.wishlist-link').forEach((link) => link.addEventListener('click', (event) => {
        event.preventDefault();
        wishlistMode = true;
        selectedCategory = 'All';
        selectedDiet = 'all';
        searchTerm = '';
        document.querySelector('#food-search').value = '';
        document.querySelectorAll('.category-chip, .diet-chip').forEach((chip) => {
            const active = chip.dataset.category === 'All' || chip.dataset.diet === 'all';
            chip.classList.toggle('active', active);
            chip.setAttribute('aria-pressed', String(active));
        });
        renderMenu();
        document.querySelector('#menu').scrollIntoView({ behavior: 'smooth' });
        closeCart();
    }));
    document.querySelector('.newsletter-form').addEventListener('submit', (event) => {
        event.preventDefault();
        if (!event.currentTarget.reportValidity()) return;
        showToast('Thanks for subscribing. Good things are on the way!');
        event.currentTarget.reset();
    });
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') closeCart();
    });

    try {
        await loadProducts();
        cartProduct = cartProduct.filter((item) => productList.some((product) => product.id === item.id));
        wishlistIds = wishlistIds.filter((id) => productList.some((product) => product.id === id));
        persistCart();
        renderMenu();
        renderCart();
        if (appliedCoupon && getSubtotal() > 0) {
            const message = document.querySelector('.coupon-message');
            message.textContent = `${appliedCoupon} applied.`;
            message.classList.add('success');
        }
    } catch (error) {
        console.error('Unable to load the menu.', error);
        cardList.innerHTML = '<div class="empty-state"><span>⚠️</span><h3>We could not load the menu</h3><p>Please refresh the page and try again.</p></div>';
        document.querySelector('.menu-status').textContent = 'The menu is temporarily unavailable.';
        showToast('The menu could not be loaded. Please try again.', true);
    }
};

const initializeReviews = () => {
    const reviews = [
        { name: 'Guy Hawkins', image: 'images/profile1.jpg', quote: '“Foodie is the best. Delicious meals, warm service, and incredibly fast delivery. Every order feels like a treat!”' },
        { name: 'Sophia Anderson', image: 'images/profile2.jpg', quote: '“Fresh ingredients, creative menu, and warm service make this spot a hidden gem. There is always something new to love.”' },
        { name: 'Olivia Smith', image: 'images/profile3.jpg', quote: '“Bold flavours, cozy meals, and exceptional service. Every bite feels special. I cannot wait to order again!”' }
    ];
    const quote = document.querySelector('.review-quote');
    if (!quote) return;

    let activeReview = 0;
    const updateReview = () => {
        const review = reviews[activeReview];
        document.querySelector('.review-name').textContent = review.name;
        document.querySelector('.review-avatar').src = review.image;
        document.querySelector('.review-avatar').alt = review.name;
        quote.textContent = review.quote;
        document.querySelector('.review-count').textContent = `0${activeReview + 1} / 0${reviews.length}`;
    };
    document.querySelector('#previous').addEventListener('click', () => {
        activeReview = (activeReview - 1 + reviews.length) % reviews.length;
        updateReview();
    });
    document.querySelector('#next').addEventListener('click', () => {
        activeReview = (activeReview + 1) % reviews.length;
        updateReview();
    });
};

const initializeAccountForm = () => {
    const form = document.querySelector('#account-form');
    if (!form) return;

    document.querySelectorAll('.password-toggle').forEach((button) => {
        button.addEventListener('click', () => {
            const input = button.parentElement.querySelector('input');
            const showPassword = input.type === 'password';
            input.type = showPassword ? 'text' : 'password';
            button.setAttribute('aria-label', showPassword ? 'Hide password' : 'Show password');
            button.innerHTML = `<i class="fa-regular ${showPassword ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>`;
        });
    });
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const error = form.querySelector('.form-error');
        error.textContent = '';
        if (!form.checkValidity()) {
            form.reportValidity();
            return;
        }
        const password = form.elements.password.value;
        if (document.body.dataset.accountPage === 'signup' && password !== form.elements.confirm.value) {
            error.textContent = 'Your passwords do not match.';
            form.elements.confirm.focus();
            return;
        }

        const isSignup = document.body.dataset.accountPage === 'signup';
        const email = form.elements.email.value.trim().toLowerCase();
        const name = isSignup ? form.elements.name.value.trim() : email.split('@')[0];
        const notice = isSignup
            ? 'Demo signup complete. No password was saved or sent.'
            : 'Demo sign-in complete. No password was saved or verified.';
        try {
            sessionStorage.setItem(DEMO_SESSION_KEY, JSON.stringify({ name, email }));
            sessionStorage.setItem(DEMO_NOTICE_KEY, notice);
            window.location.assign('/');
        } catch (storageError) {
            console.error('Could not start the demo account session.', storageError);
            error.textContent = 'Could not start a demo session. Check your browser storage settings.';
        }
    });
};

const initializeCheckout = async () => {
    const form = document.querySelector('#checkout-form');
    if (!form) return;
    const summaryList = document.querySelector('.checkout-summary-list');
    const totals = document.querySelector('.checkout-totals');
    const emptyMessage = document.querySelector('.checkout-empty');
    const placeOrderButton = document.querySelector('.place-order-btn');

    try {
        await loadProducts();
    } catch (error) {
        console.error('Unable to load products for checkout.', error);
        summaryList.textContent = 'We could not load your order. Please return to the menu and try again.';
        placeOrderButton.disabled = true;
        showToast('Your order summary could not be loaded.', true);
        return;
    }

    cartProduct = getCartFromStorage().filter((item) => productList.some((product) => product.id === item.id));
    const savedCoupon = readStoredValue(STORAGE_KEYS.coupon, '');
    appliedCoupon = typeof savedCoupon === 'string' && COUPONS[savedCoupon] ? savedCoupon : '';
    const subtotal = getSubtotal();
    const discount = getDiscount(subtotal);
    const delivery = subtotal > 0 ? DELIVERY_CHARGE : 0;
    const total = Math.max(0, subtotal + delivery - discount);

    summaryList.innerHTML = cartProduct.map((item) => {
        const product = productList.find((entry) => entry.id === item.id);
        return `<div class="checkout-summary-item"><strong>${escapeHTML(product.name)} × ${item.quantity}</strong><span>${formatPrice(product.price * item.quantity)}</span></div>`;
    }).join('');
    totals.innerHTML = `
        <div class="summary-row"><span>Subtotal</span><strong>${formatPrice(subtotal)}</strong></div>
        <div class="summary-row"><span>Delivery</span><strong>${formatPrice(delivery)}</strong></div>
        ${discount > 0 ? `<div class="summary-row"><span>Discount${appliedCoupon ? ` (${escapeHTML(appliedCoupon)})` : ''}</span><strong>−${formatPrice(discount)}</strong></div>` : ''}
        <div class="summary-row summary-total"><span>Total</span><strong>${formatPrice(total)}</strong></div>
    `;
    emptyMessage.hidden = cartProduct.length > 0;
    if (cartProduct.length === 0) {
        placeOrderButton.disabled = true;
        form.hidden = true;
        totals.hidden = true;
    }

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const error = form.querySelector('.checkout-error');
        error.textContent = '';
        if (!form.reportValidity()) return;
        if (cartProduct.length === 0) {
            error.textContent = 'Your cart is empty. Add a dish before placing an order.';
            return;
        }

        const orderNumber = `FD${Date.now().toString().slice(-6)}`;
        form.hidden = true;
        document.querySelector('.order-success').hidden = false;
        document.querySelector('.success-message').textContent = `Thanks, ${form.elements.name.value.trim()}! Your demo order ${orderNumber} is confirmed for Cash on Delivery.`;
        saveStoredValue(STORAGE_KEYS.cart, []);
        saveStoredValue(STORAGE_KEYS.coupon, '');
    });
};

initializeTheme();
initializeMobileMenu();
initializeDemoSession();
initializeBackToTop();
initializeStorefront();
initializeReviews();
initializeAccountForm();
initializeCheckout();
