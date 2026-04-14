// ============================================================
// WANILO - Service évaluations
// ============================================================
import { supabase } from './supabase';
import { Review, ReviewCreate } from '@/types';

export const reviewService = {
  async submitReview(reviewerId: string, reviewData: ReviewCreate): Promise<Review> {
    // Guard: trip must be completed
    const { data: booking } = await supabase
      .from('bookings')
      .select('status, trip:trips(status)')
      .eq('id', reviewData.booking_id)
      .single();

    if (!booking || booking.status !== 'completed') {
      throw new Error('Vous ne pouvez noter qu\'un trajet terminé.');
    }

    // Guard: no double review
    const { data: existing } = await supabase
      .from('reviews')
      .select('id')
      .eq('booking_id', reviewData.booking_id)
      .eq('reviewer_id', reviewerId)
      .single();

    if (existing) {
      throw new Error('Vous avez déjà noté ce trajet.');
    }

    const { data, error } = await supabase
      .from('reviews')
      .insert({
        ...reviewData,
        reviewer_id: reviewerId })
      .select('*, reviewer:profiles!reviews_reviewer_id_fkey(id, first_name, last_name, avatar_url)')
      .single();

    if (error) throw error;

    // Update average rating for reviewed user
    await reviewService._updateAverageRating(reviewData.reviewed_id);

    return data as Review;
  },

  async getUserReviews(userId: string): Promise<Review[]> {
    const { data, error } = await supabase
      .from('reviews')
      .select('*, reviewer:profiles!reviews_reviewer_id_fkey(id, first_name, last_name, avatar_url)')
      .eq('reviewed_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data as Review[];
  },

  async canReview(bookingId: string, reviewerId: string): Promise<boolean> {
    const { data: existing } = await supabase
      .from('reviews')
      .select('id')
      .eq('booking_id', bookingId)
      .eq('reviewer_id', reviewerId)
      .single();
    return !existing;
  },

  async _updateAverageRating(userId: string): Promise<void> {
    const { data } = await supabase
      .from('reviews')
      .select('rating')
      .eq('reviewed_id', userId);

    if (!data || data.length === 0) return;

    const avg = data.reduce((sum, r) => sum + r.rating, 0) / data.length;

    await supabase
      .from('profiles')
      .update({ average_rating: Math.round(avg * 10) / 10 })
      .eq('id', userId);
  } };
