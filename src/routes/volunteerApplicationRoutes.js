import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

const getActiveAdmin = async (userId) => {
  if (ObjectId.isValid(userId) === false) {
    return null;
  }

  const db = getDB();

  return db.collection("user").findOne({
    _id: new ObjectId(userId),
    role: "admin",
    status: "active",
  });
};

router.post("/", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const userId = req.user.sub;

    if (ObjectId.isValid(userId) === false) {
      return res.status(401).json({
        success: false,
        message: "Invalid user account",
      });
    }

    const user = await db.collection("user").findOne({
      _id: new ObjectId(userId),
      status: "active",
    });

    if (!user) {
      return res.status(403).json({
        success: false,
        message: "Active account required",
      });
    }

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can apply to become volunteers",
      });
    }

    const existingApplication = await db
      .collection("volunteerApplications")
      .findOne({
        userId: new ObjectId(userId),
        status: "pending",
      });

    if (existingApplication) {
      return res.status(409).json({
        success: false,
        message: "You already have a pending application",
      });
    }

    const message =
      typeof req.body.message === "string"
        ? req.body.message.trim()
        : "";

    if (message.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Application message cannot exceed 500 characters",
      });
    }

    const application = {
      userId: new ObjectId(userId),
      name: user.name,
      email: user.email,
      image: user.image || null,
      message,
      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await db
      .collection("volunteerApplications")
      .insertOne(application);

    res.status(201).json({
      success: true,
      message: "Volunteer application submitted successfully",
      applicationId: result.insertedId,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to submit volunteer application",
    });
  }
});

router.get("/my-application", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const userId = req.user.sub;

    if (ObjectId.isValid(userId) === false) {
      return res.status(401).json({
        success: false,
        message: "Invalid user account",
      });
    }

    const application = await db
      .collection("volunteerApplications")
      .find({
        userId: new ObjectId(userId),
      })
      .sort({ createdAt: -1 })
      .limit(1)
      .next();

    res.status(200).json({
      success: true,
      application,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch your application",
    });
  }
});

router.get("/", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const admin = await getActiveAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can view applications",
      });
    }

    const applications = await db
      .collection("volunteerApplications")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    const userIds = applications.map(
      (application) => application.userId
    );

    const users = await db
      .collection("user")
      .find(
        {
          _id: { $in: userIds },
        },
        {
          projection: {
            image: 1,
          },
        }
      )
      .toArray();

    const userImages = new Map(
      users.map((user) => [user._id.toString(), user.image || null])
    );

    const applicationsWithImages = applications.map((application) => ({
      ...application,
      image:
        userImages.get(application.userId.toString()) ||
        application.image ||
        null,
    }));

    res.status(200).json({
      success: true,
      total: applicationsWithImages.length,
      applications: applicationsWithImages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch volunteer applications",
    });
  }
});

router.patch("/:id", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid application ID",
      });
    }

    const { status } = req.body;

    if (["approved", "rejected"].includes(status) === false) {
      return res.status(400).json({
        success: false,
        message: "Status must be approved or rejected",
      });
    }

    const db = getDB();
    const admin = await getActiveAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can review applications",
      });
    }

    const application = await db
      .collection("volunteerApplications")
      .findOne({
        _id: new ObjectId(req.params.id),
        status: "pending",
      });

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Pending application not found",
      });
    }

    if (status === "approved") {
      const userResult = await db.collection("user").updateOne(
        {
          _id: application.userId,
          role: "donor",
          status: "active",
        },
        {
          $set: {
            role: "volunteer",
            updatedAt: new Date(),
          },
        }
      );

      if (userResult.modifiedCount === 0) {
        return res.status(409).json({
          success: false,
          message: "Applicant is no longer an active donor",
        });
      }
    }

    await db.collection("volunteerApplications").updateOne(
      {
        _id: application._id,
        status: "pending",
      },
      {
        $set: {
          status,
          reviewedBy: new ObjectId(req.user.sub),
          reviewedAt: new Date(),
          updatedAt: new Date(),
        },
      }
    );

    res.status(200).json({
      success: true,
      message: `Volunteer application ${status} successfully`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to review volunteer application",
    });
  }
});

export default router;