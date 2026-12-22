const ORDER_STATUSES = [
    "pending",
    "confirmed",
    "preparing",
    "out_for_delivery",
    "delivered",
    "cancelled"
];

let adminOrders = [];
let adminSearchTerm = "";
let adminStatusFilter = "all";

const SUBSCRIPTION_STATUSES = [
    "pending",
    "active",
    "paused",
    "completed",
    "cancelled"
];

let adminSubscriptions = [];
let subscriptionSearchTerm = "";
let subscriptionStatusFilter = "all";

// MENU MANAGEMENT

let adminMenuItems = [];
let adminMenuCategories = [];

let menuSearchTerm = "";
let menuCategoryFilter = "all";
let menuFoodTypeFilter = "all";

let editingMenuItemId = null;
let selectedMenuImage = null;

// CUSTOMER MANAGEMENT

let adminCustomers = [];
let customerSearchTerm = "";
let selectedCustomerId = null;

// DELIVERY ZONE MANAGEMENT

let adminDeliveryZones = [];
let zoneSearchTerm = "";
let zoneStatusFilter = "all";
let editingDeliveryZoneId = null;

document.addEventListener("DOMContentLoaded", async () => {
    const root = document.getElementById("admin-root");

    function showMessage(message) {
        root.innerHTML = `
            <div style="padding:40px;font-family:DM Sans,sans-serif;">
                <h2>${escapeAdminText(message)}</h2>
            </div>
        `;
    }

    try {
        if (!window.supabaseClient) {
            throw new Error("Supabase client not initialized.");
        }

        const {
            data: { user },
            error: userError
        } = await window.supabaseClient.auth.getUser();

        if (userError || !user) {
            window.location.replace("auth.html");
            return;
        }

        const { data: profile, error: profileError } =
            await window.supabaseClient
                .from("profiles")
                .select("full_name, role")
                .eq("id", user.id)
                .single();

        if (profileError || !profile) {
            throw new Error("Unable to verify account permissions.");
        }

        if (!["owner", "manager"].includes(profile.role)) {
            showMessage("Access denied.");
            return;
        }

        initializeAdminDashboard(profile);

    } catch (error) {
        console.error("Admin dashboard error:", error);
        showMessage(error.message || "Something went wrong.");
    }
});

function escapeAdminText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatAdminCurrency(value) {
    return Number(value || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    });
}

function formatOrderStatus(status) {
    return String(status || "pending")
        .replace(/_/g, " ")
        .replace(/\b\w/g, letter => letter.toUpperCase());
}

function getStatusClass(status) {
    return String(status || "pending")
        .toLowerCase()
        .replace(/_/g, "-")
        .replace(/\s+/g, "-");
}

function showAdminToast(message, type = "success") {
    let toast = document.getElementById("admin-toast");

    if (!toast) {
        toast = document.createElement("div");
        toast.id = "admin-toast";
        document.body.appendChild(toast);
    }

    toast.className = `admin-toast ${type}`;
    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(window.adminToastTimer);

    window.adminToastTimer = setTimeout(() => {
        toast.classList.remove("show");
    }, 3000);
}

function initializeAdminDashboard(profile) {
    const root = document.getElementById("admin-root");

    root.innerHTML = `
        <div class="admin-layout">

            <aside class="admin-sidebar">

                <div class="admin-brand">
                    <h2>Diamond Kitchen</h2>
                    <p>Management Dashboard</p>
                </div>

                <nav class="admin-nav">
                    <button class="active" data-section="overview">
                        Overview
                    </button>

                    <button data-section="orders">
                        Orders
                    </button>

                    <button data-section="subscriptions">
                        Tiffin Subscriptions
                    </button>

                    <button data-section="menu">
                        Menu Management
                    </button>

                    <button data-section="customers">
                        Customers
                    </button>

                    <button data-section="delivery">
                        Delivery Zones
                    </button>
                    
                    <button data-section="payments">
                        Payments
                    </button>
                </nav>
                <div class="mobile-admin-nav">

    <label for="mobile-admin-navigation">
        Navigate to
    </label>

    <select id="mobile-admin-navigation">

        <option value="overview">Overview</option>
        <option value="orders">Orders</option>
        <option value="subscriptions">Tiffin Subscriptions</option>
        <option value="menu">Menu Management</option>
        <option value="customers">Customers</option>
        <option value="delivery">Delivery Zones</option>
        <option value="payments">Payments</option>

    </select>

</div>
                <div class="admin-sidebar-bottom">
                    <button id="admin-logout">Logout</button>
                </div>

            </aside>

            <main class="admin-main">

                <header class="admin-topbar" id="admin-topbar">
                    <div class="admin-heading">
                        <h1>Dashboard Overview</h1>
                        <p>
                            Welcome back,
                            ${escapeAdminText(profile.full_name || "Owner")}.
                        </p>
                    </div>

                    <div class="admin-user">
                        Role: ${escapeAdminText(profile.role)}
                    </div>
                </header>
                <section id="admin-overview-section">
                <section class="admin-stats" id="admin-stats">

                    <div class="admin-stat-card">
                        <p>Total Orders</p>
                        <h2 id="stat-orders">—</h2>
                    </div>

                    <div class="admin-stat-card">
                        <p>Pending Orders</p>
                        <h2 id="stat-pending">—</h2>
                    </div>

                    <div class="admin-stat-card">
                        <p>Customers</p>
                        <h2 id="stat-customers">—</h2>
                    </div>

                    <div class="admin-stat-card">
                        <p>Tiffin Subscriptions</p>
                        <h2 id="stat-subscriptions">—</h2>
                    </div>

                    <div class="admin-stat-card">
                        <p>Active Subscriptions</p>
                        <h2 id="stat-active-subscriptions">—</h2>
                    </div>
                </section>
                <section class="dashboard-analytics">

    <div class="analytics-header">
        <div>
            <h2>Business Analytics</h2>
            <p class="admin-muted">
                Track your kitchen's performance.
            </p>
        </div>

        <button id="refresh-analytics" class="admin-btn">
            Refresh Analytics
        </button>
    </div>

    <div class="analytics-cards">

        <div class="analytics-card">
            <span>Revenue Collected</span>
            <h3 id="analytics-total-revenue">₹0</h3>
            <small>Successfully paid orders</small>
        </div>

        <div class="analytics-card">
            <span>Today's Orders</span>
            <h3 id="analytics-today-orders">0</h3>
            <small>All order statuses</small>
        </div>

        <div class="analytics-card">
            <span>This Month's Revenue</span>
            <h3 id="analytics-month-revenue">₹0</h3>
            <small>Successfully paid orders</small>
        </div>

        <div class="analytics-card">
            <span>Average Order Value</span>
            <h3 id="analytics-average-order">₹0</h3>
            <small>Paid orders only</small>
        </div>

    </div>

    <div class="analytics-grid">

    <!-- ORDER STATUS PANEL -->
    <div class="analytics-panel">

        <h3>Order Status Breakdown</h3>

        <div id="analytics-order-status">
            <p class="admin-muted">Loading analytics...</p>
        </div>

    </div>


    <!-- MONTHLY REVENUE PANEL -->
    <div class="analytics-panel">

        <div class="analytics-panel-header">

            <h3>Monthly Revenue & Orders</h3>

            <div class="analytics-chart-controls">
                <select id="analytics-chart-range">
                    <option value="6">Last 6 months</option>
                    <option value="12">Last 12 months</option>
                </select>
            </div>

        </div>

        <div class="analytics-chart-wrapper">
            <canvas id="admin-revenue-chart"></canvas>
        </div>

    </div>
<div class="analytics-grid" style="margin-top:18px;">
    <div class="analytics-panel">
        <h3>Best-Selling Dishes</h3>
        <div id="analytics-popular-items">
            <p class="analytics-empty">
                Loading item performance...
            </p>
        </div>
    </div>

    <div class="analytics-panel">
        <div class="analytics-panel-header">
            <h3>Order Trends</h3>

            <div class="analytics-chart-controls">
                <select id="analytics-trend-range"
                        aria-label="Order trend period">
                    <option value="daily">Daily · last 7 days</option>
                    <option value="weekly">Weekly · last 8 weeks</option>
                    <option value="monthly">Monthly · last 6 months</option>
                </select>
            </div>
        </div>

        <div class="analytics-chart-wrapper">
            <canvas id="admin-order-trend-chart"></canvas>
        </div>
    </div>
</div>
</div>

</section>
                <section class="admin-panel" id="admin-overview-orders">

                    <div class="admin-panel-header">
                        <h2>Recent Orders</h2>
                        <span class="admin-muted">
                            Latest activity
                        </span>
                    </div>

                    <div class="admin-order-controls">

                        <input
                            type="search"
                            id="order-search"
                            placeholder="Search name, phone or order ID..."
                        >

                        <select id="order-status-filter">
                            <option value="all">All statuses</option>
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="preparing">Preparing</option>
                            <option value="out_for_delivery">
                                Out for delivery
                            </option>
                            <option value="delivered">Delivered</option>
                            <option value="cancelled">Cancelled</option>
                        </select>

                        <button id="refresh-orders">
                            Refresh
                        </button>

                    </div>

                    <div id="recent-orders">
                        <p class="admin-muted">Loading orders...</p>
                    </div>

                </section>
                </section>

                <section class="admin-panel" id="admin-subscriptions-panel" hidden>

                    <div class="admin-panel-header">
                        <div>
                            <h2>Tiffin Subscription Management</h2>
                                <p class="admin-muted">Manage customer meal subscriptions</p>
                        </div>

                        <button id="refresh-subscriptions">Refresh</button>
                    </div>

                    <div class="admin-order-controls">

                        <input type="search" id="subscription-search" placeholder="Search customer or subscription ID...">

                        <select id="subscription-status-filter">
                            <option value="all">All statuses</option>
                            <option value="pending">Pending</option>
                            <option value="active">Active</option>
                            <option value="paused">Paused</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                        </select>

                    </div>

                    <div id="subscriptions-table">
                        <p class="admin-muted">Loading subscriptions...</p>
                    </div>

                </section>


<section class="admin-panel" id="admin-menu-panel" hidden>

    <div class="admin-panel-header">
        <div>
            <h2>Menu Management</h2>
            <p class="admin-muted">
                Add, edit and manage your food menu.
            </p>
        </div>

        <button class="admin-btn" id="refresh-menu">
            Refresh Menu
        </button>
    </div>

    <div class="menu-stats">

        <div class="menu-stat-card">
            <p>Total Dishes</p>
            <h3 id="menu-total-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Available Dishes</p>
            <h3 id="menu-available-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Unavailable Dishes</p>
            <h3 id="menu-unavailable-count">—</h3>
        </div>

    </div>

    <div class="admin-panel">

        <div class="admin-panel-header">
            <h2 id="menu-form-heading">Add New Dish</h2>
        </div>

        <form id="menu-item-form" class="menu-form">

            <div class="menu-form-group">
                <label for="menu-name">Dish Name *</label>
                <input
                    type="text"
                    id="menu-name"
                    maxlength="100"
                    placeholder="e.g. Paneer Thali"
                    required
                >
            </div>

            <div class="menu-form-group">
                <label for="menu-category">Category *</label>
                <select id="menu-category" required>
                    <option value="">Loading categories...</option>
                </select>
            </div>

            <div class="menu-form-group">
                <label for="menu-food-type">Food Type *</label>
                <select id="menu-food-type" required>
                    <option value="veg">Vegetarian</option>
                    <option value="non_veg">Non-Vegetarian</option>
                </select>
            </div>

            <div class="menu-form-group">
                <label for="menu-price">Price (₹) *</label>
                <input
                    type="number"
                    id="menu-price"
                    min="0"
                    step="0.01"
                    placeholder="150"
                    required
                >
            </div>

            <div class="menu-form-group full-width">
                <label for="menu-description">Description</label>
                <textarea
                    id="menu-description"
                    maxlength="500"
                    placeholder="Describe the dish..."
                ></textarea>
            </div>

            <div class="menu-form-group full-width">
                <label for="menu-image">Dish Image</label>
                <input
                    type="file"
                    id="menu-image"
                    accept="image/jpeg,image/png,image/webp"
                >

                <span class="menu-image-help">
                    JPG, PNG or WEBP. Maximum 5 MB.
                </span>

                <img
                    id="menu-image-preview"
                    class="menu-image-preview"
                    alt="Dish preview"
                    hidden
                >
            </div>

            <div class="menu-form-group full-width">
                <label>
                    <input
                        type="checkbox"
                        id="menu-available"
                        checked
                    >
                    Make this dish available
                </label>
            </div>

            <div class="menu-form-group full-width menu-form-actions">

                <button type="submit" id="menu-submit-btn">
                    Add Dish
                </button>

                <button
                    type="button"
                    id="menu-cancel-btn"
                    hidden
                >
                    Cancel Editing
                </button>

            </div>

        </form>

    </div>

    <div class="admin-panel">

        <div class="admin-panel-header">
            <h2>All Menu Items</h2>
        </div>

        <div class="menu-toolbar">

            <input
                type="search"
                id="menu-search"
                placeholder="Search dishes..."
            >

            <select id="menu-category-filter">
                <option value="all">All Categories</option>
            </select>

            <select id="menu-food-filter">
                <option value="all">All Food Types</option>
                <option value="veg">Vegetarian</option>
                <option value="non_veg">Non-Vegetarian</option>
            </select>

        </div>

        <div id="menu-items-table">
            <p class="admin-muted">Loading menu...</p>
        </div>

    </div>

</section>

<section class="admin-panel" id="admin-customers-panel" hidden>

    <div class="admin-panel-header">
        <div>
            <h2>Customer Management</h2>
            <p class="admin-muted">
                View customers, their addresses and order history.
            </p>
        </div>

        <button class="admin-btn" id="refresh-customers">
            Refresh Customers
        </button>
    </div>

    <div class="menu-stats">

        <div class="menu-stat-card">
            <p>Total Customers</p>
            <h3 id="customer-total-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Registered This Month</p>
            <h3 id="customer-month-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Customers With Orders</p>
            <h3 id="customer-order-count">—</h3>
        </div>

    </div>

    <div class="admin-panel">

        <div class="admin-panel-header">
            <h2>Customer Directory</h2>
        </div>

        <div class="menu-toolbar">

            <input
                type="search"
                id="customer-search"
                placeholder="Search name, email or phone..."
            >

        </div>

        <div id="customers-table">
            <p class="admin-muted">Loading customers...</p>
        </div>

    </div>

</section>
<section class="admin-panel" id="admin-delivery-panel" hidden>

    <div class="admin-panel-header">
        <div>
            <h2>Delivery Zone Management</h2>
            <p class="admin-muted">
                Manage delivery areas, PIN codes and delivery charges.
            </p>
        </div>

        <button class="admin-btn" id="refresh-delivery-zones">
            Refresh Zones
        </button>
    </div>

    <div class="menu-stats">

        <div class="menu-stat-card">
            <p>Total Zones</p>
            <h3 id="zone-total-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Active Zones</p>
            <h3 id="zone-active-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Inactive Zones</p>
            <h3 id="zone-inactive-count">—</h3>
        </div>

    </div>

    <div class="admin-panel">

        <div class="admin-panel-header">
            <h2 id="zone-form-heading">Add Delivery Zone</h2>
        </div>

        <form id="delivery-zone-form" class="menu-form">

            <div class="menu-form-group">
                <label for="zone-pincode">PIN Code *</label>
                <input
                    type="text"
                    id="zone-pincode"
                    maxlength="6"
                    minlength="6"
                    inputmode="numeric"
                    pattern="[0-9]{6}"
                    placeholder="e.g. 140507"
                    required
                >
            </div>

            <div class="menu-form-group">
                <label for="zone-area">Area Name *</label>
                <input
                    type="text"
                    id="zone-area"
                    maxlength="100"
                    placeholder="e.g. Dera Bassi"
                    required
                >
            </div>

            <div class="menu-form-group">
                <label for="zone-charge">Delivery Charge (₹) *</label>
                <input
                    type="number"
                    id="zone-charge"
                    min="0"
                    step="0.01"
                    placeholder="30"
                    required
                >
            </div>

            <div class="menu-form-group">
                <label class="zone-checkbox-label">
                    <input type="checkbox" id="zone-active" checked>
                    Make this zone active
                </label>
            </div>

            <div class="menu-form-group full-width menu-form-actions">

                <button type="submit" id="zone-submit-btn">
                    Add Zone
                </button>

                <button type="button" id="zone-cancel-btn" hidden>
                    Cancel Editing
                </button>

            </div>

        </form>

    </div>

    <div class="admin-panel">

        <div class="admin-panel-header">
            <h2>All Delivery Zones</h2>
        </div>

        <div class="menu-toolbar">

            <input
                type="search"
                id="zone-search"
                placeholder="Search area or PIN code..."
            >

            <select id="zone-status-filter">
                <option value="all">All Zones</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
            </select>

        </div>

        <div id="delivery-zones-table">
            <p class="admin-muted">Loading delivery zones...</p>
        </div>

    </div>

</section>
<section class="admin-panel" id="admin-payments-panel" hidden>

    <div class="admin-panel-header">
        <div>
            <h2>Payment Management</h2>
            <p class="admin-muted">
                Track collected and outstanding order payments.
            </p>
        </div>

        <button class="admin-btn" id="refresh-payments">
            Refresh Payments
        </button>
    </div>

    <div class="menu-stats">

        <div class="menu-stat-card">
            <p>Paid Orders</p>
            <h3 id="payment-paid-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Pending Payments</p>
            <h3 id="payment-pending-count">—</h3>
        </div>

        <div class="menu-stat-card">
            <p>Paid Amount</p>
            <h3 id="payment-paid-total">—</h3>
        </div>

    </div>

    <div id="payment-method-breakdown"
         class="analytics-panel"></div>

    <div class="menu-toolbar">

        <input
            type="search"
            id="payment-search"
            placeholder="Search order, customer or phone..."
        >

        <select id="payment-status-filter">
            <option value="all">All payment statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
        </select>

        <select id="payment-method-filter">
            <option value="all">All payment methods</option>
        </select>

    </div>

    <div id="payments-table">
        <p class="admin-muted">Loading payments...</p>
    </div>

    <p class="admin-muted">
        Payment statuses are read from order records.
        Confirm gateway or UPI receipts with the provider/bank
        before treating a payment as reconciled.
    </p>

</section>
            </main>
        </div>
    `;

    setupAdminNavigation();
    setupMobileAdminNavigation();
    setupAdminLogout();
    setupOrderControls();
    setupSubscriptionControls();
    setupMenuManagement();
    setupCustomerManagement();
    setupDeliveryZoneManagement();
    setupAdminPayments();

    loadAdminDashboardData();
    loadDashboardAnalytics();

    document.getElementById("refresh-analytics")
    .addEventListener("click", async event => {

        const button = event.currentTarget;

        button.disabled = true;
        button.textContent = "Refreshing...";

        try {

            await loadDashboardAnalytics();

            showAdminToast("Analytics refreshed.");

        } finally {

            button.disabled = false;
            button.textContent = "Refresh Analytics";

        }

    });
}

