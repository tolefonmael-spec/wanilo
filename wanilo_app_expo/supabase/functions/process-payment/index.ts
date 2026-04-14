// ============================================================
// WANILO — Edge Function: process-payment
// Supabase Edge Functions (Deno)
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

    const { payment_id, provider, phone_number, amount, currency } = await req.json();

    if (!payment_id || !provider || !phone_number || !amount) {
      return new Response(JSON.stringify({ error: 'Missing required fields' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Mark payment as processing
    await supabaseAdmin
      .from('payments')
      .update({ status: 'processing' })
      .eq('id', payment_id);

    // --------------------------------------------------------
    // TODO: Call actual payment provider API here
    // For Flooz / MTN MoMo / Celtis Money
    // Each provider has its own API integration
    // Example structure:
    //
    // const providerResponse = await callProviderAPI({
    //   provider,
    //   phone_number,
    //   amount,
    //   currency,
    //   reference: payment_id,
    //   secret: Deno.env.get(`PAYMENT_${provider.toUpperCase()}_SECRET`),
    // });
    //
    // if (!providerResponse.success) throw new Error(providerResponse.message);
    // --------------------------------------------------------

    // Simulate successful payment for development
    const mockTransactionId = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // Mark as held (funds secured, waiting for trip completion)
    await supabaseAdmin
      .from('payments')
      .update({
        status: 'held',
        provider_transaction_id: mockTransactionId,
        held_at: new Date().toISOString(),
      })
      .eq('id', payment_id);

    // Update booking to confirmed
    const { data: payment } = await supabaseAdmin
      .from('payments')
      .select('booking_id')
      .eq('id', payment_id)
      .single();

    if (payment) {
      await supabaseAdmin
        .from('bookings')
        .update({ status: 'confirmed', payment_id })
        .eq('id', payment.booking_id);

      // Get booking details for notification
      const { data: booking } = await supabaseAdmin
        .from('bookings')
        .select('passenger_id, trip:trips(driver_id, origin_address, destination_address)')
        .eq('id', payment.booking_id)
        .single();

      if (booking) {
        // Notify passenger
        await supabaseAdmin.from('notifications').insert({
          user_id: booking.passenger_id,
          type: 'payment_received',
          title: 'Paiement confirmé ✅',
          body: 'Votre paiement a été reçu. Votre réservation est confirmée.',
          data: { booking_id: payment.booking_id },
        });

        // Notify driver
        const trip = booking.trip as { driver_id: string } | null;
        if (trip?.driver_id) {
          await supabaseAdmin.from('notifications').insert({
            user_id: trip.driver_id,
            type: 'booking_approved',
            title: 'Nouvelle réservation confirmée 🚗',
            body: 'Un passager a payé et confirmé sa réservation pour votre trajet.',
            data: { booking_id: payment.booking_id },
          });
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, transaction_id: mockTransactionId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Payment processing error:', error);

    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Payment failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
