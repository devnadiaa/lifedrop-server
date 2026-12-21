import express from "express";
import { getDB } from "../config/db.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { name, email, subject, message, image } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof message !== "string" ||
      name.trim() === "" ||
      email.trim() === "" ||
      message.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and message are required",
      });
    }

    if (
      name.length > 100 ||
      email.length > 150 ||
      message.length > 2000 ||
      (subject && (typeof subject !== "string" || subject.length > 150)) ||
      (image && (typeof image !== "string" || image.length > 2000))
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more fields exceed the allowed length",
      });
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }

    const db = getDB();

    await db.collection("contactMessages").insertOne({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      image: typeof image === "string" ? image.trim() : "",
      subject: typeof subject === "string" ? subject.trim() : "",
      message: message.trim(),
      createdAt: new Date(),
    });

    res.status(201).json({
      success: true,
      message: "Your message has been submitted successfully",
    });
  } catch (error) {
    console.error("Contact Form Error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to submit your message",
    });
  }
});

export default router;