function setupAdminNavigation() {

    const overviewSection = document.getElementById(
        "admin-overview-section"
    );

    const subscriptionPanel = document.getElementById(
        "admin-subscriptions-panel"
    );

    const menuPanel = document.getElementById(
        "admin-menu-panel"
    );

    const customerPanel = document.getElementById(
        "admin-customers-panel"
    );

    const deliveryPanel = document.getElementById(
        "admin-delivery-panel"
    );
    const paymentsPanel = document.getElementById(
        "admin-payments-panel"
    );
    const heading = document.querySelector(
        ".admin-heading h1"
    );

    document.querySelectorAll(".admin-nav button")
        .forEach(button => {

            button.addEventListener("click", async () => {

                document.querySelectorAll(".admin-nav button")
                    .forEach(item =>
                        item.classList.remove("active")
                    );

                button.classList.add("active");

                const section = button.dataset.section;

                // Hide every main section first
                overviewSection.hidden = true;
                subscriptionPanel.hidden = true;
                menuPanel.hidden = true;
                customerPanel.hidden = true;
                deliveryPanel.hidden = true;
                paymentsPanel.hidden = true;

                // Show selected section
                switch (section) {

                    case "overview":

                        overviewSection.hidden = false;

                        heading.textContent =
                            "Dashboard Overview";

                        break;

                    case "orders":

                        overviewSection.hidden = false;

                        // Hide analytics and stats in Orders view
                        document.getElementById(
                            "admin-stats"
                        ).hidden = true;

                        document.querySelector(
                            ".dashboard-analytics"
                        ).hidden = true;

                        heading.textContent =
                            "Order Management";

                        break;

                    case "subscriptions":

                        subscriptionPanel.hidden = false;

                        heading.textContent =
                            "Tiffin Subscriptions";

                        await loadAdminSubscriptions();

                        break;

                    case "menu":

                        menuPanel.hidden = false;

                        heading.textContent =
                            "Menu Management";

                        await loadAdminMenu();

                        break;

                    case "customers":

                        customerPanel.hidden = false;

                        heading.textContent =
                            "Customer Management";

                        await loadAdminCustomers();

                        break;

                    case "delivery":

                        deliveryPanel.hidden = false;

                        heading.textContent =
                            "Delivery Zone Management";

                        await loadAdminDeliveryZones();

                        break;

                    case "payments":

                        paymentsPanel.hidden = false;

                        heading.textContent = "Payment Management";

                        await loadAdminPayments();

                        break;

                }

                // Restore Overview elements when returning to Overview
                if (section === "overview") {

                    document.getElementById(
                        "admin-stats"
                    ).hidden = false;

                    document.querySelector(
                        ".dashboard-analytics"
                    ).hidden = false;

                }

            });

        });

}


function setupAdminLogout() {
    document.getElementById("admin-logout")
        .addEventListener("click", async () => {

            const { error } =
                await window.supabaseClient.auth.signOut();

            if (error) {
                console.error("Logout error:", error);
                showAdminToast("Unable to logout.", "error");
                return;
            }

            window.location.replace("auth.html");
        });
}

function setupOrderControls() {
    document.getElementById("order-search")
        .addEventListener("input", event => {
            adminSearchTerm = event.target.value
                .trim()
                .toLowerCase();

            renderAdminOrders();
        });

    document.getElementById("order-status-filter")
        .addEventListener("change", event => {
            adminStatusFilter = event.target.value;
            renderAdminOrders();
        });

    document.getElementById("refresh-orders")
        .addEventListener("click", async () => {
            await loadAdminDashboardData();
            showAdminToast("Orders refreshed.");
        });
}

async function loadAdminDashboardData() {
    const supabase = window.supabaseClient;

    try {
        const [
            ordersResult,
            pendingResult,
            customersResult,
            subscriptionsResult,
            activeSubscriptionsResult
        ] = await Promise.all([

            supabase
                .from("orders")
                .select("id", { count: "exact", head: true }),

            supabase
                .from("orders")
                .select("id", { count: "exact", head: true })
                .eq("order_status", "pending"),

            supabase
                .from("profiles")
                .select("id", { count: "exact", head: true })
                .eq("role", "customer"),

            supabase
                .from("tiffin_subscriptions")
                .select("id", { count: "exact", head: true }),
            
            supabase
                .from("tiffin_subscriptions")
                .select("id",{count:"exact",head:true})
                .eq("subscription_status","active")
        ]);

        const results = [
            ordersResult,
            pendingResult,
            customersResult,
            subscriptionsResult,
            activeSubscriptionsResult
        ];

        const failed = results.find(result => result.error);

        if (failed) throw failed.error;

        document.getElementById("stat-orders").textContent =
            ordersResult.count ?? 0;

        document.getElementById("stat-pending").textContent =
            pendingResult.count ?? 0;

        document.getElementById("stat-customers").textContent =
            customersResult.count ?? 0;

        document.getElementById("stat-subscriptions").textContent =
            subscriptionsResult.count ?? 0;
        
        document.getElementById("stat-active-subscriptions").textContent =
            activeSubscriptionsResult.count ?? 0;

    } catch (error) {
        console.error("Dashboard statistics error:", error);

        document.querySelectorAll(".admin-stat-card h2")
            .forEach(element => {
                element.textContent = "Error";
            });
    }

    await loadRecentOrders();
}

async function loadRecentOrders() {
    const container = document.getElementById("recent-orders");

    try {
        const { data: orders, error } = await window.supabaseClient
            .from("orders")
            .select(`
                id,
                delivery_name,
                delivery_phone,
                delivery_area,
                total_amount,
                payment_method,
                payment_status,
                order_status,
                created_at
            `)
            .order("created_at", { ascending: false })
            .limit(500);

        if (error) throw error;

        adminOrders = orders || [];

        renderAdminOrders();

    } catch (error) {
        console.error("Recent orders error:", error);

        container.innerHTML = `
            <p class="admin-muted">
                Unable to load orders: ${escapeAdminText(error.message)}
            </p>
        `;
    }
}

function renderAdminOrders() {
    const container = document.getElementById("recent-orders");

    if (!container) return;

    let filteredOrders = [...adminOrders];

    if (adminStatusFilter !== "all") {
        filteredOrders = filteredOrders.filter(order =>
            order.order_status === adminStatusFilter
        );
    }

    if (adminSearchTerm) {
        filteredOrders = filteredOrders.filter(order => {
            const searchableText = [
                order.id,
                order.id?.slice(0, 8),
                order.delivery_name,
                order.delivery_phone,
                order.delivery_area
            ].join(" ").toLowerCase();

            return searchableText.includes(adminSearchTerm);
        });
    }

    if (filteredOrders.length === 0) {
        container.innerHTML = `
            <p class="admin-muted">
                No matching orders found.
            </p>
        `;
        return;
    }

    container.innerHTML = `
        <div class="admin-table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Area</th>
                        <th>Amount</th>
                        <th>Payment</th>
                        <th>Status</th>
                        <th>Date</th>
                    </tr>
                </thead>

                <tbody>

                    ${filteredOrders.map(order => `
                        <tr>

                            <td>
                                <button
                                    class="admin-order-link"
                                    data-view-order="${escapeAdminText(order.id)}">
                                    #${escapeAdminText(order.id.slice(0, 8))}
                                </button>
                            </td>

                            <td>
                                <strong>
                                    ${escapeAdminText(order.delivery_name || "Customer")}
                                </strong>
                                <small class="admin-customer-phone">
                                    ${escapeAdminText(order.delivery_phone || "")}
                                </small>
                            </td>

                            <td>
                                ${escapeAdminText(order.delivery_area || "—")}
                            </td>

                            <td>
                                ${formatAdminCurrency(order.total_amount)}
                            </td>

                            <td>
                                ${escapeAdminText(order.payment_method || "—")}
                                <small class="admin-customer-phone">
                                    ${escapeAdminText(order.payment_status || "pending")}
                                </small>
                            </td>

                            <td>
                                <div class="admin-status-cell">

                                    <span class="order-status status-${getStatusClass(order.order_status)}">
                                        ${escapeAdminText(formatOrderStatus(order.order_status))}
                                    </span>

                                    <select
                                        class="admin-status-select"
                                        data-status-order="${escapeAdminText(order.id)}"
                                        aria-label="Update order status">

                                        ${ORDER_STATUSES.map(status => `
                                            <option
                                                value="${status}"
                                                ${order.order_status === status ? "selected" : ""}>
                                                ${formatOrderStatus(status)}
                                            </option>
                                        `).join("")}

                                    </select>

                                </div>
                            </td>

                            <td>
                                ${order.created_at
                                    ? new Date(order.created_at).toLocaleDateString("en-IN")
                                    : "—"}
                            </td>

                        </tr>
                    `).join("")}

                </tbody>

            </table>

        </div>

        <p class="admin-muted admin-results-count">
            Showing ${filteredOrders.length} of ${adminOrders.length} loaded orders.
        </p>
    `;

    container.querySelectorAll("[data-view-order]")
        .forEach(button => {
            button.addEventListener("click", () => {
                viewOrderDetails(button.dataset.viewOrder);
            });
        });

    container.querySelectorAll("[data-status-order]")
        .forEach(select => {
            select.addEventListener("change", async () => {
                await updateOrderStatus(
                    select.dataset.statusOrder,
                    select.value,
                    select
                );
            });
        });
}

