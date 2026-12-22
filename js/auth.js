
// ======================================
// DIAMOND KITCHEN AUTHENTICATION
// ======================================

const dkSupabase = window.supabaseClient;

const loginForm = document.getElementById("login-form");
const signupForm = document.getElementById("signup-form");

const authTitle = document.getElementById("auth-title");
const authDescription = document.getElementById("auth-description");
const switchText = document.getElementById("switch-text");
const switchButton = document.getElementById("switch-auth");
const messageBox = document.getElementById("auth-message");

let signupMode = false;


// DISPLAY MESSAGES
function showAuthMessage(message, type = "success") {
    messageBox.textContent = message;
    messageBox.className = "auth-message " + type;
}


// SWITCH BETWEEN LOGIN AND SIGNUP
switchButton.addEventListener("click", () => {

    signupMode = !signupMode;

    loginForm.hidden = signupMode;
    signupForm.hidden = !signupMode;

    authTitle.textContent = signupMode
        ? "Create Your Account"
        : "Welcome Back!";

    authDescription.textContent = signupMode
        ? "Join Diamond Kitchen for homemade meals."
        : "Sign in to continue to your account.";

    switchText.textContent = signupMode
        ? "Already have an account?"
        : "Don't have an account?";

    switchButton.textContent = signupMode
        ? "Sign In"
        : "Create Account";

    messageBox.className = "auth-message";
    messageBox.textContent = "";
});


// PASSWORD VISIBILITY
document.querySelectorAll(".toggle-password").forEach(button => {

    button.addEventListener("click", () => {

        const input = document.getElementById(button.dataset.target);

        if (!input) return;

        const visible = input.type === "password";

        input.type = visible ? "text" : "password";
        button.textContent = visible ? "Hide" : "Show";

    });

});


// CUSTOMER LOGIN
loginForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!dkSupabase) {
        showAuthMessage(
            "Connection unavailable. Please refresh and try again.",
            "error"
        );
        return;
    }

    const email = document.getElementById("login-email")
        .value.trim().toLowerCase();

    const password = document.getElementById("login-password").value;

    const submitButton = loginForm.querySelector(".auth-submit");

    submitButton.disabled = true;
    submitButton.textContent = "Signing in...";

    try {

        const { error } = await dkSupabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) throw error;

        showAuthMessage("Login successful! Welcome back.");

        window.location.href = "index.html";

    } catch (error) {

        console.error("Login failed:", error);

        showAuthMessage(
            error.message || "Unable to sign in. Please try again.",
            "error"
        );

        submitButton.disabled = false;
        submitButton.textContent = "Sign In";

    }

});


// CUSTOMER REGISTRATION
signupForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!dkSupabase) {
        showAuthMessage(
            "Connection unavailable. Please refresh and try again.",
            "error"
        );
        return;
    }

    const fullName = document.getElementById("signup-name")
        .value.trim();

    const email = document.getElementById("signup-email")
        .value.trim().toLowerCase();

    const phone = document.getElementById("signup-phone")
        .value.trim();
    
    if (!/^[6-9]\d{9}$/.test(phone)) {
    showAuthMessage(
        "Please enter a valid 10-digit mobile number.",
        "error"
    );
    return;
    }

    const password = document.getElementById("signup-password").value;

    const submitButton = signupForm.querySelector(".auth-submit");

    submitButton.disabled = true;
    submitButton.textContent = "Creating account...";

    try {

        const { data, error } = await dkSupabase.auth.signUp({

            email,
            password,

            options: {
                data: {
                    full_name: fullName,
                    phone: phone
                },

                emailRedirectTo: new URL("./login.html", window.location.href).href
            }

        });

        if (error) throw error;

        if (data.user && data.session) {

            showAuthMessage(
                "Account created successfully! Redirecting to your account."
            );

            signupForm.reset();

            window.location.href = "account.html";

        } else if (data.user) {

            showAuthMessage(
                "Account created! Please check your email and confirm your account before signing in."
            );

            signupForm.reset();

        } else {

            throw new Error("Registration could not be completed. Please try again.");

        }

    } catch (error) {

        console.error("Registration failed:", error);

        showAuthMessage(
            error.message || "Registration failed. Please try again.",
            "error"
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Create Account";

    }

});


// CHECK EXISTING SESSION
async function checkExistingSession() {

    if (!dkSupabase) {
        console.error("Supabase client is unavailable.");
        return;
    }

    const { data, error } = await dkSupabase.auth.getSession();

    if (error) {
        console.error("Session check failed:", error.message);
        return;
    }

    if (data.session) {
        console.log("Existing customer session detected.");
        window.location.href = "account.html";
    }

}


// FORGOT PASSWORD

const forgotPasswordButton = document.getElementById("forgot-password-btn");

forgotPasswordButton.addEventListener("click", async () => {

    const email = document.getElementById("login-email")
        .value.trim().toLowerCase();

    if (!email) {
        showAuthMessage(
            "Please enter your email address first.",
            "error"
        );
        document.getElementById("login-email").focus();
        return;
    }

    if (!dkSupabase) {
        showAuthMessage(
            "Connection unavailable. Please try again.",
            "error"
        );
        return;
    }

    forgotPasswordButton.disabled = true;
    forgotPasswordButton.textContent = "Sending...";

    try {

        const redirectURL = new URL(
            "reset-password.html",
            window.location.href
        ).href;

        const { error } = await dkSupabase.auth.resetPasswordForEmail(
            email,
            {
                redirectTo: redirectURL
            }
        );

        if (error) throw error;

        showAuthMessage(
            "If an account exists for this email, a password reset link will be sent."
        );

    } catch (error) {

        console.error("Password recovery error:", error);

        showAuthMessage(
            error.message || "Unable to send reset email. Please try again.",
            "error"
        );

    } finally {

        forgotPasswordButton.disabled = false;
        forgotPasswordButton.textContent = "Forgot Password?";

    }

});

// INITIALIZE
checkExistingSession();

console.log("Diamond Kitchen authentication initialized.");
