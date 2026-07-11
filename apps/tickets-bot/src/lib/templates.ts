export interface TemplateVars {
  user: string; // mention, e.g. <@123>
  staff_role: string; // mention, e.g. <@&456>
  category: string; // category name
  ticket_name: string; // channel name, e.g. ticket-john
}

const DEFAULT_TICKET_CREATED_MESSAGE =
  "Hello {user}\n\nA member of {staff_role} will assist you shortly.\n\nTicket: {ticket_name}";

const DEFAULT_THANK_YOU_MESSAGE =
  "Thank you {user} for being a valued customer! 💜 You've been given the customer role.";

export function getDefaultThankYouMessage(): string {
  return DEFAULT_THANK_YOU_MESSAGE;
}

export function renderTemplate(template: string, vars: TemplateVars): string {
  return template
    .replaceAll("{user}", vars.user)
    .replaceAll("{staff_role}", vars.staff_role)
    .replaceAll("{category}", vars.category)
    .replaceAll("{ticket_name}", vars.ticket_name);
}

export function getDefaultTicketCreatedMessage(): string {
  return DEFAULT_TICKET_CREATED_MESSAGE;
}

/** Turns "John Doe#0001" / "john_doe" into a safe channel-name slug. */
export function slugifyUsername(username: string): string {
  const slug = username
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || "user";
}