async function updateOrderStatus(orderId, newStatus, selectElement) {
    if (!ORDER_STATUSES.includes(newStatus)) {
        showAdminToast("Invalid order status.", "error");
        return;
    }

    const previousOrder = adminOrders.find(order =>
        order.id === orderId
    );

    if (!previousOrder) return;

    const previousStatus = previousOrder.order_status;

    if (previousStatus === newStatus) return;

    selectElement.disabled = true;

    try {
        const { data, error } = await window.supabaseClient
            .rpc("admin_update_order_status", {
                p_order_id: orderId,
                p_new_status: newStatus
            });

        if (error) throw error;

        if (!data || data.length === 0) {
            throw new Error("No order was updated.");
        }

        previousOrder.order_status = newStatus;

        renderAdminOrders();

        await refreshAdminStats();
        await loadDashboardAnalytics();

        showAdminToast(
            `Order status updated to ${formatOrderStatus(newStatus)}.`
        );

    } catch (error) {
        console.error("Order status update error:", error);

        selectElement.value = previousStatus;
        selectElement.disabled = false;

        showAdminToast(
            error.message || "Unable to update order status.",
            "error"
        );
    }
}

async function refreshAdminStats() {
    const supabase = window.supabaseClient;

    const [
        ordersResult,
        pendingResult,
        customersResult,
        subscriptionsResult,
        activeSubscriptionsResult
    ] = await Promise.all([

        supabase
            .from("orders")
            .select("id", { count: "exact", head: true }),

        supabase
            .from("orders")
            .select("id", { count: "exact", head: true })
            .eq("order_status", "pending"),

        supabase
            .from("profiles")
            .select("id", { count: "exact", head: true })
            .eq("role", "customer"),

        supabase
            .from("tiffin_subscriptions")
            .select("id", { count: "exact", head: true }),

        supabase
            .from("tiffin_subscriptions")
            .select("id", { count: "exact", head: true })
            .eq("subscription_status", "active")    
    ]);

    const results = [
        ordersResult,
        pendingResult,
        customersResult,
        subscriptionsResult,
        activeSubscriptionsResult
    ];

    const failed = results.find(result => result.error);

    if (failed) {
        console.error("Stats refresh error:", failed.error);
        return;
    }

    document.getElementById("stat-orders").textContent =
        ordersResult.count ?? 0;

    document.getElementById("stat-pending").textContent =
        pendingResult.count ?? 0;

    document.getElementById("stat-customers").textContent =
        customersResult.count ?? 0;

    document.getElementById("stat-subscriptions").textContent =
        subscriptionsResult.count ?? 0;

    document.getElementById("stat-active-subscriptions").textContent =
        activeSubscriptionsResult.count ?? 0;   
}

