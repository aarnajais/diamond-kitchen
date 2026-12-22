
// =====================================
// DIAMOND KITCHEN ACCOUNT DASHBOARD
// =====================================

const accountSupabase = window.supabaseClient;


// TAB SWITCHING

const accountTabs = document.querySelectorAll(".account-tab");
const accountPanels = document.querySelectorAll(".account-panel");

function activateAccountTab(target, updateHash = true) {
    const targetPanel = document.getElementById(target);

    if (!targetPanel || !targetPanel.classList.contains("account-panel")) {
        return;
    }

    accountTabs.forEach(tab => {
        tab.classList.toggle("active", tab.dataset.tab === target);
    });

    accountPanels.forEach(panel => {
        panel.classList.toggle("active", panel.id === target);
    });

    if (updateHash && window.location.hash !== `#${target}`) {
        history.replaceState(null, "", `#${target}`);
    }
}

// Sidebar tab clicks
accountTabs.forEach(tab => {
    tab.addEventListener("click", () => {
        activateAccountTab(tab.dataset.tab);
    });
});

// Dropdown links and direct URL hashes
function activateTabFromHash() {
    const target = window.location.hash.replace("#", "") || "profile";
    activateAccountTab(target, false);
}

window.addEventListener("hashchange", activateTabFromHash);

// Activate the correct section when the page first loads
activateTabFromHash();



// LOAD CUSTOMER PROFILE

async function loadCustomerProfile() {
    try {
        const { data: sessionData, error: sessionError } =
            await accountSupabase.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
            window.location.href = "login.html";
            return;
        }

        const user = session.user;

        const { data: profile, error } = await accountSupabase
            .from("profiles")
            .select("full_name, phone, email")
            .eq("id", user.id)
            .single();

        if (error) {
    console.error("Profile loading error:", {
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint
    });
}

        document.getElementById("profile-name").textContent =
            profile?.full_name ||
            user.user_metadata?.full_name ||
            "Not provided";

        document.getElementById("profile-email").textContent =
            profile?.email || user.email || "Not provided";

        document.getElementById("profile-phone").textContent =
            profile?.phone ||
            user.user_metadata?.phone ||
            "Not provided";

    } catch (error) {
        console.error("Account error:", error);
        alert("Unable to load your account. Please log in again.");
    }
}


// LOGOUT

document.getElementById("logout-btn").addEventListener("click", async () => {
    const logoutButton = document.getElementById("logout-btn");

    logoutButton.disabled = true;
    logoutButton.textContent = "Logging out...";

    const { error } = await accountSupabase.auth.signOut();

    if (error) {
        console.error("Logout error:", error);
        alert("Unable to log out. Please try again.");

        logoutButton.disabled = false;
        logoutButton.textContent = "Logout";
        return;
    }

    window.location.href = "login.html";
});


// INITIALIZE DASHBOARD

loadCustomerProfile();

console.log("Diamond Kitchen account dashboard initialized.");

/* =====================================
   SAVED ADDRESSES - SUPABASE
===================================== */

let addressUser = null;
let savedAddresses = [];

const addressForm = document.getElementById("address-form");
const addressFormContainer = document.getElementById("address-form-container");
const addressList = document.getElementById("address-list");
const addressMessage = document.getElementById("address-form-message");

function escapeAddressHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showAddressMessage(message, isError = false) {
    addressMessage.textContent = message;
    addressMessage.style.color = isError ? "#B33A3A" : "#55734D";
}

function resetAddressForm() {
    addressForm.reset();
    document.getElementById("address-id").value = "";
    document.getElementById("address-form-title").textContent =
        "Add New Address";
    document.getElementById("save-address-btn").textContent =
        "Save Address";
    addressMessage.textContent = "";
}

async function loadSavedAddresses() {
    const { data, error } = await accountSupabase
        .from("addresses")
        .select("*")
        .eq("customer_id", addressUser.id)
        .order("created_at", { ascending: false });

    if (error) {
        console.error("Address loading error:", error);
        addressList.textContent = "Unable to load addresses.";
        return;
    }

    savedAddresses = data || [];
    renderSavedAddresses();
}

