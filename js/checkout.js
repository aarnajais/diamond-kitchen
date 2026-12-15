
function escapeCheckoutText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

const checkoutForm = document.getElementById("checkout-form");
const pincodeInput = document.getElementById("pincode");
const pincodeMessage = document.getElementById("pincode-message");

const savedAddressList = document.getElementById("saved-address-list");
const newAddressForm = document.getElementById("new-address-form");

let currentZone = null;
let currentUser = null;
let selectedAddressId = null;
let savedAddresses = [];

let deliveryCheckRequest = 0;

// =====================================
// DELIVERY CHARGE CALCULATION
// =====================================

function calculateDeliveryCharge(distanceKm) {
    if (
        typeof distanceKm !== "number" ||
        !Number.isFinite(distanceKm) ||
        distanceKm < 0
    ) {
        return null;
    }

    if (distanceKm <= 3) return 0;
    if (distanceKm <= 10) return 148;
    if (distanceKm <= 15) return 187;

    return 187 + Math.ceil(distanceKm - 15) * 20;
}

// =====================================
// DELIVERY ZONE DISTANCES
// =====================================

// Replace null only after the kitchen owner confirms
// the approximate distance from the kitchen.

const DELIVERY_ZONE_DISTANCES = {
    "140507": null,
    "140603": null,
    "160104": null,
    "134109": null
};

function getDeliveryChargeForPincode(pincode) {
    const distanceKm =
        DELIVERY_ZONE_DISTANCES[String(pincode || "").trim()];

    if (distanceKm === undefined || distanceKm === null) {
        return null;
    }

    return calculateDeliveryCharge(distanceKm);
}

// =====================================
// DELIVERY WINDOWS
// =====================================

const DELIVERY_WINDOWS = {
    breakfast: "8:00 AM – 10:00 AM",
    lunch: "12:00 PM – 2:00 PM",
    dinner: "7:30 PM – 10:00 PM"
};

// =====================================
// AUTOMATIC DELIVERY SCHEDULE
// =====================================

function getCartDeliverySlots(cart) {
    const slots = new Set();

    cart.forEach(item => {
        if (item.type === "tiffin") {
            (item.meals || []).forEach(meal => {
                const slot = String(meal).toLowerCase();

                if (DELIVERY_WINDOWS[slot]) {
                    slots.add(slot);
                }
            });

            return;
        }

        const category = String(
            item.category_slug ||
            item.category ||
            ""
        ).toLowerCase().trim();

        if (DELIVERY_WINDOWS[category]) {
            slots.add(category);
        }
    });

    return ["breakfast", "lunch", "dinner"]
        .filter(slot => slots.has(slot));
}

function renderDeliverySchedule(cart) {
    const container = document.getElementById(
        "delivery-schedule-list"
    );

    if (!container) return;

    const slots = getCartDeliverySlots(cart);

    if (!slots.length) {
        container.innerHTML = `
            <p class="summary-loading">
                Your delivery schedule will appear here.
            </p>
        `;
        return;
    }

    container.innerHTML = slots.map(slot => `
        <div class="checkout-summary-item delivery-schedule-item">
            <h4>${escapeCheckoutText(
                slot.charAt(0).toUpperCase() + slot.slice(1)
            )}</h4>
            <p>${DELIVERY_WINDOWS[slot]}</p>
        </div>
    `).join("");
}

// =====================================
// CHECKOUT SUMMARY
// =====================================

