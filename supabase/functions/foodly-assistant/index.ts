// Supabase Edge Function: foodly-assistant
// Deploy with: supabase functions deploy foodly-assistant
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), { status: 401, headers: corsHeaders });
    }

    const { message, language = 'fr' } = await req.json();

    // Fetch authorized user context (RLS enforces user_id = auth.uid())
    const [prefsRes, invRes, expRes] = await Promise.all([
      supabase.from('user_preferences').select('*').eq('user_id', user.id).single(),
      supabase.from('inventory_items').select('name, quantity, unit, expiration_date').eq('user_id', user.id),
      supabase.from('expenses').select('amount_mad, expense_date').eq('user_id', user.id),
    ]);

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiKey) {
      return new Response(
        JSON.stringify({
          mode: 'demo',
          reply: `[Demo Mode] Context loaded (${invRes.data?.length ?? 0} inventory items, monthly budget ${prefsRes.data?.monthly_budget_mad ?? 1200} DH). Configure GEMINI_API_KEY in Supabase Secrets for live LLM responses.`,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const systemPrompt = `You are Foodly Assistant by NovaLife. Respond in ${language}. User context: ${JSON.stringify({
      preferences: prefsRes.data,
      inventory: invRes.data,
      expensesCount: expRes.data?.length ?? 0,
    })}`;

    const llmRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `${systemPrompt}\n\nUser: ${message}` }] }],
        }),
      }
    );

    const llmJson = await llmRes.json();
    const reply = llmJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? 'Unable to generate response.';

    return new Response(JSON.stringify({ mode: 'live_llm', reply }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders });
  }
});
