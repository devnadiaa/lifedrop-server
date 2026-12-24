import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

const getAdmin = async (userId) => {
  const db = getDB();

  const admin = await db.collection("user").findOne({
    _id: new ObjectId(userId),
  });

  if (!admin || admin.status !== "active" || admin.role !== "admin") {
    return null;
  }

  return admin;
};

const getVolunteer = async (userId) => {
  const db = getDB();

  const volunteer = await db.collection("user").findOne({
    _id: new ObjectId(userId),
  });

  if (
    !volunteer ||
    volunteer.status !== "active" ||
    volunteer.role !== "volunteer"
  ) {
    return null;
  }

  return volunteer;
};

const getDashboardStats = async () => {
  const db = getDB();

  const totalDonors = await db.collection("user").countDocuments({
    role: "donor",
  });

  const totalRequests = await db
    .collection("donationRequests")
    .countDocuments();

  const fundingResult = await db.collection("payments").aggregate([
    {
      $match: {
        status: "completed",
        currency: "usd",
      },
    },
    {
      $group: {
        _id: null,
        total: {
          $sum: "$amount",
        },
      },
    },
  ]).toArray();

  const totalFunding = fundingResult.length > 0
    ? fundingResult[0].total
    : 0;

  return {
    totalDonors,
    totalFunding,
    totalRequests,
  };
};

const getDonationStatusChart = async () => {
  const db = getDB();

  const result = await db.collection("donationRequests").aggregate([
    {
      $group: {
        _id: "$status",
        count: {
          $sum: 1,
        },
      },
    },
  ]).toArray();

  const statuses = ["pending", "inprogress", "done", "canceled"];

  return statuses.map((status) => ({
    status,
    count: result.find((item) => item._id === status)?.count || 0,
  }));
};

const getMonthlyDonationChart = async () => {
  const db = getDB();

  const now = new Date();
  const startDate = new Date(
    now.getFullYear(),
    now.getMonth() - 5,
    1
  );

  const result = await db.collection("donationRequests").aggregate([
    {
      $match: {
        createdAt: {
          $gte: startDate,
          $lte: now,
        },
      },
    },
    {
      $group: {
        _id: {
          $dateToString: {
            format: "%Y-%m",
            date: "$createdAt",
            timezone: "Asia/Dhaka",
          },
        },
        total: {
          $sum: 1,
        },
      },
    },
    {
      $sort: {
        _id: 1,
      },
    },
  ]).toArray();

  const months = [];

  for (let index = 5; index >= 0; index--) {
    const date = new Date(
      now.getFullYear(),
      now.getMonth() - index,
      1
    );

    const monthKey = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
    ].join("-");

    months.push({
      month: monthKey,
      total: result.find((item) => item._id === monthKey)?.total || 0,
    });
  }

  return months;
};

router.get("/stats", verifyToken, async (req, res) => {
  try {
    const admin = await getAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can access dashboard statistics",
      });
    }

    const stats = await getDashboardStats();

    res.status(200).json({
      success: true,
      stats,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard statistics",
    });
  }
});

router.get("/volunteer-stats", verifyToken, async (req, res) => {
  try {
    const volunteer = await getVolunteer(req.user.sub);

    if (!volunteer) {
      return res.status(403).json({
        success: false,
        message: "Only active volunteers can access dashboard statistics",
      });
    }

    const stats = await getDashboardStats();

    res.status(200).json({
      success: true,
      stats,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch volunteer dashboard statistics",
    });
  }
});

router.get("/charts", verifyToken, async (req, res) => {
  try {
    const admin = await getAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can access dashboard charts",
      });
    }

    const [donationStatus, monthlyRequests] = await Promise.all([
      getDonationStatusChart(),
      getMonthlyDonationChart(),
    ]);

    res.status(200).json({
      success: true,
      charts: {
        donationStatus,
        monthlyRequests,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard charts",
    });
  }
});

router.get("/volunteer-charts", verifyToken, async (req, res) => {
  try {
    const volunteer = await getVolunteer(req.user.sub);

    if (!volunteer) {
      return res.status(403).json({
        success: false,
        message: "Only active volunteers can access dashboard charts",
      });
    }

    const donationStatus = await getDonationStatusChart();

    res.status(200).json({
      success: true,
      charts: {
        donationStatus,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch volunteer dashboard charts",
    });
  }
});

router.get("/contact-messages", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const admin = await getAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can access contact messages",
      });
    }

    const messages = await db.collection("contactMessages")
      .find({})
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json({
      success: true,
      total: messages.length,
      messages,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch contact messages",
    });
  }
});

router.get("/users", verifyToken, async (req, res) => {
  try {
    const db = getDB();
    const admin = await getAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can manage users",
      });
    }

    const users = await db.collection("user").find(
      {},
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
    ).sort({ createdAt: -1 }).toArray();

    res.status(200).json({
      success: true,
      total: users.length,
      users,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch users",
    });
  }
});

router.patch("/users/:id/status", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const { status } = req.body;

    if (["active", "blocked"].includes(status) === false) {
      return res.status(400).json({
        success: false,
        message: "Status must be active or blocked",
      });
    }

    const db = getDB();
    const admin = await getAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can manage users",
      });
    }

    if (req.params.id === req.user.sub) {
      return res.status(403).json({
        success: false,
        message: "You cannot change your own account status",
      });
    }

    const result = await db.collection("user").updateOne(
      {
        _id: new ObjectId(req.params.id),
      },
      {
        $set: {
          status,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: `User ${status === "blocked" ? "blocked" : "unblocked"} successfully`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update user status",
    });
  }
});

router.patch("/users/:id/role", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid user ID",
      });
    }

    const { role } = req.body;

    if (["donor", "volunteer", "admin"].includes(role) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid user role",
      });
    }

    const db = getDB();
    const admin = await getAdmin(req.user.sub);

    if (!admin) {
      return res.status(403).json({
        success: false,
        message: "Only active admins can manage user roles",
      });
    }

    if (req.params.id === req.user.sub) {
      return res.status(403).json({
        success: false,
        message: "You cannot change your own role",
      });
    }

    const result = await db.collection("user").updateOne(
      {
        _id: new ObjectId(req.params.id),
      },
      {
        $set: {
          role,
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.status(200).json({
      success: true,
      message: `User role updated to ${role} successfully`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update user role",
    });
  }
});

export default router;