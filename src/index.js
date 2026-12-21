import "dotenv/config";
import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { connectDB } from "./config/db.js";
import { createAuth } from "./config/auth.js";
import privateRoutes from "./routes/privateRoutes.js";
import donationRoutes from "./routes/donationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import donorRoutes from "./routes/donorRoutes.js";
import fundingRoutes from "./routes/fundingRoutes.js";
import stripeWebhookRoutes from "./routes/stripeWebhookRoutes.js";
import aiChatbotRoutes from "./routes/aiChatbotRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import volunteerApplicationRoutes from "./routes/volunteerApplicationRoutes.js";

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    credentials: true,
  })
);

app.get("/", (req, res) => {
  res.send("LifeDrop Server is Running!");
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDB();

  const auth = createAuth();

  app.all("/api/auth/*splat", toNodeHandler(auth));

  app.use(
    "/api/stripe",
    express.raw({ type: "application/json" }),
    stripeWebhookRoutes
  );

  app.use(express.json());

  app.use("/api/private", privateRoutes);
  app.use("/api/donation-requests", donationRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/donors", donorRoutes);
  app.use("/api/funding", fundingRoutes);
  app.use("/api/ai", aiChatbotRoutes);
  app.use("/api/contact", contactRoutes);
  app.use("/api/volunteer-applications", volunteerApplicationRoutes);

  app.listen(PORT, () => {
    console.log(`LifeDrop Server is running on port ${PORT}`);
  });
};

startServer();