async function viewOrderDetails(orderId) {
    const supabase = window.supabaseClient;

    document.querySelector(".admin-modal-overlay")?.remove();

    const overlay = document.createElement("div");
    overlay.className = "admin-modal-overlay";

    overlay.innerHTML = `
        <div class="admin-modal">

            <div class="admin-modal-header">
                <h2>Order Details</h2>

                <button class="admin-modal-close" id="close-order-modal">
                    &times;
                </button>
            </div>

            <p class="admin-muted">Loading order details...</p>

        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector("#close-order-modal").onclick = () => {
        overlay.remove();
    };

    overlay.addEventListener("click", event => {
        if (event.target === overlay) overlay.remove();
    });

    try {
        const { data: order, error: orderError } = await supabase
            .from("orders")
            .select("*")
            .eq("id", orderId)
            .single();

        if (orderError) throw orderError;

        const { data: items, error: itemsError } = await supabase
            .from("order_items")
            .select("item_name, quantity, unit_price, line_total")
            .eq("order_id", orderId);

        if (itemsError) throw itemsError;

        const modal = overlay.querySelector(".admin-modal");

        modal.innerHTML = `
            <div class="admin-modal-header">
                <h2>Order Details</h2>

                <button class="admin-modal-close" id="close-order-modal">
                    &times;
                </button>
            </div>

            <p class="admin-muted">
                Order #${escapeAdminText(order.id)}
            </p>

            <div class="admin-detail-section">
                <h3>Customer Details</h3>

                <div class="admin-detail-row">
                    <span>Name</span>
                    <strong>${escapeAdminText(order.delivery_name)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Phone</span>
                    <strong>${escapeAdminText(order.delivery_phone)}</strong>
                </div>
            </div>

            <div class="admin-detail-section">
                <h3>Delivery Details</h3>

                <div class="admin-detail-row">
                    <span>Address</span>
                    <strong>${escapeAdminText(order.delivery_address)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Area</span>
                    <strong>${escapeAdminText(order.delivery_area)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Pincode</span>
                    <strong>${escapeAdminText(order.delivery_pincode)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Delivery slot</span>
                    <strong>
                        ${escapeAdminText(
                            Array.isArray(order.delivery_slot)
                                ? order.delivery_slot.join(", ")
                                : order.delivery_slot
                        )}
                    </strong>
                </div>
            </div>

            <div class="admin-detail-section">
                <h3>Ordered Items</h3>

                ${(items || []).map(item => `
                    <div class="admin-order-item">
                        <div>
                            <strong>${escapeAdminText(item.item_name)}</strong>
                            <p class="admin-muted">
                                ${item.quantity} × ${formatAdminCurrency(item.unit_price)}
                            </p>
                        </div>

                        <strong>
                            ${formatAdminCurrency(item.line_total)}
                        </strong>
                    </div>
                `).join("")}
            </div>

            <div class="admin-detail-section">
                <h3>Payment Details</h3>

                <div class="admin-detail-row">
                    <span>Method</span>
                    <strong>${escapeAdminText(order.payment_method)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Payment status</span>
                    <strong>${escapeAdminText(order.payment_status)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Subtotal</span>
                    <strong>${formatAdminCurrency(order.subtotal)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Delivery charge</span>
                    <strong>${formatAdminCurrency(order.delivery_charge)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Total amount</span>
                    <strong>${formatAdminCurrency(order.total_amount)}</strong>
                </div>
            </div>

            <div class="admin-detail-section">
                <h3>Order Status</h3>
                <strong>
                    ${escapeAdminText(formatOrderStatus(order.order_status))}
                </strong>
            </div>

            ${order.customer_notes ? `
                <div class="admin-detail-section">
                    <h3>Customer Notes</h3>
                    <p>${escapeAdminText(order.customer_notes)}</p>
                </div>
            ` : ""}
        `;

        modal.querySelector("#close-order-modal").onclick = () => {
            overlay.remove();
        };

    } catch (error) {
        console.error("Order details error:", error);

        overlay.querySelector(".admin-modal").innerHTML = `
            <div class="admin-modal-header">
                <h2>Unable to load order</h2>

                <button class="admin-modal-close"
                    onclick="this.closest('.admin-modal-overlay').remove()">
                    &times;
                </button>
            </div>

            <p class="admin-muted">
                ${escapeAdminText(error.message)}
            </p>
        `;
    }
}

async function loadAdminSubscriptions() {

    const container = document.getElementById("subscriptions-table");

    if (!container) return;

    container.innerHTML = `
        <p class="admin-muted">Loading subscriptions...</p>
    `;

    try {

        const { data: subscriptions, error } =
            await window.supabaseClient
                .from("tiffin_subscriptions")
                .select(`
                    id,
                    customer_id,
                    address_id,
                    plan_type,
                    selected_meals,
                    food_preference,
                    start_date,
                    end_date,
                    daily_rate,
                    total_amount,
                    subscription_status,
                    notes,
                    created_at,
                    order_id
                `)
                .order("created_at", { ascending: false });

        if (error) throw error;

        adminSubscriptions = subscriptions || [];

        // Fetch customer profiles separately.
        // This avoids depending on an uncertain relationship alias.

        const customerIds = [
            ...new Set(adminSubscriptions.map(item => item.customer_id))
        ];

        let customerMap = {};

        if (customerIds.length > 0) {

            const { data: customers, error: customerError } =
                await window.supabaseClient
                    .from("profiles")
                    .select("id, full_name, phone, email")
                    .in("id", customerIds);

            if (customerError) throw customerError;

            customerMap = Object.fromEntries(
                (customers || []).map(customer => [
                    customer.id,
                    customer
                ])
            );
        }

        adminSubscriptions = adminSubscriptions.map(subscription => ({
            ...subscription,
            customer: customerMap[subscription.customer_id] || null
        }));

        renderAdminSubscriptions();

    } catch (error) {

        console.error("Subscription loading error:", error);

        container.innerHTML = `
            <p class="admin-muted">
                Unable to load subscriptions:
                ${escapeAdminText(error.message)}
            </p>
        `;

    }

}


function renderAdminSubscriptions() {

    const container = document.getElementById("subscriptions-table");

    if (!container) return;

    let filtered = [...adminSubscriptions];

    // Filter by status.

    if (subscriptionStatusFilter !== "all") {

        filtered = filtered.filter(subscription =>
            subscription.subscription_status === subscriptionStatusFilter
        );

    }

    // Search customer, email, phone or subscription ID.

    if (subscriptionSearchTerm) {

        filtered = filtered.filter(subscription => {

            const customer = subscription.customer || {};

            const searchableText = [
                subscription.id,
                subscription.id.slice(0, 8),
                customer.full_name,
                customer.phone,
                customer.email,
                subscription.plan_type
            ].join(" ").toLowerCase();

            return searchableText.includes(subscriptionSearchTerm);

        });

    }

    if (filtered.length === 0) {

        container.innerHTML = `
            <p class="admin-muted">
                No matching subscriptions found.
            </p>
        `;

        return;
    }

    container.innerHTML = `
        <div class="admin-table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Subscription</th>
                        <th>Customer</th>
                        <th>Plan</th>
                        <th>Meals</th>
                        <th>Preference</th>
                        <th>Dates</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Details</th>
                    </tr>
                </thead>

                <tbody>

                    ${filtered.map(subscription => {

                        const customer = subscription.customer || {};

                        return `
                            <tr>

                                <td>
                                    #${escapeAdminText(
                                        subscription.id.slice(0, 8)
                                    )}
                                </td>

                                <td>
                                    <strong>
                                        ${escapeAdminText(
                                            customer.full_name || "Customer"
                                        )}
                                    </strong>

                                    <small class="admin-customer-phone">
                                        ${escapeAdminText(customer.phone || "")}
                                    </small>
                                </td>

                                <td>
                                    ${escapeAdminText(
                                        formatOrderStatus(subscription.plan_type)
                                    )}
                                </td>

                                <td>
                                    ${escapeAdminText(
                                        (subscription.selected_meals || [])
                                            .join(", ")
                                    )}
                                </td>

                                <td>
                                    ${escapeAdminText(
                                        formatOrderStatus(subscription.food_preference)
                                    )}
                                </td>

                                <td>
                                    ${escapeAdminText(subscription.start_date)}
                                    <br>
                                    <small class="admin-customer-phone">
                                        To: ${escapeAdminText(
                                            subscription.end_date || "Ongoing"
                                        )}
                                    </small>
                                </td>

                                <td>
                                    ${formatAdminCurrency(subscription.total_amount)}
                                </td>

                                <td>
                                    <div class="admin-status-cell">

                                        <span class="order-status status-${getStatusClass(
                                            subscription.subscription_status
                                        )}">
                                            ${escapeAdminText(
                                                formatOrderStatus(
                                                    subscription.subscription_status
                                                )
                                            )}
                                        </span>

                                        <select
                                            class="admin-status-select"
                                            data-subscription-status="${escapeAdminText(
                                                subscription.id
                                            )}"
                                            aria-label="Update subscription status">

                                            ${SUBSCRIPTION_STATUSES.map(status => `
                                                <option
                                                    value="${status}"
                                                    ${subscription.subscription_status === status ? "selected" : ""}>
                                                    ${formatOrderStatus(status)}
                                                </option>
                                            `).join("")}

                                        </select>

                                    </div>
                                </td>

                                <td>
                                    <button
                                        class="admin-order-link"
                                        data-view-subscription="${escapeAdminText(
                                            subscription.id
                                        )}">
                                        View
                                    </button>
                                </td>

                            </tr>
                        `;

                    }).join("")}

                </tbody>

            </table>

        </div>

        <p class="admin-muted admin-results-count">
            Showing ${filtered.length} of ${adminSubscriptions.length} subscriptions.
        </p>
    `;


    // Details buttons.

    container.querySelectorAll("[data-view-subscription]")
        .forEach(button => {

            button.addEventListener("click", () => {
                viewSubscriptionDetails(button.dataset.viewSubscription);
            });

        });


    // Status dropdowns.

    container.querySelectorAll("[data-subscription-status]")
        .forEach(select => {

            select.addEventListener("change", async () => {

                await updateSubscriptionStatus(
                    select.dataset.subscriptionStatus,
                    select.value,
                    select
                );

            });

        });

}


async function updateSubscriptionStatus(id, newStatus, selectElement) {

    if (!SUBSCRIPTION_STATUSES.includes(newStatus)) {
        showAdminToast("Invalid subscription status.", "error");
        return;
    }

    const subscription = adminSubscriptions.find(item =>
        item.id === id
    );

    if (!subscription) return;

    const previousStatus = subscription.subscription_status;

if (previousStatus === newStatus) return;

const confirmed = window.confirm(
    `Change subscription status from "${formatOrderStatus(previousStatus)}" to "${formatOrderStatus(newStatus)}"?`
);

if (!confirmed) {
    selectElement.value = previousStatus;
    return;
}

selectElement.disabled = true;

    try {

        const { data, error } = await window.supabaseClient
            .rpc("admin_update_subscription_status", {
                p_subscription_id: id,
                p_new_status: newStatus
            });

        if (error) throw error;

        if (!data || data.length === 0) {
            throw new Error("No subscription was updated.");
        }

        subscription.subscription_status = newStatus;

        renderAdminSubscriptions();

        await refreshAdminStats();
        await loadDashboardAnalytics();

        showAdminToast(
            `Subscription updated to ${formatOrderStatus(newStatus)}.`
        );

    } catch (error) {

        console.error("Subscription status update error:", error);

        selectElement.value = previousStatus;
        selectElement.disabled = false;

        showAdminToast(
            error.message || "Unable to update subscription.",
            "error"
        );

    }

}


function viewSubscriptionDetails(id) {

    const subscription = adminSubscriptions.find(item =>
        item.id === id
    );

    if (!subscription) return;

    const customer = subscription.customer || {};

    document.querySelector(".admin-modal-overlay")?.remove();

    const overlay = document.createElement("div");

    overlay.className = "admin-modal-overlay";

    overlay.innerHTML = `
        <div class="admin-modal">

            <div class="admin-modal-header">
                <h2>Subscription Details</h2>

                <button class="admin-modal-close" id="close-subscription-modal">
                    &times;
                </button>
            </div>

            <p class="admin-muted">
                Subscription #${escapeAdminText(subscription.id)}
            </p>

            <div class="admin-detail-section">
                <h3>Customer Details</h3>

                <div class="admin-detail-row">
                    <span>Name</span>
                    <strong>${escapeAdminText(customer.full_name || "—")}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Phone</span>
                    <strong>${escapeAdminText(customer.phone || "—")}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Email</span>
                    <strong>${escapeAdminText(customer.email || "—")}</strong>
                </div>
            </div>

            <div class="admin-detail-section">
                <h3>Plan Details</h3>

                <div class="admin-detail-row">
                    <span>Plan</span>
                    <strong>${escapeAdminText(formatOrderStatus(subscription.plan_type))}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Meals</span>
                    <strong>${escapeAdminText((subscription.selected_meals || []).join(", "))}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Food preference</span>
                    <strong>${escapeAdminText(formatOrderStatus(subscription.food_preference))}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Daily rate</span>
                    <strong>${formatAdminCurrency(subscription.daily_rate)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Total amount</span>
                    <strong>${formatAdminCurrency(subscription.total_amount)}</strong>
                </div>
            </div>

            <div class="admin-detail-section">
                <h3>Subscription Period</h3>

                <div class="admin-detail-row">
                    <span>Start date</span>
                    <strong>${escapeAdminText(subscription.start_date)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>End date</span>
                    <strong>${escapeAdminText(subscription.end_date || "Ongoing")}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Status</span>
                    <strong>${escapeAdminText(formatOrderStatus(subscription.subscription_status))}</strong>
                </div>
            </div>

            ${subscription.notes ? `
                <div class="admin-detail-section">
                    <h3>Notes</h3>
                    <p>${escapeAdminText(subscription.notes)}</p>
                </div>
            ` : ""}

        </div>
    `;

    document.body.appendChild(overlay);

    overlay.querySelector("#close-subscription-modal").onclick = () => {
        overlay.remove();
    };

    overlay.addEventListener("click", event => {
        if (event.target === overlay) overlay.remove();
    });

}
function setupSubscriptionControls() {

    document.getElementById("subscription-search")
        .addEventListener("input", event => {

            subscriptionSearchTerm = event.target.value
                .trim()
                .toLowerCase();

            renderAdminSubscriptions();

        });

    document.getElementById("subscription-status-filter")
        .addEventListener("change", event => {

            subscriptionStatusFilter = event.target.value;

            renderAdminSubscriptions();

        });

    document.getElementById("refresh-subscriptions")
    .addEventListener("click", async () => {

        const button = document.getElementById("refresh-subscriptions");

        button.disabled = true;
        button.textContent = "Refreshing...";

        try {
            await loadAdminSubscriptions();

            const hasError = document
                .getElementById("subscriptions-table")
                ?.textContent.includes("Unable to load subscriptions");

            if (!hasError) {
                showAdminToast("Subscriptions refreshed.");
            }

        } finally {
            button.disabled = false;
            button.textContent = "Refresh";
        }

    });

}

/* =========================================
   MENU MANAGEMENT
========================================= */

// Load categories and menu items

async function loadAdminMenu() {

    const container = document.getElementById("menu-items-table");

    if (!container) return;

    container.innerHTML = `
        <p class="admin-muted">Loading menu...</p>
    `;

    try {

        const [categoriesResult, itemsResult] = await Promise.all([

            window.supabaseClient
                .from("menu_categories")
                .select("id, name, slug, is_active, display_order")
                .eq("is_active", true)
                .order("display_order", { ascending: true }),

            window.supabaseClient
                .from("menu_items")
                .select(`
                    id,
                    category_id,
                    name,
                    description,
                    food_type,
                    price,
                    image_url,
                    is_available,
                    created_at,
                    updated_at
                `)
                .order("created_at", { ascending: false })

        ]);

        if (categoriesResult.error) throw categoriesResult.error;
        if (itemsResult.error) throw itemsResult.error;

        adminMenuCategories = categoriesResult.data || [];
        adminMenuItems = itemsResult.data || [];

        populateMenuCategoryOptions();

        renderAdminMenu();

    } catch (error) {

        console.error("Menu loading error:", error);

        container.innerHTML = `
            <p class="admin-muted">
                Unable to load menu:
                ${escapeAdminText(error.message)}
            </p>
        `;

    }

}


// Populate both category dropdowns

function populateMenuCategoryOptions() {

    const formSelect = document.getElementById("menu-category");
    const filterSelect = document.getElementById("menu-category-filter");

    const previousFormValue = formSelect.value;
    const previousFilterValue = filterSelect.value;

    formSelect.innerHTML = `
        <option value="">Select category</option>

        ${adminMenuCategories.map(category => `
            <option value="${escapeAdminText(category.id)}">
                ${escapeAdminText(category.name)}
            </option>
        `).join("")}
    `;

    filterSelect.innerHTML = `
        <option value="all">All Categories</option>

        ${adminMenuCategories.map(category => `
            <option value="${escapeAdminText(category.id)}">
                ${escapeAdminText(category.name)}
            </option>
        `).join("")}
    `;

    if (adminMenuCategories.some(category =>
        category.id === previousFormValue
    )) {
        formSelect.value = previousFormValue;
    }

    if (
        previousFilterValue === "all" ||
        adminMenuCategories.some(category =>
            category.id === previousFilterValue
        )
    ) {
        filterSelect.value = previousFilterValue;
    }

}


// Render menu statistics and table

function renderAdminMenu() {

    const container = document.getElementById("menu-items-table");

    if (!container) return;

    const availableCount = adminMenuItems.filter(item =>
        item.is_available
    ).length;

    document.getElementById("menu-total-count").textContent =
        adminMenuItems.length;

    document.getElementById("menu-available-count").textContent =
        availableCount;

    document.getElementById("menu-unavailable-count").textContent =
        adminMenuItems.length - availableCount;


    let filtered = [...adminMenuItems];

    if (menuCategoryFilter !== "all") {

        filtered = filtered.filter(item =>
            item.category_id === menuCategoryFilter
        );

    }

    if (menuFoodTypeFilter !== "all") {

        filtered = filtered.filter(item =>
            item.food_type === menuFoodTypeFilter
        );

    }

    if (menuSearchTerm) {

        filtered = filtered.filter(item => {

            const category = adminMenuCategories.find(category =>
                category.id === item.category_id
            );

            const searchableText = [
                item.name,
                item.description,
                category?.name,
                item.food_type
            ].join(" ").toLowerCase();

            return searchableText.includes(menuSearchTerm);

        });

    }

    if (filtered.length === 0) {

        container.innerHTML = `
            <div class="menu-empty">
                <h3>No menu items found</h3>
                <p>Try changing your search or filters.</p>
            </div>
        `;

        return;
    }

    container.innerHTML = `
        <div class="admin-table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Image</th>
                        <th>Dish</th>
                        <th>Category</th>
                        <th>Food Type</th>
                        <th>Price</th>
                        <th>Availability</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>

                    ${filtered.map(item => {

                        const category = adminMenuCategories.find(category =>
                            category.id === item.category_id
                        );

                        return `
                            <tr>

                                <td>
                                    ${item.image_url ? `
                                        <img
                                            class="menu-item-image"
                                            src="${escapeAdminText(item.image_url)}"
                                            alt="${escapeAdminText(item.name)}"
                                            loading="lazy"
                                        >
                                    ` : `
                                        <div class="menu-item-image"></div>
                                    `}
                                </td>

                                <td>
                                    <span class="menu-item-name">
                                        ${escapeAdminText(item.name)}
                                    </span>

                                    <small class="menu-item-description">
                                        ${escapeAdminText(item.description || "")}
                                    </small>
                                </td>

                                <td>
                                    ${escapeAdminText(category?.name || "Uncategorised")}
                                </td>

                                <td>
                                    ${item.food_type === "veg"
                                        ? "Vegetarian"
                                        : "Non-Vegetarian"}
                                </td>

                                <td>
                                    ${formatAdminCurrency(item.price)}
                                </td>

                                <td>
                                    <label class="menu-availability">

                                        <input
                                            type="checkbox"
                                            data-menu-availability="${escapeAdminText(item.id)}"
                                            ${item.is_available ? "checked" : ""}
                                        >

                                        ${item.is_available ? "Available" : "Unavailable"}

                                    </label>
                                </td>

                                <td>
                                    <div class="menu-actions">

                                        <button
                                            class="menu-action-btn"
                                            data-edit-menu="${escapeAdminText(item.id)}">
                                            Edit
                                        </button>

                                        <button
                                            class="menu-action-btn delete"
                                            data-delete-menu="${escapeAdminText(item.id)}">
                                            Delete
                                        </button>

                                    </div>
                                </td>

                            </tr>
                        `;

                    }).join("")}

                </tbody>

            </table>

        </div>

        <p class="admin-muted admin-results-count">
            Showing ${filtered.length} of ${adminMenuItems.length} dishes.
        </p>
    `;


    // Edit buttons

    container.querySelectorAll("[data-edit-menu]")
        .forEach(button => {

            button.addEventListener("click", () => {
                editMenuItem(button.dataset.editMenu);
            });

        });


    // Delete buttons

    container.querySelectorAll("[data-delete-menu]")
        .forEach(button => {

            button.addEventListener("click", async () => {
                await deleteMenuItem(button.dataset.deleteMenu);
            });

        });


    // Availability checkboxes

    container.querySelectorAll("[data-menu-availability]")
        .forEach(checkbox => {

            checkbox.addEventListener("change", async () => {

                await updateMenuAvailability(
                    checkbox.dataset.menuAvailability,
                    checkbox.checked,
                    checkbox
                );

            });

        });

}


// Setup menu form, search and filters

function setupMenuManagement() {

    const form = document.getElementById("menu-item-form");

    const imageInput = document.getElementById("menu-image");
    const imagePreview = document.getElementById("menu-image-preview");

    form.addEventListener("submit", async event => {
        event.preventDefault();
        await saveMenuItem();
    });


    imageInput.addEventListener("change", () => {

        const file = imageInput.files[0];

        if (!file) return;

        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {

            showAdminToast("Please select a JPG, PNG or WEBP image.", "error");

            imageInput.value = "";
            return;

        }

        if (file.size > 5 * 1024 * 1024) {

            showAdminToast("Image must be smaller than 5 MB.", "error");

            imageInput.value = "";
            return;

        }

        imagePreview.src = URL.createObjectURL(file);
        imagePreview.hidden = false;

    });


    document.getElementById("menu-search")
        .addEventListener("input", event => {

            menuSearchTerm = event.target.value.trim().toLowerCase();

            renderAdminMenu();

        });


    document.getElementById("menu-category-filter")
        .addEventListener("change", event => {

            menuCategoryFilter = event.target.value;

            renderAdminMenu();

        });


    document.getElementById("menu-food-filter")
        .addEventListener("change", event => {

            menuFoodTypeFilter = event.target.value;

            renderAdminMenu();

        });


    document.getElementById("menu-cancel-btn")
        .addEventListener("click", resetMenuForm);


    document.getElementById("refresh-menu")
        .addEventListener("click", async event => {

            const button = event.currentTarget;

            button.disabled = true;
            button.textContent = "Refreshing...";

            await loadAdminMenu();

            button.disabled = false;
            button.textContent = "Refresh Menu";

            showAdminToast("Menu refreshed.");

        });

}


// Save new or edited dish

async function saveMenuItem() {

    const submitButton = document.getElementById("menu-submit-btn");

    const name = document.getElementById("menu-name").value.trim();
    const categoryId = document.getElementById("menu-category").value;
    const foodType = document.getElementById("menu-food-type").value;
    const price = Number(document.getElementById("menu-price").value);
    const description = document.getElementById("menu-description").value.trim();
    const isAvailable = document.getElementById("menu-available").checked;

    const imageInput = document.getElementById("menu-image");
    const imageFile = imageInput.files[0];

    if (!name || !categoryId) {
        showAdminToast("Please complete all required fields.", "error");
        return;
    }

    if (!Number.isFinite(price) || price < 0) {
        showAdminToast("Enter a valid dish price.", "error");
        return;
    }

    if (!["veg", "non_veg"].includes(foodType)) {
        showAdminToast("Invalid food type.", "error");
        return;
    }

    if (imageFile) {

        if (!["image/jpeg", "image/png", "image/webp"].includes(imageFile.type) ||
            imageFile.size > 5 * 1024 * 1024) {

            showAdminToast("Choose a valid image under 5 MB.", "error");
            return;

        }

    }

    const existingItem = editingMenuItemId
        ? adminMenuItems.find(item => item.id === editingMenuItemId)
        : null;

    if (editingMenuItemId && !existingItem) {
        showAdminToast("Dish not found. Refresh the menu.", "error");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = imageFile ? "Uploading..." : "Saving...";

    let uploadedImagePath = null;

    try {

        let imageUrl = existingItem?.image_url || null;

        // Upload a new image if selected.

        if (imageFile) {

            const extension = imageFile.type === "image/png"
                ? "png"
                : imageFile.type === "image/webp"
                    ? "webp"
                    : "jpg";

            const imagePath =
                `menu/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;

            const { error: uploadError } = await window.supabaseClient
                .storage
                .from("menu-images")
                .upload(imagePath, imageFile, {
                    cacheControl: "3600",
                    contentType: imageFile.type,
                    upsert: false
                });

            if (uploadError) throw uploadError;

            uploadedImagePath = imagePath;

            const { data: publicUrlData } = window.supabaseClient
                .storage
                .from("menu-images")
                .getPublicUrl(imagePath);

            imageUrl = publicUrlData.publicUrl;

        }

        const menuData = {
            category_id: categoryId,
            name,
            description: description || null,
            food_type: foodType,
            price,
            image_url: imageUrl,
            is_available: isAvailable,
            updated_at: new Date().toISOString()
        };

        let result;

        if (editingMenuItemId) {

            result = await window.supabaseClient
                .from("menu_items")
                .update(menuData)
                .eq("id", editingMenuItemId)
                .select()
                .single();

        } else {

            result = await window.supabaseClient
                .from("menu_items")
                .insert(menuData)
                .select()
                .single();

        }

        if (result.error) throw result.error;

        showAdminToast(
            editingMenuItemId
                ? "Dish updated successfully!"
                : "New dish added successfully!"
        );

        resetMenuForm();

        await loadAdminMenu();

    } catch (error) {

        console.error("Menu save error:", error);

        // Remove a newly uploaded image if the database save failed.

        if (uploadedImagePath) {

            const { error: cleanupError } = await window.supabaseClient
                .storage
                .from("menu-images")
                .remove([uploadedImagePath]);

            if (cleanupError) {
                console.error("Image cleanup error:", cleanupError);
            }

        }

        showAdminToast(
            error.message || "Unable to save dish.",
            "error"
        );

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = editingMenuItemId
            ? "Update Dish"
            : "Add Dish";

    }

}


// Load an existing dish into the form

function editMenuItem(id) {

    const item = adminMenuItems.find(item => item.id === id);

    if (!item) return;

    editingMenuItemId = id;

    document.getElementById("menu-name").value = item.name;
    document.getElementById("menu-category").value = item.category_id || "";
    document.getElementById("menu-food-type").value = item.food_type;
    document.getElementById("menu-price").value = item.price ?? "";
    document.getElementById("menu-description").value = item.description || "";
    document.getElementById("menu-available").checked = item.is_available;

    document.getElementById("menu-image").value = "";

    const preview = document.getElementById("menu-image-preview");

    if (item.image_url) {
        preview.src = item.image_url;
        preview.hidden = false;
    } else {
        preview.removeAttribute("src");
        preview.hidden = true;
    }

    document.getElementById("menu-form-heading").textContent =
        "Edit Dish";

    document.getElementById("menu-submit-btn").textContent =
        "Update Dish";

    document.getElementById("menu-cancel-btn").hidden = false;

    document.getElementById("menu-item-form").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}


// Reset form

function resetMenuForm() {

    editingMenuItemId = null;

    document.getElementById("menu-item-form").reset();

    document.getElementById("menu-available").checked = true;

    const preview = document.getElementById("menu-image-preview");

    preview.removeAttribute("src");
    preview.hidden = true;

    document.getElementById("menu-form-heading").textContent =
        "Add New Dish";

    document.getElementById("menu-submit-btn").textContent =
        "Add Dish";

    document.getElementById("menu-cancel-btn").hidden = true;

}


// Toggle availability

async function updateMenuAvailability(id, isAvailable, checkbox) {

    const item = adminMenuItems.find(item => item.id === id);

    if (!item) return;

    const previousValue = item.is_available;

    checkbox.disabled = true;

    try {

        const { error } = await window.supabaseClient
            .from("menu_items")
            .update({
                is_available: isAvailable,
                updated_at: new Date().toISOString()
            })
            .eq("id", id);

        if (error) throw error;

        item.is_available = isAvailable;

        renderAdminMenu();

        showAdminToast(
            isAvailable
                ? "Dish is now available."
                : "Dish is now unavailable."
        );

    } catch (error) {

        console.error("Availability update error:", error);

        checkbox.checked = previousValue;
        checkbox.disabled = false;

        showAdminToast(
            error.message || "Unable to update availability.",
            "error"
        );

    }

}


// Delete a dish

async function deleteMenuItem(id) {

    const item = adminMenuItems.find(item => item.id === id);

    if (!item) return;

    const confirmed = window.confirm(
        `Are you sure you want to delete "${item.name}" from the menu?`
    );

    if (!confirmed) return;

    try {

        const { error } = await window.supabaseClient
            .from("menu_items")
            .delete()
            .eq("id", id);

        if (error) throw error;

        adminMenuItems = adminMenuItems.filter(item =>
            item.id !== id
        );

        renderAdminMenu();

        showAdminToast("Dish deleted successfully.");

    } catch (error) {

        console.error("Menu delete error:", error);

        showAdminToast(
            error.message || "Unable to delete dish.",
            "error"
        );

    }

}
/* =========================================
   CUSTOMER MANAGEMENT
========================================= */

// Load all customer profiles and their order counts.

async function loadAdminCustomers() {

    const container = document.getElementById("customers-table");

    if (!container) return;

    container.innerHTML = `
        <p class="admin-muted">Loading customers...</p>
    `;

    try {

        const { data: customers, error } =
            await window.supabaseClient
                .from("profiles")
                .select("id, full_name, phone, email, created_at")
                .eq("role", "customer")
                .order("created_at", { ascending: false })
                .limit(1000);

        if (error) throw error;

        adminCustomers = customers || [];

        // Fetch order counts grouped by customer.
        // Only the customer_id column is needed here.

        const { data: orders, error: ordersError } =
            await window.supabaseClient
                .from("orders")
                .select("customer_id");

        if (ordersError) throw ordersError;

        const orderCounts = {};

        (orders || []).forEach(order => {

            if (order.customer_id) {
                orderCounts[order.customer_id] =
                    (orderCounts[order.customer_id] || 0) + 1;
            }

        });

        adminCustomers = adminCustomers.map(customer => ({
            ...customer,
            order_count: orderCounts[customer.id] || 0
        }));

        renderAdminCustomers();

    } catch (error) {

        console.error("Customer loading error:", error);

        container.innerHTML = `
            <p class="admin-muted">
                Unable to load customers:
                ${escapeAdminText(error.message)}
            </p>
        `;

    }

}


// Render customer statistics and directory.

function renderAdminCustomers() {

    const container = document.getElementById("customers-table");

    if (!container) return;

    const now = new Date();

    const thisMonthCount = adminCustomers.filter(customer => {

        if (!customer.created_at) return false;

        const date = new Date(customer.created_at);

        return (
            date.getMonth() === now.getMonth() &&
            date.getFullYear() === now.getFullYear()
        );

    }).length;

    const customersWithOrders = adminCustomers.filter(customer =>
        customer.order_count > 0
    ).length;

    document.getElementById("customer-total-count").textContent =
        adminCustomers.length;

    document.getElementById("customer-month-count").textContent =
        thisMonthCount;

    document.getElementById("customer-order-count").textContent =
        customersWithOrders;


    let filtered = [...adminCustomers];

    if (customerSearchTerm) {

        filtered = filtered.filter(customer => {

            const searchableText = [
                customer.full_name,
                customer.email,
                customer.phone,
                customer.id
            ].join(" ").toLowerCase();

            return searchableText.includes(customerSearchTerm);

        });

    }

    if (filtered.length === 0) {

        container.innerHTML = `
            <div class="menu-empty">
                <h3>No customers found</h3>
                <p>Try another name, email or phone number.</p>
            </div>
        `;

        return;
    }

    container.innerHTML = `
        <div class="admin-table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Customer</th>
                        <th>Email</th>
                        <th>Phone</th>
                        <th>Orders</th>
                        <th>Registered</th>
                        <th>Details</th>
                    </tr>
                </thead>

                <tbody>

                    ${filtered.map(customer => `

                        <tr>

                            <td>
                                <strong>
                                    ${escapeAdminText(
                                        customer.full_name || "Unnamed Customer"
                                    )}
                                </strong>

                                <small class="admin-customer-phone">
                                    #${escapeAdminText(
                                        customer.id.slice(0, 8)
                                    )}
                                </small>
                            </td>

                            <td>
                                ${escapeAdminText(customer.email || "—")}
                            </td>

                            <td>
                                ${escapeAdminText(customer.phone || "—")}
                            </td>

                            <td>
                                ${customer.order_count}
                            </td>

                            <td>
                                ${customer.created_at
                                    ? new Date(customer.created_at)
                                        .toLocaleDateString("en-IN")
                                    : "—"}
                            </td>

                            <td>
                                <button
                                    class="admin-order-link"
                                    data-view-customer="${escapeAdminText(customer.id)}">
                                    View Profile
                                </button>
                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

        <p class="admin-muted admin-results-count">
            Showing ${filtered.length} of ${adminCustomers.length} customers.
        </p>
    `;


    container.querySelectorAll("[data-view-customer]")
        .forEach(button => {

            button.addEventListener("click", async () => {

                await viewCustomerDetails(
                    button.dataset.viewCustomer
                );

            });

        });

}


// Set up customer search and refresh.

function setupCustomerManagement() {

    document.getElementById("customer-search")
        .addEventListener("input", event => {

            customerSearchTerm = event.target.value
                .trim()
                .toLowerCase();

            renderAdminCustomers();

        });


    document.getElementById("refresh-customers")
        .addEventListener("click", async event => {

            const button = event.currentTarget;

            button.disabled = true;
            button.textContent = "Refreshing...";

            try {

                await loadAdminCustomers();

                const hasError = document
                    .getElementById("customers-table")
                    ?.textContent.includes("Unable to load customers");

                if (!hasError) {
                    showAdminToast("Customers refreshed.");
                }

            } finally {

                button.disabled = false;
                button.textContent = "Refresh Customers";

            }

        });

}


// Show customer profile, addresses and order history.

async function viewCustomerDetails(customerId) {

    const customer = adminCustomers.find(item =>
        item.id === customerId
    );

    if (!customer) {
        showAdminToast("Customer not found.", "error");
        return;
    }

    selectedCustomerId = customerId;

    document.querySelector(".admin-modal-overlay")?.remove();

    const overlay = document.createElement("div");

    overlay.className = "admin-modal-overlay";

    overlay.innerHTML = `
        <div class="admin-modal customer-modal">

            <div class="admin-modal-header">

                <h2>Customer Profile</h2>

                <button
                    class="admin-modal-close"
                    id="close-customer-modal">
                    &times;
                </button>

            </div>

            <p class="admin-muted">Loading customer information...</p>

        </div>
    `;

    document.body.appendChild(overlay);

    function closeModal() {
        selectedCustomerId = null;
        overlay.remove();
    }

    overlay.querySelector("#close-customer-modal").onclick =
        closeModal;

    overlay.addEventListener("click", event => {
        if (event.target === overlay) closeModal();
    });

    try {

        const [addressesResult, ordersResult] = await Promise.all([

            window.supabaseClient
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
                .eq("customer_id", customerId)
                .order("created_at", { ascending: false }),

            window.supabaseClient
                .from("orders")
                .select(`
                    id,
                    delivery_name,
                    delivery_phone,
                    delivery_address,
                    delivery_area,
                    delivery_city,
                    delivery_pincode,
                    delivery_slot,
                    order_status,
                    payment_method,
                    payment_status,
                    subtotal,
                    delivery_charge,
                    total_amount,
                    created_at
                `)
                .eq("customer_id", customerId)
                .order("created_at", { ascending: false })
                .limit(100)

        ]);

        if (addressesResult.error) throw addressesResult.error;
        if (ordersResult.error) throw ordersResult.error;

        // Ignore a result if the modal was closed while loading.

        if (!overlay.isConnected) return;

        const addresses = addressesResult.data || [];
        const orders = ordersResult.data || [];

        const totalSpent = orders
            .filter(order => order.order_status !== "cancelled")
            .reduce((sum, order) => {
                return sum + Number(order.total_amount || 0);
            }, 0);

        const modal = overlay.querySelector(".admin-modal");

        modal.innerHTML = `

            <div class="admin-modal-header">

                <h2>Customer Profile</h2>

                <button
                    class="admin-modal-close"
                    id="close-customer-modal">
                    &times;
                </button>

            </div>

            <div class="admin-detail-section">

                <h3>Personal Information</h3>

                <div class="admin-detail-row">
                    <span>Name</span>
                    <strong>
                        ${escapeAdminText(customer.full_name || "—")}
                    </strong>
                </div>

                <div class="admin-detail-row">
                    <span>Email</span>
                    <strong>
                        ${escapeAdminText(customer.email || "—")}
                    </strong>
                </div>

                <div class="admin-detail-row">
                    <span>Phone</span>
                    <strong>
                        ${escapeAdminText(customer.phone || "—")}
                    </strong>
                </div>

                <div class="admin-detail-row">
                    <span>Customer ID</span>
                    <strong>
                        ${escapeAdminText(customer.id)}
                    </strong>
                </div>

                <div class="admin-detail-row">
                    <span>Registered</span>
                    <strong>
                        ${customer.created_at
                            ? new Date(customer.created_at)
                                .toLocaleDateString("en-IN")
                            : "—"}
                    </strong>
                </div>

            </div>


            <div class="admin-detail-section">

                <h3>Customer Statistics</h3>

                <div class="admin-detail-row">
                    <span>Total orders</span>
                    <strong>${orders.length}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Total order value (excluding cancelled)</span>
                    <strong>${formatAdminCurrency(totalSpent)}</strong>
                </div>

                <div class="admin-detail-row">
                    <span>Saved addresses</span>
                    <strong>${addresses.length}</strong>
                </div>

            </div>


            <div class="admin-detail-section">

                <h3>Saved Delivery Addresses</h3>

                ${addresses.length === 0
                    ? `<p class="admin-muted">No saved addresses.</p>`
                    : addresses.map(address => `

                        <div class="customer-address-card">

                            <div class="customer-address-heading">

                                <strong>
                                    ${escapeAdminText(address.label || "Address")}
                                </strong>

                                ${address.is_default
                                    ? `<span class="order-status status-confirmed">Default</span>`
                                    : ""}

                            </div>

                            <p>
                                ${escapeAdminText(address.house_details || "")}
                                ${escapeAdminText(address.area || "")}
                            </p>

                            <p>
                                ${escapeAdminText(address.city || "")}
                                - ${escapeAdminText(address.pincode || "")}
                            </p>

                            ${address.landmark
                                ? `<p>Landmark: ${escapeAdminText(address.landmark)}</p>`
                                : ""}

                            ${address.delivery_instructions
                                ? `<p>Instructions: ${escapeAdminText(address.delivery_instructions)}</p>`
                                : ""}

                        </div>

                    `).join("")
                }

            </div>


            <div class="admin-detail-section">

                <h3>Order History (${orders.length})</h3>

                ${orders.length === 0
                    ? `<p class="admin-muted">This customer has not placed any orders yet.</p>`
                    : orders.map(order => `

                        <div class="customer-order-card">

                            <div class="customer-order-heading">

                                <strong>
                                    #${escapeAdminText(order.id.slice(0, 8))}
                                </strong>

                                <span class="order-status status-${getStatusClass(order.order_status)}">
                                    ${escapeAdminText(formatOrderStatus(order.order_status))}
                                </span>

                            </div>

                            <div class="admin-detail-row">
                                <span>Date</span>
                                <strong>
                                    ${order.created_at
                                        ? new Date(order.created_at)
                                            .toLocaleDateString("en-IN")
                                        : "—"}
                                </strong>
                            </div>

                            <div class="admin-detail-row">
                                <span>Delivery area</span>
                                <strong>
                                    ${escapeAdminText(order.delivery_area || "—")}
                                </strong>
                            </div>

                            <div class="admin-detail-row">
                                <span>Delivery slot</span>
                                <strong>
                                    ${escapeAdminText(
                                        Array.isArray(order.delivery_slot)
                                            ? order.delivery_slot.join(", ")
                                            : order.delivery_slot || "—"
                                    )}
                                </strong>
                            </div>

                            <div class="admin-detail-row">
                                <span>Payment</span>
                                <strong>
                                    ${escapeAdminText(order.payment_method || "—")}
                                    (${escapeAdminText(order.payment_status || "pending")})
                                </strong>
                            </div>

                            <div class="admin-detail-row">
                                <span>Total</span>
                                <strong>
                                    ${formatAdminCurrency(order.total_amount)}
                                </strong>
                            </div>

                        </div>

                    `).join("")
                }

                ${orders.length === 100
                    ? `<p class="admin-muted">Showing the latest 100 orders.</p>`
                    : ""}

            </div>

        `;

        modal.querySelector("#close-customer-modal")
            .addEventListener("click", closeModal);

    } catch (error) {

        console.error("Customer details error:", error);

        if (!overlay.isConnected) return;

        overlay.querySelector(".admin-modal").innerHTML = `

            <div class="admin-modal-header">

                <h2>Unable to Load Customer</h2>

                <button
                    class="admin-modal-close"
                    onclick="this.closest('.admin-modal-overlay').remove()">
                    &times;
                </button>

            </div>

            <p class="admin-muted">
                ${escapeAdminText(error.message)}
            </p>

        `;

    }

}
/* =========================================
   DELIVERY ZONE MANAGEMENT
========================================= */

// Load delivery zones

async function loadAdminDeliveryZones() {

    const container = document.getElementById("delivery-zones-table");

    if (!container) return;

    container.innerHTML = `
        <p class="admin-muted">Loading delivery zones...</p>
    `;

    try {

        const { data, error } = await window.supabaseClient
            .from("delivery_zones")
            .select("id, pincode, area_name, is_active, delivery_charge, created_at")
            .order("created_at", { ascending: false });

        if (error) throw error;

        adminDeliveryZones = data || [];

        renderAdminDeliveryZones();

    } catch (error) {

        console.error("Delivery zones loading error:", error);

        container.innerHTML = `
            <p class="admin-muted">
                Unable to load delivery zones:
                ${escapeAdminText(error.message)}
            </p>
        `;

    }

}


// Render statistics and delivery zone table

function renderAdminDeliveryZones() {

    const container = document.getElementById("delivery-zones-table");

    if (!container) return;

    const activeCount = adminDeliveryZones.filter(zone =>
        zone.is_active
    ).length;

    document.getElementById("zone-total-count").textContent =
        adminDeliveryZones.length;

    document.getElementById("zone-active-count").textContent =
        activeCount;

    document.getElementById("zone-inactive-count").textContent =
        adminDeliveryZones.length - activeCount;


    let filtered = [...adminDeliveryZones];

    if (zoneStatusFilter !== "all") {

        filtered = filtered.filter(zone =>
            zoneStatusFilter === "active"
                ? zone.is_active
                : !zone.is_active
        );

    }

    if (zoneSearchTerm) {

        filtered = filtered.filter(zone => {

            const searchableText = [
                zone.pincode,
                zone.area_name
            ].join(" ").toLowerCase();

            return searchableText.includes(zoneSearchTerm);

        });

    }

    if (filtered.length === 0) {

        container.innerHTML = `
            <div class="menu-empty">
                <h3>No delivery zones found</h3>
                <p>Try changing your search or filters.</p>
            </div>
        `;

        return;
    }

    container.innerHTML = `
        <div class="admin-table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Area</th>
                        <th>PIN Code</th>
                        <th>Delivery Charge</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>

                <tbody>

                    ${filtered.map(zone => `

                        <tr>

                            <td>
                                <strong>
                                    ${escapeAdminText(zone.area_name || "Unnamed Area")}
                                </strong>
                            </td>

                            <td>
                                ${escapeAdminText(zone.pincode)}
                            </td>

                            <td>
                                ${formatAdminCurrency(zone.delivery_charge)}
                            </td>

                            <td>
                                <label class="zone-availability">

                                    <input
                                        type="checkbox"
                                        data-zone-toggle="${escapeAdminText(zone.id)}"
                                        ${zone.is_active ? "checked" : ""}
                                    >

                                    <span>
                                        ${zone.is_active ? "Active" : "Inactive"}
                                    </span>

                                </label>
                            </td>

                            <td>
                                <div class="menu-actions">

                                    <button
                                        class="menu-action-btn"
                                        data-edit-zone="${escapeAdminText(zone.id)}">
                                        Edit
                                    </button>

                                    <button
                                        class="menu-action-btn delete"
                                        data-delete-zone="${escapeAdminText(zone.id)}">
                                        Delete
                                    </button>

                                </div>
                            </td>

                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

        <p class="admin-muted admin-results-count">
            Showing ${filtered.length} of ${adminDeliveryZones.length} zones.
        </p>
    `;


    // Edit buttons

    container.querySelectorAll("[data-edit-zone]")
        .forEach(button => {

            button.addEventListener("click", () => {
                editDeliveryZone(button.dataset.editZone);
            });

        });


    // Delete buttons

    container.querySelectorAll("[data-delete-zone]")
        .forEach(button => {

            button.addEventListener("click", async () => {
                await deleteDeliveryZone(button.dataset.deleteZone);
            });

        });


    // Active/inactive toggles

    container.querySelectorAll("[data-zone-toggle]")
        .forEach(checkbox => {

            checkbox.addEventListener("change", async () => {

                await updateDeliveryZoneStatus(
                    checkbox.dataset.zoneToggle,
                    checkbox.checked,
                    checkbox
                );

            });

        });

}


// Initialize form, search, filters and refresh

function setupDeliveryZoneManagement() {

    const form = document.getElementById("delivery-zone-form");

    form.addEventListener("submit", async event => {

        event.preventDefault();

        await saveDeliveryZone();

    });


    document.getElementById("zone-pincode")
        .addEventListener("input", event => {

            event.target.value = event.target.value
                .replace(/\D/g, "")
                .slice(0, 6);

        });


    document.getElementById("zone-search")
        .addEventListener("input", event => {

            zoneSearchTerm = event.target.value
                .trim()
                .toLowerCase();

            renderAdminDeliveryZones();

        });


    document.getElementById("zone-status-filter")
        .addEventListener("change", event => {

            zoneStatusFilter = event.target.value;

            renderAdminDeliveryZones();

        });


    document.getElementById("zone-cancel-btn")
        .addEventListener("click", resetDeliveryZoneForm);


    document.getElementById("refresh-delivery-zones")
        .addEventListener("click", async event => {

            const button = event.currentTarget;

            button.disabled = true;
            button.textContent = "Refreshing...";

            try {

                await loadAdminDeliveryZones();

                const hasError = document
                    .getElementById("delivery-zones-table")
                    ?.textContent.includes("Unable to load delivery zones");

                if (!hasError) {
                    showAdminToast("Delivery zones refreshed.");
                }

            } finally {

                button.disabled = false;
                button.textContent = "Refresh Zones";

            }

        });

}


// Save a new zone or update an existing zone

async function saveDeliveryZone() {

    const submitButton = document.getElementById("zone-submit-btn");

    const pincode = document.getElementById("zone-pincode")
        .value.trim();

    const areaName = document.getElementById("zone-area")
        .value.trim();

    const deliveryCharge = Number(
        document.getElementById("zone-charge").value
    );

    const isActive = document.getElementById("zone-active").checked;


    if (!/^[0-9]{6}$/.test(pincode)) {

        showAdminToast("Enter a valid 6-digit PIN code.", "error");
        return;

    }

    if (!areaName) {

        showAdminToast("Enter an area name.", "error");
        return;

    }

    if (
        !Number.isFinite(deliveryCharge) ||
        deliveryCharge < 0
    ) {

        showAdminToast("Enter a valid delivery charge.", "error");
        return;

    }


    const existingZone = editingDeliveryZoneId
        ? adminDeliveryZones.find(zone =>
            zone.id === editingDeliveryZoneId
        )
        : null;

    if (editingDeliveryZoneId && !existingZone) {

        showAdminToast("Zone not found. Refresh the list.", "error");
        return;

    }


    submitButton.disabled = true;

    submitButton.textContent = "Saving...";


    try {

        // Prevent duplicate PIN codes, including inactive records.

        const { data: duplicate, error: duplicateError } =
            await window.supabaseClient
                .from("delivery_zones")
                .select("id")
                .eq("pincode", pincode)
                .maybeSingle();

        if (duplicateError) throw duplicateError;

        if (duplicate && duplicate.id !== editingDeliveryZoneId) {

            throw new Error(
                "This PIN code already exists. Edit the existing zone instead."
            );

        }


        const zoneData = {
            pincode,
            area_name: areaName,
            delivery_charge: deliveryCharge,
            is_active: isActive
        };


        let result;

        if (editingDeliveryZoneId) {

            result = await window.supabaseClient
                .from("delivery_zones")
                .update(zoneData)
                .eq("id", editingDeliveryZoneId)
                .select()
                .single();

        } else {

            result = await window.supabaseClient
                .from("delivery_zones")
                .insert(zoneData)
                .select()
                .single();

        }

        if (result.error) throw result.error;


        showAdminToast(
            editingDeliveryZoneId
                ? "Delivery zone updated successfully!"
                : "Delivery zone added successfully!"
        );

        resetDeliveryZoneForm();

        await loadAdminDeliveryZones();

    } catch (error) {

        console.error("Delivery zone save error:", error);

        showAdminToast(
            error.message || "Unable to save delivery zone.",
            "error"
        );

    } finally {

        submitButton.disabled = false;

        submitButton.textContent = editingDeliveryZoneId
            ? "Update Zone"
            : "Add Zone";

    }

}


// Load a zone into the form for editing

function editDeliveryZone(id) {

    const zone = adminDeliveryZones.find(item =>
        item.id === id
    );

    if (!zone) return;

    editingDeliveryZoneId = id;

    document.getElementById("zone-pincode").value =
        zone.pincode;

    document.getElementById("zone-area").value =
        zone.area_name || "";

    document.getElementById("zone-charge").value =
        zone.delivery_charge;

    document.getElementById("zone-active").checked =
        zone.is_active;


    document.getElementById("zone-form-heading").textContent =
        "Edit Delivery Zone";

    document.getElementById("zone-submit-btn").textContent =
        "Update Zone";

    document.getElementById("zone-cancel-btn").hidden = false;


    document.getElementById("delivery-zone-form").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });

}


// Reset the form

function resetDeliveryZoneForm() {

    editingDeliveryZoneId = null;

    document.getElementById("delivery-zone-form").reset();

    document.getElementById("zone-active").checked = true;

    document.getElementById("zone-form-heading").textContent =
        "Add Delivery Zone";

    document.getElementById("zone-submit-btn").textContent =
        "Add Zone";

    document.getElementById("zone-cancel-btn").hidden = true;

}


// Activate or deactivate a zone

async function updateDeliveryZoneStatus(id, isActive, checkbox) {

    const zone = adminDeliveryZones.find(item =>
        item.id === id
    );

    if (!zone) return;

    const previousValue = zone.is_active;

    checkbox.disabled = true;

    try {

        const { error } = await window.supabaseClient
            .from("delivery_zones")
            .update({
                is_active: isActive
            })
            .eq("id", id);

        if (error) throw error;

        zone.is_active = isActive;

        renderAdminDeliveryZones();

        showAdminToast(
            isActive
                ? "Delivery zone activated."
                : "Delivery zone deactivated."
        );

    } catch (error) {

        console.error("Delivery zone status error:", error);

        checkbox.checked = previousValue;
        checkbox.disabled = false;

        showAdminToast(
            error.message || "Unable to update delivery zone.",
            "error"
        );

    }

}


// Delete a delivery zone

async function deleteDeliveryZone(id) {

    const zone = adminDeliveryZones.find(item =>
        item.id === id
    );

    if (!zone) return;

    const confirmed = window.confirm(
        `Delete the delivery zone "${zone.area_name}" (${zone.pincode})? Customers will no longer be able to select this zone for new deliveries.`
    );

    if (!confirmed) return;

    try {

        const { error } = await window.supabaseClient
            .from("delivery_zones")
            .delete()
            .eq("id", id);

        if (error) throw error;

        adminDeliveryZones = adminDeliveryZones.filter(item =>
            item.id !== id
        );

        renderAdminDeliveryZones();

        showAdminToast("Delivery zone deleted successfully.");

    } catch (error) {

        console.error("Delivery zone deletion error:", error);

        showAdminToast(
            error.message || "Unable to delete delivery zone.",
            "error"
        );

    }

}
async function loadDashboardAnalytics() {

    const supabase = window.supabaseClient;

    try {

        const { data: orders, error } = await supabase
            .from("orders")
            .select(`
                id,
                total_amount,
                order_status,
                payment_status,
                created_at
            `)
            .order("created_at", { ascending: false });

        if (error) throw error;

        const allOrders = orders || [];

        const now = new Date();

        const today = now.toLocaleDateString("en-CA");

        const currentMonth =
            `${now.getFullYear()}-${String(
                now.getMonth() + 1
            ).padStart(2, "0")}`;

        const paidOrders = allOrders.filter(order =>
            order.payment_status?.toLowerCase() === "paid" &&
            order.order_status !== "cancelled"
        );

        const totalRevenue = paidOrders.reduce(
            (sum, order) =>
                sum + Number(order.total_amount || 0),
            0
        );

        const monthlyPaidOrders = paidOrders.filter(order => {

            const date = new Date(order.created_at);

            const month =
                `${date.getFullYear()}-${String(
                    date.getMonth() + 1
                ).padStart(2, "0")}`;

            return month === currentMonth;

        });

        const monthlyRevenue = monthlyPaidOrders.reduce(
            (sum, order) =>
                sum + Number(order.total_amount || 0),
            0
        );

        const todayOrders = allOrders.filter(order => {

            return new Date(order.created_at)
                .toLocaleDateString("en-CA") === today;

        });

        const averageOrder =
            paidOrders.length > 0
                ? totalRevenue / paidOrders.length
                : 0;

        document.getElementById(
            "analytics-total-revenue"
        ).textContent = formatAdminCurrency(totalRevenue);

        document.getElementById(
            "analytics-today-orders"
        ).textContent = todayOrders.length;

        document.getElementById(
            "analytics-month-revenue"
        ).textContent = formatAdminCurrency(monthlyRevenue);

        document.getElementById(
            "analytics-average-order"
        ).textContent = formatAdminCurrency(averageOrder);

        renderAnalyticsOrderStatus(allOrders);

        renderAnalyticsMonthlyRevenue(allOrders);

        await loadPopularItemAnalytics(allOrders);

        renderOrderTrendChart(allOrders);

    } catch (error) {

        console.error("Dashboard analytics error:", error);

        document.getElementById(
            "analytics-order-status"
        ).innerHTML = `
            <p class="analytics-empty">
                Unable to load order analytics.
            </p>
        `;

        document.getElementById(
            "analytics-monthly-revenue"
        ).innerHTML = `
            <p class="analytics-empty">
                Unable to load revenue analytics.
            </p>
        `;

    }

}


function renderAnalyticsOrderStatus(orders) {

    const container = document.getElementById(
        "analytics-order-status"
    );

    const statuses = [
        "pending",
        "confirmed",
        "preparing",
        "out_for_delivery",
        "delivered",
        "cancelled"
    ];

    const counts = {};

    statuses.forEach(status => {
        counts[status] = orders.filter(
            order => order.order_status === status
        ).length;
    });

    const total = orders.length;

    container.innerHTML = statuses.map(status => {

        const count = counts[status];

        const percentage = total > 0
            ? (count / total) * 100
            : 0;

        return `
            <div class="analytics-status-row">

                <div class="analytics-status-info">
                    <span>
                        ${escapeAdminText(
                            formatOrderStatus(status)
                        )}
                    </span>

                    <strong>${count}</strong>
                </div>

                <div class="analytics-progress">
                    <div
                        class="analytics-progress-fill"
                        style="width: ${percentage}%">
                    </div>
                </div>

            </div>
        `;

    }).join("");

}
function renderAnalyticsMonthlyRevenue(orders) {

    const canvas = document.getElementById(
        "admin-revenue-chart"
    );

    const rangeSelect = document.getElementById(
        "analytics-chart-range"
    );

    if (!canvas || typeof Chart === "undefined") {
        console.error("Chart.js or chart canvas is missing.");
        return;
    }

    const range = Number(rangeSelect?.value || 6);
    const months = [];
    const now = new Date();

    // Generate selected number of months
    for (let i = range - 1; i >= 0; i--) {

        const date = new Date(
            now.getFullYear(),
            now.getMonth() - i,
            1
        );

        const key =
            `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, "0")}`;

        months.push({
            key,
            label: date.toLocaleDateString("en-IN", {
                month: "short",
                year: "2-digit"
            }),
            revenue: 0,
            orderCount: 0
        });

    }

    // Calculate monthly revenue and order count
    orders.forEach(order => {

        const date = new Date(order.created_at);

        const key =
            `${date.getFullYear()}-${String(
                date.getMonth() + 1
            ).padStart(2, "0")}`;

        const month = months.find(item =>
            item.key === key
        );

        if (!month) return;

        month.orderCount++;

        if (
            order.payment_status?.toLowerCase() === "paid" &&
            order.order_status !== "cancelled"
        ) {
            month.revenue += Number(
                order.total_amount || 0
            );
        }

    });

    // Destroy previous chart before creating another
    if (window.adminRevenueChart) {
        window.adminRevenueChart.destroy();
    }

    window.adminRevenueChart = new Chart(canvas, {

        type: "bar",

        data: {

            labels: months.map(month => month.label),

            datasets: [

                {
                    type: "bar",
                    label: "Revenue",
                    data: months.map(month => month.revenue),
                    backgroundColor: "rgba(141, 168, 149, 0.75)",
                    borderColor: "#789782",
                    borderWidth: 1,
                    borderRadius: 7,
                    yAxisID: "revenueAxis"
                },

                {
                    type: "line",
                    label: "Orders",
                    data: months.map(month => month.orderCount),
                    borderColor: "#263d32",
                    backgroundColor: "#263d32",
                    borderWidth: 2,
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    tension: 0.35,
                    yAxisID: "ordersAxis"
                }

            ]

        },

        options: {

            responsive: true,
            maintainAspectRatio: false,

            interaction: {
                mode: "index",
                intersect: false
            },

            plugins: {

                legend: {
                    position: "top",
                    align: "end"
                },

                tooltip: {

                    callbacks: {

                        label: function(context) {

                            if (context.dataset.label === "Revenue") {
                                return "Revenue: " +
                                    formatAdminCurrency(
                                        context.raw
                                    );
                            }

                            return "Orders: " + context.raw;

                        }

                    }

                }

            },

            scales: {

                revenueAxis: {
                    beginAtZero: true,
                    position: "left",

                    ticks: {
                        callback: value =>
                            "₹" + Number(value).toLocaleString("en-IN")
                    }
                },

                ordersAxis: {
                    beginAtZero: true,
                    position: "right",

                    grid: {
                        drawOnChartArea: false
                    },

                    ticks: {
                        precision: 0
                    }
                }

            }

        }

    });

    // Update chart when range changes
    if (rangeSelect) {
        rangeSelect.onchange = () => {
            renderAnalyticsMonthlyRevenue(orders);
        };
    }

}
/* =========================================
   POPULAR ITEMS, ORDER TRENDS & PAYMENTS
========================================= */

let adminPaymentOrders = [];
let paymentSearchTerm = "";
let paymentStatusFilter = "all";
let paymentMethodFilter = "all";


async function loadPopularItemAnalytics(orders) {

    const container = document.getElementById(
        "analytics-popular-items"
    );

    if (!container) return;

    const paidOrderIds = (orders || [])
        .filter(order =>
            String(order.payment_status || "").toLowerCase() === "paid"
            && order.order_status !== "cancelled"
        )
        .map(order => order.id)
        .filter(Boolean);

    if (!paidOrderIds.length) {
        container.innerHTML =
            '<p class="analytics-empty">No paid order items yet.</p>';
        return;
    }

    try {

        const rows = [];

        for (let i = 0; i < paidOrderIds.length; i += 150) {

            const batch = paidOrderIds.slice(i, i + 150);

            const { data, error } = await window.supabaseClient
                .from("order_items")
                .select("item_name, quantity")
                .in("order_id", batch);

            if (error) throw error;

            rows.push(...(data || []));
        }

        const totals = new Map();

        rows.forEach(item => {

            const name = String(
                item.item_name || "Unnamed item"
            );

            totals.set(
                name,
                (totals.get(name) || 0) +
                Number(item.quantity || 0)
            );

        });

        const popular = [...totals.entries()]
            .map(([name, quantity]) => ({
                name,
                quantity
            }))
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 7);

        if (!popular.length) {
            container.innerHTML =
                '<p class="analytics-empty">No item sales found for paid orders.</p>';
            return;
        }

        const max = popular[0].quantity || 1;

        container.innerHTML = popular.map((item, index) => `

            <div class="analytics-popular-row">

                <div class="analytics-popular-info">

                    <span>
                        <strong>${index + 1}.</strong>
                        ${escapeAdminText(item.name)}
                    </span>

                    <strong>${item.quantity} sold</strong>

                </div>

                <div class="analytics-progress">

                    <div
                        class="analytics-progress-fill"
                        style="width:${Math.max(
                            3,
                            item.quantity / max * 100
                        )}%">
                    </div>

                </div>

            </div>

        `).join("");

    } catch (error) {

        console.error(
            "Popular item analytics error:",
            error
        );

        container.innerHTML =
            '<p class="analytics-empty">Unable to load popular items.</p>';
    }
}


function renderOrderTrendChart(orders) {

    const canvas = document.getElementById(
        "admin-order-trend-chart"
    );

    const rangeSelect = document.getElementById(
        "analytics-trend-range"
    );

    if (!canvas || typeof Chart === "undefined") return;

    const range = rangeSelect?.value || "daily";

    const now = new Date();

    const buckets = [];

    if (range === "daily") {

        for (let i = 6; i >= 0; i--) {

            const d = new Date(
                now.getFullYear(),
                now.getMonth(),
                now.getDate() - i
            );

            buckets.push({

                key:
                    `${d.getFullYear()}-` +
                    `${String(d.getMonth() + 1).padStart(2, "0")}-` +
                    `${String(d.getDate()).padStart(2, "0")}`,

                label: d.toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short"
                }),

                count: 0
            });
        }

    } else if (range === "weekly") {

        for (let i = 7; i >= 0; i--) {

            const d = new Date(now);

            d.setDate(d.getDate() - i * 7);

            const start = new Date(
                d.getFullYear(),
                d.getMonth(),
                d.getDate()
            );

            start.setDate(
                start.getDate() -
                ((start.getDay() + 6) % 7)
            );

            const key =
                `${start.getFullYear()}-` +
                `${String(start.getMonth() + 1).padStart(2, "0")}-` +
                `${String(start.getDate()).padStart(2, "0")}`;

            buckets.push({

                key,

                label: start.toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short"
                }),

                count: 0
            });
        }

    } else {

        for (let i = 5; i >= 0; i--) {

            const d = new Date(
                now.getFullYear(),
                now.getMonth() - i,
                1
            );

            buckets.push({

                key:
                    `${d.getFullYear()}-` +
                    `${String(d.getMonth() + 1).padStart(2, "0")}`,

                label: d.toLocaleDateString("en-IN", {
                    month: "short",
                    year: "2-digit"
                }),

                count: 0
            });
        }
    }

    (orders || []).forEach(order => {

        const d = new Date(order.created_at);

        if (Number.isNaN(d.getTime())) return;

        let key;

        if (range === "daily") {

            key =
                `${d.getFullYear()}-` +
                `${String(d.getMonth() + 1).padStart(2, "0")}-` +
                `${String(d.getDate()).padStart(2, "0")}`;

        } else if (range === "weekly") {

            const start = new Date(
                d.getFullYear(),
                d.getMonth(),
                d.getDate()
            );

            start.setDate(
                start.getDate() -
                ((start.getDay() + 6) % 7)
            );

            key =
                `${start.getFullYear()}-` +
                `${String(start.getMonth() + 1).padStart(2, "0")}-` +
                `${String(start.getDate()).padStart(2, "0")}`;

        } else {

            key =
                `${d.getFullYear()}-` +
                `${String(d.getMonth() + 1).padStart(2, "0")}`;
        }

        const bucket = buckets.find(
            item => item.key === key
        );

        if (bucket) bucket.count++;

    });

    if (window.adminOrderTrendChart) {
        window.adminOrderTrendChart.destroy();
    }

    window.adminOrderTrendChart = new Chart(canvas, {

        type: "line",

        data: {

            labels: buckets.map(item => item.label),

            datasets: [{

                label: "Orders",

                data: buckets.map(item => item.count),

                borderColor: "#263d32",

                backgroundColor: "rgba(141,168,149,.18)",

                fill: true,

                tension: .32,

                pointRadius: 3

            }]
        },

        options: {

            responsive: true,

            maintainAspectRatio: false,

            plugins: {
                legend: {
                    display: false
                }
            },

            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            }
        }
    });

    if (rangeSelect) {
        rangeSelect.onchange = () =>
            renderOrderTrendChart(orders);
    }
}
function setupAdminPayments() {

    document.getElementById("payment-search")
        ?.addEventListener("input", event => {

            paymentSearchTerm =
                event.target.value.trim().toLowerCase();

            renderAdminPayments();
        });

    document.getElementById("payment-status-filter")
        ?.addEventListener("change", event => {

            paymentStatusFilter = event.target.value;

            renderAdminPayments();
        });

    document.getElementById("payment-method-filter")
        ?.addEventListener("change", event => {

            paymentMethodFilter = event.target.value;

            renderAdminPayments();
        });

    document.getElementById("refresh-payments")
        ?.addEventListener("click", async event => {

            const button = event.currentTarget;

            button.disabled = true;
            button.textContent = "Refreshing...";

            try {

                await loadAdminPayments();

                showAdminToast(
                    "Payment records refreshed."
                );

            } finally {

                button.disabled = false;
                button.textContent = "Refresh Payments";
            }
        });
}


