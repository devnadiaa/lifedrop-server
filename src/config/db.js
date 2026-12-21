import "dotenv/config";
import { MongoClient } from "mongodb";

const mongoURI = process.env.MONGODB_URI;

if (!mongoURI) {
  throw new Error("MONGODB_URI is missing from .env file");
}

const client = new MongoClient(mongoURI);

let db;

const connectDB = async () => {
  try {
    await client.connect();

    db = client.db(process.env.DB_NAME);

    console.log("MongoDB Connected Successfully");

    return db;
  } catch (error) {
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

const getDB = () => {
  if (db) {
    return db;
  }

  throw new Error("Database is not connected");
};

export { connectDB, getDB, client };