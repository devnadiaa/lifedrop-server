import express from "express";
import { ObjectId } from "mongodb";
import { verifyToken } from "../middleware/verifyToken.js";
import { getDB } from "../config/db.js";

const router = express.Router();

const bloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

router.get("/profile", verifyToken, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.user.sub)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const db = getDB();

    const user = await db.collection("user").findOne(
      {
        _id: new ObjectId(req.user.sub),
      },
      {
        projection: {
          name: 1,
          email: 1,
          image: 1,
          role: 1,
          status: 1,
          bloodGroup: 1,
          district: 1,
          upazila: 1,
          createdAt: 1,
        },
      }
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User profile not found",
      });
    }

    res.status(200).json({
      success: true,
      profile: user,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to get user profile",
    });
  }
});

router.patch("/profile", verifyToken, async (req, res) => {
  try {
    if (!ObjectId.isValid(req.user.sub)) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const allowedFields = [
      "name",
      "image",
      "bloodGroup",
      "district",
      "upazila",
    ];

    const updates = {};

    for (const field of allowedFields) {
      if (req.body?.[field] !== undefined) {
        if (typeof req.body[field] !== "string") {
          return res.status(400).json({
            success: false,
            message: `${field} must be a string`,
          });
        }

        updates[field] = req.body[field].trim();
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide profile information to update",
      });
    }

    if (updates.name !== undefined && !updates.name) {
      return res.status(400).json({
        success: false,
        message: "Name cannot be empty",
      });
    }

    if (
      updates.bloodGroup !== undefined &&
      !bloodGroups.includes(updates.bloodGroup.toUpperCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood group",
      });
    }

    if (updates.bloodGroup !== undefined) {
      updates.bloodGroup = updates.bloodGroup.toUpperCase();
    }

    if (updates.district !== undefined && !updates.district) {
      return res.status(400).json({
        success: false,
        message: "District cannot be empty",
      });
    }

    if (updates.upazila !== undefined && !updates.upazila) {
      return res.status(400).json({
        success: false,
        message: "Upazila cannot be empty",
      });
    }

    updates.updatedAt = new Date();

    const db = getDB();

    const result = await db.collection("user").updateOne(
      {
        _id: new ObjectId(req.user.sub),
      },
      {
        $set: updates,
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "User profile not found",
      });
    }

    const updatedUser = await db.collection("user").findOne(
      {
        _id: new ObjectId(req.user.sub),
      },
      {
        projection: {
          name: 1,
          email: 1,
          image: 1,
          role: 1,
          status: 1,
          bloodGroup: 1,
          district: 1,
          upazila: 1,
        },
      }
    );

    res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      profile: updatedUser,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update user profile",
    });
  }
});

export default router;
