import express from "express";
import { ObjectId } from "mongodb";
import { GoogleGenAI } from "@google/genai";
import { verifyToken } from "../middleware/verifyToken.js";
import { getDB } from "../config/db.js";
import LIFEDROP_KNOWLEDGE from "../knowledge/lifedropKnowledge.js";

const router = express.Router();

const getRoleInstructions = (role) => {
  const instructions = {
    donor: `
The current user is a DONOR.

Focus only on donor-related features:
- Personal dashboard and profile.
- Searching for blood donors.
- Creating and managing personal donation requests.
- Checking donation request statuses.
- Funding.

Do not provide instructions for administrator-only operations.
Do not describe volunteer permissions as donor permissions.
`,

    volunteer: `
The current user is a VOLUNTEER.

Focus only on volunteer-authorized features:
- Viewing all blood donation requests.
- Updating donation request statuses.
- Understanding volunteer dashboard information.
- Understanding volunteer application status.

Volunteers cannot manage users, assign roles,
block users or review volunteer applications.
Do not provide administrator-only instructions.
`,

    admin: `
The current user is an ADMIN.

Provide guidance about authorized administrator features:
- Managing registered users.
- Blocking and unblocking users.
- Managing user roles.
- Managing all donation requests.
- Reviewing volunteer applications.
- Dashboard statistics and analytics.

Never claim to perform administrative actions yourself.
`,

    guest: `
The current user is a GUEST who is not logged in.

Focus on:
- General blood donation information.
- Public LifeDrop information.
- Registration and login guidance.
- How to become a donor or volunteer.

Explain that login is required for protected dashboard features.
Never provide private account information.
`,
  };

  return instructions[role] || instructions.guest;
};

const processChat = async (req, res) => {
  try {
    const { message } = req.body;

    if (typeof message !== "string" || message.trim() === "") {
      return res.status(400).json({
        success: false,
        message: "Please enter a message",
      });
    }

    if (message.trim().length > 1000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 1000 characters",
      });
    }

    let userRole = "guest";

    if (req.user) {
      if (!ObjectId.isValid(req.user.sub)) {
        return res.status(401).json({
          success: false,
          message: "Invalid user",
        });
      }

      const db = getDB();

      const user = await db.collection("user").findOne(
        {
          _id: new ObjectId(req.user.sub),
        },
        {
          projection: {
            role: 1,
            status: 1,
          },
        }
      );

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "User not found",
        });
      }

      if (user.status === "blocked") {
        return res.status(403).json({
          success: false,
          message: "Your account is blocked",
        });
      }

      userRole = (user.role || "donor").toLowerCase();
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        success: false,
        message: "Gemini API is not configured",
      });
    }

    const systemInstruction = `
You are LifeDrop AI Assistant.

LIFEDROP KNOWLEDGE BASE:
${LIFEDROP_KNOWLEDGE}

CURRENT USER ROLE: ${userRole.toUpperCase()}

ROLE-SPECIFIC INSTRUCTIONS:
${getRoleInstructions(userRole)}

IMPORTANT RULES:
- Answer in the same language as the user's question.
- Support Bangla and English.
- Use simple, friendly and beginner-friendly language.
- Explain instructions step by step.
- Focus on the current user's authorized features.
- Never invent application features.
- Never reveal API keys, passwords or private information.
- Never claim to access or modify user accounts.
- Never perform administrative actions.
- Never reveal another user's private information.
- Provide safe general blood donation information.
- Never diagnose diseases or prescribe medicines.
- Recommend qualified healthcare professionals for personal medical advice.
- Recommend immediate medical attention during emergencies.
`;

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const response = await ai.models.generateContent({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      contents: message.trim(),
      config: {
        systemInstruction,
        temperature: 0.4,
        maxOutputTokens: 800,
      },
    });

    const reply = response.text?.trim();

    if (!reply) {
      return res.status(502).json({
        success: false,
        message: "Gemini returned an empty response",
      });
    }

    return res.status(200).json({
      success: true,
      reply,
      role: userRole,
    });
  } catch (error) {
    console.error("Gemini AI Error:", error.message);

    return res.status(503).json({
      success: false,
      message: "AI assistant is temporarily unavailable",
    });
  }
};

router.post("/chat", async (req, res) => {
  const authHeader = req.headers.authorization;

  if (authHeader) {
    if (!authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Invalid authorization header",
      });
    }

    return verifyToken(req, res, () => processChat(req, res));
  }

  return processChat(req, res);
});

export default router;