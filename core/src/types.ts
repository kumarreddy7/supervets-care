export type ID = string;

export interface Base { id: ID; createdAt: string; updatedAt?: string }

export type Role = 'doctor' | 'frontdesk' | 'manager';
export interface Staff extends Base { name: string; role: Role; phone: string; email?: string; color: string; active: boolean; pinHash?: string }

export interface Client extends Base {
  firstName: string; lastName: string; phone: string; email?: string;
  address?: string; city?: string; notes?: string;
  whatsappOptIn: boolean; optInAt?: string; tags: string[];
}

export type Species = 'Dog' | 'Cat' | 'Rabbit' | 'Bird' | 'Hamster' | 'Guinea pig' | 'Turtle' | 'Other';
export interface Pet extends Base {
  clientId: ID; name: string; species: Species; breed?: string; sex: 'Male' | 'Female';
  dob?: string; color?: string; weightKg?: number; microchip?: string; neutered: boolean;
  status: 'active' | 'deceased' | 'inactive'; allergies?: string;
}

export type ApptStatus = 'booked' | 'confirmed' | 'checked_in' | 'in_consult' | 'completed' | 'no_show' | 'cancelled';
export type ApptType = 'Consultation' | 'Vaccination' | 'Follow-up' | 'Surgery' | 'Grooming' | 'Dental' | 'Lab' | 'Home visit';
export interface Appointment extends Base {
  petId: ID; clientId: ID; staffId: ID; start: string; durationMin: number;
  type: ApptType; status: ApptStatus; reason?: string; notes?: string; checkedInAt?: string;
}

export interface Vitals { weightKg?: number; tempF?: number; heartRate?: number; respRate?: number }
export interface Visit extends Base {
  petId: ID; clientId: ID; staffId: ID; appointmentId?: ID; date: string;
  complaint: string; subjective?: string; objective?: string; assessment?: string; plan?: string;
  vitals: Vitals; followUpDate?: string; invoiceId?: ID;
}

export interface Vaccination extends Base {
  petId: ID; clientId: ID; vaccine: string; givenOn: string; nextDue?: string; batch?: string; staffId?: ID;
}

export type ReminderKind = 'vaccine' | 'followup' | 'deworming' | 'custom';
export interface Reminder extends Base {
  petId: ID; clientId: ID; kind: ReminderKind; title: string; dueDate: string;
  status: 'pending' | 'done' | 'cancelled'; sourceId?: ID;
}

export interface Product extends Base {
  sku: string; name: string; category: string; unit: string; kind: 'good' | 'service';
  price: number; cost: number; taxRate: number; stock: number; reorderLevel: number; reorderQty: number;
  vendorId?: ID; tracksExpiry: boolean; active: boolean;
}
export interface Batch extends Base { productId: ID; batchNo: string; expiry?: string; qty: number }
export type MoveReason = 'sale' | 'purchase' | 'adjustment' | 'damage' | 'expired' | 'return' | 'opening';
export interface StockMove extends Base { productId: ID; qty: number; reason: MoveReason; ref?: string; note?: string; batchId?: ID }

export interface Vendor extends Base {
  name: string; contactPerson?: string; phone: string; email?: string; gstin?: string; address?: string;
  paymentTermsDays: number; leadTimeDays: number; rating: number; active: boolean; categories: string[];
}
export type POStatus = 'draft' | 'sent' | 'partial' | 'received' | 'cancelled';
export interface POLine { productId: ID; qty: number; unitCost: number; receivedQty: number }
export interface PurchaseOrder extends Base {
  number: string; vendorId: ID; status: POStatus; orderDate: string; expectedDate?: string; dueDate?: string;
  lines: POLine[]; total: number; paid: number; notes?: string; receivedAt?: string;
}

export interface InvoiceLine { productId?: ID; description: string; qty: number; price: number; taxRate: number }
export type InvoiceStatus = 'unpaid' | 'partial' | 'paid' | 'void';
export interface Invoice extends Base {
  number: string; clientId: ID; petId?: ID; visitId?: ID; date: string; lines: InvoiceLine[];
  subtotal: number; tax: number; discount: number; total: number; paid: number; status: InvoiceStatus;
}
export type PayMethod = 'Cash' | 'UPI' | 'Card' | 'Bank transfer';
export interface Payment extends Base { invoiceId: ID; clientId: ID; amount: number; method: PayMethod; date: string }

export type TemplateCategory = 'utility' | 'marketing';
export interface MessageTemplate extends Base {
  key: string; name: string; category: TemplateCategory; language: string; body: string;
  metaName: string; approved: boolean; audience: 'client' | 'vendor' | 'staff';
}

export interface Automation extends Base {
  key: string; name: string; description: string; enabled: boolean; templateKey: string;
  offsetHours: number; // negative = before the event, positive = after
  sendAtHour?: number; // fixed local hour for date-based messages
}

export type MsgStatus = 'queued' | 'sent' | 'delivered' | 'read' | 'failed' | 'received' | 'cancelled';
export interface Message extends Base {
  direction: 'out' | 'in'; clientId?: ID; vendorId?: ID; toPhone: string; templateKey?: string; body: string;
  status: MsgStatus; scheduledAt: string; sentAt?: string; deliveredAt?: string; readAt?: string;
  error?: string; attempts: number; providerId?: string; dedupeKey?: string;
  related?: { type: string; id: ID }; automationKey?: string; vars?: Record<string, string>;
}

export interface Notification extends Base { kind: 'stock' | 'message' | 'reply' | 'system'; title: string; body: string; read: boolean; link?: string }

export interface Settings {
  clinicName: string; clinicPhone: string; clinicAddress: string; currency: string; timezone: string;
  quietStart: number; quietEnd: number; defaultTaxRate: number; expiryWarnDays: number;
  whatsapp: { mode: 'simulated' | 'live'; phoneNumberId: string; businessAccountId: string; connected: boolean; displayNumber: string };
  invoicePrefix: string; poPrefix: string;
}

export interface Tables {
  staff: Staff; clients: Client; pets: Pet; appointments: Appointment; visits: Visit; vaccinations: Vaccination;
  reminders: Reminder; products: Product; batches: Batch; moves: StockMove; vendors: Vendor; pos: PurchaseOrder;
  invoices: Invoice; payments: Payment; templates: MessageTemplate; automations: Automation; messages: Message;
  notifications: Notification;
}
export type TableName = keyof Tables;
