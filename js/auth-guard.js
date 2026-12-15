
(function () {
    const supabase = window.supabaseClient;

    if (!supabase) {
        console.error("Supabase client unavailable.");
        window.location.replace("login.html");
        return;
    }

    async function protectCustomerPage() {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session) {
            window.location.replace("login.html");
            return;
        }

        document.documentElement.classList.add(
            "customer-authenticated"
        );

        console.log("Customer authentication verified.");
    }

    protectCustomerPage();

    // Recheck authentication when returning through browser history.
    window.addEventListener("pageshow", async () => {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session) {
            window.location.replace("login.html");
        }
    });
})();
