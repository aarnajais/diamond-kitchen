
const resetSupabase = window.supabaseClient;

const resetForm = document.getElementById("reset-password-form");
const resetMessage = document.getElementById("reset-message");

let recoverySessionAvailable = false;

function showResetMessage(message, type = "success") {
    resetMessage.textContent = message;
    resetMessage.className = "auth-message " + type;
}

function enableResetForm() {
    recoverySessionAvailable = true;
    resetForm.hidden = false;
    resetMessage.textContent = "";
    resetMessage.className = "auth-message";
}

// Password visibility
document.querySelectorAll(".toggle-password").forEach(button => {
    button.addEventListener("click", () => {
        const input = document.getElementById(button.dataset.target);

        if (!input) return;

        const visible = input.type === "password";
        input.type = visible ? "text" : "password";
        button.textContent = visible ? "Hide" : "Show";
    });
});

// Detect password recovery session
async function initializePasswordReset() {

    if (!resetSupabase) {
        showResetMessage(
            "Connection unavailable. Please refresh the page.",
            "error"
        );
        return;
    }

    resetSupabase.auth.onAuthStateChange((event, session) => {

        if (event === "PASSWORD_RECOVERY" && session) {
            enableResetForm();
        }

    });

    const { data, error } = await resetSupabase.auth.getSession();

    if (error) {
        console.error("Recovery session error:", error);
    }

    const recoveryLink = new URLSearchParams(
        window.location.hash.substring(1)
    ).get("type") === "recovery";

    if (data.session && recoveryLink) {
        enableResetForm();
        return;
    }

    if (!recoverySessionAvailable) {
        showResetMessage(
            "Please open the password reset link sent to your email.",
            "error"
        );
    }
}

// Update password
resetForm.addEventListener("submit", async event => {

    event.preventDefault();

    if (!recoverySessionAvailable) {
        showResetMessage(
            "Your password reset session is unavailable. Request a new link.",
            "error"
        );
        return;
    }

    const password = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;

    if (password.length < 8) {
        showResetMessage(
            "Password must contain at least 8 characters.",
            "error"
        );
        return;
    }

    if (password !== confirmPassword) {
        showResetMessage(
            "Passwords do not match.",
            "error"
        );
        return;
    }

    const submitButton = resetForm.querySelector(".auth-submit");

    submitButton.disabled = true;
    submitButton.textContent = "Updating...";

    try {

        const { error } = await resetSupabase.auth.updateUser({
            password
        });

        if (error) throw error;

        showResetMessage(
            "Password updated successfully! Please sign in with your new password."
        );

        resetForm.reset();
        resetForm.hidden = true;
        recoverySessionAvailable = false;

        await resetSupabase.auth.signOut();

    } catch (error) {

        console.error("Password update failed:", error);

        showResetMessage(
            error.message || "Unable to update password. Please try again.",
            "error"
        );

    } finally {

        submitButton.disabled = false;
        submitButton.textContent = "Update Password";

    }

});

initializePasswordReset();

console.log("Diamond Kitchen password reset initialized.");
