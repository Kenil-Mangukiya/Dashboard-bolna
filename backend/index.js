import dotenv from "dotenv";
import connectDB from "./db/index.js";
import app from "./app.js";
dotenv.config({
    path: ".env"
});

connectDB()
.then(() => {
    console.log("Connected to the database");
    app.listen(process.env.PORT, () => {
        console.log(`Server is running on port ${process.env.PORT}`);
    }).on("error", (error) => {
        console.log("Error while starting the server", error);
        process.exit(1);
    });
})
.catch((error) => {
    console.log("Error while connecting to the database", error);
});