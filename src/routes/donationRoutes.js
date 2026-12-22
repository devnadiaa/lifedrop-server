import express from "express";
import { ObjectId } from "mongodb";
import { getDB } from "../config/db.js";
import { verifyToken } from "../middleware/verifyToken.js";

const router = express.Router();

const allowedBloodGroups = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

const allowedStatuses = [
  "pending",
  "inprogress",
  "done",
  "canceled",
];

const editableStatuses = ["pending", "inprogress"];

const getActiveUser = async (req, res) => {
  const user = await getDB().collection("user").findOne({
    _id: new ObjectId(req.user.sub),
  });

  if (!user) {
    res.status(404).json({
      success: false,
      message: "User not found",
    });

    return null;
  }

  if (user.status !== "active") {
    res.status(403).json({
      success: false,
      message: "Your account is not active",
    });

    return null;
  }

  return user;
};

const normalizeDonationTime = (time) => {
  if (typeof time !== "string") {
    return null;
  }

  const value = time.trim();

  const twelveHourMatch = value.match(
    /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i
  );

  if (twelveHourMatch) {
    let hours = Number(twelveHourMatch[1]);
    const minutes = Number(twelveHourMatch[2]);
    const period = twelveHourMatch[3].toUpperCase();

    if (
      hours < 1 ||
      hours > 12 ||
      minutes < 0 ||
      minutes > 59
    ) {
      return null;
    }

    if (period === "AM" && hours === 12) {
      hours = 0;
    } else if (period === "PM" && hours !== 12) {
      hours += 12;
    }

    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  }

  const twentyFourHourMatch = value.match(
    /^([01]\d|2[0-3]):([0-5]\d)$/
  );

  if (twentyFourHourMatch) {
    return value;
  }

  return null;
};

const validateDonationRequest = (data) => {
  const requiredFields = [
    "recipientName",
    "recipientBloodGroup",
    "recipientDistrict",
    "recipientUpazila",
    "hospitalName",
    "fullAddress",
    "donationDate",
    "donationTime",
  ];

  for (const field of requiredFields) {
    if (
      typeof data[field] !== "string" ||
      data[field].trim() === ""
    ) {
      return "Please provide all required information";
    }
  }

  if (allowedBloodGroups.includes(data.recipientBloodGroup) === false) {
    return "Invalid recipient blood group";
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(data.donationDate) === false) {
    return "Invalid donation date format";
  }

  const [year, month, day] = data.donationDate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "Invalid donation date";
  }

  if (normalizeDonationTime(data.donationTime) === null) {
    return "Invalid donation time";
  }

  if (
    data.requestMessage !== undefined &&
    typeof data.requestMessage !== "string"
  ) {
    return "Invalid request message";
  }

  return null;
};

const getDonationRequestFields = (data) => ({
  recipientName: data.recipientName.trim(),
  recipientBloodGroup: data.recipientBloodGroup,
  recipientDistrict: data.recipientDistrict.trim(),
  recipientUpazila: data.recipientUpazila.trim(),
  hospitalName: data.hospitalName.trim(),
  fullAddress: data.fullAddress.trim(),
  donationDate: data.donationDate,
  donationTime: normalizeDonationTime(data.donationTime),
  requestMessage: data.requestMessage?.trim() || "",
});

const getSafeDonationRequest = (request, user) => {
  const safeRequest = { ...request };

  if (user.role === "admin") {
    return safeRequest;
  }

  if (user.role === "volunteer") {
    delete safeRequest.requesterEmail;

    if (safeRequest.status !== "inprogress") {
      delete safeRequest.donorEmail;
    }

    return safeRequest;
  }

  const isRequester =
    request.requesterId === user._id.toString();

  if (isRequester) {
    if (
      ["inprogress", "done", "canceled"].includes(request.status) === false
    ) {
      safeRequest.donorId = null;
      safeRequest.donorName = null;
      safeRequest.donorEmail = null;
    }

    return safeRequest;
  }

  delete safeRequest.requesterEmail;
  delete safeRequest.donorId;
  delete safeRequest.donorName;
  delete safeRequest.donorEmail;

  return safeRequest;
};

const createDonationHistory = (
  request,
  donor,
  assignmentId,
  status = "inprogress"
) => ({
  assignmentId,
  requestId: request._id.toString(),

  donorId: donor._id.toString(),
  donorName: donor.name,
  donorEmail: donor.email,

  requesterId: request.requesterId,
  requesterName: request.requesterName,

  recipientName: request.recipientName,
  recipientBloodGroup: request.recipientBloodGroup,
  recipientDistrict: request.recipientDistrict,
  recipientUpazila: request.recipientUpazila,
  hospitalName: request.hospitalName,
  fullAddress: request.fullAddress,
  donationDate: request.donationDate,
  donationTime: request.donationTime,
  requestMessage: request.requestMessage || "",

  status,
  acceptedAt: new Date(),
  updatedAt: new Date(),
});

