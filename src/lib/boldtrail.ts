import "server-only";

/**
 * Minimal client for the BoldTrail (kvCORE) Public API v2, used by JPAR Connect.
 * Reference: https://apidocs.kvcore.com/ (Postman collection "kvCORE Public API V2").
 *
 *   POST {BOLDTRAIL_API_URL}                         Create New Contact
 *   GET  {BOLDTRAIL_API_URL}s?filter[email]=…        Get Contacts List (duplicate check)
 *   PUT  {BOLDTRAIL_API_URL}/{contact_id}/action/note Add a Note
 *
 * Every request carries "Authorization: Bearer <token>" and "Content-Type: application/json".
 * The token is read from the environment inside this server-only module and is never logged,
 * returned, or included in error messages.
 */

export type ContactPayload = {
  first_name: string;
  last_name?: string;
  email?: string;
  /** Documented as an integer: the 10-digit US number, used as the primary phone. */
  cell_phone_1?: number;
  /** CSV of buyer, seller, renter. */
  deal_type?: string;
  source: string;
  capture_method: string;
  email_optin?: 0 | 1;
  phone_on?: 0 | 1;
  text_on?: 0 | 1;
};

export type NotePayload = { title: string; details: string };

/** Form fields BoldTrail rejected, mapped back to the form's own field names. */
export type RejectedField = "fullName" | "email" | "phone";

export type CrmResult =
  | { ok: true; contactId: string | null; existing: boolean; noteSaved: boolean }
  | {
      ok: false;
      reason: "not_configured" | "auth" | "rejected" | "rate_limited" | "unavailable" | "network";
      status?: number;
      rejectedFields?: RejectedField[];
    };

type Config = { contactUrl: string; contactsUrl: string | null; token: string };

const REQUEST_TIMEOUT_MS = 10_000;
const LOOKUP_TIMEOUT_MS = 6_000;

function readConfig(): Config | null {
  const token = process.env.BOLDTRAIL_API_TOKEN?.trim();
  const rawUrl = process.env.BOLDTRAIL_API_URL?.trim().replace(/\/+$/, "");
  if (!token || !rawUrl) return null;

  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    console.error("[lead] BOLDTRAIL_API_URL is not a valid URL.");
    return null;
  }
  // Never send the bearer token over plain HTTP.
  if (url.protocol !== "https:") {
    console.error("[lead] BOLDTRAIL_API_URL must use https.");
    return null;
  }

  const contactUrl = url.toString().replace(/\/+$/, "");
  // The documented list endpoint is the plural of the create endpoint (/contact → /contacts).
  const contactsUrl = /\/contact$/.test(contactUrl) ? `${contactUrl}s` : null;
  return { contactUrl, contactsUrl, token };
}

export function isBoldtrailConfigured(): boolean {
  return readConfig() !== null;
}

class CrmHttpError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(status: number, body: unknown) {
    super(`BoldTrail responded with HTTP ${status}`);
    this.status = status;
    this.body = body;
  }
}

