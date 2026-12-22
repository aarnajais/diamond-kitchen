
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

// =====================================
// CORS
// =====================================

const allowedOrigins = [
  "http://127.0.0.1:5500",
  "http://localhost:5500",
  "https://aarnajais.github.io"
];

function getCorsHeaders(origin: string | null) {
  return {
    ...(origin && allowedOrigins.includes(origin)
      ? { "Access-Control-Allow-Origin": origin }
      : {}),
    "Access-Control-Allow-Headers":
      "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

// =====================================
// RESPONSE HELPER
// =====================================

function response(
  data: unknown,
  status: number,
  corsHeaders: Record<string, string>
) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json"
    }
  });
}

// =====================================
// VALIDATION HELPERS
// =====================================

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

// =====================================
// EDGE FUNCTION
// =====================================

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  const corsHeaders = getCorsHeaders(origin);

  // Reject unapproved browser origins.
  if (origin && !allowedOrigins.includes(origin)) {
    return response(
      { error: "Origin not allowed" },
      403,
      corsHeaders
    );
  }

  // Handle browser preflight.
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders
    });
  }

  if (req.method !== "POST") {
    return response(
      { error: "Method not allowed" },
      405,
      corsHeaders
    );
  }

  try {
    // =====================================
    // AUTHENTICATION
    // =====================================

    const authHeader = req.headers.get("Authorization");

    if (!authHeader) {
      return response(
        { error: "Authentication required" },
        401,
        corsHeaders
      );
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");

    if (!supabaseUrl || !supabaseAnonKey) {
      console.error("Supabase environment variables are missing.");

      return response(
        { error: "Server configuration error." },
        500,
        corsHeaders
      );
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseAnonKey,
      {
        global: {
          headers: {
            Authorization: authHeader
          }
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      }
    );

    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return response(
        { error: "Invalid session" },
        401,
        corsHeaders
      );
    }

    // =====================================
    // REQUEST BODY
    // =====================================

    let body;

    try {
      body = await req.json();
    } catch {
      return response(
        { error: "Invalid JSON request." },
        400,
        corsHeaders
      );
    }

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      return response(
        { error: "Invalid order details" },
        400,
        corsHeaders
      );
    }

    const {
      items,
      address_id,
      payment_method,
      notes,
      delivery_name,
      delivery_phone
    } = body;

    // =====================================
    // GENERAL VALIDATION
    // =====================================

    if (
      !Array.isArray(items) ||
      items.length < 1 ||
      items.length > 30 ||
      typeof address_id !== "string" ||
      !uuidPattern.test(address_id) ||
      !["upi", "qr", "cod"].includes(payment_method) ||
      typeof delivery_name !== "string" ||
      delivery_name.trim().length < 2 ||
      delivery_name.trim().length > 100 ||
      typeof delivery_phone !== "string" ||
      !/^[6-9][0-9]{9}$/.test(delivery_phone) ||
      (
        notes != null &&
        (
          typeof notes !== "string" ||
          notes.trim().length > 500
        )
      )
    ) {
      return response(
        { error: "Invalid order details" },
        400,
        corsHeaders
      );
    }

    // =====================================
    // NORMALIZE AND VALIDATE ORDER ITEMS
    // =====================================

    const normalizedItems = [];

    for (const item of items) {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item)
      ) {
        return response(
          { error: "Invalid order item" },
          400,
          corsHeaders
        );
      }

      // MENU ITEMS
      if (["menu", "food"].includes(item.type)) {
        const menuItemId = item.menu_item_id || item.id;

        if (
          typeof menuItemId !== "string" ||
          !uuidPattern.test(menuItemId) ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > 20
        ) {
          return response(
            { error: "Invalid menu item" },
            400,
            corsHeaders
          );
        }

        normalizedItems.push({
          type: item.type,
          menu_item_id: menuItemId,
          quantity: item.quantity
        });

      // TIFFIN SUBSCRIPTIONS
      } else if (item.type === "tiffin") {
        if (
          !["daily", "weekly", "monthly"].includes(item.duration) ||
          !Array.isArray(item.meals) ||
          item.meals.length < 1 ||
          item.meals.length > 3 ||
          !["Vegetarian", "Non-vegetarian", "Both"].includes(
            item.foodPreference
          ) ||
          typeof item.startDate !== "string" ||
          !isValidDateOnly(item.startDate)
        ) {
          return response(
            { error: "Invalid tiffin subscription" },
            400,
            corsHeaders
          );
        }

        const validMeals = ["Breakfast", "Lunch", "Dinner"];

        if (
          !item.meals.every((meal: unknown) =>
            validMeals.includes(meal as string)
          ) ||
          new Set(item.meals).size !== item.meals.length
        ) {
          return response(
            { error: "Invalid tiffin meals" },
            400,
            corsHeaders
          );
        }

        normalizedItems.push({
          type: "tiffin",
          duration: item.duration,
          meals: item.meals,
          foodPreference: item.foodPreference,
          startDate: item.startDate
        });

      } else {
        return response(
          { error: "Unknown order item type" },
          400,
          corsHeaders
        );
      }
    }

    // =====================================
    // CREATE ORDER THROUGH SECURE SQL RPC
    // =====================================

    const { data: orderId, error: orderError } =
      await supabase.rpc("create_customer_order", {
        p_address_id: address_id,
        p_delivery_slot: null,
        p_payment_method: payment_method,
        p_notes: notes?.trim() || null,
        p_items: normalizedItems,
        p_delivery_name: delivery_name.trim(),
        p_delivery_phone: delivery_phone
      });

    if (orderError) {
      console.error("Order creation failed:", orderError);

      return response(
        {
          error: "Unable to create order. Please check your details."
        },
        400,
        corsHeaders
      );
    }

    // =====================================
    // SUCCESS
    // =====================================

    return response(
      {
        success: true,
        message: "Order submitted successfully.",
        order_id: orderId,
        payment_status: "pending"
      },
      200,
      corsHeaders
    );

  } catch (error) {
    console.error("Unexpected order error:", error);

    return response(
      { error: "Something went wrong." },
      500,
      corsHeaders
    );
  }
});