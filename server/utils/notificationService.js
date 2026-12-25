import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { sendEmail } from "../config/email.js";

export const createNotification = async ({
  recipient,
  role,
  title,
  message,
  type = "general",
  link = "",
  sendMail = false
}) => {
  try {
    // CREATE DATABASE NOTIFICATION

    const notification = await Notification.create({
      recipient,
      role,
      title,
      message,
      type,
      link
    });

    // SEND EMAIL

    if (sendMail) {
      const user = await User.findById(recipient).select(
        "email fullName name"
      );

      if (user?.email) {
        const emailSent = await sendEmail({
          to: user.email,
          subject: title,
          text: message,

          html: `
            <div style="
              font-family: Arial, sans-serif;
              max-width: 600px;
              margin: auto;
              padding: 25px;
              border: 1px solid #ddd;
              border-radius: 10px;
            ">

              <h2 style="color:#1e293b;">
                CSTU Smart Attendance
              </h2>

              <h3>${title}</h3>

              <p style="font-size:15px;line-height:1.7;">
                ${message}
              </p>

              <hr />

              <p style="color:#64748b;font-size:12px;">
                This is an automated email from
                CSTU Smart Attendance System.
              </p>

            </div>
          `
        });

        if (emailSent) {
          notification.emailSent = true;
          notification.emailSentAt = new Date();

          await notification.save();
        }
      }
    }

    return notification;

  } catch (error) {
    console.error("Notification Service Error:", error);

    throw error;
  }
};