async function loadAdminPayments() {

    const container = document.getElementById(
        "payments-table"
    );

    if (!container) return;

    container.innerHTML =
        '<p class="admin-muted">Loading payment records...</p>';

    try {

        const { data, error } = await window.supabaseClient
            .from("orders")
            .select(`
                id,
                delivery_name,
                delivery_phone,
                total_amount,
                payment_method,
                payment_status,
                order_status,
                created_at
            `)
            .order("created_at", {
                ascending: false
            })
            .limit(1000);

        if (error) throw error;

        adminPaymentOrders = data || [];

        const methods = [
            ...new Set(
                adminPaymentOrders
                    .map(o => o.payment_method)
                    .filter(Boolean)
            )
        ].sort();

        const methodSelect = document.getElementById(
            "payment-method-filter"
        );

        if (methodSelect) {

            const current = paymentMethodFilter;

            methodSelect.innerHTML =
                '<option value="all">All payment methods</option>' +

                methods.map(method => `
                    <option value="${escapeAdminText(method)}">
                        ${escapeAdminText(formatOrderStatus(method))}
                    </option>
                `).join("");

            methodSelect.value =
                methods.includes(current) ? current : "all";

            paymentMethodFilter = methodSelect.value;
        }

        renderAdminPayments();

    } catch (error) {

        console.error(
            "Payment records error:",
            error
        );

        container.innerHTML = `
            <p class="admin-muted">
                Unable to load payments:
                ${escapeAdminText(error.message)}
            </p>
        `;
    }
}


