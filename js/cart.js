
const CART_STORAGE_KEY = "diamond-kitchen-cart";

function getCart() {
    try {
        const savedCart = JSON.parse(
            localStorage.getItem(CART_STORAGE_KEY) || "[]"
        );

        return Array.isArray(savedCart) ? savedCart : [];
    } catch {
        return [];
    }
}

function saveCart(cart) {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    renderCart();
}

// ADD ITEMS TO CART

window.addToCart = function (item) {
    const cart = getCart();

    if (item.type === "tiffin") {
        cart.push({
            ...item,
            quantity: 1
        });
    } else {
        const existingItem = cart.find(
            product => product.id === item.id &&
                product.type !== "tiffin"
        );

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.push({
                ...item,
                quantity: 1
            });
        }
    }

    saveCart(cart);
};

// CHANGE QUANTITY

function changeQuantity(id, change) {
    let cart = getCart();

    cart = cart.map(item => {
        if (item.id === id && item.type !== "tiffin") {
            return {
                ...item,
                quantity: item.quantity + change
            };
        }

        return item;
    }).filter(item => item.quantity > 0);

    saveCart(cart);
}

// REMOVE ITEM

function removeCartItem(id) {
    const cart = getCart().filter(item => item.id !== id);
    saveCart(cart);
}

// ESCAPE HTML

function escapeCartText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// RENDER CART

function renderCart() {
    const cart = getCart();
    const cartContainer = document.getElementById("cart-items");

    updateCartCount(cart);

    if (!cartContainer) return;

    const totalQuantity = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    const countLabel = document.getElementById("cart-item-count");
    const summaryCount = document.getElementById("summary-count");
    const foodTotal = document.getElementById("food-total");
    const estimatedTotal = document.getElementById("estimated-total");
    const checkoutButton = document.getElementById("checkout-button");
    const priceNote = document.getElementById("price-note");

    if (countLabel) {
        countLabel.textContent =
            `${totalQuantity} ${totalQuantity === 1 ? "item" : "items"}`;
    }

    if (summaryCount) {
        summaryCount.textContent = totalQuantity;
    }

    if (cart.length === 0) {
        cartContainer.innerHTML = `
            <div class="cart-empty">
                <div class="empty-icon">✦</div>
                <h3>Your cart is waiting.</h3>
                <p>Looks like you haven't added anything yet.</p>
                <a href="menu.html" class="primary-button">
                    Explore Our Menu
                </a>
            </div>
        `;

        if (foodTotal) foodTotal.textContent = "₹0";
        if (estimatedTotal) estimatedTotal.textContent = "₹0";
        if (checkoutButton) checkoutButton.disabled = true;

        if (priceNote) {
            priceNote.textContent =
                "Add something delicious to get started.";
        }

        return;
    }

    let subtotal = 0;
    let hasUnpricedItems = false;
    let hasTiffinItems = false;

    cartContainer.innerHTML = cart.map(item => {
        const isTiffin = item.type === "tiffin";
        const price = Number(item.price);

        const hasPrice =
            item.price !== null &&
            item.price !== undefined &&
            Number.isFinite(price) &&
            price >= 0;

        if (hasPrice) {
            subtotal += price * item.quantity;
        } else {
            hasUnpricedItems = true;
        }

        if (isTiffin) {
            hasTiffinItems = true;
        }

        const details = isTiffin
            ? [
                item.duration
                    ? `${item.duration.charAt(0).toUpperCase()}${item.duration.slice(1)} plan`
                    : "",
                item.meals?.join(", "),
                item.foodPreference
            ].filter(Boolean).join(" · ")
            : item.description || item.category || "Individual food order";

        return `
            <article class="cart-item">
                <div class="cart-item-icon">
                    ${isTiffin ? "♨" : "✦"}
                </div>

                <div class="cart-item-info">
                    <span class="cart-item-type">
                        ${isTiffin ? "Tiffin subscription" : "Individual order"}
                    </span>

                    <h3>${escapeCartText(item.name)}</h3>
                    <p>${escapeCartText(details)}</p>

                    <div class="cart-item-actions">
                        ${
                            isTiffin
                                ? `<span class="quantity-value">1 subscription</span>`
                                : `
                                    <button class="quantity-btn"
                                        data-action="decrease"
                                        data-id="${escapeCartText(item.id)}">−</button>

                                    <span class="quantity-value">${item.quantity}</span>

                                    <button class="quantity-btn"
                                        data-action="increase"
                                        data-id="${escapeCartText(item.id)}">+</button>
                                `
                        }

                        <button class="remove-item"
                            data-action="remove"
                            data-id="${escapeCartText(item.id)}">Remove</button>
                    </div>
                </div>

                <div class="cart-item-price">
                    ${
                        hasPrice
                            ? `₹${(price * item.quantity).toLocaleString("en-IN")}`
                            : "Price to be confirmed"
                    }
                </div>
            </article>
        `;
    }).join("");

    if (foodTotal) {
        foodTotal.textContent = hasUnpricedItems
            ? `₹${subtotal.toLocaleString("en-IN")} + unpriced items`
            : `₹${subtotal.toLocaleString("en-IN")}`;
    }

    if (estimatedTotal) {
    estimatedTotal.textContent = hasUnpricedItems
        ? "Pending"
        : `₹${subtotal.toLocaleString("en-IN")}`;
}

    // Allow navigation whenever the cart has items.
    // Checkout performs its own validation before order placement.
    if (checkoutButton) {
        checkoutButton.disabled = false;
    }

    if (priceNote) {
    priceNote.textContent =
        "Estimated total includes food only. Delivery charges will be added once confirmed.";
}
}

// UPDATE CART COUNT

function updateCartCount(cart) {
    const count = cart.reduce(
        (total, item) => total + item.quantity,
        0
    );

    document.querySelectorAll(".cart-count").forEach(element => {
        element.textContent = count;
    });
}

// QUANTITY AND REMOVE BUTTONS

document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    if (action === "increase") {
        changeQuantity(id, 1);
    }

    if (action === "decrease") {
        changeQuantity(id, -1);
    }

    if (action === "remove") {
        removeCartItem(id);
    }
});

// CHECKOUT BUTTON CONNECTION

document.addEventListener("DOMContentLoaded", () => {
    const checkoutButton = document.getElementById("checkout-button");

    if (!checkoutButton) return;

    checkoutButton.addEventListener("click", () => {
        const cart = getCart();

        if (cart.length === 0) {
            alert("Your cart is empty.");
            return;
        }

        window.location.href = "checkout.html";
    });

    renderCart();
});

// GLOBAL CART FUNCTIONS

window.DKCart = {
    getCart,
    saveCart,
    renderCart
};

renderCart();