const updateDonationHistory = async (
  request,
  newStatus,
  assignmentId = null
) => {
  const historyCollection = getDB().collection("donationHistory");

  const requestId = request._id.toString();
  const donorId = request.donorId;

  let historyRecord = null;

  if (assignmentId) {
    historyRecord = await historyCollection.findOne({
      assignmentId,
    });
  }

  if (!historyRecord) {
    historyRecord = await historyCollection.findOne(
      {
        requestId,
        donorId,
      },
      {
        sort: {
          acceptedAt: -1,
        },
      }
    );
  }

  if (!historyRecord) {
    return false;
  }

  await historyCollection.updateOne(
    {
      _id: historyRecord._id,
    },
    {
      $set: {
        status: newStatus,
        updatedAt: new Date(),
      },
    }
  );

  return true;
};

const backfillDonationHistory = async (donor) => {
  const donationRequests = await getDB()
    .collection("donationRequests")
    .find({
      donorId: donor._id.toString(),
      status: { $in: ["inprogress", "done", "canceled"] },
      requesterId: { $ne: donor._id.toString() },
    })
    .toArray();

  const historyCollection = getDB().collection("donationHistory");

  for (const request of donationRequests) {
    const existingHistory = await historyCollection.findOne({
      requestId: request._id.toString(),
      donorId: donor._id.toString(),
    });

    if (existingHistory) {
      continue;
    }

    const assignmentId =
      request.assignmentId ||
      `${request._id.toString()}-${donor._id.toString()}`;

    await historyCollection.insertOne(
      createDonationHistory(
        request,
        donor,
        assignmentId,
        request.status
      )
    );
  }
};

const syncDonationHistory = async (donor) => {
  const db = getDB();
  const historyCollection = db.collection("donationHistory");
  const requestCollection = db.collection("donationRequests");

  const donationHistory = await historyCollection
    .find({
      donorId: donor._id.toString(),
    })
    .toArray();

  for (const history of donationHistory) {
    if (ObjectId.isValid(history.requestId) === false) {
      continue;
    }

    const request = await requestCollection.findOne({
      _id: new ObjectId(history.requestId),
    });

    if (!request) {
      continue;
    }

    if (request.donorId !== history.donorId) {
      continue;
    }

    if (
      request.assignmentId &&
      history.assignmentId !== request.assignmentId
    ) {
      continue;
    }

    if (
      ["inprogress", "done", "canceled"].includes(request.status) === false
    ) {
      continue;
    }

    if (history.status === request.status) {
      continue;
    }

    await historyCollection.updateOne(
      {
        _id: history._id,
      },
      {
        $set: {
          status: request.status,
          updatedAt: new Date(),
        },
      }
    );
  }
};

router.get("/public", async (req, res) => {
  try {
    const donationRequests = await getDB()
      .collection("donationRequests")
      .find(
        { status: "pending" },
        {
          projection: {
            requesterId: 1,
            recipientName: 1,
            recipientBloodGroup: 1,
            recipientDistrict: 1,
            recipientUpazila: 1,
            hospitalName: 1,
            fullAddress: 1,
            donationDate: 1,
            donationTime: 1,
            requestMessage: 1,
            status: 1,
            createdAt: 1,
          },
        }
      )
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json({
      success: true,
      total: donationRequests.length,
      donationRequests,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch public donation requests",
    });
  }
});

router.get("/manage/all", verifyToken, async (req, res) => {
  try {
    const user = await getActiveUser(req, res);

    if (!user) return;

    if (["admin", "volunteer"].includes(user.role) === false) {
      return res.status(403).json({
        success: false,
        message: "Only admin and volunteer can view all donation requests",
      });
    }

    const status = req.query.status;
    const query = {};

    if (status) {
      if (allowedStatuses.includes(status) === false) {
        return res.status(400).json({
          success: false,
          message: "Invalid donation request status",
        });
      }

      query.status = status;
    }

    const donationRequests = await getDB()
      .collection("donationRequests")
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    const safeRequests = donationRequests.map((request) =>
      getSafeDonationRequest(request, user)
    );

    res.status(200).json({
      success: true,
      total: safeRequests.length,
      donationRequests: safeRequests,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch donation requests",
    });
  }
});

router.get("/history", verifyToken, async (req, res) => {
  try {
    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can view their donation history",
      });
    }

    await backfillDonationHistory(user);
    await syncDonationHistory(user);

    const donationHistory = await getDB()
      .collection("donationHistory")
      .find({
        donorId: user._id.toString(),
      })
      .sort({ acceptedAt: -1 })
      .toArray();

    res.status(200).json({
      success: true,
      total: donationHistory.length,
      donationHistory,
    });
  } catch (error) {
    console.error("Donation history error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch donation history",
    });
  }
});

