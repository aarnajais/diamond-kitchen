
function escapeCheckoutText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// =====================================
// DOM ELEMENTS
// =====================================

const checkoutForm = document.getElementById("checkout-form");
const pincodeInput = document.getElementById("pincode");
const pincodeMessage = document.getElementById("pincode-message");

const savedAddressList = document.getElementById("saved-address-list");
const newAddressForm = document.getElementById("new-address-form");

// =====================================
// CHECKOUT STATE
// =====================================

let currentZone = null;
let currentUser = null;
let selectedAddressId = null;
let savedAddresses = [];

let deliveryCheckRequest = 0;

let checkoutSubtotal = 0;
let checkoutHasUnpricedItems = false;

// =====================================
// DELIVERY CHARGES
// =====================================

function getDeliveryChargeForPincode(pincode) {
    const pin = String(pincode || "").trim();

    return Object.prototype.hasOwnProperty.call(
        DELIVERY_CHARGES,
        pin
    )
        ? DELIVERY_CHARGES[pin]
        : null;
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
// CHECKOUT TOTALS
// =====================================

function updateCheckoutTotals() {
    const deliveryElement = document.getElementById(
        "checkout-delivery"
    );

    const estimatedTotal = document.getElementById(
        "checkout-estimated-total"
    );

    const charge = currentZone
        ? currentZone.estimated_delivery_charge
        : null;

    if (deliveryElement) {
        deliveryElement.textContent = charge === null
            ? "Select location"
            : `₹${charge.toLocaleString("en-IN")}`;
    }

    if (estimatedTotal) {
        if (checkoutHasUnpricedItems || charge === null) {
            estimatedTotal.textContent = "Pending";
        } else {
            estimatedTotal.textContent =
                `₹${(checkoutSubtotal + charge).toLocaleString("en-IN")}`;
        }
    }
}

// =====================================
// CHECKOUT SUMMARY
// =====================================

function renderCheckoutSummary() {
    const cart = window.DKCart.getCart();

    const container = document.getElementById("checkout-items");
    const count = document.getElementById("checkout-count");
    const notice = document.getElementById("tiffin-date-notice");
    const foodTotal = document.getElementById("checkout-food-total");

    if (!container) return;

    const totalQuantity = cart.reduce(
        (total, item) => total + Number(item.quantity || 0),
        0
    );

    if (count) {
        count.textContent = totalQuantity;
    }

    renderDeliverySchedule(cart);

    if (!cart.length) {
        container.innerHTML = `
            <p class="summary-loading">
                Your cart is empty.
                <a href="menu.html">Explore our menu</a>
            </p>
        `;

        checkoutSubtotal = 0;
        checkoutHasUnpricedItems = false;

        if (notice) notice.hidden = true;
        if (foodTotal) foodTotal.textContent = "₹0";

        updateCheckoutTotals();
        return;
    }

    const today = new Date();

    const minDate = new Date(
        today.getTime() - today.getTimezoneOffset() * 60000
    ).toISOString().split("T")[0];

    let subtotal = 0;

    container.innerHTML = cart.map((item, index) => {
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
            price > 0;

        const quantity = isTiffin
            ? 1
            : Number(item.quantity || 0);

        const itemTotal = hasPrice
            ? price * quantity
            : 0;

        if (hasPrice) {
            subtotal += itemTotal;
        }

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

    checkoutHasUnpricedItems = cart.some(item => {
        const price = Number(item.price);

        return (
            item.price == null ||
            !Number.isFinite(price) ||
            price <= 0
        );
    });

    checkoutSubtotal = subtotal;

    if (foodTotal) {
        foodTotal.textContent = checkoutHasUnpricedItems
            ? `₹${subtotal.toLocaleString("en-IN")} + unpriced items`
            : `₹${subtotal.toLocaleString("en-IN")}`;
    }

    if (notice) {
        notice.hidden = !cart.some(
            item => item.type === "tiffin"
        );
    }

    updateCheckoutTotals();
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

        if (!field) return;

        if (field.tagName === "SELECT") {
            field.disabled = !editable;
        } else {
            field.readOnly = !editable;
        }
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

    pincodeInput.value = address.pincode || "";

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

        if (field) {
            field.value = "";
        }
    });

    setAddressFormEditable(true);

    currentZone = null;
    deliveryCheckRequest++;

    showPinMessage("");
    updateCheckoutTotals();

    const savedPin = localStorage.getItem(DELIVERY_PIN_KEY);

    if (
        savedPin &&
        getDeliveryChargeForPincode(savedPin) !== null &&
        pincodeInput
    ) {
        pincodeInput.value = savedPin;
        checkDeliveryZone();
    }
}

// =====================================
// SAVED ADDRESS DISPLAY
// =====================================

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

        const {
            data: profile,
            error: profileError
        } = await window.supabaseClient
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

    updateCheckoutTotals();

    if (!pin) {
        showPinMessage("");
        return null;
    }

    const calculatedCharge = getDeliveryChargeForPincode(pin);

    if (calculatedCharge === null) {
        showPinMessage(
            "Please select one of our available delivery locations.",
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

        if (requestId !== deliveryCheckRequest) {
            return null;
        }

        if (error) throw error;

        if (!data) {
            showPinMessage(
                "This location is not currently active for delivery. Please contact us to enquire.",
                "error"
            );

            return null;
        }

        const databaseCharge = Number(data.delivery_charge);

        if (
            !Number.isFinite(databaseCharge) ||
            databaseCharge !== calculatedCharge
        ) {
            showPinMessage(
                "Delivery charges could not be verified. Please try again.",
                "error"
            );

            currentZone = null;

            updateCheckoutTotals();

            return null;
        }

        currentZone = {
            ...data,
            estimated_delivery_charge: databaseCharge
        };

        localStorage.setItem(DELIVERY_PIN_KEY, pin);

        showPinMessage(
            `Delivery available in ${data.area_name}. Delivery charge: ₹${calculatedCharge}.`,
            "success"
        );

        updateCheckoutTotals();

        return currentZone;

    } catch (error) {
        console.error("Delivery zone check failed:", error);

        if (requestId === deliveryCheckRequest) {
            currentZone = null;

            showPinMessage(
                "Unable to check delivery availability. Please try again.",
                "error"
            );

            updateCheckoutTotals();
        }

        return null;
    }
}

// =====================================
// PIN CODE CHANGE
// =====================================

if (pincodeInput) {
    pincodeInput.addEventListener("change", () => {
        currentZone = null;

        const pin = pincodeInput.value;

        if (pin) {
            localStorage.setItem(DELIVERY_PIN_KEY, pin);
        } else {
            localStorage.removeItem(DELIVERY_PIN_KEY);
        }

        checkDeliveryZone();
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

        if (submitButton) {
            submitButton.disabled = true;
        }

        try {
            const cart = window.DKCart.getCart();

            // =====================================
            // CART VALIDATION
            // =====================================

            if (!cart.length) {
                alert("Your cart is empty.");
                return;
            }

            // =====================================
            // PAYMENT VALIDATION
            // =====================================

            const selectedPayment = checkoutForm.querySelector(
                'input[name="payment"]:checked'
            )?.value;

            if (!["upi", "qr", "cod"].includes(selectedPayment)) {
                alert("Please select a payment preference.");
                return;
            }

            // =====================================
            // TIFFIN DATE VALIDATION
            // =====================================

            const tiffinItems = cart.filter(
                item => item.type === "tiffin"
            );

            const tiffinDateInputs = Array.from(
                document.querySelectorAll(".tiffin-start-input")
            );

            if (tiffinItems.length !== tiffinDateInputs.length) {
                alert(
                    "Please refresh checkout and select your subscription dates again."
                );

                return;
            }

            const tiffinStartDates = {};

            for (const input of tiffinDateInputs) {
                const cartIndex = Number(input.dataset.cartIndex);
                const startDate = input.value;

                if (
                    !Number.isInteger(cartIndex) ||
                    !cart[cartIndex] ||
                    cart[cartIndex].type !== "tiffin" ||
                    !startDate ||
                    !/^\d{4}-\d{2}-\d{2}$/.test(startDate) ||
                    Object.prototype.hasOwnProperty.call(
                        tiffinStartDates,
                        cartIndex
                    )
                ) {
                    alert(
                        "Please select a valid start date for every tiffin subscription."
                    );

                    return;
                }

                tiffinStartDates[cartIndex] = startDate;
            }

            if (
                Object.keys(tiffinStartDates).length !== tiffinItems.length
            ) {
                alert(
                    "Please select a start date for every tiffin subscription."
                );

                return;
            }

            const currentDateForValidation = new Date();

            const todayForValidation = new Date(
                currentDateForValidation.getTime() -
                currentDateForValidation.getTimezoneOffset() * 60000
            ).toISOString().split("T")[0];

            const invalidTiffinDate = Object.values(
                tiffinStartDates
            ).some(date => date < todayForValidation);

            if (invalidTiffinDate) {
                alert(
                    "Tiffin subscription start date cannot be in the past."
                );

                return;
            }

            // =====================================
            // MENU ITEM VALIDATION
            // =====================================

            const uuidPattern =
                /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

            const invalidMenuItem = cart.some(item => {
                if (item.type === "tiffin") {
                    return false;
                }

                return (
                    !["menu", "food"].includes(item.type) ||
                    !uuidPattern.test(
                        item.menu_item_id || item.id || ""
                    ) ||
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

            // =====================================
            // AUTHENTICATION
            // =====================================

            const {
                data: { user },
                error: authError
            } = await window.supabaseClient.auth.getUser();

            if (authError || !user) {
                alert("Please log in before placing your order.");

                window.location.href = "login.html";

                return;
            }

            currentUser = user;

            // =====================================
            // DELIVERY ADDRESS DETAILS
            // =====================================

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
                getDeliveryChargeForPincode(pincode) === null
            ) {
                alert(
                    "Please complete your delivery address and select an available delivery location."
                );

                return;
            }

            // =====================================
            // VERIFY SAVED ADDRESS
            // =====================================

            if (addressId) {
                const {
                    data: verifiedAddress,
                    error: verifyError
                } = await window.supabaseClient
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

            // =====================================
            // VERIFY DELIVERY ZONE
            // =====================================

            const zone = await checkDeliveryZone();

            if (!zone) {
                alert(
                    "This location could not be verified for delivery."
                );

                return;
            }

            // =====================================
            // SAVE NEW ADDRESS
            // =====================================

            if (!addressId) {
                const {
                    data: newAddress,
                    error: addressError
                } = await window.supabaseClient
                    .from("addresses")
                    .insert({
                        customer_id: user.id,
                        label: "Checkout address",
                        house_details: houseDetails,
                        area: area,
                        city: city,
                        pincode: pincode,
                        landmark: landmark || null,
                        delivery_instructions: instructions || null,
                        is_default: false
                    })
                    .select("id")
                    .single();

                if (addressError || !newAddress) {
                    console.error(
                        "Address saving failed:",
                        addressError
                    );

                    alert(
                        "Unable to save your delivery address. Please try again."
                    );

                    return;
                }

                addressId = newAddress.id;
                selectedAddressId = newAddress.id;
            }


            // =====================================
            // SECURE ORDER SUBMISSION
            // =====================================

            if (instructions && instructions.length > 500) {
                alert("Delivery instructions must be 500 characters or less.");
                return;
            }

            if (cart.length > 30) {
                alert("Your cart contains too many items.");
                return;
            }

            const orderItems = cart.map((item, index) => {
                if (item.type === "tiffin") {
                    return {
                        type: "tiffin",
                        duration: item.duration,
                        meals: item.meals,
                        foodPreference: item.foodPreference,
                        startDate: tiffinStartDates[index]
                    };
                }

                return {
                    type: item.type,
                    menu_item_id: item.menu_item_id || item.id,
                    quantity: Number(item.quantity)
                };
            });

            const orderPayload = {
                items: orderItems,
                address_id: addressId,
                payment_method: selectedPayment,
                notes: instructions || null,
                delivery_name: customerName,
                delivery_phone: customerPhone
            };

            const {
                data: orderResult,
                error: orderFunctionError
            } = await window.supabaseClient.functions.invoke(
                "create-order",
                {
                    body: orderPayload
                }
            );

            if (orderFunctionError) {
                console.error("Order submission failed:", orderFunctionError);

                let errorMessage =
                    "Unable to place your order. Please try again.";

                if (
                    orderFunctionError.context &&
                    typeof orderFunctionError.context.json === "function"
                ) {
                    try {
                        const errorBody =
                            await orderFunctionError.context.json();

                        if (errorBody?.error) {
                            errorMessage = errorBody.error;
                        }
                    } catch {
                        // Keep default error message.
                    }
                }

                alert(errorMessage);
                return;
            }

            if (
                !orderResult ||
                orderResult.success !== true ||
                !orderResult.order_id
            ) {
                console.error("Unexpected order response:", orderResult);

                alert(
                    "We couldn't confirm your order. Please contact Diamond Kitchen before trying again."
                );

                return;
            }

            // Clear cart only after confirmed order creation.
            window.DKCart.saveCart([]);
            renderCheckoutSummary();

            alert(
                `Your order has been placed successfully!\n\nOrder ID: ${orderResult.order_id}\nPayment status: Pending\n\nThank you for ordering from Diamond Kitchen!`
            );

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

// =====================================
// INITIALIZATION
// =====================================

console.log("Diamond Kitchen checkout initialized.");