function renderSavedAddresses() {
    if (!savedAddresses.length) {
        addressList.textContent = "No saved addresses yet.";
        return;
    }

    addressList.innerHTML = savedAddresses.map(address => `
        <article class="saved-address-card">
            <div class="saved-address-top">
                <strong>${escapeAddressHTML(address.label)}</strong>
                ${address.is_default
                    ? '<span class="default-address-badge">Default</span>'
                    : ""}
            </div>

            <p>${escapeAddressHTML(address.house_details)}</p>
            <p>${escapeAddressHTML(address.area)}, 
               ${escapeAddressHTML(address.city)} -
               ${escapeAddressHTML(address.pincode)}</p>

            ${address.landmark
                ? `<p>Landmark: ${escapeAddressHTML(address.landmark)}</p>`
                : ""}

            ${address.delivery_instructions
                ? `<p>Instructions: ${escapeAddressHTML(address.delivery_instructions)}</p>`
                : ""}

            <div class="saved-address-actions">
                <button type="button" data-edit-address="${address.id}">
                    Edit
                </button>

                <button type="button" data-delete-address="${address.id}">
                    Delete
                </button>

                ${!address.is_default
                    ? `<button type="button" data-default-address="${address.id}">
                        Set as Default
                    </button>`
                    : ""}
            </div>
        </article>
    `).join("");
}


// OPEN FORM

document.getElementById("add-address-btn").addEventListener("click", () => {
    resetAddressForm();
    addressFormContainer.classList.add("visible");
});


// CANCEL FORM

document.getElementById("cancel-address-btn").addEventListener("click", () => {
    addressFormContainer.classList.remove("visible");
    resetAddressForm();
});


// SAVE ADDRESS

addressForm.addEventListener("submit", async event => {
    event.preventDefault();

    const saveButton = document.getElementById("save-address-btn");
    const addressId = document.getElementById("address-id").value;
    const isDefault = document.getElementById("default-address").checked;

    const pincode = document.getElementById("address-pincode").value.trim();

    if (!/^\d{6}$/.test(pincode)) {
        showAddressMessage("Enter a valid 6-digit PIN code.", true);
        return;
    }

    const addressData = {
        label: document.getElementById("address-label").value,
        house_details: document.getElementById("house-details").value.trim(),
        area: document.getElementById("address-area").value.trim(),
        city: document.getElementById("address-city").value.trim(),
        pincode,
        landmark: document.getElementById("address-landmark").value.trim(),
        delivery_instructions:
            document.getElementById("delivery-instructions").value.trim(),
        is_default: isDefault
    };

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    try {
        // Clear other default addresses first when needed.
        if (isDefault) {
            const { error: defaultError } = await accountSupabase
                .from("addresses")
                .update({ is_default: false })
                .eq("customer_id", addressUser.id);

            if (defaultError) throw defaultError;
        }

        let result;

        if (addressId) {
            result = await accountSupabase
                .from("addresses")
                .update(addressData)
                .eq("id", addressId)
                .eq("customer_id", addressUser.id);
        } else {
            result = await accountSupabase
                .from("addresses")
                .insert({
                    ...addressData,
                    customer_id: addressUser.id
                });
        }

        if (result.error) throw result.error;

        showAddressMessage("Address saved successfully!");
        resetAddressForm();
        addressFormContainer.classList.remove("visible");

        await loadSavedAddresses();

    } catch (error) {
        console.error("Address save error:", error);
        showAddressMessage(error.message || "Unable to save address.", true);
    } finally {
        saveButton.disabled = false;
        saveButton.textContent = addressId ? "Update Address" : "Save Address";
    }
});


// EDIT AND DELETE ADDRESS ACTIONS

