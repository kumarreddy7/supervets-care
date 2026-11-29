import type { Store } from './store';
import * as S from './services';

/**
 * Every method the app can call. The HTTP server exposes these at POST /api/rpc/<name>,
 * the demo build calls them directly in the browser.
 */
export const methods = {
  'dashboard': S.dashboard,
  'search': S.search,
  'reports': S.reports,
  'settings.get': S.settings.get,
  'settings.save': S.settings.save,
  'staff.list': S.staff.list,
  'staff.save': S.staff.save,
  'clients.list': S.clients.list,
  'clients.get': S.clients.get,
  'clients.save': S.clients.save,
  'pets.get': S.pets.get,
  'pets.save': S.pets.save,
  'appointments.list': S.appointments.list,
  'appointments.save': S.appointments.save,
  'appointments.setStatus': S.appointments.setStatus,
  'visits.save': S.visits.save,
  'vaccinations.add': S.vaccinations.add,
  'reminders.list': S.reminders.list,
  'reminders.save': S.reminders.save,
  'reminders.setStatus': S.reminders.setStatus,
  'reminders.sendNow': S.reminders.sendNow,
  'products.list': S.products.list,
  'products.get': S.products.get,
  'products.save': S.products.save,
  'products.categories': S.products.categories,
  'stock.adjust': S.stock.adjust,
  'stock.count': S.stock.count,
  'stock.writeOffBatch': S.stock.writeOffBatch,
  'stock.expiring': S.stock.expiring,
  'stock.moves': S.stock.moves,
  'vendors.list': S.vendors.list,
  'vendors.get': S.vendors.get,
  'vendors.save': S.vendors.save,
  'po.suggestions': S.purchasing.suggestions,
  'po.list': S.purchasing.list,
  'po.get': S.purchasing.get,
  'po.save': S.purchasing.save,
  'po.fromSuggestion': S.purchasing.fromSuggestion,
  'po.send': S.purchasing.send,
  'po.receive': S.purchasing.receive,
  'po.pay': S.purchasing.pay,
  'po.cancel': S.purchasing.cancel,
  'billing.list': S.billing.list,
  'billing.get': S.billing.get,
  'billing.create': S.billing.create,
  'billing.pay': S.billing.pay,
  'billing.void': S.billing.void,
  'templates.list': S.templates.list,
  'templates.save': S.templates.save,
  'automations.list': S.automationsApi.list,
  'automations.save': S.automationsApi.save,
  'messages.list': S.messages.list,
  'messages.stats': S.messages.stats,
  'messages.thread': S.messages.thread,
  'messages.sendText': S.messages.sendText,
  'messages.sendTemplate': S.messages.sendTemplate,
  'messages.retry': S.messages.retry,
  'messages.cancel': S.messages.cancel,
  'notifications.list': S.notifications.list,
  'notifications.markRead': S.notifications.markRead,
} as const;

export type Methods = typeof methods;
export type MethodName = keyof Methods;
export type Args<M extends MethodName> = Parameters<Methods[M]>[1];
export type Result<M extends MethodName> = ReturnType<Methods[M]>;

/** Methods a role may NOT call (everything else is allowed). */
export const DENY: Record<string, RegExp> = {
  doctor: /^(settings\.save|staff\.save|po\.(pay|cancel)|billing\.void|templates\.save|automations\.save)$/,
  frontdesk: /^(settings\.save|staff\.save|po\.(pay|cancel)|billing\.void|templates\.save|automations\.save|reports)$/,
  manager: /^$/,
};

export function call<M extends MethodName>(store: Store, name: M, args: Args<M>): Result<M> {
  const fn = methods[name] as any;
  if (!fn) throw new Error(`Unknown method ${String(name)}`);
  return fn(store, args ?? {});
}
