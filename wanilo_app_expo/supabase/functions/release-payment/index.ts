// ============================================================
// WANILO — Edge Function: release-payment
// Libère le paiement au conducteur après confirmation du trajet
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

    const { trip_id } = await req.json();
    if (!trip_id) return new Response(JSON.stringify({ error: 'trip_id required' }), { status: 400 });

    // Get all completed bookings for this trip
    const { data: bookings } = await supabaseAdmin
      .from('bookings')
      .select('id, payment_id, passenger_id, trip:trips(driver_id)')
      .eq('trip_id', trip_id)
      .eq('status', 'completed');

    if (!bookings || bookings.length === 0) {
      return new Response(JSON.stringify({ message: 'No completed bookings' }), { status: 200 });
    }

    for (const booking of bookings) {
      if (!booking.payment_id) continue;

      // Check payment is held
      const { data: payment } = await supabaseAdmin
        .from('payments')
        .select('*')
        .eq('id', booking.payment_id)
        .eq('status', 'held')
        .single();

      if (!payment) continue;

      // TODO: Call provider API to initiate payout to driver's phone
      // await callProviderPayout({
      //   provider: payment.provider,
      //   phone_number: driver_phone,
      //   amount: payment.driver_payout,
      //   reference: payment.id,
      // });

      // Mark as released
      await supabaseAdmin
        .from('payments')
        .update({
          status: 'released',
          released_at: new Date().toISOString(),
        })
        .eq('id', payment.id);

      // Notify driver
      const trip = booking.trip as { driver_id: string } | null;
      if (trip?.driver_id) {
        await supabaseAdmin.from('notifications').insert({
          user_id: trip.driver_id,
          type: 'payment_received',
          title: 'Paiement reçu 💰',
          body: `${payment.driver_payout.toLocaleString()} FCFA ont été envoyés sur votre compte.`,
          data: { payment_id: payment.id },
        });
      }

      // Update driver total_trips
      if (trip?.driver_id) {
        await supabaseAdmin.rpc('increment_driver_trips', { driver_id: trip.driver_id });
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Release failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