addressList.addEventListener("click", async event => {
    const editButton = event.target.closest("[data-edit-address]");
    const deleteButton = event.target.closest("[data-delete-address]");
    const defaultButton = event.target.closest("[data-default-address]");

    if (editButton) {
        const address = savedAddresses.find(
            item => item.id === editButton.dataset.editAddress
        );

        if (!address) return;

        resetAddressForm();

        document.getElementById("address-id").value = address.id;
        document.getElementById("address-label").value = address.label;
        document.getElementById("house-details").value = address.house_details;
        document.getElementById("address-area").value = address.area;
        document.getElementById("address-city").value = address.city;
        document.getElementById("address-pincode").value = address.pincode;
        document.getElementById("address-landmark").value = address.landmark || "";
        document.getElementById("delivery-instructions").value =
            address.delivery_instructions || "";
        document.getElementById("default-address").checked = address.is_default;

        document.getElementById("address-form-title").textContent =
            "Edit Address";
        document.getElementById("save-address-btn").textContent =
            "Update Address";

        addressFormContainer.classList.add("visible");
        addressFormContainer.scrollIntoView({ behavior: "smooth" });
    }

    if (deleteButton) {
        const id = deleteButton.dataset.deleteAddress;

        if (!confirm("Are you sure you want to delete this address?")) return;

        const { error } = await accountSupabase
            .from("addresses")
            .delete()
            .eq("id", id)
            .eq("customer_id", addressUser.id);

        if (error) {
            console.error("Address delete error:", error);
            alert("Unable to delete this address.");
            return;
        }

        await loadSavedAddresses();
    }

    if (defaultButton) {
        const id = defaultButton.dataset.defaultAddress;

        try {
            const { error: clearError } = await accountSupabase
                .from("addresses")
                .update({ is_default: false })
                .eq("customer_id", addressUser.id);

            if (clearError) throw clearError;

            const { error: setError } = await accountSupabase
                .from("addresses")
                .update({ is_default: true })
                .eq("id", id)
                .eq("customer_id", addressUser.id);

            if (setError) throw setError;

            await loadSavedAddresses();

        } catch (error) {
            console.error("Default address error:", error);
            alert("Unable to update the default address.");
        }
    }
});


// INITIALIZE ADDRESSES

async function initializeAddresses() {
    const { data, error } = await accountSupabase.auth.getSession();

    if (error || !data.session) return;

    addressUser = data.session.user;
    await loadSavedAddresses();
}

initializeAddresses();




/* =====================================
   MY ORDERS - SUPABASE
===================================== */

let customerOrders = [];
let activeOrderFilter = "all";

const orderList = document.getElementById("order-list");

function formatOrderDate(date) {
    if (!date) return "Not available";

    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function formatOrderStatus(status) {
    return String(status || "pending")
        .replaceAll("_", " ")
        .replace(/\b\w/g, char => char.toUpperCase());
}

function formatOrderAmount(amount) {
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    }).format(Number(amount || 0));
}

function getOrderFilter(status) {
    const value = String(status || "").toLowerCase();

    if (value === "delivered") return "delivered";
    if (value === "cancelled") return "cancelled";

    if ([
        "pending",
        "confirmed",
        "preparing",
        "out_for_delivery"
    ].includes(value)) {
        return "active";
    }

    return "other";
}


// LOAD CUSTOMER ORDERS

async function loadCustomerOrders() {
    if (!orderList) return;

    orderList.textContent = "Loading your orders...";

    try {
        const {
            data: sessionData,
            error: sessionError
        } = await accountSupabase.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
            window.location.href = "login.html";
            return;
        }

        const { data, error } = await accountSupabase
            .from("orders")
            .select(`
                id,
                created_at,
                order_status,
                payment_method,
                payment_status,
                subtotal,
                delivery_charge,
                total_amount,
                delivery_slot,
                delivery_name,
                delivery_phone,
                delivery_address,
                delivery_area,
                delivery_city,
                delivery_pincode,

                order_items (
                    item_name,
                    quantity,
                    unit_price,
                    line_total
                ),

                tiffin_subscriptions (
                    plan_type,
                    selected_meals,
                    food_preference,
                    start_date,
                    end_date,
                    daily_rate,
                    total_amount,
                    subscription_status
                )
            `)
            .eq("customer_id", session.user.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        customerOrders = data || [];
        renderCustomerOrders();

    } catch (error) {
        console.error("Order loading error:", error);

        orderList.textContent =
            "Unable to load your orders. Please try again.";
    }
}


// RENDER CUSTOMER ORDERS

