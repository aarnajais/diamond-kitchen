
const CART_STORAGE_KEY = "diamond-kitchen-cart";
const DELIVERY_PIN_KEY = "diamond-kitchen-delivery-pincode";

const DELIVERY_CHARGES = {
    "140507": 30,
    "160104": 50,
    "140603": 100,
    "134109": 100
};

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

function getSavedPincode() {
    return localStorage.getItem(DELIVERY_PIN_KEY) || "";
}

function getDeliveryCharge(pin) {
    return Object.prototype.hasOwnProperty.call(DELIVERY_CHARGES, pin)
        ? DELIVERY_CHARGES[pin]
        : null;
}

window.addToCart = function (item) {
    const cart = getCart();

    if (item.type === "tiffin") {
        cart.push({ ...item, quantity: 1 });
    } else {
        const existingItem = cart.find(
            product => product.id === item.id &&
                product.type !== "tiffin"
        );

        if (existingItem) {
            existingItem.quantity += 1;
        } else {
            cart.push({ ...item, quantity: 1 });
        }
    }

    saveCart(cart);
};

function changeQuantity(id, change) {
    let cart = getCart();

    cart = cart.map(item => {
        if (item.id === id && item.type !== "tiffin") {
            return { ...item, quantity: item.quantity + change };
        }
        return item;
    }).filter(item => item.quantity > 0);

    saveCart(cart);
}

function removeCartItem(id) {
    saveCart(getCart().filter(item => item.id !== id));
}

function escapeCartText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function updateDeliverySummary() {
    const input = document.getElementById("cart-pincode");
    const message = document.getElementById("cart-pincode-message");
    const deliveryTotal = document.getElementById("delivery-total");
    const estimatedTotal = document.getElementById("estimated-total");

    if (!input || !deliveryTotal) return;

    const pin = input.value.trim();
    const charge = getDeliveryCharge(pin);

    let messageText = "";
    let messageType = "";

    if (!pin) {
        deliveryTotal.textContent = "Enter PIN";
    } else if (!/^\d{6}$/.test(pin)) {
        deliveryTotal.textContent = "Invalid PIN";
        messageText = "Please enter a valid 6-digit PIN code.";
        messageType = "error";
    } else if (charge === null) {
        deliveryTotal.textContent = "Unavailable";
        messageText = "Delivery is not currently available for this PIN code.";
        messageType = "error";
    } else {
        deliveryTotal.textContent = `₹${charge}`;
        messageText = `Delivery available. Charge: ₹${charge}.`;
        messageType = "success";
    }

    if (message) {
        message.textContent = messageText;
        message.className = `price-note ${messageType}`;
    }

    const cart = getCart();
    let subtotal = 0;

    const hasUnpricedItems = cart.some(item => {
        const price = Number(item.price);
        const valid = item.price != null &&
            Number.isFinite(price) && price >= 0;

        if (valid) {
            subtotal += price * Number(item.quantity || 1);
        }

        return !valid;
    });

    if (estimatedTotal) {
        if (hasUnpricedItems) {
            estimatedTotal.textContent = "Pending";
        } else if (charge === null) {
            estimatedTotal.textContent = pin ? "Unavailable" : "Enter PIN";
        } else {
            estimatedTotal.textContent =
                `₹${(subtotal + charge).toLocaleString("en-IN")}`;
        }
    }
}

function renderCart() {
    const cart = getCart();
    const cartContainer = document.getElementById("cart-items");

    updateCartCount(cart);

    if (!cartContainer) return;

    const totalQuantity = cart.reduce(
        (total, item) => total + Number(item.quantity || 0), 0
    );

    const countLabel = document.getElementById("cart-item-count");
    const summaryCount = document.getElementById("summary-count");
    const foodTotal = document.getElementById("food-total");
    const checkoutButton = document.getElementById("checkout-button");
    const priceNote = document.getElementById("price-note");

    if (countLabel) {
        countLabel.textContent =
            `${totalQuantity} ${totalQuantity === 1 ? "item" : "items"}`;
    }

    if (summaryCount) summaryCount.textContent = totalQuantity;

    if (!cart.length) {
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
        if (checkoutButton) checkoutButton.disabled = true;
        if (priceNote) priceNote.textContent = "Add something delicious to get started.";

        updateDeliverySummary();
        return;
    }

    let subtotal = 0;
    let hasUnpricedItems = false;

    cartContainer.innerHTML = cart.map(item => {
        const isTiffin = item.type === "tiffin";
        const price = Number(item.price);

        const hasPrice = item.price != null &&
            Number.isFinite(price) && price >= 0;

        if (hasPrice) {
            subtotal += price * Number(item.quantity || 1);
        } else {
            hasUnpricedItems = true;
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
                <div class="cart-item-icon">${isTiffin ? "♨" : "✦"}</div>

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
                            ? `₹${(price * Number(item.quantity || 1)).toLocaleString("en-IN")}`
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

    if (checkoutButton) checkoutButton.disabled = false;

    if (priceNote) {
        priceNote.textContent =
            "Estimated total includes food and delivery where available.";
    }

    updateDeliverySummary();
}

function updateCartCount(cart) {
    const count = cart.reduce(
        (total, item) => total + Number(item.quantity || 0), 0
    );

    document.querySelectorAll(".cart-count").forEach(element => {
        element.textContent = count;
    });
}

document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    if (action === "increase") changeQuantity(id, 1);
    if (action === "decrease") changeQuantity(id, -1);
    if (action === "remove") removeCartItem(id);
});

document.addEventListener("DOMContentLoaded", () => {
    const pincodeSelect = document.getElementById("cart-pincode");

if (pincodeSelect) {
    // Restore previously selected delivery location
    const savedPin = localStorage.getItem(DELIVERY_PIN_KEY);

    if (savedPin && DELIVERY_CHARGES[savedPin] !== undefined) {
        pincodeSelect.value = savedPin;
    }

    pincodeSelect.addEventListener("change", () => {
        const selectedPin = pincodeSelect.value;

        if (selectedPin) {
            localStorage.setItem(DELIVERY_PIN_KEY, selectedPin);
        } else {
            localStorage.removeItem(DELIVERY_PIN_KEY);
        }

        updateDeliverySummary();
    });
}
const checkoutButton = document.getElementById("checkout-button");

if (checkoutButton) {
    checkoutButton.addEventListener("click", () => {
        if (!getCart().length) {
            alert("Your cart is empty.");
            return;
        }

        window.location.href = "checkout.html";
    });
}

renderCart();
});

window.DKCart = {
    getCart,
    saveCart,
    renderCart
};

renderCart();