router.get("/", verifyToken, async (req, res) => {
  try {
    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can view their donation requests",
      });
    }

    const status = req.query.status;
    const query = {
      requesterId: user._id.toString(),
    };

    if (status) {
      if (allowedStatuses.includes(status) === false) {
        return res.status(400).json({
          success: false,
          message: "Invalid donation request status",
        });
      }

      query.status = status;
    }

    const donationRequests = await getDB()
      .collection("donationRequests")
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();

    res.status(200).json({
      success: true,
      total: donationRequests.length,
      donationRequests,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch donation requests",
    });
  }
});

router.get("/:id", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    const donationRequest = await getDB()
      .collection("donationRequests")
      .findOne({
        _id: new ObjectId(req.params.id),
      });

    if (!donationRequest) {
      return res.status(404).json({
        success: false,
        message: "Donation request not found",
      });
    }

    const safeRequest = getSafeDonationRequest(donationRequest, user);

    res.status(200).json({
      success: true,
      donationRequest: safeRequest,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to fetch donation request",
    });
  }
});

router.post("/", verifyToken, async (req, res) => {
  try {
    const validationError = validateDonationRequest(req.body || {});

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can create donation requests",
      });
    }

    const donationRequest = {
      requesterId: user._id.toString(),
      requesterName: user.name,
      requesterEmail: user.email,
      ...getDonationRequestFields(req.body),
      donorId: null,
      donorName: null,
      donorEmail: null,
      assignmentId: null,
      status: "pending",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await getDB()
      .collection("donationRequests")
      .insertOne(donationRequest);

    res.status(201).json({
      success: true,
      message: "Donation request created successfully",
      requestId: result.insertedId,
      donationRequest,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to create donation request",
    });
  }
});

router.post("/:id/donate", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can confirm donation",
      });
    }

    const collection = getDB().collection("donationRequests");
    const requestId = new ObjectId(req.params.id);
    const assignmentId = new ObjectId().toString();

    const donationRequest = await collection.findOne({
      _id: requestId,
      status: "pending",
      requesterId: { $ne: user._id.toString() },
    });

    if (!donationRequest) {
      return res.status(404).json({
        success: false,
        message: "Pending donation request not found or already accepted",
      });
    }

    const result = await collection.updateOne(
      {
        _id: requestId,
        status: "pending",
        requesterId: { $ne: user._id.toString() },
      },
      {
        $set: {
          donorId: user._id.toString(),
          donorName: user.name,
          donorEmail: user.email,
          assignmentId,
          status: "inprogress",
          updatedAt: new Date(),
        },
      }
    );

    if (result.matchedCount === 0) {
      return res.status(409).json({
        success: false,
        message: "This donation request has already been accepted",
      });
    }

    try {
      await getDB()
        .collection("donationHistory")
        .insertOne(
          createDonationHistory(
            donationRequest,
            user,
            assignmentId
          )
        );
    } catch (error) {
      await collection.updateOne(
        {
          _id: requestId,
          assignmentId,
          status: "inprogress",
        },
        {
          $set: {
            donorId: null,
            donorName: null,
            donorEmail: null,
            assignmentId: null,
            status: "pending",
            updatedAt: new Date(),
          },
        }
      );

      throw error;
    }

    res.status(200).json({
      success: true,
      message: "Donation confirmed successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to confirm donation",
    });
  }
});