function renderCustomerOrders() {
    if (!orderList) return;

    let filteredOrders = customerOrders;

    if (activeOrderFilter !== "all") {
        filteredOrders = customerOrders.filter(order =>
            getOrderFilter(order.order_status) === activeOrderFilter
        );
    }

    if (!filteredOrders.length) {
        orderList.innerHTML = `
            <div class="order-empty">
                <h3>No orders found</h3>
                <p>
                    Your orders will appear here once you place an order.
                </p>
            </div>
        `;
        return;
    }

    orderList.innerHTML = filteredOrders.map(order => {
        const items = order.order_items || [];
        const subscriptions = order.tiffin_subscriptions || [];

        const itemPreview = items.length
            ? items.map(item =>
                `${escapeAddressHTML(item.item_name)} × ${Number(item.quantity)}`
            ).join("<br>")
            : "Order items unavailable";

        const itemDetails = items.length
            ? items.map(item => `
                <p>
                    ${escapeAddressHTML(item.item_name)}
                    × ${Number(item.quantity)}
                    — ${formatOrderAmount(item.line_total)}
                </p>
            `).join("")
            : "<p>No food item details available.</p>";

        const tiffinDetails = subscriptions.length
            ? subscriptions.map(subscription => `
                <div class="order-tiffin-details">
                    <h4>
                        ${escapeAddressHTML(
                            formatOrderStatus(subscription.plan_type)
                        )} Tiffin
                    </h4>

                    <p>
                        <strong>Meals:</strong>
                        ${escapeAddressHTML(
                            (subscription.selected_meals || []).join(", ")
                        )}
                    </p>

                    <p>
                        <strong>Food preference:</strong>
                        ${escapeAddressHTML(
                            formatOrderStatus(subscription.food_preference)
                        )}
                    </p>

                    <p>
                        <strong>Start date:</strong>
                        ${formatOrderDate(subscription.start_date)}
                    </p>

                    <p>
                        <strong>End date:</strong>
                        ${formatOrderDate(subscription.end_date)}
                    </p>

                    <p>
                        <strong>Subscription status:</strong>
                        ${escapeAddressHTML(
                            formatOrderStatus(subscription.subscription_status)
                        )}
                    </p>

                    <p>
                        <strong>Subscription amount:</strong>
                        ${formatOrderAmount(subscription.total_amount)}
                    </p>
                </div>
            `).join("")
            : "";

        const deliverySlots = Array.isArray(order.delivery_slot)
            ? order.delivery_slot.join(", ")
            : order.delivery_slot || "Not available";

        return `
            <article class="order-card">

                <div class="order-card-header">
                    <div>
                        <strong>
                            Order #${escapeAddressHTML(
                                order.id.slice(0, 8).toUpperCase()
                            )}
                        </strong>

                        <small>
                            ${formatOrderDate(order.created_at)}
                        </small>
                    </div>

                    <span class="order-status status-${escapeAddressHTML(String(order.order_status || "pending").toLowerCase())}">                        ${escapeAddressHTML(
                            formatOrderStatus(order.order_status))}
                    </span>
                </div>

                <div class="order-items-preview">
                    ${itemPreview}
                </div>

                <div class="order-card-footer">
                    <strong>
                        ${formatOrderAmount(order.total_amount)}
                    </strong>

                    <button
                        type="button"
                        class="order-details-btn"
                        data-order-details="${order.id}">
                        View Details
                    </button>
                </div>

                <div
                    class="order-details-content"
                    id="order-details-${order.id}"
                    hidden
                >

                    <h4>Food Items</h4>
                    <div class="order-detail-items">
                        ${itemDetails}
                    </div>

                    ${
                        subscriptions.length
                            ? `
                                <h4>Tiffin Subscriptions</h4>
                                ${tiffinDetails}
                            `
                            : ""
                    }

                    <h4>Delivery Details</h4>

                    <p>
                        <strong>Name:</strong>
                        ${escapeAddressHTML(order.delivery_name)}
                    </p>

                    <p>
                        <strong>Phone:</strong>
                        ${escapeAddressHTML(order.delivery_phone)}
                    </p>

                    <p>
                        <strong>Address:</strong>
                        ${escapeAddressHTML(order.delivery_address)},
                        ${escapeAddressHTML(order.delivery_area)},
                        ${escapeAddressHTML(order.delivery_city)}
                        - ${escapeAddressHTML(order.delivery_pincode)}
                    </p>

                    <p>
                        <strong>Delivery meals:</strong>
                        ${escapeAddressHTML(deliverySlots)}
                    </p>

                    <h4>Payment Details</h4>

                    <p>
                        <strong>Subtotal:</strong>
                        ${formatOrderAmount(order.subtotal)}
                    </p>

                    <p>
                        <strong>Delivery charge:</strong>
                        ${formatOrderAmount(order.delivery_charge)}
                    </p>

                    <p>
                        <strong>Payment method:</strong>
                        ${escapeAddressHTML(
                            formatOrderStatus(order.payment_method)
                        )}
                    </p>

                    <p>
                        <strong>Payment status:</strong>
                        ${escapeAddressHTML(
                            formatOrderStatus(order.payment_status)
                        )}
                    </p>

                    <p>
                        <strong>Order status:</strong>
                        ${escapeAddressHTML(
                            formatOrderStatus(order.order_status)
                        )}
                    </p>

                </div>

            </article>
        `;
    }).join("");
}