async function request(
  config: Config,
  method: "GET" | "POST" | "PUT",
  url: string,
  body: unknown,
  timeoutMs: number,
): Promise<unknown> {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
    // A redirect could carry the Authorization header somewhere unexpected.
    redirect: "error",
    signal: AbortSignal.timeout(timeoutMs),
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  if (!response.ok) throw new CrmHttpError(response.status, parsed);
  return parsed;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const asId = (value: unknown): string | null =>
  (typeof value === "number" && Number.isFinite(value) && value > 0) ||
  (typeof value === "string" && /^\d+$/.test(value))
    ? String(value)
    : null;

/** The docs give no example response for Create New Contact, so accept the common shapes. */
function extractContactId(body: unknown): string | null {
  if (!isRecord(body)) return null;
  const nested = isRecord(body.data) ? body.data : isRecord(body.contact) ? body.contact : {};
  return asId(body.id) ?? asId(body.contact_id) ?? asId(nested.id) ?? asId(nested.contact_id);
}

/**
 * Finds an existing (non-archived) contact whose email matches exactly. kvCORE's
 * filter[email] is a prefix "like" match, so results are re-checked here.
 * Best effort: returns null when the lookup is unavailable or fails.
 */
async function findContactIdByEmail(config: Config, email: string): Promise<string | null> {
  if (!config.contactsUrl) return null;
  const url = new URL(config.contactsUrl);
  url.searchParams.set("filter[email]", email);
  url.searchParams.set("limit", "25");
  try {
    const body = await request(config, "GET", url.toString(), undefined, LOOKUP_TIMEOUT_MS);
    const rows = isRecord(body) && Array.isArray(body.data) ? body.data : [];
    const target = email.toLowerCase();
    for (const row of rows) {
      if (isRecord(row) && typeof row.email === "string" && row.email.toLowerCase() === target) {
        const id = asId(row.id);
        if (id) return id;
      }
    }
    return null;
  } catch (error) {
    console.warn(`[lead] BoldTrail duplicate lookup skipped: ${describe(error)}`);
    return null;
  }
}

async function addNote(config: Config, contactId: string, note: NotePayload): Promise<boolean> {
  try {
    await request(
      config,
      "PUT",
      `${config.contactUrl}/${encodeURIComponent(contactId)}/action/note`,
      note,
      REQUEST_TIMEOUT_MS,
    );
    return true;
  } catch (error) {
    console.error(`[lead] BoldTrail note for contact ${contactId} was NOT saved: ${describe(error)}`);
    return false;
  }
}

const describe = (error: unknown): string =>
  error instanceof CrmHttpError
    ? `HTTP ${error.status}`
    : error instanceof Error
      ? error.name === "TimeoutError"
        ? "timed out"
        : error.name
      : "unknown error";

const FIELD_MAP: Record<string, RejectedField> = {
  first_name: "fullName",
  last_name: "fullName",
  email: "email",
  cell_phone_1: "phone",
  home_phone: "phone",
  work_phone: "phone",
  phone: "phone",
};

/** Maps a validation error body (e.g. { errors: { email: [...] } }) to form fields. */
function rejectedFields(body: unknown): RejectedField[] {
  const errors = isRecord(body) && isRecord(body.errors) ? body.errors : {};
  const fields = new Set<RejectedField>();
  for (const key of Object.keys(errors)) {
    const field = FIELD_MAP[key.split(".")[0]];
    if (field) fields.add(field);
  }
  return [...fields];
}

function looksLikeDuplicate(error: CrmHttpError): boolean {
  if (error.status === 409) return true;
  if (error.status !== 400 && error.status !== 422) return false;
  const text = typeof error.body === "string" ? error.body : JSON.stringify(error.body ?? "");
  return /duplicate|already (exists|been taken|registered)/i.test(text);
}

/**
 * Delivers a website lead to BoldTrail.
 *
 * Duplicates: when the lead has an email that already belongs to a contact, no new contact
 * is created. The submission is added to the existing contact as a note instead, so the
 * agent's own edits on that contact are never overwritten. Success then requires the note.
 *
 * New contacts: success means BoldTrail accepted the contact (name, email, phone, deal type,
 * source and contact preferences are on it). The note with the full enquiry is attempted
 * afterwards; if only the note fails, that is logged with the contact id rather than reported
 * to the visitor, because a retry could create a second contact for a phone-only lead.
 */
export async function submitToBoldtrail(input: {
  contact: ContactPayload;
  note: NotePayload;
  repeatNoteTitle: string;
}): Promise<CrmResult> {
  const config = readConfig();
  if (!config) return { ok: false, reason: "not_configured" };

  const { contact, note } = input;

  // For an existing contact the note IS the submission, so it must be saved to count as delivered.
  // Retrying is safe here: the next attempt finds the same contact again.
  const recordOnExisting = async (contactId: string): Promise<CrmResult> =>
    (await addNote(config, contactId, { ...note, title: input.repeatNoteTitle }))
      ? { ok: true, contactId, existing: true, noteSaved: true }
      : { ok: false, reason: "unavailable" };

  if (contact.email) {
    const existingId = await findContactIdByEmail(config, contact.email);
    if (existingId) return recordOnExisting(existingId);
  }

  let contactId: string | null;
  try {
    const body = await request(config, "POST", config.contactUrl, contact, REQUEST_TIMEOUT_MS);
    contactId = extractContactId(body);
  } catch (error) {
    if (error instanceof CrmHttpError) {
      if (looksLikeDuplicate(error) && contact.email) {
        const existingId = await findContactIdByEmail(config, contact.email);
        if (existingId) return recordOnExisting(existingId);
      }
      console.error(`[lead] BoldTrail create contact failed: HTTP ${error.status}`);
      if (error.status === 401 || error.status === 403) {
        return { ok: false, reason: "auth", status: error.status };
      }
      if (error.status === 429) return { ok: false, reason: "rate_limited", status: error.status };
      if (error.status >= 500) return { ok: false, reason: "unavailable", status: error.status };
      return { ok: false, reason: "rejected", status: error.status, rejectedFields: rejectedFields(error.body) };
    }
    console.error(`[lead] BoldTrail create contact failed: ${describe(error)}`);
    return { ok: false, reason: "network" };
  }

  if (!contactId && contact.email) contactId = await findContactIdByEmail(config, contact.email);
  if (!contactId) {
    console.error("[lead] BoldTrail created the contact but returned no id; the enquiry note was NOT saved.");
    return { ok: true, contactId: null, existing: false, noteSaved: false };
  }

  const noteSaved = await addNote(config, contactId, note);
  return { ok: true, contactId, existing: false, noteSaved };
}
