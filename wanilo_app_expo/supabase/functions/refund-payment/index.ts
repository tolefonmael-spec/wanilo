// ============================================================
// WANILO — Edge Function: refund-payment
// Rembourse le passager si le trajet est annulé avant départ
// ============================================================
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
      { auth: { persistSession: false } }
    );

    const { payment_id } = await req.json();
    if (!payment_id) {
      return new Response(JSON.stringify({ error: 'payment_id required' }), { status: 400 });
    }

    // Fetch payment — must be in 'held' status to be refundable
    const { data: payment, error: fetchError } = await supabaseAdmin
      .from('payments')
      .select('*, booking:bookings(passenger_id)')
      .eq('id', payment_id)
      .single();

    if (fetchError || !payment) {
      return new Response(JSON.stringify({ error: 'Payment not found' }), { status: 404 });
    }

    if (payment.status !== 'held') {
      return new Response(
        JSON.stringify({ error: `Cannot refund payment with status: ${payment.status}` }),
        { status: 400 }
      );
    }

    // TODO: Call actual provider refund API
    // await callProviderRefund({
    //   provider: payment.provider,
    //   transaction_id: payment.provider_transaction_id,
    //   amount: payment.amount,
    //   secret: Deno.env.get(`PAYMENT_${payment.provider.toUpperCase()}_SECRET`),
    // });

    // Mark as refunded
    await supabaseAdmin
      .from('payments')
      .update({
        status: 'refunded',
        refunded_at: new Date().toISOString(),
      })
      .eq('id', payment_id);

    // Notify passenger
    const passengerId = payment.booking?.passenger_id;
    if (passengerId) {
      await supabaseAdmin.from('notifications').insert({
        user_id: passengerId,
        type: 'payment_received',
        title: 'Remboursement effectué',
        body: `${payment.amount.toLocaleString()} FCFA ont été remboursés sur votre compte.`,
        data: { payment_id },
      });
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Refund failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
