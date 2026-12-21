import express from "express";
import { ObjectId } from "mongodb";
import PDFDocument from "pdfkit";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/verifyToken.js";
import stripe from "../config/stripe.js";

const router = express.Router();

router.post("/checkout", verifyToken, async (req, res) => {
  let paymentId;

  try {
    const { amount } = req.body;

    if (
      Number.isInteger(amount) === false ||
      amount < 1 ||
      amount > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Amount must be between 1 and 5000 USD",
      });
    }

    if (ObjectId.isValid(req.user.sub) === false) {
      return res.status(401).json({
        success: false,
        message: "Invalid user account",
      });
    }

    const db = getDB();

    const user = await db.collection("user").findOne({
      _id: new ObjectId(req.user.sub),
      status: "active",
    });

    if (!user) {
      return res.status(403).json({
        success: false,
        message: "Only active users can make donations",
      });
    }

    const payment = {
      userId: user._id,
      userName: user.name,
      userEmail: user.email,
      amount,
      amountInCents: amount * 100,
      currency: "usd",
      status: "pending",
      paymentIntentId: null,
      sessionId: null,
      createdAt: new Date(),
      paidAt: null,
    };

    const result = await db.collection("payments").insertOne(payment);

    paymentId = result.insertedId;

    const session = await stripe.checkout.sessions.create({
      allowed_payment_method_types: ["card"],
      mode: "payment",
      customer_email: user.email,
      client_reference_id: user._id.toString(),
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: "LifeDrop Blood Donation Support",
              description: "Support LifeDrop blood donation services",
            },
            unit_amount: amount * 100,
          },
          quantity: 1,
        },
      ],
      metadata: {
        paymentId: paymentId.toString(),
        userId: user._id.toString(),
      },
      success_url: `${process.env.CLIENT_URL}/funding/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.CLIENT_URL}/funding/cancel`,
    });

    await db.collection("payments").updateOne(
      { _id: paymentId },
      {
        $set: {
          sessionId: session.id,
          updatedAt: new Date(),
        },
      }
    );

    res.status(200).json({
      success: true,
      message: "Checkout session created successfully",
      checkoutUrl: session.url,
    });
  } catch (error) {
    console.error("Stripe Checkout Error:", error);

    if (paymentId) {
      try {
        await getDB().collection("payments").updateOne(
          { _id: paymentId },
          {
            $set: {
              status: "failed",
              updatedAt: new Date(),
            },
          }
        );
      } catch (databaseError) {
        console.error("Payment Database Update Error:", databaseError);
      }
    }

    res.status(500).json({
      success: false,
      message: "Failed to create checkout session",
    });
  }
});

router.get("/history", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.user.sub) === false) {
      return res.status(401).json({
        success: false,
        message: "Invalid user account",
      });
    }

    const db = getDB();

    const payments = await db
      .collection("payments")
      .find({
        userId: new ObjectId(req.user.sub),
      })
      .project({
        userId: 0,
      })
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json({
      success: true,
      total: payments.length,
      payments,
    });
  } catch (error) {
    console.error("Funding History Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch funding history",
    });
  }
});

router.get("/all-history", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.user.sub) === false) {
      return res.status(401).json({
        success: false,
        message: "Invalid user account",
      });
    }

    const db = getDB();

    const user = await db.collection("user").findOne({
      _id: new ObjectId(req.user.sub),
      status: "active",
    });

    if (!user) {
      return res.status(403).json({
        success: false,
        message: "Only active users can view funding history",
      });
    }

    const page = Number.parseInt(req.query.page, 10) || 1;
    const limit = Number.parseInt(req.query.limit, 10) || 10;

    if (
      page < 1 ||
      limit < 1 ||
      limit > 50
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid page or limit",
      });
    }

    const dbPayments = db.collection("payments");

    const filter = {
      status: "completed",
    };

    const total = await dbPayments.countDocuments(filter);

    const payments = await dbPayments
      .find(filter)
      .project({
        userId: 0,
        userEmail: 0,
        paymentIntentId: 0,
        sessionId: 0,
        amountInCents: 0,
      })
      .sort({ paidAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray();

    res.status(200).json({
      success: true,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      payments,
    });
  } catch (error) {
    console.error("All Funding History Error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch all funding history",
    });
  }
});

router.get("/:paymentId/receipt", verifyToken, async (req, res) => {
  try {
    if (
      ObjectId.isValid(req.params.paymentId) === false ||
      ObjectId.isValid(req.user.sub) === false
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment or user ID",
      });
    }

    const db = getDB();

    const payment = await db.collection("payments").findOne({
      _id: new ObjectId(req.params.paymentId),
      userId: new ObjectId(req.user.sub),
      status: "completed",
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        message: "Completed payment not found",
      });
    }

    const receiptDate = payment.paidAt || payment.createdAt;
    const formattedDate = new Date(receiptDate).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const amount = `${payment.currency.toUpperCase()} ${payment.amount.toFixed(2)}`;

    const doc = new PDFDocument({
      size: "A4",
      margin: 55,
    });

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="lifedrop-receipt-${payment._id}.pdf"`
    );

    doc.on("error", (error) => {
      console.error("Receipt PDF Error:", error);

      if (res.headersSent) {
        res.destroy(error);
      } else {
        res.status(500).json({
          success: false,
          message: "Failed to generate payment receipt",
        });
      }
    });

    doc.pipe(res);

    doc
      .fontSize(28)
      .fillColor("#C8102E")
      .text("LifeDrop", {
        align: "center",
      });

    doc
      .moveDown(0.4)
      .fontSize(12)
      .fillColor("#555555")
      .text("Blood Donation Support", {
        align: "center",
      });

    doc
      .moveDown(1.5)
      .fontSize(22)
      .fillColor("#252525")
      .text("Payment Receipt", {
        align: "center",
      });

    doc.moveDown(1.5);

    doc
      .fontSize(12)
      .fillColor("#252525")
      .text(`Receipt Number: ${payment._id}`)
      .moveDown(0.7)
      .text(`Donor Name: ${payment.userName}`)
      .moveDown(0.7)
      .text(`Email: ${payment.userEmail}`)
      .moveDown(0.7)
      .text(`Payment Date: ${formattedDate}`)
      .moveDown(0.7)
      .text(`Payment Status: Completed`)
      .moveDown(0.7)
      .text(`Payment Amount: ${amount}`);

    doc.moveDown(2);

    doc
      .fontSize(11)
      .fillColor("#C8102E")
      .text("Thank you for supporting LifeDrop!", {
        align: "center",
      });

    doc
      .moveDown(0.5)
      .fontSize(9)
      .fillColor("#777777")
      .text("Your support helps connect blood donors with people in need.", {
        align: "center",
      });

    doc.end();
  } catch (error) {
    console.error("Payment Receipt Error:", error);

    if (res.headersSent) {
      return res.destroy(error);
    }

    res.status(500).json({
      success: false,
      message: "Failed to generate payment receipt",
    });
  }
});

export default router;