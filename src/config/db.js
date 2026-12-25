import "dotenv/config";
import { MongoClient } from "mongodb";

const mongoURI = process.env.MONGODB_URI;

if (!mongoURI) {
  throw new Error("MONGODB_URI is missing from environment variables");
}

const client = new MongoClient(mongoURI);

let db;
let connectionPromise;

const connectDB = async () => {
  if (db) {
    return db;
  }

  if (!connectionPromise) {
    connectionPromise = client
      .connect()
      .then(() => {
        db = client.db(process.env.DB_NAME);
        console.log("MongoDB Connected Successfully");
        return db;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error("MongoDB Connection Failed:", error.message);
        throw error;
      });
  }

  return connectionPromise;
};

const getDB = () => {
  if (db) {
    return db;
  }

  throw new Error("Database is not connected");
};

export { connectDB, getDB, client };