router.patch("/manage/:id/status", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const newStatus = req.body?.status;

    if (allowedStatuses.includes(newStatus) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request status",
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (["admin", "volunteer"].includes(user.role) === false) {
      return res.status(403).json({
        success: false,
        message: "Only admin and volunteer can update donation status",
      });
    }

    const collection = getDB().collection("donationRequests");
    const requestId = new ObjectId(req.params.id);

    const donationRequest = await collection.findOne({
      _id: requestId,
    });

    if (!donationRequest) {
      return res.status(404).json({
        success: false,
        message: "Donation request not found",
      });
    }

    if (user.role === "volunteer") {
      if (
        donationRequest.status !== "inprogress" ||
        ["done", "canceled"].includes(newStatus) === false
      ) {
        return res.status(403).json({
          success: false,
          message: "Volunteers can only mark inprogress requests as done or canceled",
        });
      }
    }

    if (user.role === "admin") {
      const validAdminTransition =
        (donationRequest.status === "pending" &&
          newStatus === "inprogress" &&
          Boolean(donationRequest.donorId)) ||
        (donationRequest.status === "inprogress" &&
          ["done", "canceled"].includes(newStatus)) ||
        (["inprogress", "done", "canceled"].includes(
          donationRequest.status
        ) &&
          newStatus === "pending");

      if (validAdminTransition === false) {
        return res.status(400).json({
          success: false,
          message: "Invalid donation request status transition",
        });
      }
    }

    const updateFields = {
      status: newStatus,
      updatedAt: new Date(),
    };

    if (user.role === "admin" && newStatus === "pending") {
      updateFields.donorId = null;
      updateFields.donorName = null;
      updateFields.donorEmail = null;
      updateFields.assignmentId = null;
    }

    const result = await collection.updateOne(
      {
        _id: requestId,
        status: donationRequest.status,
      },
      {
        $set: updateFields,
      }
    );

    if (result.matchedCount === 0) {
      return res.status(409).json({
        success: false,
        message: "Donation request status has changed. Please try again",
      });
    }

    if (donationRequest.donorId) {
      await updateDonationHistory(
        donationRequest,
        user.role === "admin" && newStatus === "pending"
          ? "canceled"
          : newStatus,
        donationRequest.assignmentId
      );
    }

    res.status(200).json({
      success: true,
      message: `Donation request status updated to ${newStatus}`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update donation request status",
    });
  }
});

router.patch("/manage/:id", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const validationError = validateDonationRequest(req.body || {});

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admin can edit all donation requests",
      });
    }

    const result = await getDB()
      .collection("donationRequests")
      .updateOne(
        {
          _id: new ObjectId(req.params.id),
          status: { $in: editableStatuses },
        },
        {
          $set: {
            ...getDonationRequestFields(req.body),
            updatedAt: new Date(),
          },
        }
      );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Donation request not found or cannot be edited in its current status",
      });
    }

    res.status(200).json({
      success: true,
      message: "Donation request updated successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update donation request",
    });
  }
});

router.delete("/manage/:id", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Only admin can delete all donation requests",
      });
    }

    const result = await getDB()
      .collection("donationRequests")
      .deleteOne({
        _id: new ObjectId(req.params.id),
      });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Donation request not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Donation request deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete donation request",
    });
  }
});

router.patch("/:id/status", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const newStatus = req.body?.status;

    if (["done", "canceled"].includes(newStatus) === false) {
      return res.status(400).json({
        success: false,
        message: "Status must be done or canceled",
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can update donation status",
      });
    }

    const requestId = new ObjectId(req.params.id);

    const donationRequest = await getDB()
      .collection("donationRequests")
      .findOne({
        _id: requestId,
        donorId: user._id.toString(),
        status: "inprogress",
      });

    if (!donationRequest) {
      return res.status(404).json({
        success: false,
        message: "Assigned inprogress donation request not found",
      });
    }

    const result = await getDB()
      .collection("donationRequests")
      .updateOne(
        {
          _id: requestId,
          donorId: user._id.toString(),
          status: "inprogress",
        },
        {
          $set: {
            status: newStatus,
            updatedAt: new Date(),
          },
        }
      );

    if (result.matchedCount === 0) {
      return res.status(409).json({
        success: false,
        message: "Donation request status has changed. Please try again",
      });
    }

    await updateDonationHistory(
      donationRequest,
      newStatus,
      donationRequest.assignmentId
    );

    res.status(200).json({
      success: true,
      message: `Donation request marked as ${newStatus}`,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update donation status",
    });
  }
});

router.patch("/:id", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const validationError = validateDonationRequest(req.body || {});

    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError,
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can edit their donation requests",
      });
    }

    const result = await getDB()
      .collection("donationRequests")
      .updateOne(
        {
          _id: new ObjectId(req.params.id),
          requesterId: user._id.toString(),
          status: { $in: editableStatuses },
        },
        {
          $set: {
            ...getDonationRequestFields(req.body),
            updatedAt: new Date(),
          },
        }
      );

    if (result.matchedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Donation request not found or cannot be edited in its current status",
      });
    }

    res.status(200).json({
      success: true,
      message: "Donation request updated successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to update donation request",
    });
  }
});

router.delete("/:id", verifyToken, async (req, res) => {
  try {
    if (ObjectId.isValid(req.params.id) === false) {
      return res.status(400).json({
        success: false,
        message: "Invalid donation request ID",
      });
    }

    const user = await getActiveUser(req, res);

    if (!user) return;

    if (user.role !== "donor") {
      return res.status(403).json({
        success: false,
        message: "Only donors can delete their donation requests",
      });
    }

    const result = await getDB()
      .collection("donationRequests")
      .deleteOne({
        _id: new ObjectId(req.params.id),
        requesterId: user._id.toString(),
        status: "pending",
      });

    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Pending donation request not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Donation request deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Failed to delete donation request",
    });
  }
});

export default router;