"use server";

import { submitToBoldtrail, type ContactPayload } from "@/lib/boldtrail";
import {
  CONTACT_METHODS,
  INTERESTS,
  PRICE_RANGES,
  formatUSPhone,
  labelFor,
  phoneDigits,
  validateLead,
  type ContactMethodValue,
  type InterestValue,
  type LeadErrors,
  type LeadValues,
} from "@/lib/lead";
import { site } from "@/lib/site";
import { formatSubmittedAt } from "@/lib/submitted-at";

export type SubmitState =
  | { status: "idle" }
  | { status: "success"; firstName: string }
  | { status: "invalid"; errors: LeadErrors }
  | { status: "error"; code: "not_configured" | "delivery_failed"; message: string };

const text = (formData: FormData, key: string) => {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
};

const DELIVERY_FAILED: SubmitState = {
  status: "error",
  code: "delivery_failed",
  message: "Something went wrong and your request was not sent. Please try again in a moment.",
};

/** kvCORE deal_type accepts a CSV of buyer, seller, renter. Investors are buyers. */
const DEAL_TYPE: Record<InterestValue, string | undefined> = {
  buying: "buyer",
  selling: "seller",
  investing: "buyer",
  exploring: undefined,
};

/** The visitor chose one channel: switch the others off so they are only contacted that way. */
const CHANNEL_FLAGS: Record<ContactMethodValue, Pick<ContactPayload, "phone_on" | "text_on" | "email_optin">> = {
  phone: { phone_on: 1, text_on: 0, email_optin: 0 },
  text: { phone_on: 0, text_on: 1, email_optin: 0 },
  email: { phone_on: 0, text_on: 0, email_optin: 1 },
};

const LEAD_SOURCE = `${site.agentName} Website`;
const CAPTURE_METHOD = "Website Lead Capture";

function splitName(fullName: string): { first: string; last?: string } {
  const [first, ...rest] = fullName.split(/\s+/);
  return rest.length ? { first, last: rest.join(" ") } : { first };
}

function noteDetails(values: LeadValues): string {
  const method = labelFor(CONTACT_METHODS, values.contactMethod);

  return [
    `Interested in: ${labelFor(INTERESTS, values.interest) ?? "Not specified"}`,
    `Preferred price range: ${labelFor(PRICE_RANGES, values.priceRange) ?? "Not specified"}`,
    `Preferred contact method: ${method ? `${method} (please contact only this way)` : "Not specified"}`,
    `Phone: ${values.phone ? formatUSPhone(values.phone) : "Not provided"}`,
    `Email: ${values.email || "Not provided"}`,
    `Submitted: ${formatSubmittedAt()}`,
    `Source: ${LEAD_SOURCE}, consultation form`,
  ].join("\n");
}

const REJECTED_MESSAGES = {
  fullName: "Please check your name and try again.",
  email: "Please check this email address and try again.",
  phone: "Please check this phone number and try again.",
} as const;

/**
 * Validates the consultation request and creates the lead in BoldTrail / JPAR Connect
 * (kvCORE Public API v2). Success is reported to the visitor only after BoldTrail has
 * accepted the lead.
 */
export async function submitLead(_prev: SubmitState, formData: FormData): Promise<SubmitState> {
  // Honeypot: real visitors never see or fill this field.
  if (text(formData, "company")) {
    return { status: "error", code: "delivery_failed", message: "Your request could not be sent. Please try again." };
  }

  const values = {
    fullName: text(formData, "fullName").replace(/\s+/g, " "),
    phone: text(formData, "phone"),
    email: text(formData, "email"),
    interest: text(formData, "interest"),
    priceRange: text(formData, "priceRange"),
    contactMethod: text(formData, "contactMethod"),
  } as LeadValues;

  // Name, plus a phone or an email, are required; the chosen contact method must be reachable.
  const errors = validateLead(values);
  if (Object.keys(errors).length > 0) return { status: "invalid", errors };

  const name = splitName(values.fullName);
  const contact: ContactPayload = {
    first_name: name.first,
    ...(name.last ? { last_name: name.last } : {}),
    ...(values.email ? { email: values.email.toLowerCase() } : {}),
    ...(values.phone ? { cell_phone_1: Number(phoneDigits(values.phone)) } : {}),
    ...(values.interest && DEAL_TYPE[values.interest] ? { deal_type: DEAL_TYPE[values.interest] } : {}),
    source: LEAD_SOURCE,
    capture_method: CAPTURE_METHOD,
    ...(values.contactMethod ? CHANNEL_FLAGS[values.contactMethod] : {}),
  };

  const result = await submitToBoldtrail({
    contact,
    note: { title: "Website consultation request", details: noteDetails(values) },
    repeatNoteTitle: "Repeat website consultation request",
  });

  if (result.ok) {
    console.info(
      `[lead] delivered to BoldTrail: contact ${result.contactId ?? "(id not returned)"}` +
        `${result.existing ? " (existing contact)" : ""}${result.noteSaved ? "" : ", note NOT saved"}`,
    );
    return { status: "success", firstName: name.first };
  }

  switch (result.reason) {
    case "not_configured":
      console.error("[lead] BOLDTRAIL_API_TOKEN / BOLDTRAIL_API_URL are not set: the request was NOT delivered.");
      return {
        status: "error",
        code: "not_configured",
        message:
          process.env.NODE_ENV === "production"
            ? "Online requests are temporarily unavailable, so your message was not sent. Please try again later."
            : "Not sent: BoldTrail is not configured. Set BOLDTRAIL_API_TOKEN and BOLDTRAIL_API_URL in .env.local (see .env.example).",
      };
    case "auth":
      console.error("[lead] BoldTrail rejected the API token (check BOLDTRAIL_API_TOKEN and its permissions).");
      return DELIVERY_FAILED;
    case "rejected": {
      const fields = result.rejectedFields ?? [];
      if (fields.length === 0) return DELIVERY_FAILED;
      return {
        status: "invalid",
        errors: Object.fromEntries(fields.map((field) => [field, REJECTED_MESSAGES[field]])),
      };
    }
    default:
      return DELIVERY_FAILED;
  }
}
