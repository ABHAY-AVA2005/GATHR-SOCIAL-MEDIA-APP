// Connects to MongoDB, the database that stores app records as documents, before opening the web server.
// Stopping on connection failure prevents requests from reaching an app without its data.
import "dotenv/config";
import connectDb from "./DB.js";
import app from "./app.js";
import { startBackgroundJobs } from "./utils/cronJobs.js";

const PORT = Number(process.env.PORT || 5000);

try {
    await connectDb();
} catch {
    console.error("MongoDB connection failed. Check the DB URI in server/.env and database network access.");
    process.exit(1);
}
app.listen(PORT, () => {
    startBackgroundJobs();
    console.log(`GATHR API listening on port ${PORT}`);
});