// FILTER BUTTONS

document.querySelectorAll(".order-filter").forEach(button => {
    button.addEventListener("click", () => {
        activeOrderFilter = button.dataset.status;

        document.querySelectorAll(".order-filter").forEach(item => {
            item.classList.remove("active");
        });

        button.classList.add("active");

        renderCustomerOrders();
    });
});


// ORDER DETAILS BUTTON

if (orderList) {
    orderList.addEventListener("click", event => {
        const button = event.target.closest("[data-order-details]");

        if (!button) return;

        const orderId = button.dataset.orderDetails;

        const details = document.getElementById(
            `order-details-${orderId}`
        );

        if (!details) return;

        details.hidden = !details.hidden;

        button.textContent = details.hidden
            ? "View Details"
            : "Hide Details";
    });
}


// INITIALIZE

loadCustomerOrders();

console.log("Diamond Kitchen order history initialized.");


/* =====================================
   TIFFIN SUBSCRIPTIONS - SUPABASE
===================================== */

const subscriptionList = document.getElementById("subscription-list");

let customerSubscriptions = [];

async function loadCustomerSubscriptions() {
    if (!subscriptionList) return;

    subscriptionList.textContent = "Loading your subscriptions...";

    try {
        const {
            data: sessionData,
            error: sessionError
        } = await accountSupabase.auth.getSession();

        if (sessionError) throw sessionError;

        const session = sessionData.session;

        if (!session) {
            window.location.href = "login.html";
            return;
        }

        const { data, error } = await accountSupabase
            .from("tiffin_subscriptions")
            .select(`
                id,
                plan_type,
                selected_meals,
                food_preference,
                start_date,
                end_date,
                daily_rate,
                total_amount,
                subscription_status,
                created_at
            `)
            .eq("customer_id", session.user.id)
            .order("created_at", { ascending: false });

        if (error) throw error;

        customerSubscriptions = data || [];
        renderCustomerSubscriptions();

    } catch (error) {
        console.error("Subscription loading error:", error);

        subscriptionList.textContent =
            "Unable to load subscriptions. Please try again.";
    }
}


// RENDER SUBSCRIPTIONS

