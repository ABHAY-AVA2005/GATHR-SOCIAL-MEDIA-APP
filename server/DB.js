// Checks that DB contains a MongoDB address before using Mongoose, a library for JavaScript code to use MongoDB.
// MongoDB stores app records as documents; this check catches bad settings before startup.
import "dotenv/config";
import mongoose from 'mongoose';

const connectDb = () => {
    if (!process.env.DB) {
        throw new Error("DB must contain a MongoDB connection URI before starting the API.");
    }
    if (!/^mongodb(?:\+srv)?:\/\//i.test(process.env.DB)) {
        throw new Error("DB must contain a MongoDB connection URI, not an API key.");
    }

    return mongoose.connect(process.env.DB);
};
export default connectDb;