function renderCheckoutSummary() {
    const cart = window.DKCart.getCart();

    const container = document.getElementById("checkout-items");
    const count = document.getElementById("checkout-count");
    const notice = document.getElementById("tiffin-date-notice");

    if (!container) return;

    const totalQuantity = cart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    if (count) count.textContent = totalQuantity;

    renderDeliverySchedule(cart);

    const foodTotal = document.getElementById("checkout-food-total");
    const estimatedTotal = document.getElementById(
        "checkout-estimated-total"
    );

    if (!cart.length) {
        container.innerHTML = `
            <p class="summary-loading">
                Your cart is empty.
                <a href="menu.html">Explore our menu</a>
            </p>
        `;

        if (notice) notice.hidden = true;
        if (foodTotal) foodTotal.textContent = "₹0";
        if (estimatedTotal) estimatedTotal.textContent = "₹0";

        return;
    }

    const today = new Date();

    const minDate = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    let tiffinIndex = 0;
    let subtotal = 0;

    container.innerHTML = cart.map(item => {
        const isTiffin = item.type === "tiffin";

        const details = isTiffin
            ? [
                item.duration,
                item.meals?.join(", "),
                item.foodPreference
            ].filter(Boolean).join(" · ")
            : item.category || "Individual food order";

        let dateField = "";

        if (isTiffin) {
            const index = tiffinIndex++;

            dateField = `
                <div class="form-field tiffin-start-date">
                    <label for="tiffin-start-${index}">
                        Subscription start date
                    </label>

                    <input
                        type="date"
                        id="tiffin-start-${index}"
                        class="tiffin-start-input"
                        data-cart-index="${index}"
                        form="checkout-form"
                        min="${minDate}"
                        required
                    >
                </div>
            `;
        }

        const price = Number(item.price);

        const hasPrice =
            item.price !== null &&
            item.price !== undefined &&
            Number.isFinite(price) &&
            price >= 0;

        const quantity = isTiffin
            ? 1
            : Number(item.quantity || 0);

        const itemTotal = hasPrice
            ? price * quantity
            : 0;

        if (hasPrice) subtotal += itemTotal;

        return `
            <div class="checkout-summary-item">
                <h4>${escapeCheckoutText(item.name)}</h4>
                <p>${escapeCheckoutText(details)}</p>

                ${
                    isTiffin
                        ? "<p>1 subscription</p>"
                        : `<p>Quantity: ${quantity}</p>`
                }

                <p>
                    ${
                        hasPrice
                            ? "₹" + itemTotal.toLocaleString("en-IN")
                            : "Price to be confirmed"
                    }
                </p>

                ${dateField}
            </div>
        `;
    }).join("");

    const hasUnpricedItems = cart.some(item =>
        item.price == null ||
        !Number.isFinite(Number(item.price))
    );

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

    if (notice) {
        notice.hidden = !cart.some(
            item => item.type === "tiffin"
        );
    }
}

renderCheckoutSummary();

// =====================================
// ADDRESS FORM HELPERS
// =====================================

function setAddressFormEditable(editable) {
    [
        "address",
        "area",
        "landmark",
        "city",
        "pincode",
        "delivery-instructions"
    ].forEach(id => {
        const field = document.getElementById(id);

        if (field) field.readOnly = !editable;
    });
}

function fillAddressForm(address) {
    document.getElementById("address").value =
        address.house_details || "";

    document.getElementById("area").value =
        address.area || "";

    document.getElementById("landmark").value =
        address.landmark || "";

    document.getElementById("city").value =
        address.city || "";

    document.getElementById("pincode").value =
        address.pincode || "";

    document.getElementById("delivery-instructions").value =
        address.delivery_instructions || "";

    setAddressFormEditable(false);

    checkDeliveryZone();
}

function clearAddressForm() {
    [
        "address",
        "area",
        "landmark",
        "city",
        "pincode",
        "delivery-instructions"
    ].forEach(id => {
        const field = document.getElementById(id);

        if (field) field.value = "";
    });

    setAddressFormEditable(true);

    currentZone = null;
    deliveryCheckRequest++;

    showPinMessage("");
}

function renderSavedAddresses() {
    if (!savedAddressList) return;

    const newAddressOption = `
        <label class="saved-address-option">
            <input
                type="radio"
                name="saved-address"
                value="new"
                ${selectedAddressId === null ? "checked" : ""}
            >

            <span>
                <strong>Use a new address</strong>
                <small>Enter a different delivery address.</small>
            </span>
        </label>
    `;

    if (!savedAddresses.length) {
        savedAddressList.innerHTML = `
            <p class="summary-loading">
                No saved addresses yet. Enter a new address below.
            </p>
            ${newAddressOption}
        `;
        return;
    }

    savedAddressList.innerHTML = `
        ${savedAddresses.map(address => `
            <label class="saved-address-option">
                <input
                    type="radio"
                    name="saved-address"
                    value="${escapeCheckoutText(address.id)}"
                    ${selectedAddressId === address.id ? "checked" : ""}
                >

                <span>
                    <strong>
                        ${escapeCheckoutText(
                            address.label || "Saved address"
                        )}
                        ${address.is_default ? " · Default" : ""}
                    </strong>

                    <small>
                        ${escapeCheckoutText(address.house_details)},
                        ${escapeCheckoutText(address.area)},
                        ${escapeCheckoutText(address.city)} -
                        ${escapeCheckoutText(address.pincode)}
                    </small>

                    ${
                        address.landmark
                            ? `<small>Landmark: ${escapeCheckoutText(address.landmark)}</small>`
                            : ""
                    }
                </span>
            </label>
        `).join("")}

        ${newAddressOption}
    `;

    savedAddressList.querySelectorAll(
        'input[name="saved-address"]'
    ).forEach(radio => {
        radio.addEventListener("change", () => {
            if (radio.value === "new") {
                selectedAddressId = null;
                clearAddressForm();
                return;
            }

            const address = savedAddresses.find(
                item => item.id === radio.value
            );

            if (!address) return;

            selectedAddressId = address.id;
            fillAddressForm(address);
        });
    });
}

