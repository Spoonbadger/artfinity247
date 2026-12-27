// Tells the old address that an account's email was changed (server only). Never throws.
import { emailHtml } from "@/lib/artistEmails";
import { resend } from "@/lib/resend";

/** "m•••@gmail.com": enough for the owner to recognise, without giving the new address away. */
export function maskEmail(email: string): string {
  const at = email.lastIndexOf("@");
  return at < 1 ? "a new address" : `${email[0]}•••${email.slice(at)}`;
}

export async function notifyEmailChanged(from: string, to: string): Promise<void> {
  const text =
    `The email on your Artfinity account was just changed to ${maskEmail(to)}. From now on we send everything there, and that's the address to log in with.\n\n` +
    `If this was you, there's nothing to do.\n\nIf it wasn't, reply to this email right away and we'll help you get your account back.\n\nArtfinity`;
  try {
    await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "Artfinity <no-reply@theartfinity.com>",
      to: from,
      replyTo: process.env.CONTACT_EMAIL || "contact@theartfinity.com",
      subject: "Your Artfinity email was changed",
      text,
      html: emailHtml(text),
    });
  } catch (e) {
    console.error("EMAIL_CHANGE_NOTICE_FAIL", e);
  }
}
