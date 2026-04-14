import { format, formatDistanceToNow, parseISO } from 'date-fns';
import { fr } from 'date-fns/locale';

export const formatDate = (iso: string): string =>
  format(parseISO(iso), 'dd MMM yyyy', { locale: fr });

export const formatDateTime = (iso: string): string =>
  format(parseISO(iso), 'dd MMM yyyy • HH:mm', { locale: fr });

export const formatTime = (iso: string): string =>
  format(parseISO(iso), 'HH:mm', { locale: fr });

export const formatRelative = (iso: string): string =>
  formatDistanceToNow(parseISO(iso), { addSuffix: true, locale: fr });

export const formatPrice = (amount: number, currency = 'XOF'): string => {
  if (currency === 'XOF') return `${amount.toLocaleString('fr-FR')} FCFA`;
  return `${amount.toLocaleString()} ${currency}`;
};

export const formatRating = (rating: number): string => rating.toFixed(1);

export const getInitials = (firstName: string, lastName: string): string =>
  `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();

export const truncate = (text: string, maxLength: number): string =>
  text.length > maxLength ? `${text.substring(0, maxLength)}...` : text;

export const validatePhone = (phone: string): boolean =>
  /^(\+?229)?[0-9]{8,10}$/.test(phone.replace(/\s/g, ''));

export const validateEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const formatSeats = (seats: number): string =>
  seats === 1 ? '1 place' : `${seats} places`;

export const getRatingColor = (rating: number): string => {
  if (rating >= 4.5) return '#00C896';
  if (rating >= 3.5) return '#F59E0B';
  return '#EF4444';
};
