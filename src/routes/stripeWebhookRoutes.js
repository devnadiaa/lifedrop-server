import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import stripe from "../config/stripe.js";

const router = express.Router();

router.post("/webhook", async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    console.error("Stripe Webhook Secret is missing");

    return res.status(500).json({
      success: false,
      message: "Stripe webhook secret is not configured",
    });
  }

  let event;

  try {
    event = stripe.webhooks.constructEvent(
      req.body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET
    );
  } catch (error) {
    console.error("Stripe Webhook Signature Error:", error.message);

    return res.status(400).json({
      success: false,
      message: "Invalid webhook signature",
    });
  }

  try {
    const db = getDB();
    const payments = db.collection("payments");

    if (
      event.type === "checkout.session.completed" ||
      event.type === "checkout.session.async_payment_succeeded"
    ) {
      const session = event.data.object;
      const paymentId = session.metadata?.paymentId;

      if (
        session.payment_status !== "paid" ||
        ObjectId.isValid(paymentId) === false
      ) {
        console.error("Invalid completed payment event:", {
          sessionId: session.id,
          paymentStatus: session.payment_status,
          paymentId,
        });

        return res.status(400).json({
          success: false,
          message: "Invalid payment information",
        });
      }

      const filter = {
        _id: new ObjectId(paymentId),
        sessionId: session.id,
      };

      const updateResult = await payments.updateOne(
        {
          ...filter,
          status: "pending",
        },
        {
          $set: {
            status: "completed",
            paymentIntentId:
              typeof session.payment_intent === "string"
                ? session.payment_intent
                : session.payment_intent?.id || null,
            paidAt: new Date(),
            updatedAt: new Date(),
          },
        }
      );

      if (updateResult.matchedCount === 0) {
        const existingPayment = await payments.findOne(filter);

        if (existingPayment?.status === "completed") {
          return res.status(200).json({
            success: true,
            received: true,
            message: "Payment already completed",
          });
        }

        console.error("Stripe Payment Database Update Failed:", {
          paymentId,
          sessionId: session.id,
          existingPayment: Boolean(existingPayment),
          existingStatus: existingPayment?.status,
        });

        return res.status(500).json({
          success: false,
          message: "Payment record not ready. Stripe retry required.",
        });
      }

      console.log("Stripe Payment Completed:", {
        paymentId,
        sessionId: session.id,
      });
    }

    if (
      event.type === "checkout.session.async_payment_failed" ||
      event.type === "checkout.session.expired"
    ) {
      const session = event.data.object;
      const paymentId = session.metadata?.paymentId;

      if (ObjectId.isValid(paymentId) === false) {
        return res.status(400).json({
          success: false,
          message: "Invalid payment information",
        });
      }

      const updateResult = await payments.updateOne(
        {
          _id: new ObjectId(paymentId),
          sessionId: session.id,
          status: "pending",
        },
        {
          $set: {
            status: "failed",
            updatedAt: new Date(),
          },
        }
      );

      if (updateResult.matchedCount === 0) {
        const existingPayment = await payments.findOne({
          _id: new ObjectId(paymentId),
          sessionId: session.id,
        });

        if (!existingPayment) {
          return res.status(500).json({
            success: false,
            message: "Payment record not ready. Stripe retry required.",
          });
        }
      }

      console.log("Stripe Payment Failed or Expired:", {
        paymentId,
        sessionId: session.id,
      });
    }

    return res.status(200).json({
      success: true,
      received: true,
    });
  } catch (error) {
    console.error("Stripe Webhook Processing Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to process webhook event",
    });
  }
});

export default router;
