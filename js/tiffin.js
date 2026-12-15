
/* ================================
   TIFFIN SUBSCRIPTION SYSTEM
================================ */


/* PRICING */

const TIFFIN_RATES = {
    daily: 150,
    weekly: 130,
    monthly: 110
};

const PLAN_DAYS = {
    daily: 1,
    weekly: 7,
    monthly: 30
};

const PLAN_NAMES = {
    daily: "Daily Tiffin",
    weekly: "Weekly Tiffin",
    monthly: "Monthly Tiffin"
};


/* SELECTED CUSTOMER OPTIONS */

let selectedDuration = null;


/* HTML ELEMENTS */

const planButtons = document.querySelectorAll(".plan-button");

const mealCheckboxes = document.querySelectorAll(
    'input[name="meal"]'
);

const foodType = document.getElementById("food-type");

const addCartButton = document.getElementById("add-tiffin-cart");

const enquiryButton = document.getElementById("custom-enquiry");

const builderMessage = document.getElementById("builder-message");


/* SUMMARY ELEMENTS */

const summaryPlan = document.getElementById("summary-plan");
const summaryMeals = document.getElementById("summary-meals");
const summaryFood = document.getElementById("summary-food");
const summaryRate = document.getElementById("summary-rate");
const summaryDays = document.getElementById("summary-days");
const summaryTotal = document.getElementById("summary-total");
const priceNote = document.getElementById("price-note");


/* ================================
   GET SELECTED MEALS
================================ */

function getSelectedMeals() {

    return Array.from(mealCheckboxes)
        .filter(checkbox => checkbox.checked)
        .map(checkbox => checkbox.value);

}


/* ================================
   CALCULATE PRICE
================================ */

function calculateTiffinPrice(duration, meals) {

    if (!duration || !meals.length) {
        return 0;
    }

    const rate = TIFFIN_RATES[duration];
    const days = PLAN_DAYS[duration];

    return rate * days * meals.length;

}


/* ================================
   UPDATE PRICE SUMMARY
================================ */

function updateTiffinSummary() {

    const meals = getSelectedMeals();
    const preference = foodType.value;

    summaryFood.textContent = preference;

    if (selectedDuration) {

        const rate = TIFFIN_RATES[selectedDuration];
        const days = PLAN_DAYS[selectedDuration];

        summaryPlan.textContent = PLAN_NAMES[selectedDuration];

        summaryRate.textContent = `₹${rate}`;

        summaryDays.textContent = `${days} day${days > 1 ? "s" : ""}`;

    } else {

        summaryPlan.textContent = "Not selected";
        summaryRate.textContent = "—";
        summaryDays.textContent = "—";

    }


    summaryMeals.textContent = meals.length
        ? meals.join(", ")
        : "None";


    const total = calculateTiffinPrice(
        selectedDuration,
        meals
    );

    summaryTotal.textContent = `₹${total.toLocaleString("en-IN")}`;


    if (!selectedDuration) {

        priceNote.textContent =
            "Please select a subscription duration.";

    } else if (!meals.length) {

        priceNote.textContent =
            "Select at least one meal to calculate your subscription price.";

    } else {

        const rate = TIFFIN_RATES[selectedDuration];
        const days = PLAN_DAYS[selectedDuration];

        priceNote.textContent =
            `₹${rate} × ${meals.length} selected meal(s) × ${days} day(s).`;

    }

}


/* ================================
   SELECT SUBSCRIPTION DURATION
================================ */

planButtons.forEach(button => {

    button.addEventListener("click", () => {

        selectedDuration = button.dataset.duration;

        planButtons.forEach(planButton => {

            const isSelected =
                planButton.dataset.duration === selectedDuration;

            planButton.classList.toggle("selected", isSelected);

            planButton.setAttribute(
                "aria-pressed",
                String(isSelected)
            );

            planButton.textContent = isSelected
                ? "Selected ✓"
                : `Select ${PLAN_NAMES[planButton.dataset.duration].replace(" Tiffin", "")}`;

        });

        builderMessage.textContent = "";

        updateTiffinSummary();

        document.getElementById("subscription-builder")
            .scrollIntoView({
                behavior: "smooth",
                block: "start"
            });

    });

});


/* ================================
   MEAL AND FOOD CHANGE EVENTS
================================ */

mealCheckboxes.forEach(checkbox => {

    checkbox.addEventListener("change", () => {

        builderMessage.textContent = "";

        updateTiffinSummary();

    });

});


foodType.addEventListener("change", () => {

    builderMessage.textContent = "";

    updateTiffinSummary();

});


/* ================================
   VALIDATE SUBSCRIPTION
================================ */

function validateTiffinSelection() {

    const meals = getSelectedMeals();

    if (!selectedDuration) {

        builderMessage.textContent =
            "Please select Daily, Weekly or Monthly first.";

        return false;

    }

    if (!meals.length) {

        builderMessage.textContent =
            "Please select at least one meal.";

        return false;

    }

    return true;

}


/* ================================
   ADD SUBSCRIPTION TO CART
================================ */

addCartButton.addEventListener("click", () => {

    builderMessage.textContent = "";

    if (!validateTiffinSelection()) {
        return;
    }

    if (typeof window.addToCart !== "function") {

        builderMessage.textContent =
            "Cart is not available. Please refresh the page.";

        return;

    }


    const meals = getSelectedMeals();

    const duration = selectedDuration;

    const preference = foodType.value;

    const price = calculateTiffinPrice(
        duration,
        meals
    );

    const mealLabel = meals.join(" + ");

    const itemId = `tiffin-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}`;


    const cartItem = {

        id: itemId,

        name: `${PLAN_NAMES[duration]} (${mealLabel})`,

        type: "tiffin",

        duration: duration,

        meals: meals,

        foodPreference: preference,

        price: price,

        quantity: 1

    };


    window.addToCart(cartItem);


    builderMessage.textContent =
        "Your tiffin subscription has been added to the cart!";


    addCartButton.textContent = "Added to Cart ✓";


    setTimeout(() => {

        addCartButton.textContent =
            "Add Subscription to Cart";

    }, 2000);

});


/* ================================
   WHATSAPP ENQUIRY
================================ */

enquiryButton.addEventListener("click", () => {

    builderMessage.textContent = "";

    if (!validateTiffinSelection()) {
        return;
    }


    const meals = getSelectedMeals();

    const duration = selectedDuration;

    const preference = foodType.value;

    const price = calculateTiffinPrice(
        duration,
        meals
    );


    const message = `
Hello Diamond Kitchen!

I am interested in a tiffin subscription.

Plan: ${PLAN_NAMES[duration]}

Selected Meals: ${meals.join(", ")}

Food Preference: ${preference}

Duration: ${PLAN_DAYS[duration]} days

Estimated Subscription Price: ₹${price}

Please share more details about availability and delivery.
    `.trim();


    const whatsappURL =
        `https://wa.me/916239880736?text=${encodeURIComponent(message)}`;


    window.open(
        whatsappURL,
        "_blank",
        "noopener,noreferrer"
    );

});


/* ================================
   INITIAL SUMMARY
================================ */

updateTiffinSummary();