// =====================================
// LOAD SAVED ADDRESSES
// =====================================

async function loadSavedAddresses() {
    if (!savedAddressList) return;

    savedAddressList.textContent = "Loading saved addresses...";

    try {
        const {
            data: { user },
            error: authError
        } = await window.supabaseClient.auth.getUser();

        if (authError) throw authError;

        if (!user) {
            savedAddressList.innerHTML = `
                <p>
                    Please <a href="login.html">log in</a>
                    to access your saved addresses.
                </p>
                <p>You can also enter a new address below.</p>
            `;

            selectedAddressId = null;
            clearAddressForm();

            return;
        }

        currentUser = user;

        const { data, error } = await window.supabaseClient
            .from("addresses")
            .select(`
                id,
                label,
                house_details,
                area,
                city,
                pincode,
                landmark,
                delivery_instructions,
                is_default,
                created_at
            `)
            .eq("customer_id", user.id)
            .order("is_default", { ascending: false })
            .order("created_at", { ascending: false });

        if (error) throw error;

        savedAddresses = data || [];

        if (savedAddresses.length) {
            const defaultAddress = savedAddresses.find(
                address => address.is_default
            ) || savedAddresses[0];

            selectedAddressId = defaultAddress.id;

            fillAddressForm(defaultAddress);
        } else {
            selectedAddressId = null;
            clearAddressForm();
        }

        renderSavedAddresses();

        const { data: profile, error: profileError } =
            await window.supabaseClient
                .from("profiles")
                .select("full_name, phone, email")
                .eq("id", user.id)
                .maybeSingle();

        if (profileError) {
            console.error("Profile loading error:", profileError);
        }

        if (profile) {
            const name = document.getElementById("customer-name");
            const phone = document.getElementById("customer-phone");
            const email = document.getElementById("customer-email");

            if (name && !name.value) {
                name.value = profile.full_name || "";
            }

            if (phone && !phone.value) {
                phone.value = profile.phone || "";
            }

            if (email && !email.value) {
                email.value = profile.email || user.email || "";
            }
        }

    } catch (error) {
        console.error("Saved address loading error:", error);

        savedAddressList.innerHTML = `
            <p class="form-message error">
                Unable to load saved addresses.
                Please enter your delivery address manually.
            </p>

            <label class="saved-address-option">
                <input
                    type="radio"
                    name="saved-address"
                    value="new"
                    checked
                >

                <span>
                    <strong>Use a new address</strong>
                </span>
            </label>
        `;

        selectedAddressId = null;
        clearAddressForm();
    }
}

// =====================================
// SAVED ADDRESS RADIO HANDLING
// =====================================

if (savedAddressList) {
    savedAddressList.addEventListener("change", event => {
        if (event.target.name !== "saved-address") return;

        if (event.target.value === "new") {
            selectedAddressId = null;
            clearAddressForm();
        }
    });
}

loadSavedAddresses();

// =====================================
// DELIVERY PIN CODE CHECK
// =====================================

function showPinMessage(message, type = "") {
    if (!pincodeMessage) return;

    pincodeMessage.textContent = message;
    pincodeMessage.className = "form-message";

    if (type) {
        pincodeMessage.classList.add(type);
    }
}

async function checkDeliveryZone() {
    const requestId = ++deliveryCheckRequest;

    const pin = pincodeInput?.value.trim() || "";

    currentZone = null;

    if (!pin) {
        showPinMessage("");
        return null;
    }

    if (!/^\d{6}$/.test(pin)) {
        showPinMessage(
            "Please enter a valid 6-digit PIN code.",
            "error"
        );

        return null;
    }

    try {
        const { data, error } = await window.supabaseClient
            .from("delivery_zones")
            .select("pincode, area_name, delivery_charge")
            .eq("pincode", pin)
            .eq("is_active", true)
            .maybeSingle();

        if (requestId !== deliveryCheckRequest) return null;

        if (error) throw error;

        if (!data) {
            showPinMessage(
                "This PIN code is not currently in our delivery list. Contact us to enquire.",
                "error"
            );

            return null;
        }

        const calculatedCharge =
            getDeliveryChargeForPincode(pin);

        currentZone = {
            ...data,
            estimated_delivery_charge: calculatedCharge
        };

        if (calculatedCharge === null) {
            showPinMessage(
                `We serve ${data.area_name}, but its delivery distance and charge are not confirmed yet.`,
                "error"
            );

            return currentZone;
        }

        showPinMessage(
            calculatedCharge === 0
                ? `Delivery is free for ${data.area_name}.`
                : `Delivery is listed for ${data.area_name}. Estimated delivery charge: ₹${calculatedCharge}.`,
            "success"
        );

        return currentZone;

    } catch (error) {
        console.error("Delivery zone check failed:", error);

        if (requestId === deliveryCheckRequest) {
            showPinMessage(
                "Unable to check delivery availability. Please try again.",
                "error"
            );
        }

        return null;
    }
}

