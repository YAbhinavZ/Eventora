import dotenv from "dotenv";
dotenv.config();

const sendEmail = async (to, subject, html) => {
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "api-key": process.env.BREVO_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        sender: { name: "Eventora", email: process.env.EMAIL_USER },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(10000), // never wait more than 10 seconds
    });
    if (!res.ok) throw new Error(`Brevo ${res.status}: ${await res.text()}`);
    return true;
  } catch (error) {
    console.error("Error sending email:", error);
    return false;
  }
};

export const sendBookingEmail = (email, name, eventTitle) =>
  sendEmail(
    email,
    `Booking Confirmed: ${eventTitle}`,
    `<h2>Hi ${name}!</h2>
     <p>Your booking for <strong>${eventTitle}</strong> is confirmed.</p>
     <p>Thank you for choosing Eventora.</p>`
  );

export const sendOTPEmail = (email, otp, type) => {
  const title =
    type === "account_verification"
      ? "Verify your Eventora Account"
      : "Eventora Booking Verification";
  return sendEmail(
    email,
    title,
    `<h2>${title}</h2>
     <p>Your code is:</p>
     <p style="font-size:24px;font-weight:bold;letter-spacing:5px">${otp}</p>
     <p>It expires in 5 minutes.</p>`
  );
};