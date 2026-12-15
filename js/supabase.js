// ======================================
// DIAMOND KITCHEN - SUPABASE CONNECTION
// ======================================

const SUPABASE_URL = "https://ocsxzkkrenmgkvlcmvqh.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_oHoiZhnuo0tuxB5GABACYg_aLa4b-jz";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            storage: window.localStorage
        }
    }
);

window.supabaseClient = supabaseClient;

console.log("Diamond Kitchen Supabase connected.");