if (pincodeInput) {
    pincodeInput.addEventListener("input", () => {
        currentZone = null;

        if (!pincodeInput.readOnly) {
            checkDeliveryZone();
        }
    });

    pincodeInput.addEventListener("blur", () => {
        if (!pincodeInput.readOnly) {
            checkDeliveryZone();
        }
    });
}

// =====================================
// CHECKOUT SUBMISSION
// =====================================

if (checkoutForm) {
    checkoutForm.addEventListener("submit", async event => {
        event.preventDefault();

        const submitButton = checkoutForm.querySelector(
            'button[type="submit"]'
        );

        if (submitButton) submitButton.disabled = true;

        try {
            const cart = window.DKCart.getCart();

            if (!cart.length) {
                alert("Your cart is empty.");
                return;
            }

            const uuidPattern =
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

            const invalidMenuItem = cart.some(item => {
                if (item.type === "tiffin") {
                    return false;
                }

                return (
                    item.type !== "menu" ||
                    !uuidPattern.test(item.menu_item_id || item.id || "") ||
                    !Number.isInteger(Number(item.quantity)) ||
                    Number(item.quantity) < 1 ||
                    Number(item.quantity) > 20
                );
            });

            if (invalidMenuItem) {
                alert(
                    "Your cart contains an outdated or invalid menu item. Please remove it and add it again."
                );

                return;
            }

            const {
                data: { user },
                error: authError
            } = await window.supabaseClient.auth.getUser();

            if (authError || !user) {
                alert("Please log in before placing your order.");

                window.location.href = "login.html";

                return;
            }

            let addressId = selectedAddressId;

            const houseDetails =
                document.getElementById("address")?.value.trim();

            const area =
                document.getElementById("area")?.value.trim();

            const landmark =
                document.getElementById("landmark")?.value.trim();

            const city =
                document.getElementById("city")?.value.trim();

            const pincode =
                pincodeInput?.value.trim();

            const instructions =
                document.getElementById("delivery-instructions")?.value.trim();

            const customerName =
                document.getElementById("customer-name")?.value.trim();

            const customerPhone =
                document.getElementById("customer-phone")?.value.trim();

            if (
                !customerName ||
                customerName.length < 2 ||
                customerName.length > 100 ||
                !/^[6-9][0-9]{9}$/.test(customerPhone || "")
            ) {
                alert(
                    "Please check your name and 10-digit mobile number."
                );

                return;
            }

            if (
                !houseDetails ||
                !area ||
                !city ||
                !/^\d{6}$/.test(pincode || "")
            ) {
                alert("Please complete your delivery address.");
                return;
            }

            if (addressId) {
                const { data: verifiedAddress, error: verifyError } =
                    await window.supabaseClient
                        .from("addresses")
                        .select("id")
                        .eq("id", addressId)
                        .eq("customer_id", user.id)
                        .maybeSingle();

                if (verifyError || !verifiedAddress) {
                    alert(
                        "Your selected saved address could not be verified. Please select it again."
                    );

                    return;
                }
            }

            const zone = await checkDeliveryZone();

            if (!zone) {
                alert(
                    "This PIN code could not be verified for delivery."
                );

                return;
            }

            if (zone.estimated_delivery_charge === null) {
                alert(
                    "Delivery distance and charges for this PIN code are not confirmed yet. Orders are temporarily unavailable."
                );

                return;
            }

            // The current database RPC still uses its old
            // delivery charge logic. Do not submit an order
            // until the database is updated to verify this
            // new pricing independently.

            alert(
                "Your delivery estimate is ready, but order placement is temporarily paused while we update the secure database delivery pricing. Your cart has been preserved."
            );

            return;

        } catch (error) {
            console.error("Checkout error:", error);

            alert(
                error.message ||
                "Something went wrong. Please try again."
            );

        } finally {
            if (submitButton) {
                submitButton.disabled = false;
            }
        }
    });
}

console.log("Diamond Kitchen checkout initialized.");
