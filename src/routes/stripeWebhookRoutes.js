import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import stripe from "../config/stripe.js";

const router = express.Router();

router.post("/webhook", async (req, res) => {
  const signature = req.headers["stripe-signature"];

  if (!process.env.STRIPE_WEBHOOK_SECRET) {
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
    return res.status(400).json({
      success: false,
      message: "Invalid webhook signature",
    });
  }

  try {
    const db = getDB();
    const payments = db.collection("payments");

    if (event.type === "checkout.session.completed") {
      const session = event.data.object;
      const paymentId = session.metadata?.paymentId;

      if (
        session.payment_status === "paid" &&
        ObjectId.isValid(paymentId)
      ) {
        await payments.updateOne(
          {
            _id: new ObjectId(paymentId),
            sessionId: session.id,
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
      }
    }

    if (
      event.type === "checkout.session.async_payment_failed" ||
      event.type === "checkout.session.expired"
    ) {
      const session = event.data.object;
      const paymentId = session.metadata?.paymentId;

      if (ObjectId.isValid(paymentId)) {
        await payments.updateOne(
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
      }
    }

    res.status(200).json({
      success: true,
      received: true,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to process webhook event",
    });
  }
});

export default router;