function renderCustomerSubscriptions() {
    if (!subscriptionList) return;

    if (!customerSubscriptions.length) {
        subscriptionList.innerHTML = `
            <div class="subscription-empty">
                <h3>No subscriptions yet</h3>
                <p>
                    Your daily, weekly and monthly tiffin plans
                    will appear here after booking.
                </p>
                <a href="tiffin.html">Explore Tiffin Plans</a>
            </div>
        `;
        return;
    }

    subscriptionList.innerHTML = customerSubscriptions.map(sub => `
        <article class="subscription-card">

            <div class="subscription-card-header">
                <h3>
                    ${escapeAddressHTML(
                        formatOrderStatus(sub.plan_type)
                    )} Tiffin Plan
                </h3>

<span class="subscription-status status-${escapeAddressHTML(
    String(sub.subscription_status || "pending").toLowerCase()
)}">
    ${escapeAddressHTML(
        formatOrderStatus(sub.subscription_status)
    )}
</span>
            </div>

            <p>
                <strong>Selected meals:</strong>
                ${escapeAddressHTML(
                    (sub.selected_meals || []).join(", ")
                )}
            </p>

            <p>
                <strong>Food preference:</strong>
                ${escapeAddressHTML(
                    formatOrderStatus(sub.food_preference)
                )}
            </p>

            <p>
                <strong>Start date:</strong>
                ${formatOrderDate(sub.start_date)}
            </p>

            <p>
                <strong>End date:</strong>
                ${formatOrderDate(sub.end_date)}
            </p>

            <p>
                <strong>Daily rate per meal:</strong>
                ${formatOrderAmount(sub.daily_rate)}
            </p>

            <p>
                <strong>Total amount:</strong>
                ${formatOrderAmount(sub.total_amount)}
            </p>

        </article>
    `).join("");
}


// INITIALIZE

loadCustomerSubscriptions();

console.log("Diamond Kitchen subscriptions initialized.");



/* =====================================
   CUSTOMER PROFILE EDITING
===================================== */

const profileEditForm = document.getElementById(
    "profile-edit-form"
);

const profileEditContainer = document.getElementById(
    "profile-edit-container"
);

const profileEditMessage = document.getElementById(
    "profile-edit-message"
);

document.getElementById("edit-profile-btn")
    ?.addEventListener("click", () => {

        document.getElementById("edit-profile-name").value =
            document.getElementById("profile-name").textContent === "Not provided"
                ? ""
                : document.getElementById("profile-name").textContent;

        document.getElementById("edit-profile-phone").value =
            document.getElementById("profile-phone").textContent === "Not provided"
                ? ""
                : document.getElementById("profile-phone").textContent;

        document.getElementById("edit-profile-email").value =
            document.getElementById("profile-email").textContent;

        profileEditContainer.hidden = false;
        profileEditMessage.textContent = "";

        profileEditContainer.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
    });


document.getElementById("cancel-profile-edit")
    ?.addEventListener("click", () => {

        profileEditContainer.hidden = true;
        profileEditForm.reset();
        profileEditMessage.textContent = "";

    });


profileEditForm?.addEventListener("submit", async event => {

    event.preventDefault();

    const saveButton = document.getElementById("save-profile-btn");

    const fullName = document.getElementById(
        "edit-profile-name"
    ).value.trim();

    const phone = document.getElementById(
        "edit-profile-phone"
    ).value.trim();

    if (fullName.length < 2 || fullName.length > 100) {
        profileEditMessage.textContent =
            "Please enter a valid name.";
        return;
    }

    if (!/^[0-9]{10}$/.test(phone)) {
        profileEditMessage.textContent =
            "Please enter a valid 10-digit phone number.";
        return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "Saving...";

    profileEditMessage.textContent = "";

    try {

        const {
            data: sessionData,
            error: sessionError
        } = await accountSupabase.auth.getSession();

        if (sessionError) throw sessionError;

        const user = sessionData.session?.user;

        if (!user) {
            throw new Error("Please log in again.");
        }

        const { error } = await accountSupabase
            .from("profiles")
            .update({
                full_name: fullName,
                phone: phone
            })
            .eq("id", user.id);

        if (error) throw error;

        // Keep authentication metadata synchronized.
        const { error: metadataError } =
            await accountSupabase.auth.updateUser({
                data: {
                    full_name: fullName,
                    phone: phone
                }
            });

        if (metadataError) throw metadataError;

        document.getElementById("profile-name").textContent =
            fullName;

        document.getElementById("profile-phone").textContent =
            phone;

        profileEditMessage.textContent =
            "Profile updated successfully!";

        profileEditContainer.hidden = true;

        console.log("Customer profile updated.");

    } catch (error) {

        console.error("Profile update error:", error);

        profileEditMessage.textContent =
            error.message || "Unable to update profile.";

    } finally {

        saveButton.disabled = false;
        saveButton.textContent = "Save Changes";

    }

});
