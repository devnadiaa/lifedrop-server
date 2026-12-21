import express from "express";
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

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

router.get("/search", async (req, res) => {
  try {
    const { bloodGroup, district, upazila } = req.query;

    const filters = {};

    if (bloodGroup) {
      const selectedBloodGroup = bloodGroup.trim().toUpperCase();

      if (!bloodGroups.includes(selectedBloodGroup)) {
        return res.status(400).json({
          success: false,
          message: "Invalid blood group",
        });
      }

      filters.bloodGroup = selectedBloodGroup;
    }

    if (district) {
      filters.district = {
        $regex: `^${escapeRegex(district.trim())}$`,
        $options: "i",
      };
    }

    if (upazila) {
      filters.upazila = {
        $regex: `^${escapeRegex(upazila.trim())}$`,
        $options: "i",
      };
    }

    if (!bloodGroup && !district && !upazila) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one search filter",
      });
    }

    const db = getDB();

    const donors = await db
      .collection("user")
      .find({
        role: "donor",
        status: "active",
        ...filters,
      })
      .project({
        name: 1,
        image: 1,
        bloodGroup: 1,
        district: 1,
        upazila: 1,
      })
      .sort({ name: 1 })
      .toArray();

    res.status(200).json({
      success: true,
      total: donors.length,
      donors,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to search donors",
    });
  }
});

export default router;