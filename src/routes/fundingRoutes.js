import express from "express";
import { ObjectId } from "mongodb";
import PDFDocument from "pdfkit";
import { existsSync } from "fs";
import { dirname, resolve } from "path";
import { fileURLToPath } from "url";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/verifyToken.js";
import stripe from "../config/stripe.js";

const router = express.Router();

const currentDirectory = dirname(fileURLToPath(import.meta.url));

const logoPath = resolve(
  currentDirectory,
  "../../../lifedrop-client/public/lifedrop-logo.png"
);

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

    if (!user || user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only active admins can view all funding history",
      });
    }

    const page = Number.parseInt(req.query.page, 10) || 1;
    const limit = Number.parseInt(req.query.limit, 10) || 10;

    if (page < 1 || limit < 1 || limit > 50) {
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

    const fundingResult = await dbPayments
      .aggregate([
        { $match: filter },
        {
          $group: {
            _id: null,
            total: { $sum: "$amount" },
          },
        },
      ])
      .toArray();

    const totalFunding = fundingResult[0]?.total || 0;

    const payments = await dbPayments
      .aggregate([
        { $match: filter },
        { $sort: { paidAt: -1 } },
        { $skip: (page - 1) * limit },
        { $limit: limit },
        {
          $lookup: {
            from: "user",
            localField: "userId",
            foreignField: "_id",
            as: "donor",
          },
        },
        {
          $addFields: {
            userImage: {
              $ifNull: [
                { $arrayElemAt: ["$donor.image", 0] },
                null,
              ],
            },
          },
        },
        {
          $project: {
            userId: 0,
            paymentIntentId: 0,
            sessionId: 0,
            amountInCents: 0,
            donor: 0,
          },
        },
      ])
      .toArray();

    res.status(200).json({
      success: true,
      total,
      totalFunding,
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
      
        timeZone: "Asia/Dhaka",
        year: "numeric",
        month: "long",
        day: "numeric",
      }
    );

    const amount = `${(payment.currency || "USD").toUpperCase()} ${Number(
      payment.amount
    ).toFixed(2)}`;

    const doc = new PDFDocument({
      size: "A4",
      margin: 0,
    });

    const pageWidth = doc.page.width;
    const left = 55;
    const contentWidth = pageWidth - 110;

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

    doc.rect(0, 0, pageWidth, 215).fill("#C8102E");

    doc.roundedRect(
      pageWidth / 2 - 125,
      25,
      250,
      82,
      12
    ).fill("#FFFFFF");

    if (existsSync(logoPath)) {
      doc.image(logoPath, pageWidth / 2 - 122.5, 25, {
        fit: [245, 82],
        align: "center",
        valign: "center",
      });
    } else {
      doc
        .fontSize(27)
        .fillColor("#C8102E")
        .text("LifeDrop", 0, 53, {
          width: pageWidth,
          align: "center",
        });
    }

    doc
      .fontSize(22)
      .fillColor("#FFFFFF")
      .text("PAYMENT RECEIPT", 0, 120, {
        width: pageWidth,
        align: "center",
        characterSpacing: 1,
      });

    doc
      .fontSize(10)
      .fillColor("#FFE5E9")
      .text("Blood Donation Support", 0, 153, {
        width: pageWidth,
        align: "center",
      });

    doc
      .roundedRect(left, 185, contentWidth, 590, 14)
      .fill("#FFFFFF");

    doc
      .roundedRect(pageWidth / 2 - 75, 230, 150, 30, 15)
      .fill("#E7F7ED");

    doc
      .fontSize(10)
      .fillColor("#16834A")
      .text("✓  PAYMENT SUCCESSFUL", pageWidth / 2 - 75, 239, {
        width: 150,
        align: "center",
      });

    doc
      .fontSize(10)
      .fillColor("#777777")
      .text("TOTAL CONTRIBUTION", left, 290, {
        width: contentWidth,
        align: "center",
      });

    doc
      .fontSize(34)
      .fillColor("#C8102E")
      .text(amount, left, 315, {
        width: contentWidth,
        align: "center",
      });

    doc
      .moveTo(left + 20, 385)
      .lineTo(pageWidth - left - 20, 385)
      .lineWidth(1)
      .strokeColor("#EEEEEE")
      .stroke();

    doc
      .fontSize(15)
      .fillColor("#252525")
      .text("Donor Information", left + 20, 415);

    const details = [
      ["Donor Name", payment.userName || "LifeDrop Donor"],
      ["Email Address", payment.userEmail || "Not available"],
      ["Receipt Number", payment._id.toString()],
      ["Payment Date", formattedDate],
      ["Payment Status", "Completed"],
    ];

    let rowY = 460;

    details.forEach(([label, value], index) => {
      doc
        .fontSize(10)
        .fillColor("#777777")
        .text(label, left + 20, rowY, {
          width: 160,
        });

      doc
        .fontSize(10)
        .fillColor(index === 4 ? "#16834A" : "#252525")
        .text(value, left + 180, rowY, {
          width: contentWidth - 220,
          align: "right",
        });

      rowY += 47;

      if (index < details.length - 1) {
        doc
          .moveTo(left + 20, rowY - 17)
          .lineTo(pageWidth - left - 20, rowY - 17)
          .lineWidth(0.5)
          .strokeColor("#EEEEEE")
          .stroke();
      }
    });

    doc
      .roundedRect(left + 20, 710, contentWidth - 40, 42, 8)
      .fill("#FFF1F3");

    doc
      .fontSize(10)
      .fillColor("#C8102E")
      .text("Thank you for supporting LifeDrop!", left + 30, 725, {
        width: contentWidth - 60,
        align: "center",
      });

    doc
      .fontSize(9)
      .fillColor("#777777")
      .text(
        "Your support helps connect blood donors with people in need.",
        left,
        795,
        {
          width: contentWidth,
          align: "center",
        }
      );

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