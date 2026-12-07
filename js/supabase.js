
const SUPABASE_URL = "https://qxbbttinlixqdzdlbocf.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_HuoKXwUYZXDAVmcZP7oMUg_9b-U64F3";

const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

window.supabaseClient = supabaseClient;

console.log("Supabase connected successfully!");


// Temporary database connection test
async function testDatabaseConnection() {
    const { data, error } = await supabaseClient
        .from("profiles")
        .select("id")
        .limit(1);

    if (error) {
        console.error("Database connection failed:", error.message);
    } else {
        console.log("Database connection successful!", data);
    }
}

testDatabaseConnection();