function renderAdminPayments() {

    const container = document.getElementById(
        "payments-table"
    );

    if (!container) return;

    const paid = adminPaymentOrders.filter(
        o => String(o.payment_status || "").toLowerCase() === "paid"
    );

    const pending = adminPaymentOrders.filter(
        o => String(o.payment_status || "").toLowerCase() === "pending"
    );

    const paidTotal = paid.reduce(
        (sum, o) => sum + Number(o.total_amount || 0),
        0
    );

    document.getElementById(
        "payment-paid-count"
    ).textContent = paid.length;

    document.getElementById(
        "payment-pending-count"
    ).textContent = pending.length;

    document.getElementById(
        "payment-paid-total"
    ).textContent = formatAdminCurrency(paidTotal);


    const breakdown = document.getElementById(
        "payment-method-breakdown"
    );

    const methodTotals = new Map();

    paid.forEach(order => {

        const method = order.payment_method || "Unspecified";

        methodTotals.set(
            method,
            (methodTotals.get(method) || 0) +
            Number(order.total_amount || 0)
        );
    });

    breakdown.innerHTML =
        `<h3>Paid Amount by Method</h3>` +

        (
            methodTotals.size

                ? [...methodTotals.entries()]
                    .map(([method, amount]) => `

                        <div class="analytics-month-row">

                            <span>
                                ${escapeAdminText(
                                    formatOrderStatus(method)
                                )}
                            </span>

                            <strong>
                                ${formatAdminCurrency(amount)}
                            </strong>

                        </div>

                    `).join("")

                : '<p class="analytics-empty">No paid payments recorded.</p>'
        );


    let filtered = [...adminPaymentOrders];

    if (paymentStatusFilter !== "all") {

        filtered = filtered.filter(
            o =>
                String(o.payment_status || "").toLowerCase()
                === paymentStatusFilter
        );
    }

    if (paymentMethodFilter !== "all") {

        filtered = filtered.filter(
            o => o.payment_method === paymentMethodFilter
        );
    }

    if (paymentSearchTerm) {

        filtered = filtered.filter(o => [

            o.id,
            o.id?.slice(0, 8),
            o.delivery_name,
            o.delivery_phone

        ].join(" ").toLowerCase().includes(paymentSearchTerm));
    }


    if (!filtered.length) {

        container.innerHTML =
            '<p class="analytics-empty">No matching payment records.</p>';

        return;
    }


    container.innerHTML = `

        <div class="admin-table-wrap">

            <table class="admin-table">

                <thead>
                    <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Payment status</th>
                        <th>Order status</th>
                        <th>Date</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>

                    ${filtered.map(order => `

                        <tr>

                            <td>
                                <button
                                    class="admin-order-link"
                                    data-payment-order="${escapeAdminText(order.id)}">

                                    #${escapeAdminText(
                                        order.id.slice(0, 8)
                                    )}

                                </button>
                            </td>

                            <td>

                                <strong>
                                    ${escapeAdminText(
                                        order.delivery_name || "Customer"
                                    )}
                                </strong>

                                <small class="admin-customer-phone">
                                    ${escapeAdminText(
                                        order.delivery_phone || ""
                                    )}
                                </small>

                            </td>

                            <td>
                                ${formatAdminCurrency(order.total_amount)}
                            </td>

                            <td>
                                ${escapeAdminText(
                                    formatOrderStatus(
                                        order.payment_method || "—"
                                    )
                                )}
                            </td>

                            <td>

                                <span class="order-status status-${getStatusClass(
                                    order.payment_status
                                )}">

                                    ${escapeAdminText(
                                        formatOrderStatus(
                                            order.payment_status || "unknown"
                                        )
                                    )}

                                </span>

                            </td>

                            <td>
                                ${escapeAdminText(
                                    formatOrderStatus(order.order_status)
                                )}
                            </td>

                            <td>
                                ${
                                    order.created_at
                                        ? new Date(
                                            order.created_at
                                        ).toLocaleDateString("en-IN")
                                        : "—"
                                }
                            </td>
                            
                            <td>
    <select
        class="payment-status-edit"
        data-payment-id="${escapeAdminText(order.id)}">

        <option value="pending"
            ${order.payment_status === "pending" ? "selected" : ""}>
            Pending
        </option>

        <option value="paid"
            ${order.payment_status === "paid" ? "selected" : ""}>
            Paid
        </option>

        <option value="failed"
            ${order.payment_status === "failed" ? "selected" : ""}>
            Failed
        </option>

        <option value="refunded"
            ${order.payment_status === "refunded" ? "selected" : ""}>
            Refunded
        </option>

    </select>

    <button
        class="admin-btn payment-save-btn"
        data-payment-save="${escapeAdminText(order.id)}">
        Save
    </button>
