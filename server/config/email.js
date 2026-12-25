import nodemailer from "nodemailer";

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || "smtp.gmail.com",

  port: Number(process.env.SMTP_PORT || 587),

  secure: process.env.SMTP_SECURE === "true",

  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASSWORD
  }
});

export const sendEmail = async ({
  to,
  subject,
  text,
  html
}) => {
  try {
    if (!process.env.SMTP_EMAIL || !process.env.SMTP_PASSWORD) {
      console.log("SMTP credentials are missing.");
      return false;
    }

    await transporter.sendMail({
      from: `"CSTU Smart Attendance" <${process.env.SMTP_EMAIL}>`,
      to,
      subject,
      text,
      html
    });

    console.log("Email sent successfully:", to);

    return true;

  } catch (error) {
    console.error("Email Sending Error:", error.message);

    return false;
  }
};

export default transporter;