import "dotenv/config";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { getDB, client } from "./db.js";

const createAuth = () => {
  const db = getDB();

  return betterAuth({
    database: mongodbAdapter(db, {
      client,
    }),

    secret: process.env.BETTER_AUTH_SECRET,

    baseURL: process.env.BETTER_AUTH_URL,

    trustedOrigins: [process.env.CLIENT_URL],

    emailAndPassword: {
      enabled: true,
      requireEmailVerification: false,
    },

    user: {
      additionalFields: {
        role: {
          type: "string",
          required: false,
          defaultValue: "donor",
          input: false,
        },
        status: {
          type: "string",
          required: false,
          defaultValue: "active",
          input: false,
        },
        bloodGroup: {
          type: "string",
          required: false,
        },
        district: {
          type: "string",
          required: false,
        },
        upazila: {
          type: "string",
          required: false,
        },
      },
    },

    plugins: [jwt()],
  });
};

export { createAuth };