</td>
                        </tr>

                    `).join("")}

                </tbody>

            </table>

        </div>

        <p class="admin-muted admin-results-count">
            Showing ${filtered.length} of
            ${adminPaymentOrders.length} orders.
        </p>

    `;


    container.querySelectorAll(
        "[data-payment-order]"
    ).forEach(button => {

        button.addEventListener("click", () => {

            viewOrderDetails(
                button.dataset.paymentOrder
            );

        });

    });

    container.querySelectorAll(
    "[data-payment-save]"
).forEach(button => {

    button.addEventListener("click", async () => {

        const orderId = button.dataset.paymentSave;

        const select = container.querySelector(
            `[data-payment-id="${orderId}"]`
        );

        if (!select) return;

        button.disabled = true;
        button.textContent = "Saving...";

        try {

            await updateAdminPaymentStatus(
                orderId,
                select.value
            );

        } finally {

            button.disabled = false;
            button.textContent = "Save";
        }

    });

});

}
async function updateAdminPaymentStatus(orderId, newStatus) {

    const allowedStatuses = [
        "pending",
        "paid",
        "failed",
        "refunded"
    ];

    if (!allowedStatuses.includes(newStatus)) {
        showAdminToast("Invalid payment status.");
        return;
    }

    const confirmed = confirm(
        `Change payment status to "${newStatus}"?`
    );

    if (!confirmed) return;

    try {

        const { error } = await window.supabaseClient
            .from("orders")
            .update({
                payment_status: newStatus
            })
            .eq("id", orderId);

        if (error) throw error;

        showAdminToast("Payment status updated successfully.");

        await loadAdminPayments();

        // Refresh dashboard analytics too.
        await loadDashboardAnalytics();

    } catch (error) {

        console.error("Payment update error:", error);

        showAdminToast(
            "Unable to update payment: " + error.message
        );
    }
}
function setupMobileAdminNavigation() {

    const dropdown = document.getElementById(
        "mobile-admin-navigation"
    );

    const navButtons = document.querySelectorAll(
        ".admin-nav button[data-section]"
    );

    if (!dropdown) return;

    // Dropdown changes the existing navigation.
    dropdown.addEventListener("change", () => {

        const selectedSection = dropdown.value;

        const targetButton = [...navButtons].find(
            button =>
                button.dataset.section === selectedSection
        );

        if (targetButton) {
            targetButton.click();
        }

    });

    // Keep dropdown synchronized with desktop navigation.
    navButtons.forEach(button => {

        button.addEventListener("click", () => {

            dropdown.value = button.dataset.section;

        });

    });
}