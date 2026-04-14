// ============================================================
// WANILO — Service Paiement
// Flux : Passager paie sur numéro Wanilo → Wanilo libère au conducteur
// Numéro Wanilo : 2290150082388
// ============================================================
import { Linking } from 'react-native';
import { supabase } from './supabase';
import { Payment, PaymentCreate, PaymentStatus } from '@/types';
import { WANILO_PAYMENT } from '@/constants';

// Numéro officiel Wanilo qui reçoit tous les paiements
const WANILO_NUMBER = WANILO_PAYMENT.MTN_MOMO;

export const paymentService = {

  /**
   * Initie le paiement.
   * Le passager doit envoyer sur le numéro Wanilo.
   * On génère les instructions et on enregistre en DB.
   */
  async initiatePayment(
    passengerId: string,
    driverId: string,
    paymentData: PaymentCreate,
    amount: number,
    currency: string = 'XOF'
  ): Promise<Payment> {
    const { data: settings } = await supabase
      .from('app_settings')
      .select('platform_commission_percent')
      .single();

    const commissionPercent = settings?.platform_commission_percent ?? 10;
    const platformFee = Math.round((amount * commissionPercent) / 100);
    const driverPayout = amount - platformFee;

    // Créer le paiement en statut "processing"
    const { data, error } = await supabase
      .from('payments')
      .insert({
        booking_id: paymentData.booking_id,
        passenger_id: passengerId,
        driver_id: driverId,
        amount,
        platform_fee: platformFee,
        driver_payout: driverPayout,
        currency,
        provider: paymentData.provider,
        phone_number: paymentData.phone_number,
        status: 'held',
      })
      .select()
      .single();

    if (error) throw error;
    const payment = data as Payment;

    // Mettre à jour la réservation
    await supabase
      .from('bookings')
      .update({
        status: 'confirmed',
        payment_id: payment.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', paymentData.booking_id);

    // Notifier le conducteur
    const { data: passenger } = await supabase
      .from('profiles').select('first_name, last_name').eq('id', passengerId).single();
    const name = passenger ? `${passenger.first_name} ${passenger.last_name}` : 'Un passager';

    await supabase.from('notifications').insert({
      user_id: driverId,
      type: 'payment_received',
      title: 'Paiement reçu',
      body: `${name} a effectué le paiement de ${amount.toLocaleString()} FCFA. Les fonds sont sécurisés.`,
      data: { booking_id: paymentData.booking_id, payment_id: payment.id },
      is_read: false,
    });

    return payment;
  },

  /**
   * Ouvre l'app de paiement directement avec les infos pré-remplies.
   * Utilise les deep links USSD/apps mobiles money.
   */
  openPaymentApp(provider: string, amount: number) {
    const num = WANILO_NUMBER;
    const encodedMsg = encodeURIComponent(`Wanilo ${amount}FCFA`);

    const deepLinks: Record<string, string> = {
      mtn_momo:    `mtn-momo://transfer?amount=${amount}&recipient=${num}`,
      moov_money:  `*155*1*${num}*${amount}#`,
      celtis_cash: `*125*1*${num}*${amount}#`,
    };

    const ussdLinks: Record<string, string> = {
      mtn_momo:    `tel:*880%23`,
      moov_money:  `tel:*155%23`,
      celtis_cash: `tel:*125%23`,
    };

    const link = deepLinks[provider];
    if (link?.startsWith('mtn-momo://')) {
      Linking.openURL(link).catch(() => Linking.openURL(ussdLinks[provider]));
    } else {
      Linking.openURL(ussdLinks[provider] ?? `tel:${num}`);
    }
  },

  /**
   * Libère le paiement au conducteur après fin du trajet.
   * Dans la vraie vie : Wanilo envoie manuellement ou via API.
   */
  async releasePayment(paymentId: string, bookingId: string): Promise<void> {
    await supabase
      .from('payments')
      .update({ status: 'released' as PaymentStatus, released_at: new Date().toISOString() })
      .eq('id', paymentId)
      .eq('status', 'held');

    const { data: payment } = await supabase
      .from('payments').select('driver_id, driver_payout, currency').eq('id', paymentId).single();

    if (payment) {
      await supabase.from('notifications').insert({
        user_id: payment.driver_id,
        type: 'payment_received',
        title: 'Virement reçu !',
        body: `${payment.driver_payout.toLocaleString()} ${payment.currency} ont été virés sur votre mobile money.`,
        data: { payment_id: paymentId },
        is_read: false,
      });
    }
  },

  /**
   * Pourboire : envoyé directement à Wanilo (notre numéro)
   */
  async sendTip(
    passengerId: string,
    driverId: string,
    bookingId: string,
    amount: number,
    provider: string,
    comment?: string
  ): Promise<void> {
    // Enregistrer le pourboire
    await supabase.from('payments').insert({
      booking_id: bookingId,
      passenger_id: passengerId,
      driver_id: driverId,
      amount,
      platform_fee: amount, // 100% va à Wanilo puis redistribué
      driver_payout: 0,
      currency: 'XOF',
      provider,
      phone_number: WANILO_NUMBER,
      status: 'held',
    });

    // Ouvrir l'app pour envoyer le pourboire
    paymentService.openPaymentApp(provider, amount);
  },

  async refundPayment(paymentId: string, bookingId: string): Promise<void> {
    const { data: payment } = await supabase
      .from('payments').select('*').eq('id', paymentId).single();
    if (!payment || payment.status !== 'held') throw new Error('Aucun paiement à rembourser');

    await supabase.from('payments').update({ status: 'refunded' as PaymentStatus }).eq('id', paymentId);
    await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', bookingId);

    await supabase.from('notifications').insert({
      user_id: payment.passenger_id,
      type: 'payment_received',
      title: 'Remboursement effectué',
      body: `${payment.amount.toLocaleString()} ${payment.currency} ont été remboursés sur votre compte.`,
      data: { payment_id: paymentId },
      is_read: false,
    });
  },

  async getPaymentForBooking(bookingId: string): Promise<Payment | null> {
    const { data } = await supabase.from('payments').select('*').eq('booking_id', bookingId).maybeSingle();
    return data as Payment | null;
  },

  async getPassengerTransactions(passengerId: string): Promise<Payment[]> {
    const { data, error } = await supabase
      .from('payments')
      .select('*, booking:bookings(*, trip:trips(origin_address, destination_address))')
      .eq('passenger_id', passengerId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as Payment[];
  },

  async getDriverPayouts(driverId: string): Promise<Payment[]> {
    const { data, error } = await supabase
      .from('payments')
      .select('*, booking:bookings(*, trip:trips(origin_address, destination_address))')
      .eq('driver_id', driverId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as Payment[];
  },
};
