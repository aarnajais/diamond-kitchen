
// ======================================
// DIAMOND KITCHEN - NAVIGATION AUTH
// ======================================

document.addEventListener("DOMContentLoaded", () => {

    const supabase = window.supabaseClient;
    const navAuth = document.getElementById("nav-auth");

    if (!supabase || !navAuth) {
        console.error("Navigation authentication unavailable.");
        return;
    }

    const isAccountPage =
        window.location.pathname.endsWith("/account.html") ||
        window.location.pathname.endsWith("account.html");

    function renderLoggedOut() {

        navAuth.innerHTML = `
            <a href="login.html" class="account-link">
                Login / Sign Up
            </a>
        `;

    }

    function renderLoggedIn() {

        if (isAccountPage) {
            // Account page already has its own dropdown.
            // Keep its custom navigation.
            return;
        }

        navAuth.innerHTML = `
            <details class="account-dropdown">

                <summary class="account-link">
                    My Account ▾
                </summary>

                <div class="account-dropdown-menu">

                    <a href="account.html">
                        Account Dashboard
                    </a>

                    <a href="account.html#orders">
                        My Orders
                    </a>

                    <a href="account.html#addresses">
                        My Addresses
                    </a>

                    <button type="button" id="nav-logout">
                        Logout
                    </button>

                </div>

            </details>
        `;

    }

    async function handleLogout(button) {

        button.disabled = true;
        button.textContent = "Logging out...";

        const { error } = await supabase.auth.signOut();

        if (error) {
            console.error("Logout failed:", error);
            alert("Unable to log out. Please try again.");

            button.disabled = false;
            button.textContent = "Logout";
            return;
        }

        window.location.href = "login.html";

    }

    // Event delegation: works for both existing and dynamically
    // generated logout buttons without duplicate listeners.
    navAuth.addEventListener("click", (event) => {

        const logoutButton = event.target.closest("#nav-logout");

        if (logoutButton) {
            handleLogout(logoutButton);
        }

    });

    // Account page has its own existing logout button.
    const accountLogoutButton =
        document.getElementById("logout-btn");

    if (accountLogoutButton) {

        accountLogoutButton.addEventListener("click", () => {
            handleLogout(accountLogoutButton);
        });

    }

    async function updateNavigation() {

        const { data, error } = await supabase.auth.getSession();

        if (error) {
            console.error("Session loading error:", error);
            renderLoggedOut();
            return;
        }

        if (data.session) {
            renderLoggedIn();
        } else {
            renderLoggedOut();
        }

    }

    updateNavigation();

    supabase.auth.onAuthStateChange((event, session) => {

        if (session) {
            renderLoggedIn();
        } else {
            renderLoggedOut();
        }

    });

});
