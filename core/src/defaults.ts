import type { Automation, MessageTemplate, Settings } from './types';

type T = Omit<MessageTemplate, 'id' | 'createdAt'>;
export const DEFAULT_TEMPLATES: T[] = [
  { key: 'appointment_booked', name: 'Booking confirmation', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'appointment_booked_v1',
    body: 'Hi {{client}}, {{pet}}\'s {{type}} appointment at {{clinic}} is booked for {{date}} at {{time}} with {{doctor}}. Reply 2 if you need to change it.' },
  { key: 'appointment_reminder', name: 'Appointment reminder', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'appointment_reminder_v1',
    body: 'Reminder: {{pet}} has an appointment at {{clinic}} on {{date}} at {{time}} with {{doctor}}. Reply 1 to confirm or 2 to reschedule.' },
  { key: 'vaccine_due', name: 'Vaccine due', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'vaccine_due_v1',
    body: 'Hi {{client}}, {{pet}}\'s {{vaccine}} vaccination is due on {{date}}. Reply 1 and we will book a slot for you. – {{clinic}}' },
  { key: 'vaccine_overdue', name: 'Vaccine overdue', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'vaccine_overdue_v1',
    body: 'Hi {{client}}, {{pet}}\'s {{vaccine}} vaccination was due on {{date}}. Keeping it on time protects {{pet}}. Reply 1 to book. – {{clinic}}' },
  { key: 'visit_followup', name: 'Follow-up due', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'visit_followup_v1',
    body: 'Hi {{client}}, it is time for {{pet}}\'s follow-up check with {{doctor}}. Reply 1 to book a visit or call us on {{clinicPhone}}.' },
  { key: 'post_visit_checkin', name: 'Post-visit check-in', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'post_visit_checkin_v1',
    body: 'Hi {{client}}, how is {{pet}} doing after the visit on {{date}}? Reply here if you have any concerns and our team will get back to you.' },
  { key: 'payment_receipt', name: 'Payment receipt', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'payment_receipt_v1',
    body: 'Thank you {{client}}. We received {{amount}} by {{method}} for invoice {{invoice}}. Balance due: {{balance}}. – {{clinic}}' },
  { key: 'payment_due', name: 'Payment due', category: 'utility', language: 'en', audience: 'client', approved: true, metaName: 'payment_due_v1',
    body: 'Hi {{client}}, a balance of {{balance}} is pending on invoice {{invoice}} dated {{date}}. You can pay at the clinic or by UPI. – {{clinic}}' },
  { key: 'pet_birthday', name: 'Pet birthday', category: 'marketing', language: 'en', audience: 'client', approved: true, metaName: 'pet_birthday_v1',
    body: 'Happy birthday {{pet}}! 🎉 Wishing a year full of treats and tail wags from everyone at {{clinic}}.' },
  { key: 'purchase_order', name: 'Purchase order to vendor', category: 'utility', language: 'en', audience: 'vendor', approved: true, metaName: 'purchase_order_v1',
    body: 'Hello {{vendor}}, please supply PO {{po}} ({{items}} items, total {{amount}}) to {{clinic}} by {{date}}. Item list: {{lines}}' },
  { key: 'low_stock_digest', name: 'Low stock digest (staff)', category: 'utility', language: 'en', audience: 'staff', approved: true, metaName: 'low_stock_digest_v1',
    body: '{{count}} items are at or below reorder level today: {{items}}' },
];

type A = Omit<Automation, 'id' | 'createdAt'>;
export const DEFAULT_AUTOMATIONS: A[] = [
  { key: 'appointment_booked', name: 'Booking confirmation', description: 'Sent as soon as an appointment is booked.', enabled: true, templateKey: 'appointment_booked', offsetHours: 0 },
  { key: 'appointment_reminder_24h', name: 'Reminder, day before', description: 'Sent 24 hours before the appointment.', enabled: true, templateKey: 'appointment_reminder', offsetHours: -24 },
  { key: 'appointment_reminder_2h', name: 'Reminder, same day', description: 'Sent 2 hours before the appointment.', enabled: true, templateKey: 'appointment_reminder', offsetHours: -2 },
  { key: 'vaccine_due_7d', name: 'Vaccine due in a week', description: 'Sent 7 days before a vaccine is due, at 10 am.', enabled: true, templateKey: 'vaccine_due', offsetHours: -168, sendAtHour: 10 },
  { key: 'vaccine_due_day', name: 'Vaccine due today', description: 'Sent on the due date, at 10 am.', enabled: true, templateKey: 'vaccine_due', offsetHours: 0, sendAtHour: 10 },
  { key: 'vaccine_overdue_7d', name: 'Vaccine overdue', description: 'Sent 7 days after the due date if not given.', enabled: true, templateKey: 'vaccine_overdue', offsetHours: 168, sendAtHour: 11 },
  { key: 'visit_followup', name: 'Follow-up due', description: 'Sent on the follow-up date set during the visit.', enabled: true, templateKey: 'visit_followup', offsetHours: 0, sendAtHour: 10 },
  { key: 'post_visit_checkin', name: 'Post-visit check-in', description: 'Sent 3 days after a completed visit.', enabled: true, templateKey: 'post_visit_checkin', offsetHours: 72, sendAtHour: 11 },
  { key: 'payment_receipt', name: 'Payment receipt', description: 'Sent when a payment is recorded.', enabled: true, templateKey: 'payment_receipt', offsetHours: 0 },
  { key: 'payment_due_7d', name: 'Payment reminder', description: 'Sent 7 days after an unpaid invoice.', enabled: true, templateKey: 'payment_due', offsetHours: 168, sendAtHour: 11 },
  { key: 'pet_birthday', name: 'Pet birthday wishes', description: 'Sent on the pet\'s birthday, at 10 am.', enabled: false, templateKey: 'pet_birthday', offsetHours: 0, sendAtHour: 10 },
  { key: 'purchase_order', name: 'Purchase order to vendor', description: 'Sent to the vendor when a PO is marked as sent.', enabled: true, templateKey: 'purchase_order', offsetHours: 0 },
  { key: 'low_stock_digest', name: 'Low stock digest', description: 'Daily 6 pm summary to the practice manager.', enabled: true, templateKey: 'low_stock_digest', offsetHours: 0, sendAtHour: 18 },
];

export const DEFAULT_SETTINGS: Settings = {
  clinicName: 'SuperVets Pet Clinic and Spa', clinicPhone: '+91 75065 62266', clinicAddress: 'Mumbai, Maharashtra',
  currency: '₹', timezone: 'Asia/Kolkata', quietStart: 21, quietEnd: 9, defaultTaxRate: 18, expiryWarnDays: 60,
  whatsapp: { mode: 'simulated', phoneNumberId: '', businessAccountId: '', connected: false, displayNumber: '' },
  invoicePrefix: 'INV-', poPrefix: 'PO-',
};

export const VACCINES: Record<string, { name: string; intervalDays: number }[]> = {
  Dog: [{ name: 'DHPPi + L (annual)', intervalDays: 365 }, { name: 'Anti-rabies', intervalDays: 365 }, { name: 'Puppy booster', intervalDays: 21 }, { name: 'Kennel cough', intervalDays: 365 }],
  Cat: [{ name: 'Tricat (FVRCP)', intervalDays: 365 }, { name: 'Anti-rabies', intervalDays: 365 }, { name: 'Kitten booster', intervalDays: 21 }],
  Rabbit: [{ name: 'RHDV', intervalDays: 365 }],
  Other: [{ name: 'Anti-rabies', intervalDays: 365 }],
};
