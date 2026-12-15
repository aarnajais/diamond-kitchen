
let menuItems = [];
let selectedCategory = "all";
let selectedType = "all";

const menuGrid = document.getElementById("menu-grid");
const emptyMessage = document.getElementById("empty-message");

function escapeMenuText(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

// LOAD MENU FROM SUPABASE
async function loadMenu() {
    if (!menuGrid) return;

    menuGrid.innerHTML = "<p>Loading today's menu...</p>";

    const { data, error } = await window.supabaseClient
        .from("menu_items")
        .select(`
            id,
            name,
            description,
            food_type,
            price,
            image_url,
            menu_categories (
                name,
                slug
            )
        `)
        .eq("is_available", true)
        .order("name");

    if (error) {
        console.error("Menu loading error:", error);
        menuGrid.innerHTML =
            "<p>Unable to load the menu. Please refresh the page.</p>";
        return;
    }

    menuItems = (data || []).map(item => ({
        id: item.id,
        name: item.name,
        description: item.description || "Freshly prepared at Diamond Kitchen.",
        category: item.menu_categories?.slug || "",
        categoryName: item.menu_categories?.name || "",
        type: item.food_type === "non_veg" ? "nonveg" : "veg",
        price: item.price,
        image: item.image_url
    }));

    renderMenu();
}

// RENDER FILTERED MENU
function renderMenu() {
    if (!menuGrid) return;

    const filteredItems = menuItems.filter(item => {

        const categoryMatch =
            selectedCategory === "all" ||
            (
                selectedCategory === "thalis"
                    ? item.name.toLowerCase().includes("thali")
                    : item.category === selectedCategory
            );

        const typeMatch =
            selectedType === "all" ||
            item.type === selectedType;

        return categoryMatch && typeMatch;
    });

    menuGrid.innerHTML = filteredItems.map(item => `
        <article class="food-card">

            <div class="food-image">
                ${
                    item.image
                        ? `<img
                            src="${escapeMenuText(item.image)}"
                            alt="${escapeMenuText(item.name)}"
                            loading="lazy"
                            onerror="this.style.display='none';"
                          >`
                        : `<div>
                            <span>✦</span>
                            <p>Food photo coming soon</p>
                          </div>`
                }
            </div>

            <div class="food-info">

                <div class="food-tags">
                    <span class="food-tag ${item.type === "nonveg" ? "nonveg" : ""}">
                        ${item.type === "veg" ? "VEG" : "NON-VEG"}
                    </span>

                    <span class="food-tag">
                        ${escapeMenuText(item.categoryName)}
                    </span>
                </div>

                <h3>${escapeMenuText(item.name)}</h3>

                <p>${escapeMenuText(item.description)}</p>

                <div class="food-bottom">

                    <span class="food-price">
                        ${item.price == null ? "Price unavailable" : "₹" + item.price}
                    </span>

                    <button
                        class="add-cart-btn"
                        data-add-id="${escapeMenuText(item.id)}"
                        ${item.price == null ? "disabled" : ""}
                    >
                        Add to Cart
                    </button>

                </div>
            </div>
        </article>
    `).join("");

    if (emptyMessage) {
        emptyMessage.hidden = filteredItems.length !== 0;
    }
}

// CATEGORY FILTERS
document.querySelectorAll(".filter-btn").forEach(button => {
    button.addEventListener("click", () => {

        document.querySelectorAll(".filter-btn")
            .forEach(btn => btn.classList.remove("active"));

        button.classList.add("active");

        const category = button.dataset.category;

        selectedCategory =
            category === "all" ? "all" :
            category === "thali" ? "thalis" :
            category === "special" ? "snacks" :
            category;

        renderMenu();
    });
});

// VEG / NON-VEG FILTERS
document.querySelectorAll(".type-btn").forEach(button => {
    button.addEventListener("click", () => {

        document.querySelectorAll(".type-btn")
            .forEach(btn => btn.classList.remove("active"));

        button.classList.add("active");

        selectedType = button.dataset.type;

        renderMenu();
    });
});

// ADD TO CART
if (menuGrid) {
    menuGrid.addEventListener("click", event => {

        const button = event.target.closest("[data-add-id]");

        if (!button) return;

        const item = menuItems.find(
            product => product.id === button.dataset.addId
        );

        if (!item || item.price == null) return;

        if (typeof window.addToCart !== "function") {
            console.error("Add to Cart function is unavailable.");
            return;
        }

        window.addToCart({
            id: item.id,
            menu_item_id: item.id,
            name: item.name,
            type: "food",
            category: item.categoryName,
            description: item.description,
            price: Number(item.price)
        });

        button.textContent = "Added ✓";

        setTimeout(() => {
            button.textContent = "Add to Cart";
        }, 1000);
    });
}

// INITIALIZE MENU
loadMenu();
